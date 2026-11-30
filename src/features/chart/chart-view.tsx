import { StyleSheet, View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import { ChartColors } from './chart-colors';
import {
  describeChart,
  mapToPlot,
  segmentPath,
  WINDOWS,
  xTicks,
  type ChartModel,
  type LineSegment,
  type PlotSize,
} from './chart-model';

const HEIGHT = 240;
const MARGIN = { left: 28, right: 12, top: 10, bottom: 26 };
const Y_LABELS = [0, 5, 10];
const DASH = '7 5';
const LINE_WIDTH = 2.5;
const POINT_RADIUS = 3.5;
const MARK = 4.5;

type Props = { model: ChartModel; width: number };

/** One circle per run as a single path, so 200 runs are one element. */
function circlesPath(model: ChartModel, size: PlotSize): string {
  return model.points
    .map((point) => {
      const { x, y } = mapToPlot(point.offset, point.rating, model.dayCount, size);
      const r = POINT_RADIUS;
      return `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`;
    })
    .join(' ');
}

/** A day with an average but no neighbour has no line to draw, so it gets a mark: a square for 7 days, a diamond for 14. */
function lonelyMarks(segments: LineSegment[], model: ChartModel, size: PlotSize, window: 7 | 14) {
  return segments
    .filter((segment) => segment.length === 1)
    .map((segment) => {
      const { x, y } = mapToPlot(segment[0].offset, segment[0].value, model.dayCount, size);
      return window === 7
        ? `M ${x - MARK} ${y - MARK} h ${2 * MARK} v ${2 * MARK} h ${-2 * MARK} Z`
        : `M ${x} ${y - MARK - 1} L ${x + MARK + 1} ${y} L ${x} ${y + MARK + 1} L ${x - MARK - 1} ${y} Z`;
    })
    .join(' ');
}

export function ChartView({ model, width }: Props) {
  const theme = useTheme();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = ChartColors[scheme];
  const stroke = { 7: colors.average7, 14: colors.average14 } as const;

  const plot: PlotSize = {
    width: Math.max(1, width - MARGIN.left - MARGIN.right),
    height: HEIGHT - MARGIN.top - MARGIN.bottom,
  };
  const ticks = xTicks(model, width < 320 ? 3 : 4);

  return (
    <View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={describeChart(model)}
        style={styles.chart}>
        <Svg width={width} height={HEIGHT}>
          <G x={MARGIN.left} y={MARGIN.top}>
            {Y_LABELS.map((value) => {
              const { y } = mapToPlot(0, value, model.dayCount, plot);
              return (
                <G key={value}>
                  <Line
                    x1={0}
                    x2={plot.width}
                    y1={y}
                    y2={y}
                    stroke={theme.backgroundSelected}
                    strokeWidth={1}
                  />
                  <SvgText
                    x={-6}
                    y={y + 4}
                    fontSize={12}
                    fill={theme.textSecondary}
                    textAnchor="end">
                    {value}
                  </SvgText>
                </G>
              );
            })}
            {ticks.map((tick, index) => {
              const { x } = mapToPlot(tick.offset, 0, model.dayCount, plot);
              const anchor = index === 0 && ticks.length > 1 ? 'start' : index === ticks.length - 1 && ticks.length > 1 ? 'end' : 'middle';
              return (
                <SvgText
                  key={tick.offset}
                  x={x}
                  y={plot.height + 18}
                  fontSize={12}
                  fill={theme.textSecondary}
                  textAnchor={anchor}>
                  {tick.label}
                </SvgText>
              );
            })}
            {model.points.length > 0 && (
              <Path d={circlesPath(model, plot)} fill={colors.runs} fillOpacity={0.7} />
            )}
            {WINDOWS.map((window) => (
              <G key={window}>
                {model.lines[window]
                  .filter((segment) => segment.length > 1)
                  .map((segment) => (
                    <Path
                      key={segment[0].offset}
                      d={segmentPath(segment, model.dayCount, plot)}
                      stroke={stroke[window]}
                      strokeWidth={LINE_WIDTH}
                      strokeDasharray={window === 14 ? DASH : undefined}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  ))}
                {model.lines[window].some((segment) => segment.length === 1) && (
                  <Path d={lonelyMarks(model.lines[window], model, plot, window)} fill={stroke[window]} />
                )}
              </G>
            ))}
          </G>
        </Svg>
      </View>
      <Legend colors={colors} />
    </View>
  );
}

function Legend({ colors }: { colors: (typeof ChartColors)['light'] | (typeof ChartColors)['dark'] }) {
  const items = [
    { key: 'runs', label: 'Run', color: colors.runs, dash: undefined, circle: true },
    { key: '7', label: '7-day average', color: colors.average7, dash: undefined, circle: false },
    { key: '14', label: '14-day average', color: colors.average14, dash: DASH, circle: false },
  ] as const;
  return (
    // The chart's label already says what the lines are, so the legend is hidden from VoiceOver.
    <View
      style={styles.legend}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {items.map((item) => (
        <View key={item.key} style={styles.legendItem}>
          <Svg width={34} height={14}>
            {item.circle ? (
              <Path
                d={`M ${17 - POINT_RADIUS} 7 a ${POINT_RADIUS} ${POINT_RADIUS} 0 1 0 ${2 * POINT_RADIUS} 0 a ${POINT_RADIUS} ${POINT_RADIUS} 0 1 0 ${-2 * POINT_RADIUS} 0`}
                fill={item.color}
                fillOpacity={0.7}
              />
            ) : (
              <Line
                x1={1}
                x2={33}
                y1={7}
                y2={7}
                stroke={item.color}
                strokeWidth={LINE_WIDTH}
                strokeDasharray={item.dash}
                strokeLinecap="round"
              />
            )}
          </Svg>
          <ThemedText type="small" themeColor="textSecondary">
            {item.label}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { alignSelf: 'stretch' },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
