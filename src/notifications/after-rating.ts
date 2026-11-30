/**
 * The notification that asks for the after rating (PRD F2, F3): its category with a
 * text-input action, scheduling, and reading the answer. What works in Expo Go is
 * recorded in docs/expo-go.md.
 */

import * as Notifications from 'expo-notifications';

import type { PainRating } from '../domain/types';
import { parseRatingText } from './rating-text';

/** iOS category. Expo does not allow ":" or "-" in the identifier. */
export const AFTER_RATING_CATEGORY = 'afterRating';
export const RATE_ACTION = 'rate';

export type AfterRatingResponse =
  /** A valid rating was typed into the notification. */
  | { kind: 'rated'; runId: string; rating: PainRating }
  /** Something else was typed. Nothing must be saved (PRD F3). */
  | { kind: 'invalid'; runId: string; text: string }
  /** The notification itself was tapped. */
  | { kind: 'opened'; runId: string };

/** Registers the category. Call once at app start, before a notification is scheduled. */
export async function registerAfterRatingCategory(): Promise<void> {
  await Notifications.setNotificationCategoryAsync(AFTER_RATING_CATEGORY, [
    {
      identifier: RATE_ACTION,
      buttonTitle: 'Rate pain',
      textInput: { submitButtonTitle: 'Save', placeholder: '0–10' },
      options: { opensAppToForeground: false },
    },
  ]);
}

/** One notification per run, so it can be replaced or cancelled from the run id alone. */
function notificationIdentifier(runId: string): string {
  return `after-rating-${runId}`;
}

/**
 * Schedules the request for the after rating of one run. Scheduling again for the same
 * run replaces the earlier request, which is how a changed end time moves it (PRD F2).
 */
export function scheduleAfterRatingNotification(runId: string, at: Date): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    identifier: notificationIdentifier(runId),
    content: {
      title: 'How are your shins now?',
      body: 'Hold the notification to rate the pain from 0 to 10.',
      categoryIdentifier: AFTER_RATING_CATEGORY,
      data: { runId },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
  });
}

/** Cancels the request for one run, for example when the run is deleted. */
export function cancelAfterRatingNotification(runId: string): Promise<void> {
  return Notifications.cancelScheduledNotificationAsync(notificationIdentifier(runId));
}

/** Reads a notification response. Null when it is not from an after-rating notification. */
export function readAfterRatingResponse(
  response: Notifications.NotificationResponse,
): AfterRatingResponse | null {
  const content = response.notification.request.content;
  const runId = content.data?.runId;
  if (content.categoryIdentifier !== AFTER_RATING_CATEGORY || typeof runId !== 'string') {
    return null;
  }
  if (response.actionIdentifier === RATE_ACTION) {
    const text = response.userText ?? '';
    const rating = parseRatingText(text);
    return rating === null ? { kind: 'invalid', runId, text } : { kind: 'rated', runId, rating };
  }
  if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return { kind: 'opened', runId };
  }
  return null;
}

/**
 * Calls the handler for every answer to an after-rating notification. Register in module
 * scope of a file loaded at app start, so an answer given while the app is closed is not lost.
 */
export function addAfterRatingResponseListener(
  handler: (response: AfterRatingResponse) => void,
): { remove: () => void } {
  return Notifications.addNotificationResponseReceivedListener((response) => {
    const read = readAfterRatingResponse(response);
    if (read) handler(read);
  });
}

/** The answer that started or last woke the app, for when no listener was registered in time. */
export function getLastAfterRatingResponse(): AfterRatingResponse | null {
  const response = Notifications.getLastNotificationResponse();
  return response ? readAfterRatingResponse(response) : null;
}
