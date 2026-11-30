/**
 * Reading the optional text fields on the log screen. Each function returns
 * `{ value }` with null for an empty field, never 0, or `{ error }` with a message
 * to show under the field.
 */

export type Parsed<T> = { value: T | null; error?: undefined } | { value?: undefined; error: string };

/** Kilometres. Accepts a comma or a point as decimal separator, as Norwegian keyboards give a comma. */
export function parseDistanceKm(text: string): Parsed<number> {
  const trimmed = text.trim();
  if (trimmed === '') return { value: null };

  if (!/^\d+([.,]\d+)?$/.test(trimmed)) {
    return { error: 'Enter the distance in kilometres, for example 7.5' };
  }
  const value = Number(trimmed.replace(',', '.'));
  if (value <= 0) return { error: 'Distance must be more than 0' };
  return { value };
}

/**
 * Whole seconds. Accepts the formats a running watch shows:
 * minutes ("45"), minutes and seconds ("45:30"), or hours, minutes and seconds ("1:05:30").
 */
export function parseDurationS(text: string): Parsed<number> {
  const trimmed = text.trim();
  if (trimmed === '') return { value: null };

  const invalid = { error: 'Enter minutes (45), mm:ss (45:30) or h:mm:ss (1:05:30)' };

  if (/^\d+$/.test(trimmed)) {
    const minutes = Number(trimmed);
    return minutes > 0 ? { value: minutes * 60 } : { error: 'Duration must be more than 0' };
  }

  const parts = trimmed.split(':');
  if (parts.length < 2 || parts.length > 3 || !parts.every((part) => /^\d+$/.test(part))) {
    return invalid;
  }

  const numbers = parts.map(Number);
  const [hours, minutes, seconds] = numbers.length === 3 ? numbers : [0, ...numbers];
  // The leading part may be any size. The parts after it are clock fields.
  if (seconds > 59 || (numbers.length === 3 && minutes > 59)) return invalid;
  if (parts.slice(1).some((part) => part.length !== 2)) return invalid;

  const total = hours * 3600 + minutes * 60 + seconds;
  return total > 0 ? { value: total } : { error: 'Duration must be more than 0' };
}

/** Free text. Empty or only spaces is stored as no note. */
export function parseNote(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === '' ? null : trimmed;
}
