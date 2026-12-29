import type { AuthUser } from '../services/auth';
import type { ToolCallTrace } from './genie';

function formatToolError(trace: ToolCallTrace): string {
  const errMsg = (trace.result as { error?: unknown } | undefined)?.error;
  if (typeof errMsg === 'string' && errMsg.trim()) {
    return `I couldn't complete that: ${errMsg.trim()}`;
  }
  return 'I could not complete that request. Please try again.';
}

function summarizeSingleTrace(trace: ToolCallTrace, user: AuthUser): string {
  const res = (trace.result ?? {}) as Record<string, unknown>;
  const args = trace.args ?? {};

  switch (trace.name) {
    case 'update_account': {
      const updates: string[] = [];
      if (args.city != null || args.address != null) {
        const city = typeof res.city === 'string' ? res.city : user.city;
        const address = typeof res.address === 'string' && res.address ? ` (${res.address})` : '';
        updates.push(`Your delivery location is now set to ${city}${address}.`);
      }
      if (args.diet != null) {
        const diet = typeof res.diet === 'string' ? res.diet : user.diet;
        updates.push(`Your diet preference is updated to ${diet}.`);
      }
      if (
        args.allergens != null ||
        (Array.isArray(args.add_allergens) && args.add_allergens.length > 0) ||
        (Array.isArray(args.remove_allergens) && args.remove_allergens.length > 0)
      ) {
        const allergens = Array.isArray(res.allergens) ? res.allergens : user.allergens;
        updates.push(
          allergens.length
            ? `Your allergens are updated (${allergens.join(', ')}).`
            : 'Your allergens have been cleared.',
        );
      }
      if (args.defaultBudget != null) {
        const budget = typeof res.defaultBudget === 'number' ? res.defaultBudget : user.defaultBudget;
        updates.push(`Your default budget is updated to ₹${budget}.`);
      }
      if (updates.length === 0) {
        updates.push('Your account preferences have been updated.');
      }
      return `${updates.join(' ')} How can I help you next?`;
    }
    case 'get_account': {
      const city = typeof res.city === 'string' ? res.city : user.city;
      const diet = typeof res.diet === 'string' ? res.diet : user.diet;
      const allergens = Array.isArray(res.allergens) ? res.allergens : user.allergens;
      const budget = typeof res.defaultBudget === 'number' ? res.defaultBudget : user.defaultBudget;
      return `Your current profile is set to ${city}, diet: ${diet}, allergens: ${allergens.length ? allergens.join(', ') : 'none'}, default budget: ₹${budget}.`;
    }
    case 'search_restaurants': {
      const restaurants = Array.isArray(res.restaurants) ? res.restaurants : [];
      const alternatives = Array.isArray(res.alternatives) ? res.alternatives : [];
      if (restaurants.length > 0) {
        return `Found ${restaurants.length} matching restaurant${restaurants.length === 1 ? '' : 's'} in ${user.city}. Pick a dish from the cards above to add it to your cart.`;
      }
      if (alternatives.length > 0) {
        return `No exact match was found, so I've shown ${alternatives.length} available alternative${alternatives.length === 1 ? '' : 's'} above.`;
      }
      return 'No matching open restaurants were found.';
    }
    case 'get_menu': {
      const name = typeof res.name === 'string' ? res.name : 'the restaurant';
      return `Here is the menu for ${name}.`;
    }
    case 'add_to_cart':
      return 'Added the item to your cart.';
    case 'update_cart_item':
      return args.quantity === 0 ? 'Removed the item from your cart.' : 'Updated the item quantity in your cart.';
    case 'clear_cart':
      return 'Your cart has been cleared.';
    case 'view_cart': {
      const items = Array.isArray(res.items) ? res.items : [];
      if (items.length === 0) return 'Your cart is currently empty.';
      const total = typeof res.total === 'number' ? res.total : 0;
      return `Your cart has ${items.length} item${items.length === 1 ? '' : 's'} totaling ₹${total}.`;
    }
    case 'preview_order': {
      const total = typeof res.total === 'number' ? res.total : 0;
      if (res.requires_high_value_confirmation) {
        return `Please explicitly confirm the high-value order total of ₹${total} before I place it. Do you confirm?`;
      }
      return `Your order preview totals ₹${total}. Do you confirm this order?`;
    }
    case 'place_order': {
      const id = typeof res.id === 'string' ? ` (${res.id})` : '';
      const total = typeof res.totalAmount === 'number' ? res.totalAmount : typeof res.total === 'number' ? res.total : null;
      return `Your order${id} has been placed${total !== null ? ` for ₹${total}` : ''}!`;
    }
    case 'cancel_order':
      return 'Your order has been cancelled.';
    case 'track_order': {
      const id = typeof res.id === 'string' ? res.id : '';
      const status = typeof res.status === 'string' ? res.status : 'updated';
      return `Order ${id ? `${id} ` : ''}is currently ${status}.`;
    }
    case 'list_orders': {
      const orders = Array.isArray(res.orders) ? res.orders : [];
      return `You have ${orders.length} recent order${orders.length === 1 ? '' : 's'}.`;
    }
    case 'request_order_help':
      return 'Your support request has been submitted.';
    case 'order_insights': {
      if (typeof res.orderCount === 'number') {
        const total = typeof res.totalOrderValue === 'number' ? res.totalOrderValue : 0;
        return `Found ${res.orderCount} order${res.orderCount === 1 ? '' : 's'} totaling ₹${total}.`;
      }
      return 'Here is your order summary.';
    }
    case 'admin_update_status': {
      const id = typeof res.id === 'string' ? res.id : '';
      const status = typeof res.status === 'string' ? res.status : 'the new status';
      return `Order ${id ? `${id} ` : ''}status updated to ${status}.`;
    }
    case 'admin_orders': {
      const orders = Array.isArray(res.orders) ? res.orders : [];
      return `Loaded ${orders.length} dispatch order${orders.length === 1 ? '' : 's'}.`;
    }
    default:
      return 'Done! Your request has been completed.';
  }
}

export function summarizeToolTraces(
  traces: ToolCallTrace[],
  user: AuthUser,
  options?: { skipPreview?: boolean },
): string {
  if (traces.length === 0) return '';

  const succeeded = traces.filter((t) => !t.isError);
  if (succeeded.length === 0) {
    return formatToolError(traces[traces.length - 1]);
  }

  const relevant = options?.skipPreview
    ? succeeded.filter((t) => t.name !== 'preview_order')
    : succeeded;
  if (relevant.length === 0) return '';

  // Prefer the last successful action (or combine distinct cart/account actions cleanly)
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const trace of relevant) {
    const summary = summarizeSingleTrace(trace, user);
    if (summary && !seen.has(summary)) {
      seen.add(summary);
      parts.push(summary);
    }
  }
  return parts.join(' ');
}
