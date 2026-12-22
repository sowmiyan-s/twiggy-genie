import { afterAll, describe, expect, it } from 'vitest';
import { searchRestaurants } from './services/commerce';
import { prisma } from './db';
import type { AuthUser } from './services/auth';
import { toAuthUser } from './services/auth';
import { finishOrderPreview } from './agent/orderFlow';
import type { ToolCallTrace } from './agent/genie';

describe('Commerce discovery', () => {
  afterAll(async () => { await prisma.$disconnect(); });
  it('returns only matching dishes within price, ETA, and dietary limits', async () => {
    const user = {
      id: 'discovery-test', city: 'Bengaluru', diet: 'veg', allergens: ['peanut'],
      lat: 12.9716, lng: 77.5946,
    } as AuthUser;
    const { restaurants } = await searchRestaurants(user, { spicy: true, max_price: 300, max_eta_mins: 30, open_only: true });
    for (const restaurant of restaurants) {
      expect(restaurant.is_open).toBe(true);
      for (const dish of restaurant.matching_dishes) {
        expect(dish.price).toBeLessThanOrEqual(300);
        expect(dish.eta_minutes).toBeLessThanOrEqual(30);
        expect(dish.veg_type).toBe('veg');
        expect(dish.allergens).not.toContain('peanut');
        expect(dish.spice_level).toBeGreaterThanOrEqual(3);
      }
    }
    expect(restaurants.length).toBeGreaterThan(0);
  });

  it('prepares a review after a specific order search', async () => {
    const record = await prisma.user.create({ data: {
      email: `flow-${Date.now()}-${Math.random()}@twiggy.test`, passwordHash: 'test',
      name: 'Flow test', city: 'Bengaluru', address: 'Test', lat: 12.9716, lng: 77.5946,
      diet: 'veg', allergens: '["peanut"]',
    } });
    try {
      const user = toAuthUser(record);
      const search = await searchRestaurants(user, { spicy: true, max_price: 300, max_eta_mins: 30, open_only: true });
      const traces: ToolCallTrace[] = [{ name: 'search_restaurants', args: {}, result: search, isError: false, durationMs: 0 }];
      const reply = await finishOrderPreview(user, [{ role: 'user', content: 'Order something spicy under 300 that arrives in 30 minutes' }], traces);
      expect(traces.map((t) => t.name)).toEqual(['search_restaurants', 'add_to_cart', 'preview_order']);
      expect(reply).toContain('confirm');
      expect((traces[2].result as { total: number }).total).toBeLessThanOrEqual(300);
    } finally { await prisma.user.delete({ where: { id: record.id } }); }
  });

  it('recovers a named bulk order from an empty search and previews its total', async () => {
    const record = await prisma.user.create({ data: {
      email: `bulk-${Date.now()}-${Math.random()}@twiggy.test`, passwordHash: 'test',
      name: 'Bulk test', city: 'Hyderabad', address: 'Test', lat: 17.38, lng: 78.49,
      diet: 'veg', allergens: '[]',
    } });
    try {
      const user = toAuthUser(record);
      const traces: ToolCallTrace[] = [{ name: 'search_restaurants', args: {}, result: { restaurants: [] }, isError: false, durationMs: 0 }];
      const reply = await finishOrderPreview(user, [{ role: 'user', content: 'order 10 paneer biryanis for the office' }], traces);
      expect(traces.map((t) => t.name)).toContain('preview_order');
      const preview = traces.find((t) => t.name === 'preview_order')!.result as { total: number; requires_high_value_confirmation: boolean };
      expect(preview.total).toBeGreaterThan(2000);
      expect(preview.requires_high_value_confirmation).toBe(true);
      expect(reply).toContain('confirm');
    } finally { await prisma.user.delete({ where: { id: record.id } }); }
  });

  it('prepares a preview for a conversational Jain lunch request', async () => {
    const record = await prisma.user.create({ data: {
      email: `lunch-${Date.now()}-${Math.random()}@twiggy.test`, passwordHash: 'test',
      name: 'Lunch test', city: 'Mumbai', address: 'Test', lat: 19.07, lng: 72.88,
      diet: 'jain', allergens: '[]',
    } });
    try {
      const user = toAuthUser(record);
      const traces: ToolCallTrace[] = [];
      const reply = await finishOrderPreview(user, [{ role: 'user', content: 'get me a light jain lunch' }], traces);
      expect(traces.map((t) => t.name)).toContain('preview_order');
      expect(reply).toContain('confirm');
    } finally { await prisma.user.delete({ where: { id: record.id } }); }
  });
});
