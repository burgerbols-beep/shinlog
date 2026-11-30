/** An ISO 8601 timestamp with UTC offset, as the data layer stores them. Pure. */

const MS_PER_MINUTE = 60_000;

function pad(value: number): string {
  return String(Math.abs(value)).padStart(2, '0');
}

/**
 * `now` written in the given UTC offset, for example 2026-11-30T20:10:00+01:00.
 * `offsetMinutes` is east of UTC (+60 for +01:00) and defaults to the phone's current
 * offset, from `Date#getTimezoneOffset` (which has the opposite sign).
 */
export function formatTimestamp(now: Date, offsetMinutes: number = -now.getTimezoneOffset()): string {
  // Shift the instant by the offset, then read its UTC parts: they are the local parts.
  const shifted = new Date(now.getTime() + offsetMinutes * MS_PER_MINUTE);
  const date = `${String(shifted.getUTCFullYear()).padStart(4, '0')}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
  const time = `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`;
  const sign = offsetMinutes < 0 ? '-' : '+';
  const offset = `${sign}${pad(Math.trunc(Math.abs(offsetMinutes) / 60))}:${pad(Math.abs(offsetMinutes) % 60)}`;
  return `${date}T${time}${offset}`;
}
