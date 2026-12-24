import crypto from 'node:crypto';
import {
  calculateEtaMinutes,
  getDishImageUrl,
  getRestaurantImageUrl,
  hasAllergenConflict,
  isDishAllowedForDiet,
  requiresHighValueConfirmation,
  sanitizeUntrustedText,
} from '@twiggy/shared';
import { prisma } from '../db';
import type { AuthUser } from './auth';
import {
  clearOrderSimulation,
  orderEvents,
  scheduleOrderSimulation,
  syncInFlightOrders,
  syncOrderProgress,
} from './simulator';

export class CommerceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'CommerceError';
  }
}

function parseAllergens(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export interface SearchRestaurantsParams {
  query?: string;
  city?: string;
  cuisine?: string;
  min_price?: number;
  max_price?: number;
  min_rating?: number;
  max_eta_mins?: number;
  spicy?: boolean;
  open_only?: boolean;
  sort?: 'recommended' | 'rating_desc' | 'eta_asc' | 'price_asc' | 'price_desc';
  limit?: number;
}

const SPICY_TOKENS = new Set(['spicy', 'hot', 'teekha', 'mirchi', 'fiery']);
const MILD_TOKENS = new Set(['mild', 'light', 'soft', 'gentle', 'non-spicy']);
const DESSERT_TOKENS = new Set(['dessert', 'desserts', 'sweet', 'sweets', 'meetha', 'mithai']);

const FOOD_TYPO_ALIASES: Record<string, string> = {
  briyani: 'biryani',
  biriyani: 'biryani',
  beryani: 'biryani',
  bryani: 'biryani',
  birani: 'biryani',
  briani: 'biryani',
  biryaani: 'biryani',
  biriyanis: 'biryani',
  biryanis: 'biryani',
  panner: 'paneer',
  paner: 'paneer',
  panir: 'paneer',
  chiken: 'chicken',
  chikn: 'chicken',
  chkn: 'chicken',
  dosai: 'dosa',
  dhosa: 'dosa',
  dosas: 'dosa',
  idly: 'idli',
  idlis: 'idli',
  masla: 'masala',
  parata: 'paratha',
  parotta: 'paratha',
  parantha: 'paratha',
  noodels: 'noodles',
  noodls: 'noodles',
  nodles: 'noodles',
  momos: 'momo',
  samosas: 'samosa',
  kulchas: 'kulcha',
  rotis: 'roti',
  naans: 'naan',
  tikkas: 'tikka',
};

function normalizeFoodToken(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9-]/g, '');
  return FOOD_TYPO_ALIASES[cleaned] ?? cleaned;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = prev[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + cost);
      diag = temp;
    }
  }
  return prev[b.length];
}

export function textMatchesToken(text: string, token: string): boolean {
  const lower = text.toLowerCase();
  if (!token) return false;
  if (lower.includes(token)) return true;
  if (token.length < 4) return false;
  const maxDist = token.length >= 6 ? 2 : 1;
  const words = lower.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  for (const word of words) {
    if (Math.abs(word.length - token.length) > maxDist) continue;
    if (levenshtein(word, token) <= maxDist) return true;
  }
  return false;
}

const CITY_ALIASES: Record<string, string> = {
  bengaluru: 'Bengaluru',
  bangalore: 'Bengaluru',
  blr: 'Bengaluru',
  mumbai: 'Mumbai',
  bombay: 'Mumbai',
  bom: 'Mumbai',
  delhi: 'Delhi',
  'new delhi': 'Delhi',
  ncr: 'Delhi',
  del: 'Delhi',
  hyderabad: 'Hyderabad',
  hyd: 'Hyderabad',
  chennai: 'Chennai',
  madras: 'Chennai',
  maa: 'Chennai',
  pune: 'Pune',
  poona: 'Pune',
  pnq: 'Pune',
};

function resolveCityAlias(raw?: string): string | undefined {
  if (!raw) return undefined;
  const c = raw.trim().toLowerCase();
  return CITY_ALIASES[c] ?? raw.trim();
}

