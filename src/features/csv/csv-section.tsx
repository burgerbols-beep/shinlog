import { useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useRunRepository } from '@/data/hooks';

import { CsvColors } from './csv-colors';
import { pickCsvText, shareCsvFile } from './csv-files';
import { describeFailure, describeImport, exportFileName, type ImportMessage } from './csv-messages';
import { exportRunsCsv, importRunsCsv } from './csv-transfer';

type Busy = 'export' | 'import' | null;

function announce(text: string) {
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
}

/** Export and import of all runs as CSV, for the Settings screen. */
export function CsvSection() {
  const theme = useTheme();
  const errorColor = CsvColors[useColorScheme() === 'dark' ? 'dark' : 'light'].error;
  const state = useRunRepository();
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<ImportMessage | null>(null);

  const show = (next: ImportMessage) => {
    setMessage(next);
    announce(next.title);
  };

  /** Runs one action: ignores a second tap, shows the busy state, and turns any error into a message. */
  const run = async (kind: 'export' | 'import', action: () => Promise<ImportMessage | null>) => {
    if (busy) return;
    setBusy(kind);
    setMessage(null);
    try {
      const result = await action();
      if (result) show(result);
    } catch (error) {
      console.warn('CSV action failed', error);
      show({
        tone: 'error',
        title: describeFailure(kind === 'export' ? 'Export' : 'Import', error),
        lines: [],
      });
    } finally {
      setBusy(null);
    }
  };

  const repository = state.repository;

  const exportRuns = () =>
    repository &&
    run('export', async () => {
      const text = await exportRunsCsv(repository);
      await shareCsvFile(exportFileName(new Date()), text);
      return null;
    });

  const importRuns = () =>
    repository &&
    run('import', async () => {
      const text = await pickCsvText();
      if (text === null) return null;
      return describeImport(await importRunsCsv(repository, text));
    });

  const disabled = busy !== null || state.status !== 'ready';

  const button = (label: string, kind: 'export' | 'import', onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={busy === kind ? 'Working' : undefined}
      accessibilityState={{ disabled, busy: busy === kind }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { backgroundColor: theme.backgroundElement }, disabled && styles.disabled]}>
      <ThemedText>{busy === kind ? `${label}…` : label}</ThemedText>
    </Pressable>
  );

  return (
    <View style={styles.section}>
      <ThemedText type="subtitle" accessibilityRole="header">
        Your data
      </ThemedText>
      <ThemedText themeColor="textSecondary">
        Export all your runs as a CSV file, or import runs from one. An imported run with an id
        that already exists replaces that run.
      </ThemedText>

      {state.status === 'failed' && (
        <View accessibilityLiveRegion="polite" style={styles.group}>
          <ThemedText style={{ color: errorColor }}>
            Could not open your data: {state.error.message}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={state.retry}
            style={[styles.button, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText>Try again</ThemedText>
          </Pressable>
        </View>
      )}

      {button('Export all runs as CSV', 'export', exportRuns)}
      {button('Import runs from CSV', 'import', importRuns)}

      {message && (
        <View accessibilityLiveRegion="polite" style={styles.group}>
          <ThemedText
            style={message.tone === 'error' ? { color: errorColor } : undefined}
            accessibilityRole={message.tone === 'error' ? 'alert' : undefined}>
            {message.title}
          </ThemedText>
          {message.lines.length > 0 && (
            <ScrollView
              nestedScrollEnabled
              style={[styles.list, { backgroundColor: theme.backgroundElement }]}
              contentContainerStyle={styles.listContent}>
              {message.lines.map((line) => (
                <ThemedText key={line} selectable type="small">
                  {line}
                </ThemedText>
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.three },
  group: { gap: Spacing.two },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  disabled: { opacity: 0.5 },
  list: { maxHeight: 240, borderRadius: Spacing.two },
  listContent: { padding: Spacing.three, gap: Spacing.one },
});
