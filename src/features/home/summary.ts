/**
 * The display model of the home screen. Pure: no React or Expo imports. The numbers
 * come from src/domain; this file only turns them into text.
 */

import {
  rollingAverage,
  trend,
  type AverageWindow,
  type PainSeries,
  type RollingAverage,
  type Trend,
} from '@/domain/averages';
import type { Day } from '@/domain/day';
import { localDay } from '@/domain/day';
import type { Run } from '@/domain/types';

/** Shown instead of an average when no rated run is behind it. Never "0.0". */
export const NO_VALUE = '–';

export type WindowSummary = {
  days: AverageWindow;
  /** One decimal, or "–" when no run in the window has the rating. */
  value: string;
  runCount: number;
};

export type SeriesSummary = {
  series: PainSeries;
  title: string;
  sevenDay: WindowSummary;
  fourteenDay: WindowSummary;
  trend: Trend;
  trendLabel: string;
  trendArrow: string;
  accessibilityLabel: string;
};

export type HomeSummary = {
  /** True when there are no runs at all. */
  isEmpty: boolean;
  series: SeriesSummary[];
};

const TITLES: Record<PainSeries, string> = {
  during: 'Pain during runs',
  after: 'Pain after runs',
};

const TREND_LABELS: Record<Trend, string> = {
  improving: 'Improving',
  worsening: 'Worsening',
  stable: 'Stable',
  'insufficient-data': 'Too little data',
};

// Lower pain is better, so improving points down.
const TREND_ARROWS: Record<Trend, string> = {
  improving: '↓',
  worsening: '↑',
  stable: '→',
  'insufficient-data': '·',
};

const TREND_SENTENCES: Record<Trend, string> = {
  improving: 'improving compared with the week before',
  worsening: 'worsening compared with the week before',
  stable: 'stable compared with the week before',
  'insufficient-data': 'too little data',
};

export function formatRunCount(count: number): string {
  return count === 1 ? '1 run' : `${count} runs`;
}

function windowSummary(days: AverageWindow, result: RollingAverage): WindowSummary {
  return {
    days,
    value: result.average === null ? NO_VALUE : result.average.toFixed(1),
    runCount: result.runCount,
  };
}

function windowSentence(window: WindowSummary): string {
  if (window.runCount === 0) return `${window.days}-day average: no rated runs.`;
  return `${window.days}-day average ${window.value} from ${formatRunCount(window.runCount)}.`;
}

function seriesSummary(runs: readonly Run[], day: Day, series: PainSeries): SeriesSummary {
  const sevenDay = windowSummary(7, rollingAverage(runs, day, 7, series));
  const fourteenDay = windowSummary(14, rollingAverage(runs, day, 14, series));
  const seriesTrend = trend(runs, day, series);
  const title = TITLES[series];
  return {
    series,
    title,
    sevenDay,
    fourteenDay,
    trend: seriesTrend,
    trendLabel: TREND_LABELS[seriesTrend],
    trendArrow: TREND_ARROWS[seriesTrend],
    accessibilityLabel: `${title}. ${windowSentence(sevenDay)} ${windowSentence(fourteenDay)} Trend: ${TREND_SENTENCES[seriesTrend]}.`,
  };
}

export function buildHomeSummary(runs: readonly Run[], day: Day): HomeSummary {
  return {
    isEmpty: runs.length === 0,
    series: (['during', 'after'] as const).map((series) => seriesSummary(runs, day, series)),
  };
}

/** "2026-11-30 18:05", read from the stored text in the stored offset. */
export function formatRunTime(run: Run): string {
  return `${localDay(run.endedAt)} ${run.endedAt.slice(11, 16)}`;
}

/** One line for a pending run, for example "2026-11-30 18:05 · 5.2 km". */
export function describePendingRun(run: Run): string {
  const time = formatRunTime(run);
  return run.distanceKm === null ? time : `${time} · ${run.distanceKm} km`;
}