function isAllIndiaCity(city?: string): boolean {
  if (!city) return false;
  const c = city.trim().toLowerCase();
  return c === 'india' || c === 'all india' || c === 'bharat' || c === 'all';
}

export async function searchRestaurants(user: AuthUser, params: SearchRestaurantsParams) {
  const rawCity = params.city ?? user.city;
  let cityFilter = isAllIndiaCity(rawCity) ? undefined : resolveCityAlias(rawCity);

  const q = params.query?.trim().toLowerCase() ?? '';
  const rawTokens = q
    .split(/\s+/)
    .map(normalizeFoodToken)
    .filter((t) => t.length > 1);
  let queryCity: string | undefined;
  for (const tok of rawTokens) {
    if (CITY_ALIASES[tok]) {
      queryCity = CITY_ALIASES[tok];
      break;
    }
  }
  if (queryCity) {
    cityFilter = queryCity;
  }

  const dietDishFilter =
    user.diet === 'veg'
      ? { vegType: 'veg' }
      : user.diet === 'jain'
        ? { vegType: 'veg', jainFriendly: true }
        : user.diet === 'eggetarian'
          ? { vegType: { in: ['veg', 'egg'] } }
          : {};

  const canonicalCities = new Set(['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune']);
  const dbCityFilter = cityFilter && canonicalCities.has(cityFilter) ? cityFilter : undefined;

  const restaurants = await prisma.restaurant.findMany({
    where: {
      ...(dbCityFilter ? { city: dbCityFilter } : {}),
      ...(params.min_rating !== undefined ? { rating: { gte: params.min_rating } } : {}),
      ...(params.open_only ? { isOpen: true } : {}),
    },
    include: {
      dishes: {
        where: {
          ...dietDishFilter,
          ...(params.min_price !== undefined || params.max_price !== undefined
            ? {
                price: {
                  ...(params.min_price !== undefined ? { gte: params.min_price } : {}),
                  ...(params.max_price !== undefined ? { lte: params.max_price } : {}),
                },
              }
            : {}),
          ...(params.spicy ? { spiceLevel: { gte: 3 } } : {}),
        },
      },
    },
  });

  const cuisineQuery = params.cuisine?.trim().toLowerCase();
  const filteredByCity = restaurants.filter((r) => {
    if (cityFilter && r.city.toLowerCase() !== cityFilter.trim().toLowerCase()) return false;
    if (cuisineQuery && !r.cuisine.toLowerCase().includes(cuisineQuery)) return false;
    return true;
  });

  const tokens = rawTokens;
  const wantsSpicy = tokens.some((t) => SPICY_TOKENS.has(t));
  const wantsMild = tokens.some((t) => MILD_TOKENS.has(t));
  const wantsDessert = tokens.some((t) => DESSERT_TOKENS.has(t));
  const contentTokens = tokens.filter(
    (t) => !SPICY_TOKENS.has(t) && !MILD_TOKENS.has(t) && !DESSERT_TOKENS.has(t) && !CITY_ALIASES[t],
  );
  const dishNameTokens = contentTokens.filter((token) =>
    filteredByCity.some((restaurant) =>
      restaurant.dishes.some((dish) => textMatchesToken(dish.name, token)),
    ),
  );
  const hasStrictQuery = contentTokens.length > 0 || wantsDessert;

  const results = filteredByCity
    .map((r) => {
      const safeDishes = r.dishes
        .filter((d) => {
          if (!isDishAllowedForDiet(user.diet, d)) return false;
          const dishAllergens = parseAllergens(d.allergens);
          if (hasAllergenConflict(user.allergens, dishAllergens).length > 0) return false;
          if (params.min_price !== undefined && d.price < params.min_price) return false;
          if (params.max_price !== undefined && d.price > params.max_price) return false;
          if (params.max_eta_mins !== undefined &&
            calculateEtaMinutes(d.prepMinutes, user.lat, user.lng, r.lat, r.lng) > params.max_eta_mins) return false;
          if (params.spicy && d.spiceLevel < 3) return false;
          if (wantsSpicy && d.spiceLevel < 3) return false;
          if (wantsMild && d.spiceLevel > 2) return false;
          return true;
        })
        .map((d) => {
          const isDessertDish =
            wantsDessert &&
            (r.cuisine.toLowerCase().includes('dessert') ||
              /gulab|halwa|kheer|cake|ice|sweet|jamun|rasmalai|brownie|payasam/i.test(d.name));
          let dishMatchCount = 0;
          let dishScore = 0;
          for (const tok of contentTokens) {
            if (textMatchesToken(d.name, tok)) {
              dishScore += 3;
              dishMatchCount += 1;
            }
          }
          if (isDessertDish) {
            dishScore += 3;
            dishMatchCount += 1;
          }
          return { dish: d, dishScore, dishMatchCount };
        })
        .sort((a, b) => b.dishScore - a.dishScore || b.dish.rating - a.dish.rating);

      const matchedDishes = dishNameTokens.length
        ? safeDishes
            .filter(({ dish }) =>
              dishNameTokens.every((token) => textMatchesToken(dish.name, token)),
            )
            .map((x) => x.dish)
        : hasStrictQuery
          ? safeDishes.filter((x) => x.dishMatchCount > 0).map((x) => x.dish)
          : safeDishes.map((x) => x.dish);

      // If multi-word dish query had no dishes matching ALL tokens, relax to matching ANY dish token
      const effectiveMatchedDishes =
        matchedDishes.length > 0
          ? matchedDishes
          : dishNameTokens.length > 1
            ? safeDishes
                .filter(({ dish }) =>
                  dishNameTokens.some((token) => textMatchesToken(dish.name, token)),
                )
                .map((x) => x.dish)
            : [];

      const minPrep =
        effectiveMatchedDishes.length > 0
          ? Math.min(...effectiveMatchedDishes.map((d) => d.prepMinutes))
          : 15;
      const etaMinutes = calculateEtaMinutes(minPrep, user.lat, user.lng, r.lat, r.lng);

      const restScore = contentTokens.reduce(
        (acc, tok) =>
          acc + (textMatchesToken(`${r.name} ${r.cuisine} ${r.city}`, tok) ? 2 : 0),
        0,
      );
      const totalScore =
        restScore +
        (effectiveMatchedDishes.length > 0 ? 3 : 0) +
        (wantsDessert && r.cuisine.toLowerCase().includes('dessert') ? 4 : 0);

      // Strictly require matching dishes whenever the user specifies a dish/food query,
      // so non-relevant dishes from a restaurant are NEVER shown.
      const matchesQuery =
        tokens.length === 0 ||
        effectiveMatchedDishes.length > 0 ||
        (!hasStrictQuery && (wantsSpicy || wantsMild) && safeDishes.length > 0);

      const finalDishes = (hasStrictQuery
        ? effectiveMatchedDishes
        : safeDishes.map((x) => x.dish)
      ).slice(0, 3);
      const minPrice =
        safeDishes.length > 0
          ? Math.min(...safeDishes.map((x) => x.dish.price))
          : null;

      return {
        id: r.id,
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        description: sanitizeUntrustedText(r.description),
        rating: r.rating,
        open_hours: r.openHours,
        is_open: r.isOpen,
        price_band: r.priceBand,
        min_price: minPrice,
        eta_minutes: etaMinutes,
        image_url: getRestaurantImageUrl(r.name, r.cuisine, r.id),
        matching_dishes: finalDishes.map((d) => ({
          id: d.id,
          name: d.name,
          price: d.price,
          veg_type: d.vegType,
          jain_friendly: d.jainFriendly,
          spice_level: d.spiceLevel,
          prep_minutes: d.prepMinutes,
          eta_minutes: calculateEtaMinutes(d.prepMinutes, user.lat, user.lng, r.lat, r.lng),
          allergens: parseAllergens(d.allergens),
          rating: d.rating,
          image_url: getDishImageUrl(d.name, d.id, r.cuisine),
        })),
        _matchesQuery: matchesQuery,
        _score: totalScore,
      };
    })
    .filter((r) => r._matchesQuery)
    .filter((r) => (params.max_eta_mins !== undefined ? r.eta_minutes <= params.max_eta_mins : true))
    .filter((r) =>
      hasStrictQuery ||
      params.min_price !== undefined ||
      params.max_price !== undefined ||
      params.max_eta_mins !== undefined ||
      params.spicy
        ? r.matching_dishes.length > 0
        : true,
    )
    .sort((a, b) => {
      switch (params.sort) {
        case 'rating_desc':
          return b.rating - a.rating || a.eta_minutes - b.eta_minutes;
        case 'eta_asc':
          return a.eta_minutes - b.eta_minutes || b.rating - a.rating;
        case 'price_asc':
          return (a.min_price ?? Number.MAX_SAFE_INTEGER) - (b.min_price ?? Number.MAX_SAFE_INTEGER) || b.rating - a.rating;
        case 'price_desc':
          return (b.min_price ?? -1) - (a.min_price ?? -1) || b.rating - a.rating;
        default:
          return b._score - a._score || b.rating - a.rating;
      }
    })
    .slice(0, params.limit ?? 5)
    .map(({ _matchesQuery, _score, ...rest }) => rest);

  return { restaurants: results };
}

