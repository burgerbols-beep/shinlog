import { parseRatingText } from '../rating-text';

describe('parseRatingText', () => {
  it.each([
    ['0', 0],
    ['7', 7],
    ['10', 10],
    [' 4', 4],
    ['4 ', 4],
    ['4\n', 4],
  ])('reads %p as %p', (text, rating) => {
    expect(parseRatingText(text)).toBe(rating);
  });

  it.each(['', ' ', '11', '-1', '3.5', '3,5', '07', 'seven', '4/10', '4 5', '1e1', '٤'])(
    'rejects %p',
    (text) => {
      expect(parseRatingText(text)).toBeNull();
    },
  );
});
