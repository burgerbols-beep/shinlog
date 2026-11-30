# What works in Expo Go

PRD section 9 assumes that Milestone 1 runs in Expo Go. This page records what was tested on a physical iPhone, and how to repeat the test.

## Results

Not tested yet. The table is filled in from the results file that step 9 below produces.

| # | Check | Result | Tested on |
|---|---|---|---|
| 1 | A local notification scheduled a few minutes ahead arrives | Not tested | |
| 2 | The notification has an action with a text field | Not tested | |
| 3 | The typed answer is read while the app is in the foreground | Not tested | |
| 4 | The typed answer is read and saved while the app is in the background, without opening it | Not tested | |
| 5 | The typed answer is read and saved while the app is closed, without opening it | Not tested | |
| 6 | A CSV file can be shared through the share sheet | Not tested | |
| 7 | A CSV file can be picked with the file picker and read | Not tested | |

## What the documentation says

Read from the Expo SDK 58 documentation on 2026-11-30. These are expectations, not results.

- Local notifications are available in Expo Go. The notifications page says nothing about categories and actions in Expo Go on iOS.
- The background task of `expo-notifications` runs for a notification action only on Android. On iOS, the documentation describes no way to handle an action while the app is closed.
- `expo-task-manager` does not support background execution in Expo Go on iOS.
- `expo-sharing`, `expo-document-picker` and `expo-file-system` are included in Expo Go.

Check 5 is therefore the one most likely to fail.

## How to run the test

The test panel is in `src/notifications/expo-go-check/`. It is not part of the app, so it must be shown by hand.

1. Make two local changes. Do not commit them.
   - In `src/app/_layout.tsx`, add as the first import: `import '@/notifications/expo-go-check/log';`
   - Replace the content of `src/app/settings.tsx` with:
     ```tsx
     export { ExpoGoCheck as default } from '@/notifications/expo-go-check/expo-go-check';
     ```
2. Run `npx expo start` on the Mac and open the app in Expo Go on the iPhone. Open the Settings tab.
3. Tap **1. Allow notifications** and allow them.
4. Foreground: tap **2. Send test notification**, keep the app open, and wait 2 minutes. Hold the notification, tap **Rate pain**, type `4` and tap **Save**.
5. Background: tap **2** again and go to the home screen right away. When the notification arrives, answer `5` the same way. Do not open the app. Wait a minute.
6. Closed: open the app, tap **2** again, then swipe Expo Go away in the app switcher right away. When the notification arrives, answer `6`. Do not open the app. Wait a minute.
7. Open the app again from Expo Go and go to the Settings tab.
8. Tap **3. Share a test CSV** and choose **Save to Files**. Then tap **4. Pick the CSV from Files** and choose that file.
9. Tap **5. Share the results** and send the file to the Mac, for example with AirDrop.

The notification comes 2 minutes after the tap. In steps 5 and 6, leave or close the app before that, or the step tests the wrong state.

Write down two things the log cannot see, for each of steps 4, 5 and 6: did the notification arrive, and did it show **Rate pain** with a text field?

## How to read the log

Every line has the time, the app state when the line was written, and what happened.

- An `answer` line can only exist if the notification arrived and had the text field, so it also proves checks 1 and 2 for that step.
- Each `answer` line is followed by a line with the date iOS gives the notification. Compare it with the time at the start of the `answer` line: about a minute or less apart means the answer was saved when it was given. A longer gap that ends when the app was opened means it was delivered late.
- `answer {"kind":"rated",…,"rating":5}` with state `background`, saved when it was given: check 4 works.
- A `JavaScript started` line followed by `answer … "rating":6` while the app was closed: check 5 works. If the line for 6 only appears with the time the app was opened again, or as `last answer at start`, the answer is delivered late and is not saved in the background. If it never appears, the answer is lost.
- `share CSV: share sheet closed` and `pick CSV: … same as the shared test file`: checks 6 and 7 work.
- `FAILED` on any line shows the error from that step.

## If something does not work

If check 4 or 5 fails in Expo Go, the same test must be run in a development build before F3 is changed, because Expo Go and a real build can behave differently. A development build needs Xcode on a Mac with a free Apple ID, or a cloud build with the paid Apple Developer membership (PRD decision D6).
