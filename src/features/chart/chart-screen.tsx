import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useRunRepository, useRunsChangeCount } from '@/data';
import type { PainSeries } from '@/domain/averages';
import { today } from '@/domain/day';
import type { Run } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';

import { buildChartModel, type ChartRange } from './chart-model';
import { ChartView } from './chart-view';
import { SegmentedControl } from './segmented-control';

const SERIES_OPTIONS = [
  { value: 'during', label: 'During' },
  { value: 'after', label: 'After' },
] as const;

const RANGE_OPTIONS = [
  { value: '4w', label: '4 weeks' },
  { value: '3m', label: '3 months' },
  { value: 'all', label: 'All' },
] as const;

type Loaded = { status: 'loading' } | { status: 'ready'; runs: Run[] } | { status: 'error' };

export function ChartScreen() {
  const repositoryState = useRunRepository();
  const repository = repositoryState.repository;
  const changeCount = useRunsChangeCount(repository);
  const [series, setSeries] = useState<PainSeries>('during');
  const [range, setRange] = useState<ChartRange>('4w');
  const [width, setWidth] = useState(0);
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!repository) return;
    let active = true;
    repository.listAll().then(
      (runs) => {
        if (active) setLoaded({ status: 'ready', runs });
      },
      (error: unknown) => {
        console.error('Could not load runs for the chart', error);
        if (active) setLoaded({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [repository, changeCount, attempt]);

  function retry() {
    setLoaded({ status: 'loading' });
    setAttempt((current) => current + 1);
  }

  let body;
  if (repositoryState.status === 'failed') {
    body = <ErrorMessage onRetry={repositoryState.retry} />;
  } else if (loaded.status === 'error') {
    body = <ErrorMessage onRetry={retry} />;
  } else if (loaded.status === 'loading' || repositoryState.status === 'opening') {
    body = <ThemedText themeColor="textSecondary">Loading runs…</ThemedText>;
  } else {
    const model = buildChartModel(loaded.runs, series, range, today());
    body = (
      <>
        {width > 0 && <ChartView model={model} width={width} />}
        {model.runsInRange === 0 && (
          <ThemedText themeColor="textSecondary">No runs in this range yet.</ThemedText>
        )}
        {model.runsInRange > 0 && model.points.length === 0 && (
          <ThemedText themeColor="textSecondary">
            No run in this range has a {series} rating.
          </ThemedText>
        )}
      </>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <View
            style={styles.column}
            onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}>
            <ThemedText type="subtitle" accessibilityRole="header">
              Chart
            </ThemedText>
            <ThemedText themeColor="textSecondary">
              Pain rating from 0 to 10, with the 7-day and 14-day averages.
            </ThemedText>
            <SegmentedControl
              label="Pain rating"
              options={SERIES_OPTIONS}
              value={series}
              onChange={setSeries}
            />
            <SegmentedControl
              label="Time range"
              options={RANGE_OPTIONS}
              value={range}
              onChange={setRange}
            />
            {body}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function ErrorMessage({ onRetry }: { onRetry: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.error}>
      <ThemedText>Could not load your runs.</ThemedText>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={[styles.retry, { backgroundColor: theme.backgroundSelected }]}>
        <ThemedText type="smallBold">Try again</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  content: { padding: Spacing.four, alignItems: 'center' },
  column: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  error: { gap: Spacing.two, alignItems: 'flex-start' },
  retry: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
  },
});
