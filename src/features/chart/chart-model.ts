/**
 * Everything the trend chart needs to draw, as plain data. No React, Expo or SVG imports.
 * The average lines come straight from `rollingAverageSeries`; nothing is averaged here.
 */

import { rollingAverageSeries, type AverageWindow, type PainSeries } from '@/domain/averages';
import { addDays, dayNumber, localDay, type Day } from '@/domain/day';
import { PAIN_MAX, PAIN_MIN, type Run } from '@/domain/types';

export type ChartRange = '4w' | '3m' | 'all';

export const WINDOWS: readonly AverageWindow[] = [7, 14];

const RANGE_DAYS = { '4w': 28, '3m': 91 } as const;
/** Span of the "all" range when there are no runs. */
const DEFAULT_ALL_DAYS = 28;

export const RANGE_LABEL: Record<ChartRange, string> = {
  '4w': 'last 4 weeks',
  '3m': 'last 3 months',
  all: 'all time',
};

const SERIES_LABEL: Record<PainSeries, string> = {
  during: 'Pain during runs',
  after: 'Pain after runs',
};

/** A rated run: `offset` is whole days from the first day of the range. */
export type RunPoint = { day: Day; offset: number; rating: number };

/** One day of an average line. */
export type LinePoint = { day: Day; offset: number; value: number };

/** A run of consecutive days that all have an average. A day without one ends the segment. */
export type LineSegment = LinePoint[];

export type ChartModel = {
  series: PainSeries;
  range: ChartRange;
  firstDay: Day;
  lastDay: Day;
  /** Days in the range, both ends included. At least 1. */
  dayCount: number;
  /** Runs that ended in the range, with or without the chosen rating. */
  runsInRange: number;
  points: RunPoint[];
  lines: Record<AverageWindow, LineSegment[]>;
  /** The average on the last day of each window, or null when it has no value. */
  latest: Record<AverageWindow, number | null>;
};

export type PlotSize = { width: number; height: number };

export function rangeBounds(
  runs: readonly Run[],
  range: ChartRange,
  todayDay: Day,
): { firstDay: Day; lastDay: Day } {
  if (range !== 'all') {
    return { firstDay: addDays(todayDay, 1 - RANGE_DAYS[range]), lastDay: todayDay };
  }
  if (runs.length === 0) {
    return { firstDay: addDays(todayDay, 1 - DEFAULT_ALL_DAYS), lastDay: todayDay };
  }
  let first = Infinity;
  let firstDay = todayDay;
  for (const run of runs) {
    const day = localDay(run.endedAt);
    const number = dayNumber(day);
    if (number < first) {
      first = number;
      firstDay = day;
    }
  }
  // A run dated after today must not push the start past the end.
  return { firstDay: first > dayNumber(todayDay) ? todayDay : firstDay, lastDay: todayDay };
}

function toSegments(
  points: readonly { day: Day; average: number | null }[],
  firstNumber: number,
): LineSegment[] {
  const segments: LineSegment[] = [];
  let current: LineSegment | null = null;
  points.forEach((point) => {
    if (point.average === null) {
      current = null;
      return;
    }
    if (current === null) {
      current = [];
      segments.push(current);
    }
    current.push({ day: point.day, offset: dayNumber(point.day) - firstNumber, value: point.average });
  });
  return segments;
}

export function buildChartModel(
  runs: readonly Run[],
  series: PainSeries,
  range: ChartRange,
  todayDay: Day,
): ChartModel {
  const { firstDay, lastDay } = rangeBounds(runs, range, todayDay);
  const firstNumber = dayNumber(firstDay);
  const dayCount = dayNumber(lastDay) - firstNumber + 1;

  const points: RunPoint[] = [];
  let runsInRange = 0;
  for (const run of runs) {
    const day = localDay(run.endedAt);
    const offset = dayNumber(day) - firstNumber;
    if (offset < 0 || offset >= dayCount) continue;
    runsInRange += 1;
    const rating = series === 'during' ? run.painDuring : run.painAfter;
    if (rating !== null) points.push({ day, offset, rating });
  }
  points.sort((a, b) => a.offset - b.offset);

  // All runs go in, also those before the range: a window can reach back before its start.
  const lines = { 7: [], 14: [] } as Record<AverageWindow, LineSegment[]>;
  const latest = { 7: null, 14: null } as Record<AverageWindow, number | null>;
  for (const window of WINDOWS) {
    const averages = rollingAverageSeries(runs, firstDay, lastDay, window, series);
    lines[window] = toSegments(averages, firstNumber);
    latest[window] = averages.length > 0 ? averages[averages.length - 1].average : null;
  }

  return { series, range, firstDay, lastDay, dayCount, runsInRange, points, lines, latest };
}

