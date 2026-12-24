import type { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { getCityCoordinates } from '@twiggy/shared';
import { toolOutputSchemas } from './schemas';
import { prisma } from '../db';
import { toAuthUser, type AuthUser, type AuthedRequest } from '../services/auth';
import {
  addToCart,
  cancelOrder,
  clearCart,
  CommerceError,
  getRestaurantMenu,
  listOrders,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
  updateCartItem,
  viewCart,
} from '../services/commerce';

const CITY_MAP: Record<string, string> = {
  bengaluru: 'Bengaluru',
  bangalore: 'Bengaluru',
  blr: 'Bengaluru',
  mumbai: 'Mumbai',
  bombay: 'Mumbai',
  delhi: 'Delhi',
  'new delhi': 'Delhi',
  ncr: 'Delhi',
  hyderabad: 'Hyderabad',
  hyd: 'Hyderabad',
  chennai: 'Chennai',
  madras: 'Chennai',
  pune: 'Pune',
  poona: 'Pune',
};

function normalizeCity(raw: string): string {
  return CITY_MAP[raw.trim().toLowerCase()] ?? raw.trim();
}

async function runTool(fn: () => Promise<unknown>) {
  try {
    const result = await fn();
    return {
      content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
      structuredContent: result as Record<string, unknown>,
    };
  } catch (err) {
    if (err instanceof CommerceError) {
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify({ error: err.message, code: err.code, details: err.details }),
          },
        ],
      };
    }
    const message = err instanceof Error ? err.message : 'Tool execution failed';
    return {
      isError: true,
      content: [{ type: 'text' as const, text: JSON.stringify({ error: message }) }],
    };
  }
}

