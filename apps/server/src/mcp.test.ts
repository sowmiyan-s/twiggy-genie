import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Server } from 'node:http';
import request from 'supertest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createApp } from './app';
import { prisma } from './db';

describe('Twiggy Remote Streamable HTTP MCP Server (/mcp)', () => {
  let server: Server;
  let baseUrl: string;
  let token: string;

  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const tokenRes = await request(app).post('/api/eval/token').send({
      diet: 'veg',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 500,
    });
    token = tokenRes.body.token;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests to /mcp with 401', async () => {
    const res = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    expect(res.status).toBe(401);
  });

  it('lists all 8 required tools and executes full ordering lifecycle over Streamable HTTP', async () => {
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });
    const client = new Client({ name: 'mcp-test-client', version: '1.0.0' });
    await client.connect(transport);

    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'search_restaurants',
        'get_menu',
        'add_to_cart',
        'view_cart',
        'preview_order',
        'place_order',
        'track_order',
        'cancel_order',
      ]),
    );
    for (const tool of tools) {
      expect(tool.inputSchema).toBeDefined();
      expect(tool.outputSchema).toBeDefined();
    }

    // 1. get_menu on R001
    const menuRes = await client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R001' } });
    expect(menuRes.isError).toBeFalsy();
    expect(menuRes.structuredContent).toBeDefined();

    // 2. add_to_cart with nonveg dish D0002 -> blocked by diet guardrail
    const badAdd = await client.callTool({
      name: 'add_to_cart',
      arguments: { dish_id: 'D0002', quantity: 1 },
    });
    expect(badAdd.isError).toBe(true);

    // 3. add_to_cart with veg dish D0001 -> succeeds
    const goodAdd = await client.callTool({
      name: 'add_to_cart',
      arguments: { dish_id: 'D0001', quantity: 2 },
    });
    expect(goodAdd.isError).toBeFalsy();

    // 3b. update_cart_item reduces quantity to 1
    const updatedCart = await client.callTool({
      name: 'update_cart_item',
      arguments: { dish_id: 'D0001', quantity: 1 },
    });
    expect(updatedCart.isError).toBeFalsy();
    const cartData = JSON.parse((updatedCart.content as Array<{ type: string; text: string }>)[0].text);
    expect(cartData.items[0].quantity).toBe(1);

    // 4. place_order without confirmation_id -> fails
    const badPlace = await client.callTool({
      name: 'place_order',
      arguments: { confirmation_id: 'invalid-id' },
    });
    expect(badPlace.isError).toBe(true);

    // 5. preview_order -> returns confirmation_id
    const preview = await client.callTool({ name: 'preview_order', arguments: {} });
    expect(preview.isError).toBeFalsy();
    expect(preview.structuredContent).toBeDefined();
    const previewText = (preview.content as Array<{ type: string; text: string }>)[0].text;
    const previewData = JSON.parse(previewText);
    expect(previewData.confirmation_id).toBeTruthy();

    // 6. place_order with confirmation_id -> succeeds
    const placed = await client.callTool({
      name: 'place_order',
      arguments: { confirmation_id: previewData.confirmation_id },
    });
    expect(placed.isError).toBeFalsy();
    const orderData = JSON.parse((placed.content as Array<{ type: string; text: string }>)[0].text);
    expect(orderData.status).toBe('PLACED');

    // 7. track_order & cancel_order
    const tracked = await client.callTool({
      name: 'track_order',
      arguments: { order_id: orderData.id },
    });
    expect(tracked.isError).toBeFalsy();

    const cancelled = await client.callTool({
      name: 'cancel_order',
      arguments: { order_id: orderData.id },
    });
    expect(cancelled.isError).toBeFalsy();

    await client.close();
  });
});
