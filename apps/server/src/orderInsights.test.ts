import { beforeEach, describe, expect, it, vi } from 'vitest';

const findMany = vi.hoisted(() => vi.fn());
vi.mock('./db', () => ({ prisma: { order: { findMany } } }));
import { getOrderInsights } from './services/orderInsights';

describe('order insights', () => {
  beforeEach(() => findMany.mockReset());

  it('aggregates all matching orders and excludes cancellations from value and favorites', async () => {
    findMany.mockResolvedValue([
      { id: '1', status: 'DELIVERED', totalAmount: 200, restaurantId: 'r', restaurant: { name: 'Cafe' },
        createdAt: new Date('2026-01-01T20:00:00Z'), itemsJson: JSON.stringify([{ name: 'Dosa', quantity: 2 }]) },
      { id: '2', status: 'CANCELLED', totalAmount: 500, restaurantId: 'r', restaurant: { name: 'Cafe' },
        createdAt: new Date('2026-01-02T01:00:00Z'), itemsJson: JSON.stringify([{ name: 'Idli', quantity: 1 }]) },
    ]);
    const result = await getOrderInsights('user', { from: '2026-01-01T00:00:00Z', to: '2026-02-01T00:00:00Z', limit: 1 });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'user', createdAt: { gte: new Date('2026-01-01T00:00:00Z'), lt: new Date('2026-02-01T00:00:00Z') } },
    }));
    expect(result.orderCount).toBe(2);
    expect(result.orderValue).toBe(200);
    expect(result.deliveredValue).toBe(200);
    expect(result.daily['2026-01-02'].orderValue).toBe(200);
    expect(result.favoriteDishes).toEqual([{ name: 'Dosa', quantity: 2, orders: 1 }]);
    expect(result.recentOrdersTruncated).toBe(true);
  });

  it('rejects invalid date ranges', async () => {
    await expect(getOrderInsights('user', { from: 'bad' })).rejects.toThrow();
    await expect(getOrderInsights('user', { from: '2026-02-01', to: '2026-01-01' })).rejects.toThrow();
    expect(findMany).not.toHaveBeenCalled();
  });
});
