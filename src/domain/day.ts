/**
 * Calendar days, following PRD.md section 4.1: a run belongs to the calendar day of
 * `ended_at` in the offset stored with it.
 */

/** A calendar day as YYYY-MM-DD. */
export type Day = string;

const MS_PER_DAY = 86_400_000;
const TIMESTAMP = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Days since 1970-01-01, so that days can be compared and subtracted. */
export function dayNumber(day: Day): number {
  const match = DAY.exec(day);
  if (match) {
    const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const ms = Date.UTC(year, month - 1, date);
    const parsed = new Date(ms);
    // Date.UTC rolls 02-31 over to March, so check that the parts survived.
    if (parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === date) {
      return ms / MS_PER_DAY;
    }
  }
  throw new Error(`Not a calendar day: ${JSON.stringify(day)}`);
}

function dayFromNumber(number: number): Day {
  return new Date(number * MS_PER_DAY).toISOString().slice(0, 10);
}

/**
 * The local calendar day of an ISO 8601 timestamp with UTC offset. The date part is
 * already written in the stored offset, so it is read as it stands and never converted.
 */
export function localDay(timestamp: string): Day {
  const match = TIMESTAMP.exec(timestamp);
  if (!match) {
    throw new Error(`Not an ISO 8601 timestamp with UTC offset: ${JSON.stringify(timestamp)}`);
  }
  dayNumber(match[1]);
  return match[1];
}

export function addDays(day: Day, days: number): Day {
  return dayFromNumber(dayNumber(day) + days);
}
