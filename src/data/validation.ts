import { isPainRating, PAIN_MAX, PAIN_MIN, type Run } from '@/domain/types';

export type ValidationIssue = {
  field: keyof Run;
  message: string;
};

export class RunValidationError extends Error {
  readonly issues: readonly ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    super(`Invalid run: ${issues.map((issue) => `${issue.field} ${issue.message}`).join('; ')}`);
    this.name = 'RunValidationError';
    this.issues = issues;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Date and time with seconds optional, fraction optional, and a required offset: Z or an
// offset from -12:00 to +14:00, the range used in practice.
const TIMESTAMP_WITH_OFFSET =
  /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|\+(0\d|1[0-3]):[0-5]\d|\+14:00|-(0\d|1[01]):[0-5]\d|-12:00)$/;

/**
 * Milliseconds since the epoch for an ISO 8601 timestamp with a UTC offset, or null if
 * the text is not one. Rejects dates that do not exist, such as 30 February, which
 * `Date.parse` would roll over into March.
 */
export function parseTimestampWithOffset(value: string): number | null {
  const match = TIMESTAMP_WITH_OFFSET.exec(value);
  if (!match) return null;

  const [, year, month, day] = match.map(Number);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (calendarDate.getUTCMonth() !== month - 1 || calendarDate.getUTCDate() !== day) return null;

  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

function show(value: unknown): string {
  return typeof value === 'string' ? `"${value}"` : String(value);
}

/** Checks every field of a run. Throws `RunValidationError` listing all problems found. */
export function validateRun(run: Run): void {
  const issues: ValidationIssue[] = [];
  const add = (field: keyof Run, message: string) => issues.push({ field, message });

  if (typeof run.id !== 'string' || !UUID.test(run.id)) {
    add('id', `must be a UUID, got ${show(run.id)}`);
  }

  if (typeof run.endedAt !== 'string' || parseTimestampWithOffset(run.endedAt) === null) {
    add('endedAt', `must be an ISO 8601 timestamp with a UTC offset, got ${show(run.endedAt)}`);
  }

  if (run.distanceKm !== null && !(Number.isFinite(run.distanceKm) && run.distanceKm >= 0)) {
    add('distanceKm', `must be a number of 0 or more, or empty, got ${show(run.distanceKm)}`);
  }

  if (run.durationS !== null && !(Number.isInteger(run.durationS) && run.durationS >= 0)) {
    add('durationS', `must be a whole number of 0 or more, or empty, got ${show(run.durationS)}`);
  }

  for (const field of ['painDuring', 'painAfter'] as const) {
    const value = run[field];
    if (value !== null && !isPainRating(value)) {
      add(field, `must be a whole number from ${PAIN_MIN} to ${PAIN_MAX}, got ${show(value)}`);
    }
  }

  if (run.painAfterAt !== null) {
    if (typeof run.painAfterAt !== 'string' || parseTimestampWithOffset(run.painAfterAt) === null) {
      add(
        'painAfterAt',
        `must be an ISO 8601 timestamp with a UTC offset, got ${show(run.painAfterAt)}`,
      );
    } else if (run.painAfter === null) {
      add('painAfterAt', 'must be empty while painAfter is empty');
    }
  }

  if (run.source !== 'manual' && run.source !== 'health') {
    add('source', `must be "manual" or "health", got ${show(run.source)}`);
  }

  if (run.healthId !== null && (typeof run.healthId !== 'string' || !UUID.test(run.healthId))) {
    add('healthId', `must be a UUID or empty, got ${show(run.healthId)}`);
  }

  if (run.note !== null && typeof run.note !== 'string') {
    add('note', `must be text or empty, got ${show(run.note)}`);
  }

  if (issues.length > 0) throw new RunValidationError(issues);
}
