import type { NewRun } from '@/data';
import type { PainRating } from '@/domain/types';

import { parseDistanceKm, parseDurationS, parseNote } from './parse';
import { formatLocalTimestamp } from './timestamp';

/** What the log screen holds before the run is saved. */
export type RunDraft = {
  painDuring: PainRating | null;
  /** The end time the user picked, or null for "now", read when the run is saved. */
  endedAt: Date | null;
  distance: string;
  duration: string;
  note: string;
};

export const EMPTY_DRAFT: RunDraft = {
  painDuring: null,
  endedAt: null,
  distance: '',
  duration: '',
  note: '',
};

export type DraftErrors = Partial<Record<'painDuring' | 'endedAt' | 'distance' | 'duration', string>>;

export type DraftResult = { ok: true; run: NewRun } | { ok: false; errors: DraftErrors };

/**
 * Turns the screen's draft into a new manual run, or lists what is wrong.
 * `now` is the moment of saving. It is the end time when none was picked, and no
 * end time may be after it.
 */
export function draftToNewRun(draft: RunDraft, now: Date): DraftResult {
  const errors: DraftErrors = {};

  if (draft.painDuring === null) errors.painDuring = 'Choose how much it hurt during the run';

  const endedAt = draft.endedAt ?? now;
  if (endedAt.getTime() > now.getTime()) errors.endedAt = 'End time cannot be in the future';

  const distance = parseDistanceKm(draft.distance);
  if (distance.error) errors.distance = distance.error;

  const duration = parseDurationS(draft.duration);
  if (duration.error) errors.duration = duration.error;

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    run: {
      endedAt: formatLocalTimestamp(endedAt),
      source: 'manual',
      painDuring: draft.painDuring,
      distanceKm: distance.value ?? null,
      durationS: duration.value ?? null,
      note: parseNote(draft.note),
    },
  };
}
