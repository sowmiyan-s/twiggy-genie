import type { CoreMessage } from 'ai';
import type { AuthUser } from '../services/auth';
import { addToCart, CommerceError, previewOrder, searchRestaurants, viewCart } from '../services/commerce';
import { prisma } from '../db';
import type { ToolCallTrace } from './genie';

function latestRequest(messages: CoreMessage[]): string {
  const message = [...messages].reverse().find((m) => m.role === 'user');
  return typeof message?.content === 'string' ? message.content : '';
}

export function requestedBudget(messages: CoreMessage[]): number | null {
  const request = latestRequest(messages);
  const matches = request.matchAll(/(?:under|below|within|up to|less than|budget(?: of)?)\s*(?:₹|rs\.?|inr)?\s*([\d,]+)/gi);
  for (const match of matches) {
    const tail = request.slice((match.index ?? 0) + match[0].length);
    if (/^\s*(?:minutes?|mins?|hours?|hrs?)\b/i.test(tail)) continue;
    const value = Number(match[1].replace(/,/g, ''));
    if (Number.isFinite(value) && value > 0) return value;
  }
  return null;
}

export async function checkAddBudget(user: AuthUser, messages: CoreMessage[], dishId: string, quantity: number) {
  const budget = requestedBudget(messages);
  if (budget === null) return;
  const [dish, cart] = await Promise.all([prisma.dish.findUnique({ where: { id: dishId } }), viewCart(user)]);
  if (!dish) return;
  const current = cart.restaurant?.id === dish.restaurantId ? cart.total : 0;
  if (current + dish.price * quantity > budget) {
    throw new CommerceError('BUDGET_EXCEEDED', `This would exceed the requested budget of ₹${budget}.`);
  }
}

export async function checkUpdateBudget(user: AuthUser, messages: CoreMessage[], dishId: string, quantity: number) {
  const budget = requestedBudget(messages);
  if (budget === null) return;
  const cart = await viewCart(user);
  const item = cart.items.find((entry) => entry.dish_id === dishId);
  if (!item) return;
  const total = cart.total - item.line_total + item.unit_price * quantity;
  if (total > budget && total > cart.total) {
    throw new CommerceError('BUDGET_EXCEEDED', `This would exceed the requested budget of ₹${budget}.`);
  }
}

