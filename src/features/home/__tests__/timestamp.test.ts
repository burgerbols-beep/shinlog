import { localDay } from '@/domain/day';

import { formatTimestamp } from '../timestamp';

// The instant 2026-11-30 19:10:00 UTC, whatever the time zone of the machine.
const INSTANT = new Date(Date.UTC(2026, 10, 30, 19, 10, 0));

describe('formatTimestamp', () => {
  it('writes the instant in the given offset', () => {
    expect(formatTimestamp(INSTANT, 60)).toBe('2026-11-30T20:10:00+01:00');
    expect(formatTimestamp(INSTANT, 0)).toBe('2026-11-30T19:10:00+00:00');
    expect(formatTimestamp(INSTANT, -300)).toBe('2026-11-30T14:10:00-05:00');
    expect(formatTimestamp(INSTANT, 330)).toBe('2026-12-01T00:40:00+05:30');
    expect(formatTimestamp(INSTANT, -570)).toBe('2026-11-30T09:40:00-09:30');
  });

  it('moves the date across midnight with the offset', () => {
    expect(formatTimestamp(INSTANT, 300)).toBe('2026-12-01T00:10:00+05:00');
    expect(formatTimestamp(new Date(Date.UTC(2026, 0, 1, 0, 30, 5)), -60)).toBe(
      '2025-12-31T23:30:05-01:00',
    );
  });

  it('defaults to the phone offset and keeps the same instant', () => {
    const text = formatTimestamp(INSTANT);
    expect(Date.parse(text)).toBe(INSTANT.getTime());
    expect(() => localDay(text)).not.toThrow();
  });
});
