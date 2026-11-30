import { rollingAverage, rollingAverageSeries, trend } from '../averages';
import type { PainRating, Run } from '../types';

let nextId = 0;

/** A run on the given day of November 2026, ended at 18:00 +01:00 unless a full timestamp is given. */
function run(
  day: number | string,
  painDuring: PainRating | null,
  painAfter: PainRating | null = null,
): Run {
  const endedAt =
    typeof day === 'string' ? day : `2026-11-${String(day).padStart(2, '0')}T18:00:00+01:00`;
  nextId += 1;
  return {
    id: `run-${nextId}`,
    endedAt,
    distanceKm: null,
    durationS: null,
    painDuring,
    painAfter,
    painAfterAt: null,
    source: 'manual',
    healthId: null,
    note: null,
  };
}

describe('rollingAverage', () => {
  const runs = [run(1, 5), run(3, 6), run(9, 2)];

  it('averages the runs in the 7 days up to and including the day', () => {
    expect(rollingAverage(runs, '2026-11-09', 7, 'during')).toEqual({ average: 4, runCount: 2 });
  });

  it('averages the runs in the 14 days up to and including the day', () => {
    const result = rollingAverage(runs, '2026-11-09', 14, 'during');
    expect(result.runCount).toBe(3);
    expect(result.average).toBeCloseTo(4.33, 2);
  });

  it('includes the first day of the window and leaves out the day before it', () => {
    // The 7-day window for day 9 is day 3 to day 9.
    expect(rollingAverage([run(3, 6)], '2026-11-09', 7, 'during').runCount).toBe(1);
    expect(rollingAverage([run(2, 6)], '2026-11-09', 7, 'during').runCount).toBe(0);
  });

  it('leaves out runs after the day', () => {
    expect(rollingAverage([run(10, 6)], '2026-11-09', 7, 'during').runCount).toBe(0);
  });

  it('averages per run, not per day', () => {
    const sameDay = [run(8, 2), run(8, 4), run(9, 9)];
    expect(rollingAverage(sameDay, '2026-11-09', 7, 'during')).toEqual({ average: 5, runCount: 3 });
  });

  it('does not count a run without an after rating in the after series', () => {
    const mixed = [run(8, 4, 6), run(9, 8, null)];
    expect(rollingAverage(mixed, '2026-11-09', 7, 'after')).toEqual({ average: 6, runCount: 1 });
    expect(rollingAverage(mixed, '2026-11-09', 7, 'during')).toEqual({ average: 6, runCount: 2 });
  });

  it('gives no value, not 0, for a window without rated runs', () => {
    expect(rollingAverage([], '2026-11-09', 7, 'during')).toEqual({ average: null, runCount: 0 });
    expect(rollingAverage([run(9, 3, null)], '2026-11-09', 7, 'after')).toEqual({
      average: null,
      runCount: 0,
    });
  });

  it('tells a rating of 0 apart from no rating', () => {
    expect(rollingAverage([run(9, 0)], '2026-11-09', 7, 'during')).toEqual({
      average: 0,
      runCount: 1,
    });
  });

  it('places a run at 23:30 +01:00 on its local date', () => {
    const late = [run('2026-11-02T23:30:00+01:00', 7)];
    // Local day 2 is outside the window that starts on day 3.
    expect(rollingAverage(late, '2026-11-09', 7, 'during').runCount).toBe(0);
    expect(rollingAverage(late, '2026-11-08', 7, 'during').runCount).toBe(1);
  });

  it('places a run just after local midnight on the local date, not the UTC date', () => {
    // 00:30 +01:00 on day 3 is 23:30 UTC on day 2.
    const early = [run('2026-11-03T00:30:00+01:00', 7)];
    expect(rollingAverage(early, '2026-11-09', 7, 'during').runCount).toBe(1);
  });

  it('places a run late in the evening west of UTC on the local date, not the UTC date', () => {
    // 23:30 -05:00 on day 2 is 04:30 UTC on day 3.
    const late = [run('2026-11-02T23:30:00-05:00', 7)];
    expect(rollingAverage(late, '2026-11-09', 7, 'during').runCount).toBe(0);
  });
});