export async function finishOrderPreview(
  user: AuthUser, messages: CoreMessage[], traces: ToolCallTrace[], onTrace?: (trace: ToolCallTrace) => void,
): Promise<string> {
  const request = latestRequest(messages);
  const placedInTurn = traces.some((t) => t.name === 'place_order' && !t.isError);
  const cartChangedInTurn = traces.some(
    (t) => ['add_to_cart', 'update_cart_item'].includes(t.name) && !t.isError,
  );
  if (placedInTurn) return '';
  // Always prepare a preview whenever the cart was modified in this turn, even if phrasing was indirect.
  if (
    !cartChangedInTurn &&
    !/(?:^|[.!?]\s*|\b(?:please|can you|could you)\s+)(?:order|deliver|buy|get me|give me|i want|i'd like)\b/i.test(request)
  ) {
    return '';
  }
  let prefix = '';
  if (!traces.some((t) => ['add_to_cart', 'update_cart_item'].includes(t.name))) {
    const search = [...traces].reverse().find((t) => t.name === 'search_restaurants' && !t.isError);
    const restaurants = (search?.result as { restaurants?: Array<{ matching_dishes?: Array<{
      id: string; name: string; price: number; spice_level: number; eta_minutes: number;
    }> }> } | undefined)?.restaurants;
    const specific = /\d|spicy|mild|light|lunch|dinner|veg|jain|dosa|biryani|paneer|rice|chicken|₹/i.test(request);
    const quantityMatch = request.match(/\b(?:order|buy)\s+(\d+)\b/i);
    const quantity = quantityMatch ? Number(quantityMatch[1]) : 1;
    const budget = requestedBudget(messages);
    const eta = request.match(/\b(?:in|within|under)\s+(\d+)\s*(?:minutes?|mins?)\b/i);
    const named = ['paneer', 'biryani', 'dosa', 'rice', 'chicken', 'pizza', 'thali']
      .filter((word) => request.toLowerCase().includes(word));
    const cart = await viewCart(user);
    const matchesRequest = (d: { name: string; price: number; spice_level: number; eta_minutes: number }) =>
          (budget === null || d.price * quantity <= budget) &&
          named.every((word) => d.name.toLowerCase().includes(word)) &&
          (!/\bspicy\b/i.test(request) || d.spice_level >= 3) &&
          (!eta || d.eta_minutes <= Number(eta[1]));
    let dish = specific && !cart.items.length && quantity >= 1 && quantity <= 50
      ? restaurants?.flatMap((r) => r.matching_dishes ?? []).find(matchesRequest)
      : undefined;
    if (!dish && specific && !cart.items.length && quantity >= 1 && quantity <= 50) {
      const start = Date.now();
      const query = named.length ? named.join(' ') : undefined;
      const result = await searchRestaurants(user, {
        query, open_only: true, limit: 20, spicy: /\bspicy\b/i.test(request),
        ...(budget !== null ? { max_price: Math.floor(budget / quantity) } : {}),
        ...(eta ? { max_eta_mins: Number(eta[1]) } : {}),
      });
      const trace: ToolCallTrace = { name: 'search_restaurants', args: { query: named.join(' ') }, result, isError: false, durationMs: Date.now() - start };
      traces.push(trace);
      onTrace?.(trace);
      dish = result.restaurants.flatMap((r) => r.matching_dishes).find(matchesRequest);
    }
    if (!dish) return named.length && !cart.items.length
      ? `\nI couldn't find a matching open restaurant in ${user.city}. Would you like a different dish?`
      : '';
    const start = Date.now();
    try {
      await checkAddBudget(user, messages, dish.id, quantity);
      const result = await addToCart(user, dish.id, quantity);
      const trace: ToolCallTrace = { name: 'add_to_cart', args: { dish_id: dish.id, quantity }, result, isError: false, durationMs: Date.now() - start };
      traces.push(trace);
      onTrace?.(trace);
      prefix = ` Added ${quantity} × ${dish.name} to your cart.`;
    } catch (err) {
      return ` Could not add the matching dish: ${err instanceof Error ? err.message : 'please try again'}.`;
    }
  } else if (!traces.some((t) => ['add_to_cart', 'update_cart_item'].includes(t.name) && !t.isError)) return '';
  const lastChange = traces.map((t) => ['add_to_cart', 'update_cart_item'].includes(t.name) && !t.isError).lastIndexOf(true);
  const latestPreview = traces.map((t) => t.name === 'preview_order' && !t.isError).lastIndexOf(true);
  let preview = (latestPreview > lastChange ? traces[latestPreview].result : undefined) as
    Awaited<ReturnType<typeof previewOrder>> | undefined;
  if (!preview) {
    const start = Date.now();
    try {
      const cart = await viewCart(user);
      const budget = requestedBudget(messages);
      if (budget !== null && cart.total > budget) return ' The cart exceeds your requested budget. Please adjust it before reviewing.';
      preview = await previewOrder(user);
      const trace: ToolCallTrace = { name: 'preview_order', args: {}, result: preview, isError: false, durationMs: Date.now() - start };
      traces.push(trace);
      onTrace?.(trace);
    } catch (err) {
      return ` Could not prepare a review: ${err instanceof Error ? err.message : 'please try again'}.`;
    }
  }
  return prefix + (preview.requires_high_value_confirmation
    ? `\nPlease explicitly confirm the high-value order total of ₹${preview.total} before I place it. Do you confirm?`
    : `\nYour order preview totals ₹${preview.total}. Do you confirm this order?`);
}
