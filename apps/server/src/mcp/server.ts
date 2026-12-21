import type { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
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
  viewCart,
} from '../services/commerce';

async function runTool(fn: () => Promise<unknown>) {
  try {
    const result = await fn();
    return {
      content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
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

  server.tool(
    'search_restaurants',
    'Search restaurants and matching safe dishes filtered by city, cuisine, price, rating, spice level, and delivery ETA.',
    {
      query: z.string().optional().describe('Dish, restaurant, or cuisine keyword'),
      city: z.string().optional().describe('City name (defaults to user profile city)'),
      cuisine: z.string().optional().describe('Cuisine filter'),
      max_price: z.number().positive().optional().describe('Max dish price in INR'),
      min_rating: z.number().min(1).max(5).optional().describe('Minimum restaurant rating'),
      max_eta_mins: z.number().positive().optional().describe('Maximum delivery ETA in minutes'),
      spicy: z.boolean().optional().describe('Only include spicy dishes (spice_level >= 3)'),
      open_only: z.boolean().optional().default(true).describe('Only return open restaurants'),
    },
    async (args) => runTool(() => searchRestaurants(user, args)),
  );

  server.tool(
    'get_menu',
    'Get full menu for a restaurant by restaurant_id (e.g. R001), annotated with profile compatibility.',
    {
      restaurant_id: z.string().min(1).describe('Restaurant ID, e.g. R001'),
    },
    async ({ restaurant_id }) => runTool(() => getRestaurantMenu(user, restaurant_id)),
  );

  server.tool(
    'add_to_cart',
    'Add a dish to the user cart. Enforces diet, allergen, and restaurant-open guardrails in code.',
    {
      dish_id: z.string().min(1).describe('Dish ID, e.g. D0001'),
      quantity: z.number().int().min(1).max(50).default(1).describe('Quantity to add'),
    },
    async ({ dish_id, quantity }) => runTool(() => addToCart(user, dish_id, quantity)),
  );

  server.tool(
    'view_cart',
    'View current cart items, subtotal, total, ETA, and whether high-value confirmation (> ₹2,000) is required.',
    {},
    async () => runTool(() => viewCart(user)),
  );

  server.tool(
    'preview_order',
    'Preview the current cart and generate a short-lived confirmation_id required by place_order.',
    {},
    async () => runTool(() => previewOrder(user)),
  );

  server.tool(
    'place_order',
    'Place an order using a valid, unexpired confirmation_id from preview_order.',
    {
      confirmation_id: z.string().min(1).describe('Confirmation ID returned by preview_order'),
      high_value_confirmed: z
        .boolean()
        .optional()
        .default(false)
        .describe('Must be true when order total exceeds ₹2,000'),
    },
    async ({ confirmation_id, high_value_confirmed }) =>
      runTool(() => placeOrder(user, confirmation_id, high_value_confirmed)),
  );

  server.tool(
    'track_order',
    'Track current order status (PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY, DELIVERED, CANCELLED) and timeline.',
    {
      order_id: z.string().min(1).describe('Order ID'),
    },
    async ({ order_id }) => runTool(() => trackOrder(user, order_id)),
  );

  server.tool(
    'cancel_order',
    'Cancel an order if it has not yet gone out for delivery.',
    {
      order_id: z.string().min(1).describe('Order ID'),
    },
    async ({ order_id }) => runTool(() => cancelOrder(user, order_id)),
  );

  return server;
}

export async function handleMcpPost(req: AuthedRequest, res: Response) {
  const user = req.user!;
  const server = createUserMcpServer(user);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  res.on('close', () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });

  await server.connect(transport);
  await transport.handleRequest(req as Request, res, req.body);
}
