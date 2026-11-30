/**
 * Rolling average and trend, following the definitions in PRD.md section 4.
 * Pure functions: the runs are passed in.
 *
 * Every function throws if a rated run has an `endedAt` that is not an ISO 8601
 * timestamp with UTC offset. Such a run must be stopped when it is saved or imported.
 */

import { addDays, dayNumber, localDay, type Day } from './day';
import type { Run } from './types';

/** During pain or after pain. */
export type PainSeries = 'during' | 'after';

export type AverageWindow = 7 | 14;

export type RollingAverage = {
  /** Mean rating per run. Null when no run in the window has the rating. */
  average: number | null;
  /** Number of rated runs behind the average. */
  runCount: number;
};

export type RollingAveragePoint = RollingAverage & { day: Day };

export type Trend = 'improving' | 'worsening' | 'stable' | 'insufficient-data';

const TREND_DAYS = 7;
const TREND_MIN_RUNS = 2;

type Rating = { dayNumber: number; value: number };

/** The ratings of one series. A run without the rating is left out, never counted as 0. */
function ratings(runs: readonly Run[], series: PainSeries): Rating[] {
  const result: Rating[] = [];
  for (const run of runs) {
    const value = series === 'during' ? run.painDuring : run.painAfter;
    if (value !== null) {
      result.push({ dayNumber: dayNumber(localDay(run.endedAt)), value });
    }
  }
  return result;
}

/** Sum and count of the ratings in the `days` days up to and including `last`. */
function total(all: readonly Rating[], last: number, days: number): { sum: number; count: number } {
  let sum = 0;
  let count = 0;
  for (const rating of all) {
    if (rating.dayNumber > last - days && rating.dayNumber <= last) {
      sum += rating.value;
      count += 1;
    }
  }
  return { sum, count };
}

function average(all: readonly Rating[], last: number, window: AverageWindow): RollingAverage {
  const { sum, count } = total(all, last, window);
  return { average: count === 0 ? null : sum / count, runCount: count };
}

/** Rolling average for `day`: the mean over the runs that ended in the `window` days up to and including it. */
export function rollingAverage(
  runs: readonly Run[],
  day: Day,
  window: AverageWindow,
  series: PainSeries,
): RollingAverage {
  return average(ratings(runs, series), dayNumber(day), window);
}

/** Rolling average for every day from `from` to `to`, both included. Empty when `to` is before `from`. */
export function rollingAverageSeries(
  runs: readonly Run[],
  from: Day,
  to: Day,
  window: AverageWindow,
  series: PainSeries,
): RollingAveragePoint[] {
  const all = ratings(runs, series);
  const first = dayNumber(from);
  const last = dayNumber(to);
  const points: RollingAveragePoint[] = [];
  for (let number = first; number <= last; number += 1) {
    points.push({ day: addDays(from, number - first), ...average(all, number, window) });
  }
  return points;
}

/**
 * The last 7 days up to and including `day` compared with the 7 days before that.
 * Needs at least 2 rated runs in each week.
 */
export function trend(runs: readonly Run[], day: Day, series: PainSeries): Trend {
  const all = ratings(runs, series);
  const last = dayNumber(day);
  const lastWeek = total(all, last, TREND_DAYS);
  const previousWeek = total(all, last - TREND_DAYS, TREND_DAYS);
  if (lastWeek.count < TREND_MIN_RUNS || previousWeek.count < TREND_MIN_RUNS) {
    return 'insufficient-data';
  }
  // The difference between the two averages, times both counts. The ratings are whole
  // numbers, so this is exact, and a difference of exactly 0.5 is never rounded to stable.
  const scaledDifference = lastWeek.sum * previousWeek.count - previousWeek.sum * lastWeek.count;
  if (2 * Math.abs(scaledDifference) < lastWeek.count * previousWeek.count) {
    return 'stable';
  }
  return scaledDifference < 0 ? 'improving' : 'worsening';
}
