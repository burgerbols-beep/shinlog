/**
 * Shared types for a run. Fields and meaning follow PRD.md section 4.1.
 * The CSV format uses the same fields in snake_case, in the same order.
 */

export const PAIN_MIN = 0;
export const PAIN_MAX = 10;

/** Whole number from 0 (pain-free) to 10. */
export type PainRating = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type RunSource = 'manual' | 'health';

export type Run = {
  /** UUID. */
  id: string;
  /** When the run ended. ISO 8601 with UTC offset, for example 2026-11-30T18:05:00+01:00. */
  endedAt: string;
  /** Distance in kilometres. */
  distanceKm: number | null;
  /** Duration in whole seconds. */
  durationS: number | null;
  /** Worst pain during the run. Null until rated, as for a run imported from Apple Health. */
  painDuring: PainRating | null;
  /** Pain about 2 hours after the run. Null while pending. */
  painAfter: PainRating | null;
  /** When the after rating was given. ISO 8601 with UTC offset. */
  painAfterAt: string | null;
  source: RunSource;
  /** UUID of the Apple Health workout the run is linked to. */
  healthId: string | null;
  note: string | null;
};

export function isPainRating(value: unknown): value is PainRating {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= PAIN_MIN && value <= PAIN_MAX
  );
}