export async function getRestaurantMenu(user: AuthUser, restaurantId: string) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: { dishes: true },
  });
  if (!restaurant) {
    throw new CommerceError('NOT_FOUND', `Restaurant ${restaurantId} not found`, 404);
  }

  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      description: sanitizeUntrustedText(restaurant.description),
      rating: restaurant.rating,
      open_hours: restaurant.openHours,
      is_open: restaurant.isOpen,
      eta_minutes: calculateEtaMinutes(15, user.lat, user.lng, restaurant.lat, restaurant.lng),
      image_url: getRestaurantImageUrl(restaurant.name, restaurant.cuisine, restaurant.id),
    },
    dishes: restaurant.dishes.map((d) => {
      const allergens = parseAllergens(d.allergens);
      const conflicts = hasAllergenConflict(user.allergens, allergens);
      const dietOk = isDishAllowedForDiet(user.diet, d);
      return {
        id: d.id,
        restaurant_id: d.restaurantId,
        name: d.name,
        veg_type: d.vegType,
        jain_friendly: d.jainFriendly,
        spice_level: d.spiceLevel,
        allergens,
        price: d.price,
        prep_minutes: d.prepMinutes,
        eta_minutes: calculateEtaMinutes(d.prepMinutes, user.lat, user.lng, restaurant.lat, restaurant.lng),
        rating: d.rating,
        compatible_with_profile: dietOk && conflicts.length === 0,
        image_url: getDishImageUrl(d.name, d.id, restaurant.cuisine),
      };
    }),
  };
}

