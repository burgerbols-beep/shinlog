import { draftToNewRun, EMPTY_DRAFT } from '../draft';
import { formatLocalTimestamp } from '../timestamp';

const now = new Date(2026, 10, 30, 18, 5, 0);

describe('draftToNewRun', () => {
  it('makes a manual run with only the pain, ended now, without an after rating', () => {
    const result = draftToNewRun({ ...EMPTY_DRAFT, painDuring: 4 }, now);

    expect(result).toEqual({
      ok: true,
      run: {
        endedAt: formatLocalTimestamp(now),
        source: 'manual',
        painDuring: 4,
        distanceKm: null,
        durationS: null,
        note: null,
      },
    });
    expect(result.ok && 'painAfter' in result.run).toBe(false);
  });

  it('accepts a rating of 0', () => {
    expect(draftToNewRun({ ...EMPTY_DRAFT, painDuring: 0 }, now)).toMatchObject({
      ok: true,
      run: { painDuring: 0 },
    });
  });

  it('uses a picked end time in the past', () => {
    const earlier = new Date(2026, 10, 30, 7, 15, 0);
    const result = draftToNewRun({ ...EMPTY_DRAFT, painDuring: 2, endedAt: earlier }, now);
    expect(result).toMatchObject({ ok: true, run: { endedAt: formatLocalTimestamp(earlier) } });
  });

  it('refuses an end time in the future', () => {
    const later = new Date(now.getTime() + 60_000);
    expect(draftToNewRun({ ...EMPTY_DRAFT, painDuring: 2, endedAt: later }, now)).toEqual({
      ok: false,
      errors: { endedAt: 'End time cannot be in the future' },
    });
  });

  it('accepts an end time equal to now', () => {
    expect(draftToNewRun({ ...EMPTY_DRAFT, painDuring: 2, endedAt: now }, now).ok).toBe(true);
  });

  it('refuses a run without a pain rating', () => {
    expect(draftToNewRun(EMPTY_DRAFT, now)).toEqual({
      ok: false,
      errors: { painDuring: 'Choose how much it hurt during the run' },
    });
  });

  it('reads the optional fields', () => {
    const result = draftToNewRun(
      { ...EMPTY_DRAFT, painDuring: 3, distance: '7,5', duration: '45:30', note: ' hills ' },
      now,
    );
    expect(result).toMatchObject({
      ok: true,
      run: { distanceKm: 7.5, durationS: 2730, note: 'hills' },
    });
  });

  it('lists every problem at once', () => {
    const result = draftToNewRun({ ...EMPTY_DRAFT, distance: 'far', duration: '45:99' }, now);
    expect(result.ok).toBe(false);
    expect(Object.keys(result.ok ? {} : result.errors).sort()).toEqual([
      'distance',
      'duration',
      'painDuring',
    ]);
  });
});
