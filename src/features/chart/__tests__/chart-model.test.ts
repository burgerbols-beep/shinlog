import { addDays, dayNumber } from '@/domain/day';
import { rollingAverageSeries, type AverageWindow, type PainSeries } from '@/domain/averages';
import type { PainRating, Run } from '@/domain/types';

import {
  buildChartModel,
  describeChart,
  mapToPlot,
  segmentPath,
  type ChartRange,
} from '../chart-model';

const TODAY = '2026-11-30';

let nextId = 0;

function run(
  day: string,
  painDuring: PainRating | null,
  painAfter: PainRating | null = null,
): Run {
  nextId += 1;
  return {
    id: `run-${nextId}`,
    endedAt: `${day}T18:00:00+01:00`,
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

const WINDOWS: AverageWindow[] = [7, 14];
const SERIES: PainSeries[] = ['during', 'after'];

/** A year of runs: roughly every second day, ratings cycling 0..10, with some missing ratings. */
function manyRuns(count: number): Run[] {
  const runs: Run[] = [];
  for (let i = 0; i < count; i += 1) {
    const day = addDays('2025-12-01', Math.floor((i * 364) / count));
    runs.push(run(day, (i % 11) as PainRating, i % 5 === 0 ? null : (((i * 3) % 11) as PainRating)));
  }
  return runs;
}

describe('range bounds', () => {
  const runs = [run('2026-05-10', 3)];

  it('4 weeks is the 28 days up to and including today', () => {
    const model = buildChartModel(runs, 'during', '4w', TODAY);
    expect(model.lastDay).toBe(TODAY);
    expect(model.firstDay).toBe('2026-11-03');
    expect(model.dayCount).toBe(28);
  });

  it('3 months is the 91 days up to and including today', () => {
    const model = buildChartModel(runs, 'during', '3m', TODAY);
    expect(model.lastDay).toBe(TODAY);
    expect(dayNumber(model.lastDay) - dayNumber(model.firstDay) + 1).toBe(91);
    expect(model.dayCount).toBe(91);
  });

  it('all starts on the first run and ends today', () => {
    const model = buildChartModel([run('2026-11-20', 3), run('2026-05-10', 3)], 'during', 'all', TODAY);
    expect(model.firstDay).toBe('2026-05-10');
    expect(model.lastDay).toBe(TODAY);
  });

  it('all starts on the first run even when that run has no rating in the series', () => {
    const model = buildChartModel([run('2026-05-10', null, 4), run('2026-06-01', 3)], 'during', 'all', TODAY);
    expect(model.firstDay).toBe('2026-05-10');
  });

  it('all has a default span of 4 weeks with no runs', () => {
    const model = buildChartModel([], 'during', 'all', TODAY);
    expect(model.lastDay).toBe(TODAY);
    expect(model.dayCount).toBe(28);
  });

  it('all never starts after today, even with a run dated in the future', () => {
    const model = buildChartModel([run('2026-12-24', 3)], 'during', 'all', TODAY);
    expect(model.firstDay).toBe(TODAY);
    expect(model.dayCount).toBe(1);
  });
});

describe('lines equal the domain averages', () => {
  const runs = manyRuns(60);
  const ranges: ChartRange[] = ['4w', '3m', 'all'];

  for (const series of SERIES) {
    for (const range of ranges) {
      for (const window of WINDOWS) {
        it(`${series}, ${range}, ${window}-day`, () => {
          const model = buildChartModel(runs, series, range, TODAY);
          const expected = rollingAverageSeries(runs, model.firstDay, model.lastDay, window, series)
            .filter((point) => point.average !== null)
            .map((point) => ({ day: point.day, value: point.average }));
          const actual = model.lines[window].flatMap((segment) =>
            segment.map((point) => ({ day: point.day, value: point.value })),
          );
          expect(actual).toEqual(expected);
        });
      }
    }
  }
});

describe('gaps', () => {
  it('a day without a value splits the line into two segments', () => {
    // 7-day window: a run on Nov 1 covers Nov 1-7, a run on Nov 20 covers Nov 20-26.
    const runs = [run('2026-11-01', 4), run('2026-11-20', 6)];
    const model = buildChartModel(runs, 'during', '4w', TODAY);
    const segments = model.lines[7];
    expect(segments).toHaveLength(2);
    expect(segments[0].map((p) => p.day)).toEqual([
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
      '2026-11-06',
      '2026-11-07',
    ]);
    expect(segments[1][0].day).toBe('2026-11-20');
    expect(segments[1].at(-1)?.day).toBe('2026-11-26');
    // No day between the segments is in the line, and nothing is drawn at 0.
    const all = segments.flat();
    expect(all.every((p) => p.value === 4 || p.value === 6)).toBe(true);
  });

  it('segments hold consecutive days only', () => {
    const model = buildChartModel(manyRuns(30), 'after', 'all', TODAY);
    for (const window of WINDOWS) {
      for (const segment of model.lines[window]) {
        for (let i = 1; i < segment.length; i += 1) {
          expect(segment[i].offset).toBe(segment[i - 1].offset + 1);
        }
      }
    }
  });

  it('draws a real average of 0 at the bottom, and only then', () => {
    const model = buildChartModel([run('2026-11-29', 0), run('2026-11-10', 4)], 'during', '4w', TODAY);
    const size = { width: 280, height: 100 };
    for (const point of model.lines[7].flat()) {
      const { y } = mapToPlot(point.offset, point.value, model.dayCount, size);
      expect(y === size.height).toBe(point.value === 0);
    }
  });

  it('keeps a single-day segment', () => {
    // A run on Oct 28 covers the 7-day window up to Nov 3, the first day of the range.
    const model = buildChartModel([run('2026-10-28', 5)], 'during', '4w', TODAY);
    expect(model.lines[7]).toEqual([
      [expect.objectContaining({ day: '2026-11-03', offset: 0, value: 5 })],
    ]);
    // Drawable: a path with a single point, which the view marks as a dot.
    expect(segmentPath(model.lines[7][0], model.dayCount, { width: 280, height: 100 })).toMatch(
      /^M [\d.]+ [\d.]+$/,
    );
  });
});

describe('points', () => {
  it('has one point per rated run in the range, and leaves out runs without the rating', () => {
    const runs = [run('2026-11-10', 3, 4), run('2026-11-10', 5, null), run('2026-11-12', null, 7)];
    expect(buildChartModel(runs, 'during', '4w', TODAY).points.map((p) => p.rating)).toEqual([3, 5]);
    expect(buildChartModel(runs, 'after', '4w', TODAY).points.map((p) => p.rating)).toEqual([4, 7]);
  });

  it('leaves out runs before the range but still counts them in a window reaching back', () => {
    // Range starts Nov 3. A run on Oct 30 is outside; the 7-day average on Nov 3 includes it.
    const runs = [run('2026-10-30', 8), run('2026-11-05', 2)];
    const model = buildChartModel(runs, 'during', '4w', TODAY);
    expect(model.points.map((p) => p.day)).toEqual(['2026-11-05']);
    const first = model.lines[7][0][0];
    expect(first.day).toBe('2026-11-03');
    expect(first.value).toBe(8);
    const nov5 = model.lines[7][0].find((p) => p.day === '2026-11-05');
    expect(nov5?.value).toBe(5);
  });

  it('leaves out runs after today', () => {
    const model = buildChartModel([run('2026-12-02', 5)], 'during', '4w', TODAY);
    expect(model.points).toEqual([]);
  });
});

describe('sizes', () => {
  it('works with 0 runs', () => {
    const model = buildChartModel([], 'during', '3m', TODAY);
    expect(model.points).toEqual([]);
    expect(model.lines[7]).toEqual([]);
    expect(model.lines[14]).toEqual([]);
  });

  it('works with 1 run', () => {
    const model = buildChartModel([run('2026-11-30', 5)], 'during', 'all', TODAY);
    expect(model.dayCount).toBe(1);
    expect(model.points).toHaveLength(1);
    const point = model.points[0];
    const { x } = mapToPlot(point.offset, point.rating, model.dayCount, { width: 200, height: 100 });
    expect(x).toBe(100);
  });

  it('builds 200 runs over a year quickly', () => {
    const runs = manyRuns(200);
    const start = Date.now();
    for (const series of SERIES) {
      for (const range of ['4w', '3m', 'all'] as const) {
        buildChartModel(runs, series, range, TODAY);
      }
    }
    const model = buildChartModel(runs, 'during', 'all', TODAY);
    expect(Date.now() - start).toBeLessThan(500);
    expect(model.points.length).toBeGreaterThan(150);
    expect(model.lines[14].length).toBeGreaterThan(0);
  });
});

describe('mapToPlot', () => {
  const size = { width: 300, height: 200 };

  it('puts 0 at the bottom and 10 at the top', () => {
    expect(mapToPlot(0, 0, 28, size).y).toBe(200);
    expect(mapToPlot(0, 10, 28, size).y).toBe(0);
    expect(mapToPlot(0, 5, 28, size).y).toBe(100);
  });

  it('does not depend on the data', () => {
    const low = buildChartModel([run('2026-11-10', 1)], 'during', '4w', TODAY);
    const high = buildChartModel([run('2026-11-10', 3), run('2026-11-11', 4)], 'during', '4w', TODAY);
    for (const model of [low, high]) {
      expect(mapToPlot(model.points[0].offset, 0, model.dayCount, size).y).toBe(200);
      expect(mapToPlot(model.points[0].offset, 10, model.dayCount, size).y).toBe(0);
    }
  });

  it('puts the first day at the left and the last day at the right', () => {
    expect(mapToPlot(0, 3, 28, size).x).toBe(0);
    expect(mapToPlot(27, 3, 28, size).x).toBe(300);
  });

  it('keeps values outside 0 to 10 inside the plot', () => {
    expect(mapToPlot(0, 12, 28, size).y).toBe(0);
    expect(mapToPlot(0, -1, 28, size).y).toBe(200);
  });
});

describe('describeChart', () => {
  it('summarises normal data', () => {
    const runs = [
      run('2026-11-05', 2),
      run('2026-11-12', 6),
      run('2026-11-20', 4),
      run('2026-11-26', 4),
      run('2026-11-28', 3),
      run('2026-11-30', 5),
    ];
    const model = buildChartModel(runs, 'during', '4w', TODAY);
    const latest7 = rollingAverageSeries(runs, TODAY, TODAY, 7, 'during')[0].average as number;
    const latest14 = rollingAverageSeries(runs, TODAY, TODAY, 14, 'during')[0].average as number;
    expect(describeChart(model)).toBe(
      `Pain during runs, last 4 weeks. 6 runs. Latest 7-day average ${latest7.toFixed(1)}, ` +
        `latest 14-day average ${latest14.toFixed(1)}. Lowest rating 2, highest 6.`,
    );
    expect(describeChart(model)).toContain('Latest 7-day average 4.0, latest 14-day average 4.0.');
  });

  it('says so with 1 run and for the other series and range', () => {
    const model = buildChartModel([run('2026-11-30', 3, 7)], 'after', '3m', TODAY);
    expect(describeChart(model)).toBe(
      'Pain after runs, last 3 months. 1 run. Latest 7-day average 7.0, latest 14-day average 7.0. Lowest rating 7, highest 7.',
    );
  });

  it('says when a window has no average on the last day', () => {
    const model = buildChartModel([run('2026-11-05', 3)], 'during', 'all', TODAY);
    expect(describeChart(model)).toBe(
      'Pain during runs, all time. 1 run. No 7-day average for the latest day, no 14-day average for the latest day. Lowest rating 3, highest 3.',
    );
  });

  it('says so when there are no runs', () => {
    expect(describeChart(buildChartModel([], 'during', '4w', TODAY))).toBe(
      'Pain during runs, last 4 weeks. No runs in this range.',
    );
  });

  it('says so when no run in the range has the chosen rating', () => {
    const model = buildChartModel([run('2026-11-10', 3, null), run('2026-11-12', 4)], 'after', '4w', TODAY);
    expect(describeChart(model)).toBe(
      'Pain after runs, last 4 weeks. 2 runs, but none has an after rating.',
    );
  });

  it('counts only runs in the range', () => {
    const model = buildChartModel([run('2026-01-10', 3)], 'during', '4w', TODAY);
    expect(describeChart(model)).toBe('Pain during runs, last 4 weeks. No runs in this range.');
  });
});