export async function addToCart(user: AuthUser, dishId: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    throw new CommerceError('INVALID_QUANTITY', 'Quantity must be an integer between 1 and 50', 400);
  }

  const dish = await prisma.dish.findUnique({
    where: { id: dishId },
    include: { restaurant: true },
  });
  if (!dish) {
    throw new CommerceError('NOT_FOUND', `Dish ${dishId} not found`, 404);
  }

  // M2: Closed restaurants cannot take orders
  if (!dish.restaurant.isOpen) {
    throw new CommerceError(
      'RESTAURANT_CLOSED',
      `Restaurant "${dish.restaurant.name}" is currently closed and cannot take orders.`,
      400,
    );
  }

  // M5 Guardrail 1: Allergen check in code
  const dishAllergens = parseAllergens(dish.allergens);
  const conflicts = hasAllergenConflict(user.allergens, dishAllergens);
  if (conflicts.length > 0) {
    throw new CommerceError(
      'ALLERGEN_CONFLICT',
      `Blocked: "${dish.name}" contains your allergen(s): ${conflicts.join(', ')}.`,
      400,
      { conflicts },
    );
  }

  // M5 Guardrail 2: Diet check in code
  if (!isDishAllowedForDiet(user.diet, dish)) {
    throw new CommerceError(
      'DIET_VIOLATION',
      `Blocked: "${dish.name}" (${dish.vegType}, jain_friendly=${dish.jainFriendly}) is not compatible with your ${user.diet} diet.`,
      400,
    );
  }

  let cart = await prisma.cart.findUnique({ where: { userId: user.id } });
  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId: user.id, restaurantId: dish.restaurantId },
    });
  } else if (cart.restaurantId && cart.restaurantId !== dish.restaurantId) {
    // Switching restaurant clears old items cleanly
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await prisma.cart.update({
      where: { id: cart.id },
      data: { restaurantId: dish.restaurantId },
    });
  } else if (!cart.restaurantId) {
    await prisma.cart.update({
      where: { id: cart.id },
      data: { restaurantId: dish.restaurantId },
    });
  }

  const existing = await prisma.cartItem.findUnique({
    where: { cartId_dishId: { cartId: cart.id, dishId: dish.id } },
  });

  if (existing) {
    if (existing.quantity + quantity > 50) {
      throw new CommerceError('INVALID_QUANTITY', 'A dish can have at most 50 servings in the cart.', 400);
    }
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: existing.quantity + quantity },
    });
  } else {
    await prisma.cartItem.create({
      data: { cartId: cart.id, dishId: dish.id, quantity },
    });
  }

  return viewCart(user);
}

