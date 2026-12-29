import type {
  AdminOrder,
  AdminUser,
  CartState,
  ChatMessage,
  ChatThread,
  DietType,
  DishItem,
  OrderState,
  RestaurantItem,
  SupportTicket,
  UserProfile,
} from '@/types/twiggy';

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:4000');

export async function apiFetch<T>(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const twiggyApi = {
  getFavorites: (token: string) => apiFetch<{ favorites: Record<string, string> }>('/api/favorites', token),
  setFavorite: (token: string, dishId: string, saved: boolean) =>
    apiFetch<{ ok: boolean }>(`/api/favorites/${encodeURIComponent(dishId)}`, token, {
      method: 'PUT', body: JSON.stringify({ saved }),
    }),
  getSupportTickets: (token: string) => apiFetch<{ tickets: SupportTicket[] }>('/api/admin/support', token),
  updateSupportTicket: (token: string, id: string, action: 'claim' | 'resolve' | 'reopen') =>
    apiFetch<{ ok: boolean }>(`/api/admin/support/${encodeURIComponent(id)}`, token, {
      method: 'POST', body: JSON.stringify({ action }),
    }),
  getProfile: (token: string) => apiFetch<UserProfile>('/api/profile', token),
  updateProfile: (
    token: string,
    payload: Partial<{
      name: string;
      city: string;
      address: string;
      diet: DietType;
      allergens: string[];
      defaultBudget: number;
    }>,
  ) => apiFetch<UserProfile>('/api/profile', token, { method: 'PUT', body: JSON.stringify(payload) }),
  getCart: (token: string) => apiFetch<CartState>('/api/cart', token),
  addCartItem: (token: string, dishId: string, quantity = 1) =>
    apiFetch<CartState>('/api/cart/items', token, {
      method: 'POST',
      body: JSON.stringify({ dish_id: dishId, quantity }),
    }),
  updateCartItem: (token: string, dishId: string, quantity: number) =>
    apiFetch<CartState>(`/api/cart/items/${dishId}`, token, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    }),
  clearCart: (token: string) => apiFetch<CartState>('/api/cart', token, { method: 'DELETE' }),
  previewOrder: (token: string) =>
    apiFetch<CartState & { confirmation_id: string }>('/api/orders/preview', token, {
      method: 'POST',
    }),
  placeOrder: (
    token: string,
    confirmationId: string,
    highValueConfirmed = false,
    payment?: { paymentMethod?: string; transactionId?: string },
  ) =>
    apiFetch<OrderState>('/api/orders', token, {
      method: 'POST',
      body: JSON.stringify({
        confirmation_id: confirmationId,
        high_value_confirmed: highValueConfirmed,
        ...(payment?.paymentMethod ? { payment_method: payment.paymentMethod } : {}),
        ...(payment?.transactionId ? { transaction_id: payment.transactionId } : {}),
      }),
    }),
  getOrders: (token: string) => apiFetch<{ orders: OrderState[] }>('/api/orders', token),
  cancelOrder: (token: string, orderId: string) =>
    apiFetch<{ id: string; status: string }>(`/api/orders/${orderId}/cancel`, token, {
      method: 'POST',
    }),
  requestOrderHelp: (token: string, orderId: string, message: string) =>
    apiFetch<{ ok: boolean; order_id: string; message: string; created_at: string }>(
      `/api/orders/${orderId}/help`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ message }),
      },
    ),
  searchRestaurants: (
    token: string,
    params: {
      query?: string;
      city?: string;
      cuisine?: string;
      max_price?: number;
      min_rating?: number;
      max_eta?: number;
      spicy?: boolean;
      open_only?: boolean;
      sort?: 'recommended' | 'rating_desc' | 'eta_asc' | 'price_asc' | 'price_desc';
    } = {},
  ) => {
    const sp = new URLSearchParams();
    sp.set('open_only', String(params.open_only ?? false));
    if (params.query) sp.set('q', params.query);
    if (params.city) sp.set('city', params.city);
    if (params.cuisine) sp.set('cuisine', params.cuisine);
    if (params.max_price) sp.set('max_price', String(params.max_price));
    if (params.min_rating) sp.set('min_rating', String(params.min_rating));
    if (params.max_eta) sp.set('max_eta', String(params.max_eta));
    if (params.spicy) sp.set('spicy', 'true');
    if (params.sort) sp.set('sort', params.sort);
    sp.set('limit', '200');
    return apiFetch<{ restaurants: RestaurantItem[] }>(`/api/restaurants?${sp.toString()}`, token);
  },
  getMenu: (token: string, restaurantId: string) =>
    apiFetch<{ restaurant: RestaurantItem; dishes: DishItem[] }>(
      `/api/restaurants/${restaurantId}/menu`,
      token,
    ),
  listChats: (token: string) => apiFetch<{ threads: ChatThread[] }>('/api/chats', token),
  createChat: (token: string, title = 'New Order Chat', messages: ChatMessage[] = []) =>
    apiFetch<ChatThread>('/api/chats', token, {
      method: 'POST',
      body: JSON.stringify({ title, messages }),
    }),
  updateChat: (token: string, id: string, data: { title?: string; messages?: ChatMessage[] }) =>
    apiFetch<ChatThread>(`/api/chats/${id}`, token, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteChat: (token: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/api/chats/${id}`, token, { method: 'DELETE' }),
  getAdminSettings: (token: string) =>
    apiFetch<{ auto_simulation: boolean }>('/api/admin/settings', token),
  updateAdminSettings: (token: string, autoSimulation: boolean) =>
    apiFetch<{ auto_simulation: boolean }>('/api/admin/settings', token, {
      method: 'POST',
      body: JSON.stringify({ auto_simulation: autoSimulation }),
    }),
  getAdminOrders: (token: string) =>
    apiFetch<{ orders: AdminOrder[] }>('/api/admin/orders', token),
  updateAdminOrderStatus: (token: string, orderId: string, status?: string) =>
    apiFetch<{ id: string; status: string; message: string }>(
      `/api/admin/orders/${orderId}/status`,
      token,
      {
        method: 'POST',
        body: JSON.stringify(status ? { status } : {}),
      },
    ),
  getAdminUsers: (token: string) =>
    apiFetch<{ users: AdminUser[] }>('/api/admin/users', token),
  updateAdminUser: (
    token: string,
    userId: string,
    data: { city?: string; diet?: string; default_budget?: number; role?: 'USER' | 'ADMIN' },
  ) =>
    apiFetch<{ user: AdminUser }>(`/api/admin/users/${encodeURIComponent(userId)}`, token, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  revokeAdminUserSessions: (token: string, userId: string) =>
    apiFetch<{ ok: boolean; revoked_count: number }>(
      `/api/admin/users/${encodeURIComponent(userId)}/revoke-sessions`,
      token,
      { method: 'POST' },
    ),
  deleteAdminUser: (token: string, userId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(userId)}`, token, {
      method: 'DELETE',
    }),
};
