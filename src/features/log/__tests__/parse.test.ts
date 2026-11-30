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

  it('accepts 300 km and refuses more', () => {
    expect(parseDistanceKm('300')).toEqual({ value: 300 });
    expect(parseDistanceKm('300,1').error).toBe('Distance must be 300 km or less');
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

  it('accepts 48 hours and refuses more, as a typing slip', () => {
    expect(parseDurationS('48:00:00')).toEqual({ value: 172800 });
    expect(parseDurationS('4530').error).toBe('Duration must be 48 hours or less');
    expect(parseDurationS('48:00:01').error).toBe('Duration must be 48 hours or less');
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