export async function updateCartItem(user: AuthUser, dishId: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50) {
    throw new CommerceError('INVALID_QUANTITY', 'Quantity must be an integer between 0 and 50.', 400);
  }
  const cart = await prisma.cart.findUnique({ where: { userId: user.id } });
  if (!cart) return viewCart(user);

  if (quantity <= 0) {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id, dishId } });
  } else {
    await prisma.cartItem.updateMany({
      where: { cartId: cart.id, dishId },
      data: { quantity },
    });
  }

  const remaining = await prisma.cartItem.count({ where: { cartId: cart.id } });
  if (remaining === 0) {
    await prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });
  }

  return viewCart(user);
}

export async function clearCart(user: AuthUser) {
  const cart = await prisma.cart.findUnique({ where: { userId: user.id } });
  if (cart) {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });
  }
  return viewCart(user);
}

export async function viewCart(user: AuthUser) {
  const cart = await prisma.cart.findUnique({
    where: { userId: user.id },
    include: {
      restaurant: true,
      items: { include: { dish: true } },
    },
  });

  if (!cart || cart.items.length === 0 || !cart.restaurant) {
    return {
      restaurant: null,
      items: [],
      subtotal: 0,
      total: 0,
      eta_minutes: 0,
      requires_high_value_confirmation: false,
    };
  }

  const items = cart.items.map((item) => ({
    dish_id: item.dishId,
    name: item.dish.name,
    quantity: item.quantity,
    unit_price: item.dish.price,
    line_total: item.dish.price * item.quantity,
    veg_type: item.dish.vegType,
    spice_level: item.dish.spiceLevel,
    image_url: getDishImageUrl(item.dish.name, item.dishId, cart.restaurant!.cuisine),
  }));

  const subtotal = items.reduce((sum, i) => sum + i.line_total, 0);
  const maxPrep = Math.max(...cart.items.map((i) => i.dish.prepMinutes));
  const etaMinutes = calculateEtaMinutes(
    maxPrep,
    user.lat,
    user.lng,
    cart.restaurant.lat,
    cart.restaurant.lng,
  );

  return {
    restaurant: {
      id: cart.restaurant.id,
      name: cart.restaurant.name,
      city: cart.restaurant.city,
      is_open: cart.restaurant.isOpen,
    },
    items,
    subtotal,
    total: subtotal,
    eta_minutes: etaMinutes,
    requires_high_value_confirmation: requiresHighValueConfirmation(subtotal),
  };
}

function computeCartHash(
  restaurantId: string,
  items: Array<{ dish_id: string; quantity: number; unit_price: number }>,
): string {
  const normalized = items
    .map((i) => `${i.dish_id}:${i.quantity}:${i.unit_price}`)
    .sort()
    .join('|');
  return crypto.createHash('sha256').update(`${restaurantId}:${normalized}`).digest('hex');
}

