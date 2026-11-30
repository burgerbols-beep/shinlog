/**
 * Formats a moment as ISO 8601 in the phone's own time zone, with its UTC offset,
 * for example 2026-11-30T18:05:00+01:00.
 *
 * Do not use `Date.prototype.toISOString()` for `Run.endedAt`: it writes UTC, and
 * PRD.md 4.1 takes the calendar day of a run from the stored offset. A run at 00:30
 * in Norway written as UTC would land on the day before.
 */
export function formatLocalTimestamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');

  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absolute = Math.abs(offsetMinutes);

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`
  );
}
