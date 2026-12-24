import type { ToolCallTrace } from '@/types/twiggy';

export function getRecommendationIndex(text: string): number | null {
  const match = text.trim().toLowerCase().match(
    /^(?:(?:add|choose|select|pick)\s+)?(?:the\s+)?(first|second|third|fourth|fifth|sixth|1st|2nd|3rd|4th|5th|6th|[1-6])(?:\s+(?:one|dish|option))?[.!]?$/,
  );
  if (!match) return null;
  const indices: Record<string, number> = {
    first: 0, second: 1, third: 2, fourth: 3, fifth: 4, sixth: 5,
    '1st': 0, '2nd': 1, '3rd': 2, '4th': 3, '5th': 4, '6th': 5,
    '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5,
  };
  return indices[match[1]] ?? null;
}

export interface ExtractedDish {
  id: string;
  name: string;
  restaurantId: string;
  restaurantName: string;
  etaMinutes?: number;
  restaurantRating?: number;
  price: number;
  vegType: string;
  jainFriendly?: boolean;
  spiceLevel: number;
  allergens: string[];
}

export function extractDishesFromTraces(
  traces: ToolCallTrace[],
  assistantText?: string,
): ExtractedDish[] {
  const seen = new Set<string>();
  const dishes: ExtractedDish[] = [];

  for (const tc of traces) {
    if (tc.isError || !tc.result || typeof tc.result !== 'object') continue;
    const res = tc.result as Record<string, unknown>;

    if (tc.name === 'search_restaurants' && (Array.isArray(res.restaurants) || Array.isArray(res.alternatives))) {
      const primary = Array.isArray(res.restaurants) ? res.restaurants : [];
      const fallback = Array.isArray(res.alternatives) ? res.alternatives : [];
      const restList = (primary.length > 0 ? primary : fallback) as Array<Record<string, unknown>>;
      const maxPerRest = Math.max(
        0,
        ...restList.map((r) => (Array.isArray(r.matching_dishes) ? r.matching_dishes.length : 0)),
      );
      for (let idx = 0; idx < maxPerRest; idx++) {
        for (const r of restList) {
          const restId = String(r.id ?? '');
          const restName = String(r.name ?? '');
          const eta = typeof r.eta_minutes === 'number' ? r.eta_minutes : undefined;
          const rating = typeof r.rating === 'number' ? r.rating : undefined;
          const matching = Array.isArray(r.matching_dishes) ? r.matching_dishes : [];
          const d = matching[idx] as Record<string, unknown> | undefined;
          if (!d) continue;
          const id = String(d.id ?? '');
          if (!id || seen.has(id)) continue;
          seen.add(id);
          dishes.push({
            id,
            name: String(d.name ?? ''),
            restaurantId: restId,
            restaurantName: restName,
            etaMinutes: typeof d.eta_minutes === 'number' ? d.eta_minutes : eta,
            restaurantRating: rating,
            price: Number(d.price ?? 0),
            vegType: String(d.veg_type ?? 'veg'),
            jainFriendly: Boolean(d.jain_friendly),
            spiceLevel: Number(d.spice_level ?? 1),
            allergens: Array.isArray(d.allergens) ? d.allergens.map(String) : [],
          });
        }
      }
    }

    if (tc.name === 'get_menu' && Array.isArray(res.dishes) && res.restaurant) {
      const rest = res.restaurant as Record<string, unknown>;
      const restId = String(rest.id ?? '');
      const restName = String(rest.name ?? '');
      const eta = typeof rest.eta_minutes === 'number' ? rest.eta_minutes : undefined;
      const rating = typeof rest.rating === 'number' ? rest.rating : undefined;
      for (const d of res.dishes as Array<Record<string, unknown>>) {
        if (d.compatible_with_profile === false) continue;
        const id = String(d.id ?? '');
        if (!id || seen.has(id)) continue;
        seen.add(id);
        dishes.push({
          id,
          name: String(d.name ?? ''),
          restaurantId: restId,
          restaurantName: restName,
          etaMinutes: typeof d.eta_minutes === 'number' ? d.eta_minutes : eta,
          restaurantRating: rating,
          price: Number(d.price ?? 0),
          vegType: String(d.veg_type ?? 'veg'),
          jainFriendly: Boolean(d.jain_friendly),
          spiceLevel: Number(d.spice_level ?? 1),
          allergens: Array.isArray(d.allergens) ? d.allergens.map(String) : [],
        });
      }
    }
  }

  if (assistantText && assistantText.trim().length > 0) {
    const lowerText = assistantText.toLowerCase();
    const mentioned = dishes.filter((d) => {
      const dishLower = d.name.toLowerCase();
      const baseName = dishLower.replace(/\s*\([^)]*\)\s*/g, '').trim();
      const restLower = d.restaurantName.toLowerCase();
      const dishMatched = lowerText.includes(dishLower) || (baseName.length > 2 && lowerText.includes(baseName));
      const restMatched = !restLower || lowerText.includes(restLower) || !dishes.some((other) => lowerText.includes(other.restaurantName.toLowerCase()));
      return dishMatched && restMatched;
    });
    if (mentioned.length > 0) {
      return mentioned.slice(0, 6);
    }
  }

  return dishes.slice(0, 3);
}