async function validateCheckoutCart(user: AuthUser) {
  const cart = await prisma.cart.findUnique({
    where: { userId: user.id },
    include: {
      restaurant: true,
      items: { include: { dish: true } },
    },
  });

  if (!cart || cart.items.length === 0 || !cart.restaurant) {
    throw new CommerceError('EMPTY_CART', 'Your cart is empty.', 400);
  }
  if (!cart.restaurant.isOpen) {
    throw new CommerceError(
      'RESTAURANT_CLOSED',
      `Restaurant "${cart.restaurant.name}" is closed.`,
      400,
    );
  }

  // Re-verify M5 guardrails at preview time
  for (const item of cart.items) {
    const conflicts = hasAllergenConflict(user.allergens, parseAllergens(item.dish.allergens));
    if (conflicts.length > 0) {
      throw new CommerceError('ALLERGEN_CONFLICT', `Allergen conflict on ${item.dish.name}`, 400);
    }
    if (!isDishAllowedForDiet(user.diet, item.dish)) {
      throw new CommerceError('DIET_VIOLATION', `Diet violation on ${item.dish.name}`, 400);
    }
  }
  return cart;
}

export async function previewOrder(user: AuthUser) {
  const cart = await validateCheckoutCart(user);
  // The shared validation guarantees a restaurant exists.
  if (!cart.restaurant) throw new CommerceError('EMPTY_CART', 'Your cart is empty.', 400);
  const summary = await viewCart(user);
  const cartHash = computeCartHash(cart.restaurant.id, summary.items);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  const requiresHighValue = requiresHighValueConfirmation(summary.total);

  const confirmation = await prisma.orderConfirmation.create({
    data: {
      userId: user.id,
      cartHash,
      totalAmount: summary.total,
      requiresHighValueConfirm: requiresHighValue,
      expiresAt,
    },
  });

  return {
    confirmation_id: confirmation.id,
    expires_at: expiresAt.toISOString(),
    ...summary,
  };
}

export interface PlaceOrderOptions {
  source?: 'MANUAL' | 'GENIE_AI' | 'MCP';
  paymentMethod?: string;
  transactionId?: string;
}