describe('rollingAverageSeries', () => {
  const runs = [run(1, 5), run(3, 6), run(9, 2)];

  it('gives one entry per day, from and to included', () => {
    const series = rollingAverageSeries(runs, '2026-11-01', '2026-11-04', 7, 'during');
    expect(series).toEqual([
      { day: '2026-11-01', average: 5, runCount: 1 },
      { day: '2026-11-02', average: 5, runCount: 1 },
      { day: '2026-11-03', average: 5.5, runCount: 2 },
      { day: '2026-11-04', average: 5.5, runCount: 2 },
    ]);
  });

  it('matches rollingAverage for every day', () => {
    const series = rollingAverageSeries(runs, '2026-10-28', '2026-11-25', 14, 'during');
    expect(series).toHaveLength(29);
    for (const point of series) {
      expect({ average: point.average, runCount: point.runCount }).toEqual(
        rollingAverage(runs, point.day, 14, 'during'),
      );
    }
  });

  it('has no value on days without rated runs in the window', () => {
    const series = rollingAverageSeries([run(1, 5)], '2026-11-07', '2026-11-08', 7, 'during');
    expect(series).toEqual([
      { day: '2026-11-07', average: 5, runCount: 1 },
      { day: '2026-11-08', average: null, runCount: 0 },
    ]);
  });

  it('is empty when the range ends before it starts', () => {
    expect(rollingAverageSeries(runs, '2026-11-05', '2026-11-04', 7, 'during')).toEqual([]);
  });
});

describe('trend', () => {
  // Seen from day 14: the last week is day 8 to 14, the week before is day 1 to 7.
  const today = '2026-11-14';
  const previousWeekAtFive = [run(2, 5), run(5, 5)];

  it('is improving when the last week is at least 0.5 lower', () => {
    expect(trend([...previousWeekAtFive, run(9, 4), run(12, 4)], today, 'during')).toBe('improving');
  });

  it('is stable when the difference is under 0.5', () => {
    // 5 + 5 + 5 + 4 + 4 = 23 over 5 runs = 4.6
    const lastWeek = [run(8, 5), run(9, 5), run(10, 5), run(11, 4), run(12, 4)];
    expect(trend([...previousWeekAtFive, ...lastWeek], today, 'during')).toBe('stable');
  });

  it('is worsening when the last week is at least 0.5 higher', () => {
    expect(trend([...previousWeekAtFive, run(9, 5), run(12, 6)], today, 'during')).toBe('worsening');
  });

  it('is not stable when the difference is exactly 0.5', () => {
    expect(trend([...previousWeekAtFive, run(9, 4), run(12, 5)], today, 'during')).toBe('improving');
  });

  it('decides at the 0.5 limit without rounding error', () => {
    // Previous week 13 / 3 = 4.33, last week 29 / 6 = 4.83: the difference is exactly 0.5.
    const previousWeek = [run(1, 4), run(2, 4), run(3, 5)];
    const lastWeek = [run(8, 5), run(9, 5), run(10, 5), run(11, 5), run(12, 5), run(13, 4)];
    expect(trend([...previousWeek, ...lastWeek], today, 'during')).toBe('worsening');
    // One run fewer in the last week: 24 / 5 = 4.8, a difference of 0.47.
    expect(trend([...previousWeek, ...lastWeek.slice(1)], today, 'during')).toBe('stable');
  });

  it('puts day 7 in the week before and day 8 in the last week', () => {
    // Both weeks have two runs only if day 7 and day 8 land on each side of the split.
    const runs = [run(1, 5), run(7, 5), run(8, 4), run(14, 4)];
    expect(trend(runs, today, 'during')).toBe('improving');
  });

  it('leaves out the day before the week before, and the day after today', () => {
    const tooEarly = [run('2026-10-31T18:00:00+01:00', 5), run(7, 5), run(8, 4), run(14, 4)];
    expect(trend(tooEarly, today, 'during')).toBe('insufficient-data');
    const tooLate = [run(1, 5), run(7, 5), run(8, 4), run(15, 4)];
    expect(trend(tooLate, today, 'during')).toBe('insufficient-data');
  });

  it('has too little data with one rated run in the last week', () => {
    expect(trend([...previousWeekAtFive, run(9, 4)], today, 'during')).toBe('insufficient-data');
  });

  it('has too little data with one rated run in the week before', () => {
    expect(trend([run(2, 5), run(9, 4), run(12, 4)], today, 'during')).toBe('insufficient-data');
  });

  it('has too little data without runs', () => {
    expect(trend([], today, 'during')).toBe('insufficient-data');
  });

  it('counts only runs with the rating of the series', () => {
    const runs = [run(2, 5, 5), run(5, 5, 5), run(9, 4, 2), run(12, 4, null)];
    expect(trend(runs, today, 'during')).toBe('improving');
    expect(trend(runs, today, 'after')).toBe('insufficient-data');
  });

  it('leaves out runs older than the two weeks', () => {
    const runs = [run('2026-10-31T18:00:00+01:00', 5), run(5, 5), run(9, 4), run(12, 4)];
    expect(trend(runs, today, 'during')).toBe('insufficient-data');
  });
});
