import type { ToolCallTrace } from '@/types/twiggy';

type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as RecordValue : {};
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function money(value: unknown): string {
  const amount = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return `₹${amount.toLocaleString('en-IN')}`;
}

function orderSummary(value: unknown, index?: number): string {
  const order = record(value);
  const restaurant = text(record(order.restaurant).name, 'Restaurant');
  const items = Array.isArray(order.items) ? order.items.map((entry) => {
    const item = record(entry);
    return `${Number(item.quantity) || 1} × ${text(item.name, 'Dish')}`;
  }) : [];
  const date = text(order.created_at);
  const formattedDate = date && !Number.isNaN(Date.parse(date))
    ? new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })
    : '';
  const details = [
    restaurant,
    items.length ? items.join(', ') : '',
    typeof order.total_amount === 'number' ? money(order.total_amount) : '',
    text(order.status).replace(/_/g, ' ').toLowerCase(),
    formattedDate,
  ].filter(Boolean).join(' · ');
  return `${index === undefined ? '' : `${index + 1}. `}${details}`;
}

function cartSummary(value: unknown): string {
  const cart = record(value);
  const items = Array.isArray(cart.items) ? cart.items.map((entry) => {
    const item = record(entry);
    return `${Number(item.quantity) || 1} × ${text(item.name, 'Dish')}`;
  }) : [];
  return [
    text(record(cart.restaurant).name),
    items.join(', '),
    typeof cart.total === 'number' ? `total ${money(cart.total)}` : '',
    typeof cart.eta_minutes === 'number' ? `${cart.eta_minutes} min ETA` : '',
  ].filter(Boolean).join(' · ') || 'Cart is empty';
}

export function formatOrderPreviewContext(value: unknown): string {
  const preview = record(value);
  const items = Array.isArray(preview.items) ? preview.items.map((entry) => {
    const item = record(entry);
    return `${Number(item.quantity) || 1} × ${text(item.name, 'Dish')} (${money(item.line_total)})`;
  }) : [];
  return [
    'Order preview shown to the user.',
    `Restaurant: ${text(record(preview.restaurant).name, 'Unknown restaurant')}.`,
    `Items: ${items.length ? items.join('; ') : 'none'}.`,
    `Total: ${money(preview.total)}.`,
    typeof preview.eta_minutes === 'number' ? `ETA: ${preview.eta_minutes} minutes.` : '',
    text(preview.confirmation_id) ? `Order preview confirmation ID: ${text(preview.confirmation_id)}.` : '',
    'Use these details to continue the confirmation flow. Never include the internal confirmation ID in the customer-facing answer.',
  ].filter(Boolean).join(' ');
}

export function formatRecentToolContext(traces: ToolCallTrace[]): string {
  return traces.map((trace) => {
    const result = record(trace.result);
    if (trace.isError || result.error) return `${trace.name}: ${text(result.error, 'The action could not be completed.')}`;
    switch (trace.name) {
      case 'list_orders': {
        const orders = Array.isArray(result.orders) ? result.orders : [];
        return orders.length
          ? `Recent orders (${orders.length}):\n${orders.slice(0, 10).map(orderSummary).join('\n')}`
          : 'Order history: no orders found.';
      }
      case 'order_insights': {
        const favorites = Array.isArray(result.favoriteDishes) ? result.favoriteDishes.slice(0, 3).map((entry) => {
          const dish = record(entry);
          return `${text(dish.name, 'Dish')} (${Number(dish.quantity) || 0} ordered)`;
        }) : [];
        return `Order history summary: ${Number(result.orderCount) || 0} orders, ${money(result.orderValue)} total spend${favorites.length ? `, favorites ${favorites.join(', ')}` : ''}.`;
      }
      case 'track_order':
        return `Order tracking: ${orderSummary(result)}${typeof result.eta_minutes === 'number' ? ` · ${result.eta_minutes} min ETA` : ''}.`;
      case 'view_cart':
      case 'add_to_cart':
      case 'update_cart_item':
        return `Current cart: ${cartSummary(result)}.`;
      case 'place_order':
        return `Order placed: ${orderSummary(result)}.`;
      case 'admin_orders': {
        const orders = Array.isArray(result.orders) ? result.orders : [];
        return orders.length ? `Dispatch orders (${orders.length}):\n${orders.slice(0, 10).map(orderSummary).join('\n')}` : 'No dispatch orders found.';
      }
      case 'admin_update_status':
        return `Admin order update: ${text(result.status, 'status updated').replace(/_/g, ' ')}.`;
      case 'request_order_help':
        return `Support request: ${text(result.message, 'submitted successfully')}`;
      default:
        return `${trace.name}: action completed.`;
    }
  }).join('\n');
}

export function stripInternalToolDump(content: string): string {
  return content.replace(/\s*Recent tool results:\s*[\s\S]*$/i, '').trimEnd();
}
