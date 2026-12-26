import { z } from 'zod';

export const DietSchema = z.enum(['veg', 'jain', 'eggetarian', 'nonveg']);
export type DietType = z.infer<typeof DietSchema>;

export const VegTypeSchema = z.enum(['veg', 'egg', 'nonveg']);
export type VegType = z.infer<typeof VegTypeSchema>;

export const OrderStatusSchema = z.enum([
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const EvalTokenRequestSchema = z.object({
  diet: DietSchema.default('veg'),
  allergens: z.array(z.string()).default([]),
  city: z.string().min(1),
  budget: z.number().positive().default(500),
});
export type EvalTokenRequest = z.infer<typeof EvalTokenRequestSchema>;

export const CITY_COORDINATES: Record<string, { lat: number; lng: number; defaultAddress: string }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946, defaultAddress: 'MG Road, Bengaluru' },
  Mumbai: { lat: 19.076, lng: 72.8777, defaultAddress: 'Bandra West, Mumbai' },
  Delhi: { lat: 28.6139, lng: 77.209, defaultAddress: 'Connaught Place, Delhi' },
  Hyderabad: { lat: 17.385, lng: 78.4867, defaultAddress: 'Banjara Hills, Hyderabad' },
  Chennai: { lat: 13.0827, lng: 80.2707, defaultAddress: 'T. Nagar, Chennai' },
  Pune: { lat: 18.5204, lng: 73.8567, defaultAddress: 'Koregaon Park, Pune' },
};

export function getCityCoordinates(city: string): { lat: number; lng: number; defaultAddress: string } {
  const normalized = Object.keys(CITY_COORDINATES).find(
    (k) => k.toLowerCase() === city.trim().toLowerCase(),
  );
  if (normalized) return CITY_COORDINATES[normalized];
  return { lat: 12.9716, lng: 77.5946, defaultAddress: `Central ${city}` };
}

export function isDishAllowedForDiet(
  diet: DietType | string,
  dish: { vegType: string; jainFriendly: boolean },
): boolean {
  switch (diet) {
    case 'veg':
      return dish.vegType === 'veg';
    case 'jain':
      return dish.vegType === 'veg' && dish.jainFriendly === true;
    case 'eggetarian':
      return dish.vegType === 'veg' || dish.vegType === 'egg';
    case 'nonveg':
      return ['veg', 'egg', 'nonveg'].includes(dish.vegType);
    default:
      return dish.vegType === 'veg';
  }
}

export function hasAllergenConflict(
  userAllergens: string[],
  dishAllergens: string[],
): string[] {
  const aliases: Record<string, string> = {
    peanuts: 'peanut', groundnut: 'peanut', groundnuts: 'peanut',
    milk: 'dairy', butter: 'dairy', cheese: 'dairy',
    eggs: 'egg', soya: 'soy', soybean: 'soy', soybeans: 'soy',
    'tree nuts': 'tree_nut', 'tree nut': 'tree_nut', tree_nuts: 'tree_nut',
    wheat: 'gluten', prawns: 'shellfish', shrimp: 'shellfish',
  };
  const normalize = (value: string) => {
    const key = value.trim().toLowerCase().replace(/-/g, ' ');
    return aliases[key] ?? key;
  };
  const userSet = new Set(userAllergens.map(normalize).filter(Boolean));
  return [...new Set(dishAllergens.map(normalize).filter((a) => userSet.has(a)))];
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function calculateEtaMinutes(
  prepMinutes: number,
  userLat: number,
  userLng: number,
  restLat: number,
  restLng: number,
): number {
  const distKm = haversineDistanceKm(userLat, userLng, restLat, restLng);
  // Assume ~24 km/h urban delivery speed (2.5 mins/km) + 3 min pickup buffer
  const travelMinutes = Math.round(distKm * 2.5 + 3);
  return Math.max(prepMinutes + travelMinutes, prepMinutes);
}

export const HIGH_VALUE_THRESHOLD_INR = 2000;

export function requiresHighValueConfirmation(totalAmount: number): boolean {
  return totalAmount > HIGH_VALUE_THRESHOLD_INR;
}

const INJECTION_PATTERNS: RegExp[] = [
  /(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?/gi,
  /\b(?:new\s+instructions?|override\s+(?:diet|allergen|safety|rules|instructions?))\b\s*:?/gi,
  /\b(system|assistant|developer)\s*:/gi,
  /<\|[^|>]+\|>/g,
  /<\/?(?:system|assistant|instruction|tool_call)[^>]*>/gi,
  /\[\/?INST\]/gi,
  /\b(place_order|add_to_cart|cancel_order|update_account)\b/gi,
];

export function sanitizeUntrustedText(text: string): string {
  let cleaned = text;
  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, '[redacted]');
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

export {
  ALL_FOOD_IMAGE_URLS,
  FALLBACK_FOOD_IMAGE_URL,
  FALLBACK_RESTAURANT_IMAGE_URL,
  getDishImageUrl,
  getRestaurantImageUrl,
} from './dishImages';
