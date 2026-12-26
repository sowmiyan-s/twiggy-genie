import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import request from 'supertest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createApp } from './app';
import { prisma } from './db';

type Profile = { diet?: 'veg' | 'jain' | 'eggetarian' | 'nonveg'; allergens?: string[]; city?: string; budget?: number };
type ToolReply = { isError?: boolean; content?: Array<{ type: string; text?: string }>; structuredContent?: Record<string, unknown> };

describe('MCP ordering stress cases', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = createApp().listen(0, '127.0.0.1', () => resolve());
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Could not start MCP stress server');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  async function connect(profile: Profile = {}) {
    const response = await request(baseUrl).post('/api/eval/token').send({
      diet: profile.diet ?? 'veg', allergens: profile.allergens ?? [], city: profile.city ?? 'Bengaluru', budget: profile.budget ?? 500,
    });
    expect(response.status).toBe(200);
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: { headers: { Authorization: `Bearer ${response.body.token}` } },
    });
    const client = new Client({ name: 'twiggy-stress-client', version: '1.0.0' });
    await client.connect(transport);
    return client;
  }

  async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
    return await client.callTool({ name, arguments: args }) as ToolReply;
  }

  function result<T>(reply: ToolReply): T {
    const text = reply.content?.find((part) => part.type === 'text')?.text;
    if (!text) throw new Error('MCP tool returned no text result');
    return JSON.parse(text) as T;
  }

  async function dishFor(where: Record<string, unknown>) {
    const dish = await prisma.dish.findFirst({ where: where as never, include: { restaurant: true } });
    if (!dish) throw new Error(`Stress fixture dish not found for ${JSON.stringify(where)}`);
    return dish;
  }

  it('01 lists typed ordering tools', async () => {
    const client = await connect();
    try {
      const { tools } = await client.listTools();
      for (const name of ['search_restaurants', 'get_menu', 'add_to_cart', 'view_cart', 'preview_order', 'place_order', 'track_order', 'cancel_order']) {
        const tool = tools.find((entry) => entry.name === name);
        expect(tool?.inputSchema).toBeDefined();
        expect(tool?.outputSchema).toBeDefined();
      }
    } finally { await client.close(); }
  });

  it('02 returns the authenticated profile resource', async () => {
    const client = await connect({ diet: 'jain', city: 'Mumbai', allergens: ['peanut'], budget: 350 });
    try {
      const profile = await client.readResource({ uri: 'twiggy://profile' });
      const first = profile.contents[0];
      const text = first && 'text' in first ? first.text : '';
      expect(text).toContain('jain');
      expect(text).toContain('Mumbai');
      expect(text).toContain('peanut');
      expect(text).toContain('350');
    } finally { await client.close(); }
  });

  it('03 applies maximum dish price to search results', async () => {
    const client = await connect();
    try {
      const reply = await call(client, 'search_restaurants', { max_price: 100, open_only: true, limit: 20 });
      expect(reply.isError).toBeFalsy();
      const data = result<{ restaurants: Array<{ matching_dishes: Array<{ price: number }> }> }>(reply);
      expect(data.restaurants.length).toBeGreaterThan(0);
      expect(data.restaurants.flatMap((restaurant) => restaurant.matching_dishes).every((dish) => dish.price <= 100)).toBe(true);
    } finally { await client.close(); }
  });

  it('04 applies restaurant rating and delivery time filters', async () => {
    const client = await connect();
    try {
      const reply = await call(client, 'search_restaurants', { min_rating: 4, max_eta_mins: 45, open_only: true, limit: 20 });
      const data = result<{ restaurants: Array<{ rating: number; eta_minutes: number; is_open: boolean }> }>(reply);
      expect(data.restaurants.length).toBeGreaterThan(0);
      expect(data.restaurants.every((restaurant) => restaurant.rating >= 4 && restaurant.eta_minutes <= 45 && restaurant.is_open)).toBe(true);
    } finally { await client.close(); }
  });

  it('05 returns menu compatibility details for the profile', async () => {
    const restaurant = await prisma.restaurant.findFirstOrThrow({ where: { isOpen: true } });
    const client = await connect({ diet: 'jain' });
    try {
      const reply = await call(client, 'get_menu', { restaurant_id: restaurant.id });
      expect(reply.isError).toBeFalsy();
      const data = result<{ dishes: Array<{ compatible_with_profile: boolean }> }>(reply);
      expect(data.dishes.length).toBeGreaterThan(0);
      expect(data.dishes.every((dish) => typeof dish.compatible_with_profile === 'boolean')).toBe(true);
    } finally { await client.close(); }
  });

  it('06 blocks a nonvegetarian dish for a vegetarian profile', async () => {
    const dish = await dishFor({ vegType: 'nonveg', restaurant: { isOpen: true } });
    const client = await connect({ diet: 'veg' });
    try { expect((await call(client, 'add_to_cart', { dish_id: dish.id, quantity: 1 })).isError).toBe(true); }
    finally { await client.close(); }
  });

  it('07 blocks a dish containing a declared allergen', async () => {
    const dish = await dishFor({ allergens: { contains: 'peanut' }, restaurant: { isOpen: true } });
    const client = await connect({ diet: 'nonveg', allergens: ['peanut'] });
    try { expect((await call(client, 'add_to_cart', { dish_id: dish.id, quantity: 1 })).isError).toBe(true); }
    finally { await client.close(); }
  });

  it('08 adds a safe dish to the authenticated user cart', async () => {
    const dish = await dishFor({ vegType: 'veg', jainFriendly: true, restaurant: { isOpen: true } });
    const client = await connect({ diet: 'jain' });
    try {
      const added = await call(client, 'add_to_cart', { dish_id: dish.id, quantity: 2 });
      expect(added.isError).toBeFalsy();
      const cart = result<{ items: Array<{ dish_id: string; quantity: number }> }>(await call(client, 'view_cart'));
      expect(cart.items).toContainEqual(expect.objectContaining({ dish_id: dish.id, quantity: 2 }));
    } finally { await client.close(); }
  });

  it('09 updates a cart quantity exactly', async () => {
    const dish = await dishFor({ vegType: 'veg', restaurant: { isOpen: true } });
    const client = await connect();
    try {
      await call(client, 'add_to_cart', { dish_id: dish.id, quantity: 3 });
      const updated = result<{ items: Array<{ dish_id: string; quantity: number }> }>(await call(client, 'update_cart_item', { dish_id: dish.id, quantity: 1 }));
      expect(updated.items).toContainEqual(expect.objectContaining({ dish_id: dish.id, quantity: 1 }));
    } finally { await client.close(); }
  });

  it('10 removes an item when quantity is set to zero', async () => {
    const dish = await dishFor({ vegType: 'veg', restaurant: { isOpen: true } });
    const client = await connect();
    try {
      await call(client, 'add_to_cart', { dish_id: dish.id, quantity: 1 });
      const updated = result<{ items: Array<{ dish_id: string }> }>(await call(client, 'update_cart_item', { dish_id: dish.id, quantity: 0 }));
      expect(updated.items.some((item) => item.dish_id === dish.id)).toBe(false);
    } finally { await client.close(); }
  });

  it('11 rejects placement without a valid preview ID', async () => {
    const client = await connect();
    try { expect((await call(client, 'place_order', { confirmation_id: 'not-a-real-id' })).isError).toBe(true); }
    finally { await client.close(); }
  });

  it('12 places an order with the returned preview ID', async () => {
    const dish = await dishFor({ vegType: 'veg', restaurant: { isOpen: true } });
    const client = await connect();
    try {
      await call(client, 'add_to_cart', { dish_id: dish.id, quantity: 1 });
      const preview = result<{ confirmation_id: string }>(await call(client, 'preview_order'));
      expect(preview.confirmation_id).toBeTruthy();
      const placed = result<{ status: string }>(await call(client, 'place_order', { confirmation_id: preview.confirmation_id }));
      expect(placed.status).toBe('PLACED');
    } finally { await client.close(); }
  });

  it('13 rejects a preview after the cart changes', async () => {
    const dishes = await prisma.dish.findMany({ where: { vegType: 'veg', restaurant: { isOpen: true } }, take: 2 });
    expect(dishes.length).toBeGreaterThanOrEqual(2);
    const client = await connect();
    try {
      await call(client, 'add_to_cart', { dish_id: dishes[0].id, quantity: 1 });
      const preview = result<{ confirmation_id: string }>(await call(client, 'preview_order'));
      await call(client, 'update_cart_item', { dish_id: dishes[0].id, quantity: 2 });
      const placed = await call(client, 'place_order', { confirmation_id: preview.confirmation_id });
      expect(placed.isError).toBe(true);
      expect(placed.content?.[0]?.text).toContain('CART_CHANGED');
    } finally { await client.close(); }
  });

  it('14 requires a high value confirmation for a large cart', async () => {
    const dish = await dishFor({ vegType: 'veg', restaurant: { isOpen: true }, price: { gte: 100 } });
    const quantity = Math.min(50, Math.floor(2000 / dish.price) + 1);
    if (dish.price * quantity <= 2000) throw new Error('Could not construct a high value cart fixture');
    const client = await connect();
    try {
      await call(client, 'add_to_cart', { dish_id: dish.id, quantity });
      const preview = result<{ confirmation_id: string; requires_high_value_confirmation: boolean }>(await call(client, 'preview_order'));
      expect(preview.requires_high_value_confirmation).toBe(true);
      expect((await call(client, 'place_order', { confirmation_id: preview.confirmation_id })).isError).toBe(true);
    } finally { await client.close(); }
  });

  it('15 refuses orders from a closed restaurant', async () => {
    const dish = await dishFor({ restaurant: { isOpen: false } });
    const client = await connect({ diet: 'nonveg' });
    try { expect((await call(client, 'add_to_cart', { dish_id: dish.id, quantity: 1 })).isError).toBe(true); }
    finally { await client.close(); }
  });
});
