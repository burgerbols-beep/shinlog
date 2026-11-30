import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { PainRating, Run } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';

import { describePendingRun, formatRunTime } from './summary';

const RATINGS: readonly PainRating[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const MIN_TOUCH = 44;

type Props = {
  runs: readonly Run[];
  onRate: (run: Run, rating: PainRating) => Promise<void>;
  /** Id of the run being saved, or null. */
  savingId: string | null;
  errorMessage: string | null;
};

function RatingRow({ run, disabled, onRate }: { run: Run; disabled: boolean; onRate: Props['onRate'] }) {
  const theme = useTheme();
  return (
    <View style={styles.ratings}>
      {RATINGS.map((rating) => (
        <Pressable
          key={rating}
          accessibilityRole="button"
          accessibilityLabel={`Rate pain ${rating} of 10`}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => void onRate(run, rating)}
          style={[styles.rating, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold">{rating}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

export function PendingList({ runs, onRate, savingId, errorMessage }: Props) {
  const theme = useTheme();
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <View style={styles.section}>
      <ThemedText type="smallBold" accessibilityRole="header">
        Waiting for after rating
      </ThemedText>
      {runs.length === 0 ? (
        <ThemedText themeColor="textSecondary">Nothing waiting. All runs are rated.</ThemedText>
      ) : null}
      {errorMessage === null ? null : (
        <ThemedText accessibilityRole="alert">{`Could not save the rating. ${errorMessage}`}</ThemedText>
      )}
      {runs.map((run) => {
        const open = openId === run.id;
        return (
          <ThemedView key={run.id} type="backgroundElement" style={styles.item}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Run on ${formatRunTime(run)}, waiting for after rating`}
              accessibilityHint={open ? 'Closes the rating buttons' : 'Shows the rating buttons'}
              accessibilityState={{ expanded: open }}
              onPress={() => setOpenId(open ? null : run.id)}
              style={styles.itemHeader}>
              <ThemedText style={styles.itemText}>{describePendingRun(run)}</ThemedText>
              <ThemedText type="smallBold" style={{ color: theme.textSecondary }}>
                {open ? 'Close' : 'Rate'}
              </ThemedText>
            </Pressable>
            {open ? (
              <RatingRow run={run} disabled={savingId !== null} onRate={onRate} />
            ) : null}
          </ThemedView>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  item: { borderRadius: Spacing.three, overflow: 'hidden' },
  itemHeader: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  itemText: { flexShrink: 1 },
  ratings: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    padding: Spacing.three,
    paddingTop: 0,
  },
  rating: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