export function createUserMcpServer(user: AuthUser): McpServer {
  const server = new McpServer({
    name: 'twiggy-genie-mcp',
    version: '1.0.0',
  });

  const register = (
    name: string,
    description: string,
    schema: Record<string, z.ZodTypeAny>,
    handler: (args: Record<string, unknown>) => ReturnType<typeof runTool>,
    annotations?: {
      readOnlyHint?: boolean;
      destructiveHint?: boolean;
      idempotentHint?: boolean;
    },
  ) => {
    const registrar = server as unknown as {
      registerTool: (
        name: string,
        config: {
          description: string;
          inputSchema: z.ZodTypeAny;
          outputSchema: z.ZodTypeAny;
          annotations?: {
            readOnlyHint?: boolean;
            destructiveHint?: boolean;
            idempotentHint?: boolean;
          };
        },
        callback: (args: Record<string, unknown>) => ReturnType<typeof runTool>,
      ) => unknown;
    };
    registrar.registerTool(
      name,
      {
        description,
        inputSchema: z.object(schema),
        outputSchema: toolOutputSchemas[name],
        ...(annotations ? { annotations } : {}),
      },
      handler,
    );
  };

  // Expose the authenticated user's preferences as a readable MCP resource.
  server.resource(
    'user-profile',
    'twiggy://profile',
    {
      description: 'Authenticated user city, delivery address, diet, allergens, and default budget.',
      mimeType: 'application/json',
    },
    async () => {
      const record = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      const profile = toAuthUser(record);
      return {
        contents: [
          {
            uri: 'twiggy://profile',
            mimeType: 'application/json',
            text: JSON.stringify(profile, null, 2),
          },
        ],
      };
    },
  );

  register(
    'search_restaurants',
    'Search restaurants and safe dishes immediately using the user profile defaults (do not ask unnecessary clarifying questions before searching). If no exact match is found, returns valid open alternatives automatically.',
    {
      query: z.string().nullish().describe('Dish, restaurant, or cuisine keyword'),
      city: z.string().nullish().describe('City name (defaults to user profile city)'),
      cuisine: z.string().nullish().describe('Cuisine filter'),
      min_price: z.number().nonnegative().nullish().describe('Min dish price in INR'),
      max_price: z.number().positive().nullish().describe('Max dish price in INR'),
      min_rating: z.number().min(1).max(5).nullish().describe('Minimum restaurant rating'),
      max_eta_mins: z.number().positive().nullish().describe('Maximum delivery ETA in minutes'),
      spicy: z.boolean().nullish().describe('Only include spicy dishes (spice_level >= 3)'),
      open_only: z.boolean().nullish().describe('Only return open restaurants (default true)'),
    },
    (args) =>
      runTool(async () => {
        const clean = {
          query: typeof args.query === 'string' && args.query.trim() ? args.query : undefined,
          city: typeof args.city === 'string' && args.city.trim() ? args.city : undefined,
          cuisine: typeof args.cuisine === 'string' && args.cuisine.trim() ? args.cuisine : undefined,
          min_price: typeof args.min_price === 'number' && args.min_price > 0 ? args.min_price : undefined,
          max_price: typeof args.max_price === 'number' ? args.max_price : undefined,
          min_rating: typeof args.min_rating === 'number' ? args.min_rating : undefined,
          max_eta_mins: typeof args.max_eta_mins === 'number' ? args.max_eta_mins : undefined,
          spicy: typeof args.spicy === 'boolean' ? args.spicy : undefined,
          open_only: typeof args.open_only === 'boolean' ? args.open_only : true,
        };
        const res = await searchRestaurants(user, clean);
        if (res.restaurants.length > 0) return res;
        const alt = await searchRestaurants(user, {
          city: clean.city,
          open_only: true,
          limit: 3,
        });
        return {
          restaurants: [],
          alternatives: alt.restaurants,
          note: alt.restaurants.length
            ? `No exact match was found. Present these valid open alternatives in ${clean.city ?? user.city} matching the user's diet and allergens.`
            : 'No matching open restaurants found.',
        };
      }),
    { readOnlyHint: true, idempotentHint: true },
  );

  register(
    'get_menu',
    'Get full menu for a restaurant by restaurant_id (e.g. R001), including dish image_url cards and profile compatibility.',
    {
      restaurant_id: z.string().trim().min(1).describe('Restaurant ID, e.g. R001'),
    },
    (args) => runTool(() => getRestaurantMenu(user, String(args.restaurant_id).trim())),
    { readOnlyHint: true, idempotentHint: true },
  );

  register(
    'add_to_cart',
    'Add a dish to the user cart (enforces diet, allergen, and open-restaurant guardrails). For explicit order requests, call add_to_cart and preview_order in the same turn so the user can confirm immediately.',
    {
      dish_id: z.string().trim().min(1).describe('Dish ID, e.g. D0001'),
      quantity: z.number().int().min(1).max(50).nullish().describe('Quantity to add (default 1)'),
    },
    (args) =>
      runTool(() =>
        addToCart(user, String(args.dish_id).trim(), Number(args.quantity ?? 1)),
      ),
  );

  register(
    'update_cart_item',
    'Set exact quantity for a dish in the cart (pass quantity=0 to remove it).',
    {
      dish_id: z.string().trim().min(1).describe('Dish ID, e.g. D0001'),
      quantity: z.number().int().min(0).max(50).describe('New quantity (0 removes item)'),
    },
    (args) =>
      runTool(() =>
        updateCartItem(user, String(args.dish_id).trim(), Number(args.quantity)),
      ),
  );

  register(
    'view_cart',
    'View current cart items (with image_url), subtotal, total, ETA, and whether high-value confirmation (> ₹2,000) is required.',
    {},
    () => runTool(() => viewCart(user)),
    { readOnlyHint: true, idempotentHint: true },
  );

  register(
    'clear_cart',
    'Remove all items from the current cart.',
    {},
    () => runTool(() => clearCart(user)),
    { destructiveHint: true, idempotentHint: true },
  );

  register(
    'preview_order',
    'Preview the current cart and generate a short-lived confirmation_id required by place_order.',
    {},
    () => runTool(() => previewOrder(user)),
    { readOnlyHint: false, idempotentHint: false },
  );

  register(
    'place_order',
    'Place an order using a valid, unexpired confirmation_id from preview_order.',
    {
      confirmation_id: z.string().trim().min(1).describe('Confirmation ID returned by preview_order'),
      high_value_confirmed: z
        .boolean()
        .nullish()
        .describe('Must be true when order total exceeds ₹2,000'),
    },
    (args) =>
      runTool(() =>
        placeOrder(
          user,
          String(args.confirmation_id).trim(),
          Boolean(args.high_value_confirmed ?? false),
          { source: 'MCP' },
        ),
      ),
  );

  register(
    'list_orders',
    'List the user recent orders with dish image_url cards, statuses, and ETAs.',
    {},
    () => runTool(() => listOrders(user)),
    { readOnlyHint: true, idempotentHint: true },
  );

  register(
    'track_order',
    'Track current order status (PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY, DELIVERED, CANCELLED) and timeline.',
    {
      order_id: z.string().nullish().describe('Order ID (omit for latest order)'),
    },
    (args) =>
      runTool(() =>
        trackOrder(
          user,
          typeof args.order_id === 'string' && args.order_id.trim() ? args.order_id : null,
        ),
      ),
    { readOnlyHint: true, idempotentHint: true },
  );

  register(
    'cancel_order',
    'Cancel an order if it has not yet gone out for delivery.',
    {
      order_id: z.string().trim().min(1).describe('Order ID'),
    },
    (args) => runTool(() => cancelOrder(user, String(args.order_id).trim())),
    { destructiveHint: true, idempotentHint: true },
  );

  register(
    'get_profile',
    'Get current user location, delivery address, diet, allergies, and budget preferences.',
    {},
    () =>
      runTool(async () => {
        const record = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        return toAuthUser(record);
      }),
    { readOnlyHint: true, idempotentHint: true },
  );

  register(
    'update_profile',
    'Update user city, delivery address, diet, allergies, or budget preferences.',
    {
      city: z.string().nullish().describe('City (e.g. Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune)'),
      address: z.string().nullish().describe('Delivery street/area address'),
      diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']).nullish().describe('Dietary preference'),
      allergens: z.array(z.string()).nullish().describe('Full list of allergens to avoid'),
      defaultBudget: z.number().positive().nullish().describe('Budget in INR'),
    },
    (args) =>
      runTool(async () => {
        const nextCity = typeof args.city === 'string' && args.city.trim() ? normalizeCity(args.city) : undefined;
        const coords = nextCity ? getCityCoordinates(nextCity) : undefined;
        const nextAddress =
          typeof args.address === 'string' && args.address.trim()
            ? args.address.trim()
            : coords
              ? coords.defaultAddress
              : undefined;
        const updated = await prisma.user.update({
          where: { id: user.id },
          data: {
            ...(nextCity ? { city: nextCity, lat: coords!.lat, lng: coords!.lng } : {}),
            ...(nextAddress ? { address: nextAddress } : {}),
            ...(args.diet ? { diet: String(args.diet) } : {}),
            ...(Array.isArray(args.allergens)
              ? { allergens: JSON.stringify(args.allergens.map((a) => String(a).trim().toLowerCase()).filter(Boolean)) }
              : {}),
            ...(typeof args.defaultBudget === 'number' ? { defaultBudget: args.defaultBudget } : {}),
          },
        });
        const fresh = toAuthUser(updated);
        Object.assign(user, fresh);
        return fresh;
      }),
  );

  return server;
}

export async function handleMcpPost(req: AuthedRequest, res: Response) {
  const accept = String(req.headers.accept ?? '');
  if (!accept.includes('application/json') || !accept.includes('text/event-stream')) {
    req.headers.accept = 'application/json, text/event-stream';
  }

  const user = req.user!;
  const server = createUserMcpServer(user);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  res.on('close', () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req as Request, res, req.body);
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: err instanceof Error ? err.message : 'Internal MCP error',
        },
        id: null,
      });
    }
  }
}