/** Plot position of a day offset and a rating. The y axis is always 0 to 10, whatever the data. */
export function mapToPlot(
  offset: number,
  rating: number,
  dayCount: number,
  size: PlotSize,
): { x: number; y: number } {
  const x = dayCount <= 1 ? size.width / 2 : (offset / (dayCount - 1)) * size.width;
  const clamped = Math.min(PAIN_MAX, Math.max(PAIN_MIN, rating));
  const y = size.height - ((clamped - PAIN_MIN) / (PAIN_MAX - PAIN_MIN)) * size.height;
  return { x, y };
}

function round(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** SVG path data for a segment. A single-day segment gives a lone "M x y". */
export function segmentPath(segment: LineSegment, dayCount: number, size: PlotSize): string {
  return segment
    .map((point, index) => {
      const { x, y } = mapToPlot(point.offset, point.value, dayCount, size);
      return `${index === 0 ? 'M' : 'L'} ${round(x)} ${round(y)}`;
    })
    .join(' ');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Nov 30", or "Nov 2026" for a range of more than half a year. */
export function formatDayLabel(day: Day, long: boolean): string {
  const [year, month, date] = day.split('-').map(Number);
  return long ? `${MONTHS[month - 1]} ${year}` : `${MONTHS[month - 1]} ${date}`;
}

/** Evenly spaced labels along the x axis, first and last day included. */
export function xTicks(model: ChartModel, count: number): { offset: number; label: string }[] {
  const long = model.dayCount > 180;
  if (model.dayCount <= 1) {
    return [{ offset: 0, label: formatDayLabel(model.firstDay, long) }];
  }
  const ticks: { offset: number; label: string }[] = [];
  const steps = Math.max(1, count - 1);
  for (let i = 0; i <= steps; i += 1) {
    const offset = Math.round((i * (model.dayCount - 1)) / steps);
    if (ticks.length > 0 && ticks[ticks.length - 1].offset === offset) continue;
    ticks.push({ offset, label: formatDayLabel(addDays(model.firstDay, offset), long) });
  }
  return ticks;
}

/** Text for VoiceOver: the whole chart as one sentence group. */
export function describeChart(model: ChartModel): string {
  const head = `${SERIES_LABEL[model.series]}, ${RANGE_LABEL[model.range]}.`;
  if (model.runsInRange === 0) {
    return `${head} No runs in this range.`;
  }
  const runs = `${model.runsInRange} ${model.runsInRange === 1 ? 'run' : 'runs'}`;
  if (model.points.length === 0) {
    const article = model.series === 'after' ? 'an' : 'a';
    return `${head} ${runs}, but none has ${article} ${model.series} rating.`;
  }
  const latest = ([7, 14] as const).map((window) => {
    const value = model.latest[window];
    return value === null
      ? `no ${window}-day average for the latest day`
      : `latest ${window}-day average ${value.toFixed(1)}`;
  });
  const latestText = latest[0].charAt(0).toUpperCase() + latest[0].slice(1) + ', ' + latest[1] + '.';
  let lowest = Infinity;
  let highest = -Infinity;
  for (const point of model.points) {
    lowest = Math.min(lowest, point.rating);
    highest = Math.max(highest, point.rating);
  }
  return `${head} ${runs}. ${latestText} Lowest rating ${lowest}, highest ${highest}.`;
}
