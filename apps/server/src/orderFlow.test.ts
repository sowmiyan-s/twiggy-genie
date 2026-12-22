import { describe, expect, it } from 'vitest';
import { requestedBudget } from './agent/orderFlow';

describe('Requested order budget', () => {
  it('reads explicit rupee limits', () => {
    expect(requestedBudget([{ role: 'user', content: 'Order spicy food under ₹300' }])).toBe(300);
    expect(requestedBudget([{ role: 'user', content: 'Dinner with a budget of INR 2,500' }])).toBe(2500);
    expect(requestedBudget([{ role: 'user', content: 'Show my past orders' }])).toBeNull();
    expect(requestedBudget([{ role: 'user', content: 'Order lunch within 30 minutes' }])).toBeNull();
  });
});
