/**
 * Test panel for the Expo Go check. Not part of the app: docs/expo-go.md says how to
 * show it and which steps to run on the phone.
 */

import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import {
  registerAfterRatingCategory,
  scheduleAfterRatingNotification,
} from '../after-rating';
import { appendLog, clearLog, readLog } from './log';

const TEST_CSV = 'id,note\r\n1,"comma, ""quote"" and\nline break"\r\n';
const DELAY_SECONDS = 60;

function versions(): string {
  return [
    `iOS ${Platform.Version}`,
    `Expo SDK ${Constants.expoConfig?.sdkVersion ?? 'unknown'}`,
    `Expo Go ${Constants.expoVersion ?? 'unknown'}`,
    `environment ${Constants.executionEnvironment}`,
  ].join(', ');
}

async function allow(): Promise<string> {
  const permission = await Notifications.requestPermissionsAsync();
  await registerAfterRatingCategory();
  return `status ${permission.status}, category registered`;
}

async function schedule(): Promise<string> {
  const at = new Date(Date.now() + DELAY_SECONDS * 1000);
  const id = await scheduleAfterRatingNotification(`check-${at.getTime()}`, at);
  return `notification ${id} at ${at.toISOString()}`;
}

async function shareCsv(): Promise<string> {
  const file = new File(Paths.cache, 'shinlog-check.csv');
  if (!file.exists) file.create();
  file.write(TEST_CSV);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
  });
  return 'share sheet closed';
}

async function pickCsv(): Promise<string> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'text/csv' });
  if (result.canceled) return 'cancelled';
  const asset = result.assets[0];
  const text = await new File(asset.uri).text();
  const same = text === TEST_CSV ? 'same as the shared test file' : 'not the shared test file';
  return `${asset.name}, ${text.length} characters, ${same}`;
}

async function shareResults(): Promise<string> {
  const file = new File(Paths.cache, 'expo-go-check-results.txt');
  if (!file.exists) file.create();
  file.write(`${versions()}\n\n${readLog()}`);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/plain', UTI: 'public.plain-text' });
  return 'share sheet closed';
}

/** Runs one step and writes the outcome to the log, so a failure is also recorded. */
async function runStep(name: string, action: () => Promise<string>): Promise<void> {
  try {
    appendLog(`${name}: ${await action()}`);
  } catch (error) {
    appendLog(`${name}: FAILED ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function ExpoGoCheck() {
  const theme = useTheme();
  const [log, setLog] = useState(readLog);

  const refresh = useCallback(() => setLog(readLog()), []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', refresh);
    return () => subscription.remove();
  }, [refresh]);

  const step = (name: string, action: () => Promise<string>) => () => {
    void runStep(name, action).then(refresh);
  };

  const button = (label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.button, { backgroundColor: theme.backgroundElement }]}>
      <Text style={{ color: theme.text }}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: theme.text }]}>Expo Go check</Text>
        <Text style={{ color: theme.textSecondary }}>{versions()}</Text>
        {button('1. Allow notifications', step('allow notifications', allow))}
        {button(`2. Send test notification in ${DELAY_SECONDS} seconds`, step('schedule', schedule))}
        {button('3. Share a test CSV (save it to Files)', step('share CSV', shareCsv))}
        {button('4. Pick the CSV from Files', step('pick CSV', pickCsv))}
        {button('5. Share the results', step('share results', shareResults))}
        {button('Refresh log', refresh)}
        {button('Clear log', () => {
          clearLog();
          refresh();
        })}
        <Text selectable style={[styles.log, { color: theme.text }]}>
          {log || 'The log is empty.'}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.four, gap: Spacing.two },
  title: { fontSize: 24, fontWeight: '600' },
  button: { padding: Spacing.three, borderRadius: Spacing.two },
  log: { fontFamily: Fonts?.mono, fontSize: 12, marginTop: Spacing.three },
});
