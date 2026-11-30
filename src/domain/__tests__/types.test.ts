import { isPainRating } from '../types';

describe('isPainRating', () => {
  it.each([0, 1, 5, 10])('accepts %p', (value) => {
    expect(isPainRating(value)).toBe(true);
  });

  it.each([-1, 11, 3.5, Number.NaN, '4', null, undefined])('rejects %p', (value) => {
    expect(isPainRating(value)).toBe(false);
  });
});
