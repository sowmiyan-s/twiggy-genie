import type { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { toolOutputSchemas } from './schemas';
import type { AuthUser, AuthedRequest } from '../services/auth';
import {
  addToCart,
  cancelOrder,
  CommerceError,
  getRestaurantMenu,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
  updateCartItem,
  viewCart,
} from '../services/commerce';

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
  ) => {
    // Keep the SDK's cross-version Zod types at this boundary.
    const registrar = server as unknown as {
      registerTool: (name: string, config: {
        description: string; inputSchema: z.ZodTypeAny; outputSchema: z.ZodTypeAny;
      }, callback: (args: Record<string, unknown>) => ReturnType<typeof runTool>) => unknown;
    };
    registrar.registerTool(name, {
      description, inputSchema: z.object(schema), outputSchema: toolOutputSchemas[name],
    }, handler);
  };

  register(
    'search_restaurants',
    'Search restaurants and matching safe dishes filtered by city, cuisine, price, rating, spice level, and delivery ETA.',
    {
      query: z.string().optional().describe('Dish, restaurant, or cuisine keyword'),
      city: z.string().optional().describe('City name (defaults to user profile city)'),
      cuisine: z.string().optional().describe('Cuisine filter'),
      min_price: z.number().positive().optional().describe('Min dish price in INR'),
      max_price: z.number().positive().optional().describe('Max dish price in INR'),
      min_rating: z.number().min(1).max(5).optional().describe('Minimum restaurant rating'),
      max_eta_mins: z.number().positive().optional().describe('Maximum delivery ETA in minutes'),
      spicy: z.boolean().optional().describe('Only include spicy dishes (spice_level >= 3)'),
      open_only: z.boolean().optional().describe('Only return open restaurants (default true)'),
    },
    (args) =>
      runTool(() =>
        searchRestaurants(user, {
          ...(args as Parameters<typeof searchRestaurants>[1]),
          open_only: (args.open_only as boolean | undefined) ?? true,
        }),
      ),
  );

  register(
    'get_menu',
    'Get full menu for a restaurant by restaurant_id (e.g. R001), annotated with profile compatibility.',
    {
      restaurant_id: z.string().min(1).describe('Restaurant ID, e.g. R001'),
    },
    (args) => runTool(() => getRestaurantMenu(user, String(args.restaurant_id))),
  );

  register(
    'add_to_cart',
    'Add a dish to the user cart. Enforces diet, allergen, and restaurant-open guardrails in code.',
    {
      dish_id: z.string().min(1).describe('Dish ID, e.g. D0001'),
      quantity: z.number().int().min(1).max(50).optional().describe('Quantity to add (default 1)'),
    },
    (args) =>
      runTool(() =>
        addToCart(user, String(args.dish_id), Number(args.quantity ?? 1)),
      ),
  );

  register(
    'update_cart_item',
    'Set exact quantity for a dish in the cart (pass quantity=0 to remove it).',
    {
      dish_id: z.string().min(1).describe('Dish ID, e.g. D0001'),
      quantity: z.number().int().min(0).max(50).describe('New quantity (0 removes item)'),
    },
    (args) =>
      runTool(() =>
        updateCartItem(user, String(args.dish_id), Number(args.quantity)),
      ),
  );

  register(
    'view_cart',
    'View current cart items, subtotal, total, ETA, and whether high-value confirmation (> ₹2,000) is required.',
    {},
    () => runTool(() => viewCart(user)),
  );

  register(
    'preview_order',
    'Preview the current cart and generate a short-lived confirmation_id required by place_order.',
    {},
    () => runTool(() => previewOrder(user)),
  );

  register(
    'place_order',
    'Place an order using a valid, unexpired confirmation_id from preview_order.',
    {
      confirmation_id: z.string().min(1).describe('Confirmation ID returned by preview_order'),
      high_value_confirmed: z
        .boolean()
        .optional()
        .describe('Must be true when order total exceeds ₹2,000'),
    },
    (args) =>
      runTool(() =>
        placeOrder(
          user,
          String(args.confirmation_id),
          Boolean(args.high_value_confirmed ?? false),
          { source: 'MCP' },
        ),
      ),
  );

  register(
    'track_order',
    'Track current order status (PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY, DELIVERED, CANCELLED) and timeline.',
    {
      order_id: z.string().min(1).describe('Order ID'),
    },
    (args) => runTool(() => trackOrder(user, String(args.order_id))),
  );

  register(
    'cancel_order',
    'Cancel an order if it has not yet gone out for delivery.',
    {
      order_id: z.string().min(1).describe('Order ID'),
    },
    (args) => runTool(() => cancelOrder(user, String(args.order_id))),
  );

  return server;
}

export async function handleMcpPost(req: AuthedRequest, res: Response) {
  // Some clients (e.g. ChatGPT connectors, simple HTTP clients) omit text/event-stream in Accept.
  // Ensure StreamableHTTPServerTransport does not reject them with 406 Not Acceptable.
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

  await server.connect(transport);
  await transport.handleRequest(req as Request, res, req.body);
}
