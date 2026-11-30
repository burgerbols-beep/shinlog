import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useRunRepository } from '@/data';
import { LogRunForm } from '@/features/log/log-run-form';

export default function LogRunScreen() {
  const state = useRunRepository();

  if (state.status === 'ready') return <LogRunForm repository={state.repository} />;

  return (
    <ThemedView style={styles.center}>
      {state.status === 'opening' ? (
        <ActivityIndicator accessibilityLabel="Opening your data" />
      ) : (
        <View style={styles.failed}>
          <ThemedText accessibilityRole="alert">Your runs could not be opened.</ThemedText>
          <Pressable accessibilityRole="button" onPress={state.retry}>
            <ThemedText type="linkPrimary">Try again</ThemedText>
          </Pressable>
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  failed: {
    alignItems: 'center',
    gap: Spacing.two,
  },
});
