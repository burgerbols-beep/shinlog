import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { trendColor } from './colors';
import { formatRunCount, type SeriesSummary, type WindowSummary } from './summary';

function WindowValue({ window }: { window: WindowSummary }) {
  return (
    <View style={styles.window}>
      <ThemedText type="small" themeColor="textSecondary">
        {window.days}-day average
      </ThemedText>
      <ThemedText style={styles.value}>{window.value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {formatRunCount(window.runCount)}
      </ThemedText>
    </View>
  );
}

/** One series as a single accessible element that reads as a full sentence. */
export function SeriesCard({ summary }: { summary: SeriesSummary }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const color = trendColor(scheme, summary.trend);

  return (
    <ThemedView
      type="backgroundElement"
      style={styles.card}
      accessible
      accessibilityLabel={summary.accessibilityLabel}>
      <ThemedText type="smallBold" accessibilityRole="header">
        {summary.title}
      </ThemedText>
      <View style={styles.row}>
        <WindowValue window={summary.sevenDay} />
        <WindowValue window={summary.fourteenDay} />
      </View>
      <ThemedText
        type="smallBold"
        themeColor={color === null ? 'textSecondary' : undefined}
        style={color === null ? undefined : { color }}>
        {summary.trendArrow} {summary.trendLabel}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.four,
  },
  window: {
    gap: Spacing.half,
  },
  value: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: 700,
    fontVariant: ['tabular-nums'],
  },
});
