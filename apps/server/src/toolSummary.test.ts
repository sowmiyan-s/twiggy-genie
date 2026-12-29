import { describe, expect, it } from 'vitest';
import { summarizeToolTraces } from './agent/toolSummary';
import type { AuthUser } from './services/auth';
import type { ToolCallTrace } from './agent/genie';

const baseUser: AuthUser = {
  id: 'u1',
  email: 'test@twiggy.test',
  name: 'Test User',
  role: 'USER',
  city: 'Hyderabad',
  address: 'Banjara Hills',
  lat: 17.4156,
  lng: 78.4347,
  diet: 'veg',
  allergens: [],
  defaultBudget: 500,
};

describe('summarizeToolTraces', () => {
  it('summarizes a successful location update instead of showing an error', () => {
    const traces: ToolCallTrace[] = [
      {
        name: 'update_account',
        args: { city: 'Hyderabad', address: null, diet: null, allergens: null, add_allergens: null, remove_allergens: null, defaultBudget: null, name: null },
        result: { ...baseUser, city: 'Hyderabad', address: 'Banjara Hills' },
        isError: false,
        durationMs: 42,
      },
    ];
    expect(summarizeToolTraces(traces, baseUser)).toBe(
      'Your delivery location is now set to Hyderabad (Banjara Hills). How can I help you next?',
    );
  });

  it('summarizes cart addition while skipping duplicate preview when finishOrderPreview handles it', () => {
    const traces: ToolCallTrace[] = [
      { name: 'add_to_cart', args: { dish_id: 'D001', quantity: 1 }, result: { total: 250 }, isError: false, durationMs: 20 },
      { name: 'preview_order', args: {}, result: { total: 250, requires_high_value_confirmation: false }, isError: false, durationMs: 15 },
    ];
    expect(summarizeToolTraces(traces, baseUser, { skipPreview: true })).toBe(
      'Added the item to your cart.',
    );
  });

  it('reports the underlying error when all tool calls failed', () => {
    const traces: ToolCallTrace[] = [
      {
        name: 'add_to_cart',
        args: { dish_id: 'D999', quantity: 1 },
        result: { error: 'Dish conflicts with your veg diet.' },
        isError: true,
        durationMs: 10,
      },
    ];
    expect(summarizeToolTraces(traces, baseUser)).toBe(
      "I couldn't complete that: Dish conflicts with your veg diet.",
    );
  });

  it('returns empty string when there are no traces', () => {
    expect(summarizeToolTraces([], baseUser)).toBe('');
  });
});