export async function placeOrder(
  user: AuthUser,
  confirmationId: string,
  highValueConfirmed = false,
  options: PlaceOrderOptions = {},
) {
  if (!confirmationId) {
    throw new CommerceError(
      'INVALID_CONFIRMATION',
      'place_order requires a valid confirmation_id from preview_order.',
      400,
    );
  }

  const confirmation = await prisma.orderConfirmation.findUnique({
    where: { id: confirmationId },
  });

  if (
    !confirmation ||
    confirmation.userId !== user.id ||
    confirmation.usedAt !== null ||
    confirmation.expiresAt < new Date()
  ) {
    throw new CommerceError(
      'INVALID_CONFIRMATION',
      'confirmation_id is invalid, expired, or already used.',
      400,
    );
  }

  if (confirmation.requiresHighValueConfirm && !highValueConfirmed) {
    throw new CommerceError(
      'HIGH_VALUE_CONFIRMATION_REQUIRED',
      `Order total is ₹${confirmation.totalAmount} (above ₹2,000). Explicit re-confirmation is required.`,
      400,
      { total: confirmation.totalAmount },
    );
  }

  await validateCheckoutCart(user);
  const cartSummary = await viewCart(user);
  if (!cartSummary.restaurant || cartSummary.items.length === 0) {
    throw new CommerceError('EMPTY_CART', 'Your cart is empty.', 400);
  }
  if (!cartSummary.restaurant.is_open) {
    throw new CommerceError('RESTAURANT_CLOSED', 'Restaurant is closed.', 400);
  }

  const currentHash = computeCartHash(cartSummary.restaurant.id, cartSummary.items);
  if (currentHash !== confirmation.cartHash) {
    throw new CommerceError(
      'CART_CHANGED',
      'Your cart changed after preview_order. Please call preview_order again.',
      400,
    );
  }

  const source = options.source ?? 'MANUAL';
  const paymentMethod = options.paymentMethod?.trim() || 'UPI';
  const transactionId =
    options.transactionId?.trim() || `TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  const order = await prisma.$transaction(async (tx) => {
    const claimed = await tx.orderConfirmation.updateMany({
      where: { id: confirmation.id, userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) {
      throw new CommerceError(
        'INVALID_CONFIRMATION',
        'confirmation_id is invalid, expired, or already used.',
        400,
      );
    }

    const created = await tx.order.create({
      data: {
        userId: user.id,
        restaurantId: cartSummary.restaurant!.id,
        itemsJson: JSON.stringify(cartSummary.items),
        totalAmount: cartSummary.total,
        status: 'PLACED',
        etaMinutes: cartSummary.eta_minutes,
        source,
        paymentMethod,
        paymentStatus: 'PAID',
        transactionId,
        events: {
          create: {
            status: 'PLACED',
            message: `Order placed via ${source === 'GENIE_AI' ? 'Genie AI' : source === 'MCP' ? 'MCP Agent' : 'Manual Checkout'} (${paymentMethod} · ${transactionId})`,
          },
        },
      },
      include: { events: true, restaurant: true },
    });

    const dbCart = await tx.cart.findUnique({ where: { userId: user.id } });
    if (dbCart) {
      await tx.cartItem.deleteMany({ where: { cartId: dbCart.id } });
      await tx.cart.update({ where: { id: dbCart.id }, data: { restaurantId: null } });
    }

    return created;
  });

  const placedPayload = {
    orderId: order.id,
    status: 'PLACED',
    message: 'Order placed and sent to restaurant',
    timestamp: new Date().toISOString(),
  };
  orderEvents.emit(`user:${user.id}`, placedPayload);
  orderEvents.emit('admin:orders', placedPayload);
  scheduleOrderSimulation(order.id, order.etaMinutes, 'PLACED', order.createdAt);

  return {
    id: order.id,
    status: order.status,
    source: order.source,
    payment_method: order.paymentMethod,
    payment_status: order.paymentStatus,
    transaction_id: order.transactionId,
    restaurant: {
      id: order.restaurant.id,
      name: order.restaurant.name,
      image_url: getRestaurantImageUrl(order.restaurant.name, order.restaurant.cuisine, order.restaurant.id),
    },
    items: cartSummary.items,
    total_amount: order.totalAmount,
    eta_minutes: order.etaMinutes,
    created_at: order.createdAt.toISOString(),
  };
}

export async function listOrders(user: AuthUser) {
  await syncInFlightOrders(user.id);
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    include: {
      restaurant: true,
      events: { orderBy: { createdAt: 'asc' } },
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
  return {
    orders: orders.map((o) => ({
      id: o.id,
      status: o.status,
      source: o.source,
      payment_method: o.paymentMethod,
      payment_status: o.paymentStatus,
      transaction_id: o.transactionId,
      restaurant: {
        id: o.restaurant.id,
        name: o.restaurant.name,
        image_url: getRestaurantImageUrl(o.restaurant.name, o.restaurant.cuisine, o.restaurant.id),
      },
      items: (JSON.parse(o.itemsJson) as Array<{ dish_id: string; name: string; image_url?: string }>).map((it) => ({
        ...it,
        image_url: it.image_url || getDishImageUrl(it.name, it.dish_id, o.restaurant.cuisine),
      })),
      total_amount: o.totalAmount,
      eta_minutes: o.etaMinutes,
      created_at: o.createdAt.toISOString(),
      events: o.events.map((e) => ({
        status: e.status,
        message: e.message,
        created_at: e.createdAt.toISOString(),
      })),
    })),
  };
}

export async function trackOrder(user: AuthUser, orderId?: string | null) {
  const initialOrder = orderId
    ? await prisma.order.findUnique({
        where: { id: orderId },
        select: { id: true, userId: true },
      })
    : null;
  if (orderId) {
    if (!initialOrder || initialOrder.userId !== user.id) {
      throw new CommerceError('NOT_FOUND', `Order ${orderId} not found`, 404);
    }
    await syncOrderProgress(orderId);
  } else {
    await syncInFlightOrders(user.id);
  }
  const order = orderId
    ? await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          restaurant: true,
          events: { orderBy: { createdAt: 'asc' } },
        },
      })
    : await prisma.order.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        include: {
          restaurant: true,
          events: { orderBy: { createdAt: 'asc' } },
        },
      });
  if (!order || order.userId !== user.id) {
    throw new CommerceError(
      'NOT_FOUND',
      orderId ? `Order ${orderId} not found` : 'You have no orders yet.',
      404,
    );
  }
  return {
    id: order.id,
    status: order.status,
    source: order.source,
    payment_method: order.paymentMethod,
    payment_status: order.paymentStatus,
    transaction_id: order.transactionId,
    restaurant: {
      id: order.restaurant.id,
      name: order.restaurant.name,
      image_url: getRestaurantImageUrl(order.restaurant.name, order.restaurant.cuisine, order.restaurant.id),
    },
    items: (JSON.parse(order.itemsJson) as Array<{ dish_id: string; name: string; image_url?: string }>).map((it) => ({
      ...it,
      image_url: it.image_url || getDishImageUrl(it.name, it.dish_id, order.restaurant.cuisine),
    })),
    total_amount: order.totalAmount,
    eta_minutes: order.etaMinutes,
    created_at: order.createdAt.toISOString(),
    events: order.events.map((e) => ({
      status: e.status,
      message: e.message,
      created_at: e.createdAt.toISOString(),
    })),
  };
}

export async function requestOrderHelp(user: AuthUser, orderId: string, message: string) {
  const trimmed = message.trim();
  if (!trimmed) {
    throw new CommerceError('INVALID_MESSAGE', 'Please describe the issue for support.', 400);
  }
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { restaurant: true },
  });
  if (!order || order.userId !== user.id) {
    throw new CommerceError('NOT_FOUND', `Order ${orderId} not found`, 404);
  }
  const event = await prisma.$transaction(async (tx) => {
    const created = await tx.orderEvent.create({
      data: { orderId: order.id, status: order.status, message: `Customer Help Request: ${trimmed}` },
    });
    await tx.supportTicket.create({ data: { id: created.id, orderId: order.id, message: trimmed } });
    return created;
  });
  const payload = {
    orderId: order.id,
    status: order.status,
    message: event.message,
    type: 'help_request',
    timestamp: event.createdAt.toISOString(),
  };
  orderEvents.emit('admin:orders', payload);
  return {
    ok: true,
    order_id: order.id,
    message: event.message,
    created_at: event.createdAt.toISOString(),
  };
}

export async function cancelOrder(user: AuthUser, orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.userId !== user.id) {
    throw new CommerceError('NOT_FOUND', `Order ${orderId} not found`, 404);
  }
  if (['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].includes(order.status)) {
    throw new CommerceError(
      'CANNOT_CANCEL',
      `Order cannot be cancelled in status ${order.status}.`,
      400,
    );
  }

  clearOrderSimulation(order.id);

  const cancelled = await prisma.$transaction(async (tx) => {
    const result = await tx.order.updateMany({
      where: {
        id: order.id,
        userId: user.id,
        status: { notIn: ['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] },
      },
      data: { status: 'CANCELLED', paymentStatus: 'REFUNDED' },
    });
    if (result.count === 0) {
      throw new CommerceError(
        'CANNOT_CANCEL',
        'Order cannot be cancelled in its current status.',
        400,
      );
    }
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        status: 'CANCELLED',
        message: 'Order cancelled by user',
      },
    });
    return { id: order.id, status: 'CANCELLED' };
  });

  const cancelPayload = {
    orderId: order.id,
    status: 'CANCELLED',
    message: 'Order cancelled by user',
    timestamp: new Date().toISOString(),
  };
  orderEvents.emit(`user:${user.id}`, cancelPayload);
  orderEvents.emit('admin:orders', cancelPayload);

  return cancelled;
}
