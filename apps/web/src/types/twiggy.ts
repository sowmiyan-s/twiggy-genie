export type DietType = 'veg' | 'jain' | 'eggetarian' | 'nonveg';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  city: string;
  address: string;
  diet: DietType;
  allergens: string[];
  defaultBudget: number;
  role?: 'USER' | 'ADMIN';
}

export interface ToolCallTrace {
  name: string;
  args: Record<string, unknown>;
  result: unknown;
  isError: boolean;
  durationMs: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: ToolCallTrace[];
  liveOrderId?: string;
}

export interface CartItem {
  dish_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  veg_type?: string;
  spice_level?: number;
  image_url?: string;
}

export interface CartState {
  restaurant: { id: string; name: string; city: string; is_open: boolean } | null;
  items: CartItem[];
  subtotal: number;
  total: number;
  eta_minutes: number;
  requires_high_value_confirmation: boolean;
}

export interface OrderEventItem {
  status: string;
  message: string;
  created_at: string;
}

export interface OrderState {
  id: string;
  status: string;
  source?: 'MANUAL' | 'GENIE_AI' | 'MCP' | string;
  payment_method?: string;
  payment_status?: string;
  transaction_id?: string | null;
  restaurant: { id: string; name: string };
  items?: CartItem[];
  total_amount: number;
  eta_minutes: number;
  created_at?: string;
  events?: OrderEventItem[];
}

export interface DishItem {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: 'veg' | 'egg' | 'nonveg';
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  eta_minutes?: number;
  rating: number;
  compatible_with_profile?: boolean;
  image_url?: string;
}

export interface RestaurantItem {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
  min_price?: number | null;
  eta_minutes: number;
  image_url?: string;
  matching_dishes: DishItem[];
}

export interface ChatThread {
  id: string;
  title: string;
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'order' | 'alert' | 'info';
  read: boolean;
  timestamp: string;
}

export interface AdminOrder extends OrderState {
  restaurant: { id: string; name: string; city?: string };
  customer?: { name: string; city: string; diet: string };
}

export interface SupportTicket {
  id: string;
  orderId: string;
  message: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  assignedTo: string | null;
  createdAt: string;
  resolvedAt: string | null;
  restaurant: string;
  customer: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  city: string;
  diet: DietType | string;
  default_budget: number;
  role: 'USER' | 'ADMIN' | string;
  active_sessions: number;
  active_orders: number;
  total_orders: number;
  total_spent: number;
  is_active: boolean;
  last_active_at: string;
  created_at: string;
}
