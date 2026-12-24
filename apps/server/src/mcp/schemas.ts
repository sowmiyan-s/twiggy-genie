import { z } from 'zod';

const restaurant = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  description: z.string(),
  rating: z.number(),
  open_hours: z.string(),
  is_open: z.boolean(),
  price_band: z.number().optional(),
  min_price: z.number().nullable().optional(),
  eta_minutes: z.number(),
  image_url: z.string().optional(),
});

const dish = z.object({
  id: z.string(),
  restaurant_id: z.string().optional(),
  name: z.string(),
  veg_type: z.string(),
  jain_friendly: z.boolean(),
  spice_level: z.number(),
  allergens: z.array(z.string()),
  price: z.number(),
  prep_minutes: z.number(),
  eta_minutes: z.number(),
  rating: z.number(),
  compatible_with_profile: z.boolean().optional(),
  image_url: z.string().optional(),
});

const cartItem = z.object({
  dish_id: z.string(),
  name: z.string(),
  quantity: z.number(),
  unit_price: z.number(),
  line_total: z.number(),
  veg_type: z.string().optional(),
  spice_level: z.number().optional(),
  image_url: z.string().optional(),
});

const cart = z.object({
  restaurant: z
    .object({
      id: z.string(),
      name: z.string(),
      city: z.string(),
      is_open: z.boolean(),
    })
    .nullable(),
  items: z.array(cartItem),
  subtotal: z.number(),
  total: z.number(),
  eta_minutes: z.number(),
  requires_high_value_confirmation: z.boolean(),
});

const order = z.object({
  id: z.string(),
  status: z.string(),
  source: z.string().optional(),
  payment_method: z.string().optional(),
  payment_status: z.string().optional(),
  transaction_id: z.string().nullable().optional(),
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
    image_url: z.string().optional(),
  }),
  items: z.array(cartItem),
  total_amount: z.number(),
  eta_minutes: z.number(),
  created_at: z.string(),
  events: z
    .array(
      z.object({
        status: z.string(),
        message: z.string(),
        created_at: z.string(),
      }),
    )
    .optional(),
});

const profile = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  city: z.string(),
  address: z.string(),
  diet: z.string(),
  allergens: z.array(z.string()),
  defaultBudget: z.number(),
});

export const toolOutputSchemas: Record<string, z.ZodObject<z.ZodRawShape>> = {
  search_restaurants: z.object({
    restaurants: z.array(restaurant.extend({ matching_dishes: z.array(dish) })),
    alternatives: z.array(restaurant.extend({ matching_dishes: z.array(dish) })).optional(),
    note: z.string().optional(),
  }),
  get_menu: z.object({ restaurant, dishes: z.array(dish) }),
  add_to_cart: cart,
  update_cart_item: cart,
  view_cart: cart,
  clear_cart: cart,
  preview_order: cart.extend({ confirmation_id: z.string(), expires_at: z.string() }),
  place_order: order,
  list_orders: z.object({ orders: z.array(order) }),
  track_order: order.extend({
    events: z.array(
      z.object({
        status: z.string(),
        message: z.string(),
        created_at: z.string(),
      }),
    ),
  }),
  cancel_order: z.object({ id: z.string(), status: z.string() }),
  get_profile: profile,
  update_profile: profile,
};
