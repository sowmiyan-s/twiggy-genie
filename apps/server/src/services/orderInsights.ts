import { prisma } from '../db';

interface OrderItem {
  dish_id?: string;
  name: string;
  quantity: number;
}

export async function getOrderInsights(userId: string, options: {
  from?: string; to?: string; limit?: number;
} = {}) {
  const from = options.from ? new Date(options.from) : undefined;
  const to = options.to ? new Date(options.to) : undefined;
  if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime())) ||
    (from && to && from >= to)) throw new Error('Provide a valid date range with the end after the start.');
  const orders = await prisma.order.findMany({
    where: { userId, ...(from || to ? { createdAt: { gte: from, lt: to } } : {}) },
    include: { restaurant: true },
    orderBy: { createdAt: 'desc' },
  });
  const statuses: Record<string, number> = {};
  const daily: Record<string, { orders: number; orderValue: number }> = {};
  const restaurants = new Map<string, { name: string; orders: number }>();
  const dishes = new Map<string, { name: string; quantity: number; orders: number }>();
  let orderValue = 0;
  let deliveredValue = 0;
  for (const order of orders) {
    statuses[order.status] = (statuses[order.status] ?? 0) + 1;
    if (order.status === 'CANCELLED') continue;
    orderValue += order.totalAmount;
    if (order.status === 'DELIVERED') deliveredValue += order.totalAmount;
    const day = new Date(order.createdAt.getTime() + 330 * 60_000).toISOString().slice(0, 10);
    daily[day] ??= { orders: 0, orderValue: 0 };
    daily[day].orders++;
    daily[day].orderValue += order.totalAmount;
    const restaurant = restaurants.get(order.restaurantId) ?? { name: order.restaurant.name, orders: 0 };
    restaurant.orders++;
    restaurants.set(order.restaurantId, restaurant);
    let items: OrderItem[] = [];
    try { items = JSON.parse(order.itemsJson) as OrderItem[]; } catch { /* Skip malformed items. */ }
    const seen = new Set<string>();
    for (const item of Array.isArray(items) ? items : []) {
      if (!item.name || !Number.isFinite(item.quantity)) continue;
      const key = item.name.toLowerCase().trim();
      const dish = dishes.get(key) ?? { name: item.name, quantity: 0, orders: 0 };
      dish.quantity += item.quantity;
      if (!seen.has(key)) dish.orders++;
      seen.add(key);
      dishes.set(key, dish);
    }
  }
  const limit = Math.max(1, Math.min(50, Math.floor(options.limit ?? 50)));
  return {
    range: { from: from?.toISOString() ?? null, toExclusive: to?.toISOString() ?? null, timezone: 'Asia/Kolkata' },
    orderCount: orders.length, statuses, orderValue, deliveredValue, currency: 'INR',
    valueBasis: 'Order totals excluding cancelled orders. Payment records are not available.',
    daily,
    favoriteDishes: [...dishes.values()].sort((a, b) => b.quantity - a.quantity || b.orders - a.orders).slice(0, limit),
    favoriteRestaurants: [...restaurants.values()].sort((a, b) => b.orders - a.orders).slice(0, limit),
    recentOrders: orders.slice(0, limit).map((o) => ({
      id: o.id, restaurant: o.restaurant.name, status: o.status, total: o.totalAmount,
      createdAt: o.createdAt.toISOString(),
      items: (() => { try { return JSON.parse(o.itemsJson) as OrderItem[]; } catch { return []; } })(),
    })),
    recentOrdersTruncated: orders.length > limit,
  };
}
