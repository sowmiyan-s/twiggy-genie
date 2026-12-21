import { describe, expect, it } from 'vitest';
import { extractDishesFromTraces, getRecommendationIndex } from './dishRecommendations';
import type { ToolCallTrace } from '../types/twiggy';

describe('visible dish recommendations', () => {
  it('resolves ordinal replies to the displayed position', () => {
    expect(getRecommendationIndex('1st')).toBe(0);
    expect(getRecommendationIndex('Add the second one')).toBe(1);
    expect(getRecommendationIndex('make it two')).toBeNull();
    expect(getRecommendationIndex('seven')).toBeNull();
  });

  it('interleaves restaurants and preserves dish-specific delivery estimates', () => {
    const trace: ToolCallTrace = {
      name: 'search_restaurants', args: {}, isError: false, durationMs: 0,
      result: { restaurants: [
        { id: 'r1', name: 'Cafe', eta_minutes: 20, matching_dishes: [
          { id: 'd1', name: 'Dosa', price: 120, eta_minutes: 25 },
          { id: 'd2', name: 'Idli', price: 100 },
        ] },
        { id: 'r2', name: 'Kitchen', eta_minutes: 30, matching_dishes: [
          { id: 'd3', name: 'Pav', price: 90 },
        ] },
      ] },
    };
    const dishes = extractDishesFromTraces([trace]);
    expect(dishes.map((d) => d.id)).toEqual(['d1', 'd3', 'd2']);
    expect(dishes.map((d) => d.etaMinutes)).toEqual([25, 30, 20]);
    expect(extractDishesFromTraces([trace, trace])).toHaveLength(3);
  });
});
