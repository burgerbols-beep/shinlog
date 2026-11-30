/**
 * Log file for the Expo Go check (docs/expo-go.md). Importing this file registers the
 * response listener in module scope and writes every answer to storage, with the app
 * state at that moment. That shows whether an answer is saved while the app is in the
 * background or closed.
 */

import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';

import {
  addAfterRatingResponseListener,
  getLastAfterRatingResponse,
  registerAfterRatingCategory,
} from '../after-rating';

const logFile = new File(Paths.document, 'expo-go-check.log');

export function appendLog(line: string): void {
  try {
    if (!logFile.exists) logFile.create();
    logFile.write(`${new Date().toISOString()} [${AppState.currentState}] ${line}\n`, {
      append: true,
    });
  } catch (error) {
    console.warn('expo-go-check: could not write the log', error);
  }
}

export function readLog(): string {
  return logFile.exists ? logFile.textSync() : '';
}

export function clearLog(): void {
  if (logFile.exists) logFile.delete();
}

// Show the notification also while the app is open, so the foreground case can be tested.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

appendLog('JavaScript started');
// On every start, so the action is there also after the app has been closed.
registerAfterRatingCategory().catch((error: unknown) => {
  appendLog(`category: FAILED ${error instanceof Error ? error.message : String(error)}`);
});
// Only fires while the app is running. It shows that the notification arrived.
Notifications.addNotificationReceivedListener((notification) => {
  appendLog(`notification arrived ${notification.request.identifier}`);
});
// The answer that started the app, in case it came before the listener below was registered.
const lastAnswer = getLastAfterRatingResponse();
if (lastAnswer) appendLog(`last answer at start ${JSON.stringify(lastAnswer)}`);
addAfterRatingResponseListener((response) => {
  appendLog(`answer ${JSON.stringify(response)}`);
});
// The time iOS gives the notification itself, to compare with the time of the log line.
Notifications.addNotificationResponseReceivedListener((response) => {
  appendLog(`answer belongs to the notification dated ${response.notification.date}`);
});
