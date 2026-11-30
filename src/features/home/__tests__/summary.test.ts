import { rollingAverage, trend } from '@/domain/averages';
import type { PainRating, Run } from '@/domain/types';

import { buildHomeSummary, describePendingRun, NO_VALUE } from '../summary';

let counter = 0;
function run(
  day: string,
  painDuring: PainRating | null,
  painAfter: PainRating | null = null,
  extra: Partial<Run> = {},
): Run {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`,
    endedAt: `${day}T18:05:00+01:00`,
    distanceKm: null,
    durationS: null,
    painDuring,
    painAfter,
    painAfterAt: painAfter === null ? null : `${day}T20:10:00+01:00`,
    source: 'manual',
    healthId: null,
    note: null,
    ...extra,
  };
}

const issue5 = [run('2026-11-01', 5), run('2026-11-03', 6), run('2026-11-09', 2)];

describe('buildHomeSummary', () => {
  it('formats the issue #5 example', () => {
    const during = buildHomeSummary(issue5, '2026-11-09').series[0];
    expect(during.series).toBe('during');
    expect(during.sevenDay).toEqual({ days: 7, value: '4.0', runCount: 2 });
    expect(during.fourteenDay).toEqual({ days: 14, value: '4.3', runCount: 3 });
    expect(during.accessibilityLabel).toBe(
      'Pain during runs. 7-day average 4.0 from 2 runs. 14-day average 4.3 from 3 runs. Trend: too little data.',
    );
  });

  it('equals the domain functions for the same runs', () => {
    const runs = [
      run('2026-11-02', 3, 1),
      run('2026-11-05', 7, null),
      run('2026-11-09', 4, 2),
      run('2026-11-10', 5, 5),
      run('2026-11-12', 1, 0),
    ];
    const summary = buildHomeSummary(runs, '2026-11-12');
    for (const item of summary.series) {
      for (const [window, shown] of [
        [7, item.sevenDay],
        [14, item.fourteenDay],
      ] as const) {
        const expected = rollingAverage(runs, '2026-11-12', window, item.series);
        expect(shown.runCount).toBe(expected.runCount);
        expect(shown.value).toBe(expected.average === null ? NO_VALUE : expected.average.toFixed(1));
      }
      expect(item.trend).toBe(trend(runs, '2026-11-12', item.series));
    }
  });

  it('shows a dash, not 0.0, for an empty window and for an unrated after series', () => {
    const summary = buildHomeSummary(issue5, '2026-11-09');
    const after = summary.series[1];
    expect(after.sevenDay).toEqual({ days: 7, value: '–', runCount: 0 });
    expect(after.fourteenDay.value).toBe('–');
    expect(after.accessibilityLabel).toContain('7-day average: no rated runs.');
    expect(after.accessibilityLabel).not.toContain('0.0');

    const late = buildHomeSummary(issue5, '2026-12-30').series[0];
    expect(late.sevenDay.value).toBe('–');
    expect(late.fourteenDay.value).toBe('–');
  });

  it('shows a real 0.0 average as 0.0', () => {
    const runs = [run('2026-11-08', 0, 0), run('2026-11-09', 0, 0)];
    const summary = buildHomeSummary(runs, '2026-11-09');
    expect(summary.series[0].sevenDay).toEqual({ days: 7, value: '0.0', runCount: 2 });
    expect(summary.series[1].fourteenDay.value).toBe('0.0');
  });

  it('labels each of the four trends', () => {
    const day = '2026-11-20';
    const week = (last: PainRating, before: PainRating) => [
      run('2026-11-20', last),
      run('2026-11-19', last),
      run('2026-11-13', before),
      run('2026-11-12', before),
    ];
    const cases = [
      [week(2, 6), 'improving', 'Improving', '↓', 'Trend: improving compared with the week before.'],
      [week(6, 2), 'worsening', 'Worsening', '↑', 'Trend: worsening compared with the week before.'],
      [week(4, 4), 'stable', 'Stable', '→', 'Trend: stable compared with the week before.'],
      [[run('2026-11-20', 4)], 'insufficient-data', 'Too little data', '·', 'Trend: too little data.'],
    ] as const;
    for (const [runs, expectedTrend, label, arrow, sentence] of cases) {
      const during = buildHomeSummary(runs, day).series[0];
      expect(during.trend).toBe(expectedTrend);
      expect(during.trendLabel).toBe(label);
      expect(during.trendArrow).toBe(arrow);
      expect(during.accessibilityLabel.endsWith(sentence)).toBe(true);
    }
  });

  it('returns the empty model when there are no runs', () => {
    const summary = buildHomeSummary([], '2026-11-30');
    expect(summary.isEmpty).toBe(true);
    for (const item of summary.series) {
      expect(item.sevenDay).toEqual({ days: 7, value: '–', runCount: 0 });
      expect(item.fourteenDay).toEqual({ days: 14, value: '–', runCount: 0 });
      expect(item.trend).toBe('insufficient-data');
    }
    expect(buildHomeSummary(issue5, '2026-11-09').isEmpty).toBe(false);
  });

  it('uses the singular for one run', () => {
    const label = buildHomeSummary([run('2026-11-09', 3)], '2026-11-09').series[0].accessibilityLabel;
    expect(label).toContain('7-day average 3.0 from 1 run.');
  });
});

describe('describePendingRun', () => {
  it('shows the stored local day and time, and the distance when there is one', () => {
    expect(describePendingRun(run('2026-11-30', 3))).toBe('2026-11-30 18:05');
    expect(describePendingRun(run('2026-11-30', 3, null, { distanceKm: 5.2 }))).toBe(
      '2026-11-30 18:05 · 5.2 km',
    );
  });
});
