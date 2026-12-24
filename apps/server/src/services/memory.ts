import { sanitizeUntrustedText } from '@twiggy/shared';
import { prisma } from '../db';

interface OrderedItem {
  name: string;
  quantity: number;
}

export async function buildUserPreferenceSummary(userId: string): Promise<string> {
  const pastOrders = await prisma.order.findMany({
    where: { userId, status: { not: 'CANCELLED' } },
    include: { restaurant: true },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  if (pastOrders.length === 0) {
    return 'No past orders yet.';
  }

  const restaurantCounts = new Map<string, number>();
  const dishCounts = new Map<string, number>();

  for (const order of pastOrders) {
    const restName = sanitizeUntrustedText(order.restaurant.name);
    restaurantCounts.set(
      restName,
      (restaurantCounts.get(restName) ?? 0) + 1,
    );
    try {
      const items = JSON.parse(order.itemsJson) as OrderedItem[];
      for (const item of items) {
        const itemName = sanitizeUntrustedText(item.name);
        dishCounts.set(itemName, (dishCounts.get(itemName) ?? 0) + item.quantity);
      }
    } catch {
      // ignore malformed json
    }
  }

  const topRestaurants = [...restaurantCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => `${name} (${count}x)`);

  const topDishes = [...dishCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => `${name} (${count}x)`);

  return `Past orders (${pastOrders.length}): Favorite restaurants: ${topRestaurants.join(', ')}. Usual dishes: ${topDishes.join(', ')}.`;
}
