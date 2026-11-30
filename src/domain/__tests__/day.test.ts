import { addDays, localDay, today } from '../day';

describe('localDay', () => {
  it('uses the date written in the stored offset, not the UTC date', () => {
    // 00:30 at +01:00 is 23:30 the day before in UTC.
    expect(localDay('2026-11-30T23:30:00+01:00')).toBe('2026-11-30');
    expect(localDay('2026-12-01T00:30:00+01:00')).toBe('2026-12-01');
  });

  it('keeps the local date when UTC has already passed midnight', () => {
    expect(localDay('2026-11-30T23:30:00-05:00')).toBe('2026-11-30');
  });

  it('accepts Z as the offset', () => {
    expect(localDay('2026-11-30T23:30:00Z')).toBe('2026-11-30');
  });

  it('accepts a timestamp without seconds', () => {
    expect(localDay('2026-11-30T23:30+01:00')).toBe('2026-11-30');
  });

  it.each([
    '',
    '2026-11-30',
    '30.11.2026 18:05',
    '2026-02-31T10:00:00+01:00',
    '2026-11-30T18:05:00',
    '2026-11-30T25:05:00+01:00',
    '2026-11-30T18:05:00+99:99',
  ])(
    'rejects %p',
    (value) => {
      expect(() => localDay(value)).toThrow();
    },
  );
});

describe('addDays', () => {
  it('moves across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-11-30', 0)).toBe('2026-11-30');
  });

  it('rejects a day that does not exist', () => {
    expect(() => addDays('2026-02-31', 1)).toThrow();
  });
});

describe('today', () => {
  // Dates built from local parts, so the tests hold in any time zone. In every zone but
  // UTC, one of the first two has another UTC date than local date.
  it('gives the local date just after local midnight', () => {
    expect(today(new Date(2026, 10, 30, 0, 30))).toBe('2026-11-30');
  });

  it('gives the local date just before local midnight', () => {
    expect(today(new Date(2026, 10, 30, 23, 30))).toBe('2026-11-30');
  });

  it('pads month and day', () => {
    expect(today(new Date(2026, 2, 5, 12, 0))).toBe('2026-03-05');
  });
});
