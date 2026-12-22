import { describe, it, expect } from 'vitest';
import { textMatchesToken } from './services/commerce';

describe('Food search relevance & typo tolerance', () => {
  it('matches biryani typos strictly to biryani dishes', () => {
    expect(textMatchesToken('Hyderabadi Veg Biryani', 'biryani')).toBe(true);
    expect(textMatchesToken('Chicken Dum Biryani', 'biryani')).toBe(true);
    expect(textMatchesToken('Hyderabadi Veg Biryani', 'briyani')).toBe(true);
    expect(textMatchesToken('Paneer Biryani', 'biriyani')).toBe(true);

    // Must NOT match unrelated dishes
    expect(textMatchesToken('Gulab Jamun', 'biryani')).toBe(false);
    expect(textMatchesToken('Masala Dosa', 'biryani')).toBe(false);
    expect(textMatchesToken('Butter Naan', 'biryani')).toBe(false);
    expect(textMatchesToken('Kadai Paneer', 'biryani')).toBe(false);
  });

  it('matches common Indian food typos with fuzzy matching', () => {
    expect(textMatchesToken('Kadai Paneer', 'panner')).toBe(true);
    expect(textMatchesToken('Mysore Masala Dosa', 'dosai')).toBe(true);
    expect(textMatchesToken('Chicken Tikka Masala', 'chiken')).toBe(true);
    expect(textMatchesToken('Paneer Tikka', 'masla')).toBe(false);
  });
});
