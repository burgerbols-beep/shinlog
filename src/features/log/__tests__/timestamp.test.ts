import { parseTimestampWithOffset } from '@/data/validation';

import { formatLocalTimestamp } from '../timestamp';

describe('formatLocalTimestamp', () => {
  it.each([
    new Date(2026, 10, 30, 18, 5, 9),
    new Date(2026, 10, 30, 0, 30, 0),
    new Date(2026, 6, 1, 23, 59, 59),
    new Date(2026, 0, 1, 0, 0, 0),
  ])('writes the local wall-clock time of %p with its offset', (date) => {
    const text = formatLocalTimestamp(date);
    const pad = (value: number) => String(value).padStart(2, '0');
    const offset = -date.getTimezoneOffset();
    const expectedOffset = `${offset >= 0 ? '+' : '-'}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;

    expect(text).toBe(
      `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T` +
        `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${expectedOffset}`,
    );
  });

  it('keeps the local date, not the UTC date, for a run just after midnight', () => {
    const justAfterMidnight = new Date(2026, 11, 1, 0, 30, 0);
    expect(formatLocalTimestamp(justAfterMidnight).slice(0, 10)).toBe('2026-12-01');
  });

  it('gives the same instant back, in the format the data layer accepts', () => {
    const date = new Date(2026, 10, 30, 18, 5, 9);
    expect(parseTimestampWithOffset(formatLocalTimestamp(date))).toBe(date.getTime());
  });

  it('drops milliseconds', () => {
    const date = new Date(2026, 10, 30, 18, 5, 9, 750);
    expect(formatLocalTimestamp(date)).toMatch(/T18:05:09[+-]\d{2}:\d{2}$/);
  });
});
