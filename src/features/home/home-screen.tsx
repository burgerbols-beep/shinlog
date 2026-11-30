import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { PainRating, Run } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';

import { PendingList } from './pending-list';
import { SeriesCard } from './series-card';
import { buildHomeSummary } from './summary';
import { formatTimestamp } from './timestamp';
import { useHomeData } from './use-home-data';

function Message({ text, retry }: { text: string; retry?: () => void }) {
  const theme = useTheme();
  return (
    <>
      <ThemedText>{text}</ThemedText>
      {retry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={retry}
          style={[styles.retry, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold">Try again</ThemedText>
        </Pressable>
      ) : null}
    </>
  );
}

function Content() {
  const { repositoryState, loaded, day, loadError, reload } = useHomeData();
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (repositoryState.status === 'failed') {
    return (
      <Message
        text={`Could not open the database. ${repositoryState.error.message}`}
        retry={repositoryState.retry}
      />
    );
  }
  if (repositoryState.status === 'opening') return <Message text="Opening…" />;
  if (loadError !== null && loaded === null) {
    return <Message text={`Could not load runs. ${loadError.message}`} retry={reload} />;
  }
  if (loaded === null) return <Message text="Loading…" />;

  const repository = repositoryState.repository;
  const summary = buildHomeSummary(loaded.runs, day);
  const staleNotice =
    loadError === null ? null : (
      <Message text="Could not refresh. These are the runs from the last load." retry={reload} />
    );

  async function rate(run: Run, rating: PainRating) {
    setSavingId(run.id);
    setSaveError(null);
    try {
      await repository.update(run.id, {
        painAfter: rating,
        painAfterAt: formatTimestamp(new Date()),
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error));
    } finally {
      setSavingId(null);
    }
  }

  if (summary.isEmpty) {
    return (
      <>
        {staleNotice}
        <ThemedText type="smallBold" accessibilityRole="header">
          No runs yet
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          Log your first run in the Log run tab. Your averages and trend will show up here.
        </ThemedText>
      </>
    );
  }

  return (
    <>
      {staleNotice}
      {summary.series.map((series) => (
        <SeriesCard key={series.series} summary={series} />
      ))}
      <PendingList
        runs={loaded.pending}
        onRate={rate}
        savingId={savingId}
        errorMessage={saveError}
      />
    </>
  );
}

export function HomeScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle" accessibilityRole="header">
            Home
          </ThemedText>
          <Content />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  retry: {
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
});
