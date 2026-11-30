import { parseDistanceKm, parseDurationS, parseNote } from '../parse';

describe('parseDistanceKm', () => {
  it.each([
    ['', null],
    ['   ', null],
    ['7', 7],
    ['7.5', 7.5],
    ['7,5', 7.5],
    [' 10,25 ', 10.25],
  ])('reads %p as %p', (text, value) => {
    expect(parseDistanceKm(text)).toEqual({ value });
  });

  it.each(['0', '0,0', 'abc', '7.5km', '-3', '1.2.3', '7,'])('refuses %p', (text) => {
    expect(parseDistanceKm(text).error).toEqual(expect.any(String));
  });
});

describe('parseDurationS', () => {
  it.each([
    ['', null],
    ['45', 2700],
    ['45:30', 2730],
    ['90:00', 5400],
    ['1:05:30', 3930],
    ['0:45', 45],
  ])('reads %p as %p seconds', (text, value) => {
    expect(parseDurationS(text)).toEqual({ value });
  });

  it.each(['0', '0:00', '45:60', '1:60:00', '45:5', 'abc', '1:2:3:4', '45.5', ':30'])(
    'refuses %p',
    (text) => {
      expect(parseDurationS(text).error).toEqual(expect.any(String));
    },
  );
});

describe('parseNote', () => {
  it('stores an empty note as no note', () => {
    expect(parseNote('  ')).toBeNull();
  });

  it('trims spaces around the note', () => {
    expect(parseNote('  sore left shin ')).toBe('sore left shin');
  });
});
