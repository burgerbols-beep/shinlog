# PRD: ShinLog, a shin pain tracker for runners

Status: **Draft for agreement** · 2026-11-30 · Owner: Eirik

## 1. Problem

I have medial tibial stress syndrome (MTSS, "shin splints") in both legs. Pain varies from run to run, so single runs say little about whether I am getting better or worse. I need a low-friction way to rate pain during and after every run, and to see the trend over time.

## 2. Goals

1. Log the pain I had **during** a run, right after finishing, in under 10 seconds.
2. Get a reminder **2 hours after** the run and log **after** pain directly from the notification.
3. See **7-day and 14-day rolling averages** for both during and after pain, and tell at a glance whether the trend is improving or worsening.
4. Relate pain to training load, so I can see what I tolerate.

Non-goals: medical advice or diagnosis, social features, training plans, Android, accounts or a backend.

## 3. User

One user: me. Runs several times a week, wears a watch or carries the phone. The app must work offline and keep data private.

## 4. Core concepts

| Concept | Definition |
|---|---|
| Run | A date and end time, optionally distance and duration. Created manually or imported from Apple Health. |
| During pain | Rating given right after finishing, describing the worst pain during the run. |
| After pain | Rating given about 2 hours after the run ended. |
| Rolling average | For day D and window N (7 or 14): the mean of all ratings from runs with end date in the N days up to and including D. Averaged per run, not per day. Each series (during, after) counts only the runs that have that rating; a missing rating is never counted as 0. Days with no rated runs in the window show no value. |
| Trend | Average of the last 7 days compared with the average of the 7 days before that. Checked in this order: difference under 0.5 = stable, otherwise lower = improving, higher = worsening. A trend needs at least 2 rated runs in each of the two weeks. With fewer, the app shows "too little data" instead of an arrow. |

### 4.1 Data model and CSV format

One record per run. The CSV file has the same columns, in this order.

| Field | Type | Required | Meaning |
|---|---|---|---|
| `id` | UUID | Yes | Identity of the run. |
| `ended_at` | ISO 8601 timestamp with UTC offset | Yes | When the run ended, for example `2026-11-30T18:05:00+01:00`. |
| `distance_km` | Decimal, point as separator | No | Distance in kilometres. |
| `duration_s` | Whole number | No | Duration in seconds. |
| `pain_during` | Whole number 0–10 | No | Empty until rated, as for a run imported from Apple Health. |
| `pain_after` | Whole number 0–10 | No | Empty while pending. |
| `pain_after_at` | ISO 8601 timestamp with UTC offset | No | When the after rating was given. |
| `source` | `manual` or `health` | Yes | How the run was created. |
| `health_id` | UUID | No | Apple Health workout the run is linked to. |
| `note` | Text | No | Free text. |

- **Day:** a run belongs to the calendar day of `ended_at` in the offset stored with it, so travel and daylight saving do not move old runs to another day. "Today" is the phone's current local date.
- **CSV:** UTF-8, comma-separated, header row, fields quoted when they contain a comma, quote or line break.
- **Import:** a row whose `id` exists updates that run, other rows are added. The file is validated first. If any row is invalid, nothing is imported and the faulty rows are listed.

## 5. Functional requirements

### Milestone 1: Core loop (MVP)

| ID | Requirement |
|---|---|
| F1 | Log a run with during pain on one screen: big rating control, end time defaults to now, optional distance, duration and note. |
| F2 | When a run is saved, schedule a local notification for end time + 2 hours. Delay is configurable (default 120 min). If that time has already passed, as for a backfilled run, no notification is scheduled and the run shows as pending. Editing the end time reschedules the notification, and deleting the run cancels it. |
| F3 | After pain can be logged from the notification without opening the app, through a text-input action that takes a whole number from 0 to 10. iOS shows too few buttons for one per value. Any other input saves nothing: the run stays pending, and a new notification says the rating was not saved and opens the rating screen when tapped. Tapping the original notification opens the rating screen for that run. |
| F2a | The first reminder fires at end time + delay also at night, because the after rating is tied to that point in time. Quiet hours are a setting, off by default (22:00 to 08:00 when turned on). With quiet hours on, a reminder that lands inside them fires when they end. The time the after rating was given is stored, so late ratings can be told apart. |
| F4 | If after pain is not logged, the run shows as "pending" on the home screen, and one follow-up reminder fires 2 hours after the first. The follow-up never fires between 22:00 and 08:00, whatever the quiet-hours setting: it moves to 08:00 the next morning. |
| F5 | Home screen: current 7-day and 14-day averages for during and after pain with the number of runs behind each, trend indicator for each, and pending ratings. |
| F6 | Trend chart: per-run points plus 7-day and 14-day rolling average lines, toggle between during and after, range 4 weeks / 3 months / all. |
| F7 | History list: all runs, edit and delete, backfill of missed ratings and past runs. |
| F8 | Data stored on the device (SQLite). Export and import as CSV, in the format in section 4.1. |

### Milestone 2: Automatic detection

| ID | Requirement |
|---|---|
| F9 | Read running workouts from Apple Health (HealthKit, read-only, through a native module in a development build). Runs recorded with Apple Watch, Garmin, Strava and similar appear without manual entry, with distance and duration. |
| F10 | When a new run workout arrives, notify "Rate the pain during your run" and schedule the 2-hour notification from the workout's real end time. Background delivery is best effort in iOS, so manual logging remains the fallback. An imported workout whose time overlaps a manually logged run is merged into that run: the manual rating is kept, distance and duration come from the workout, and only one set of reminders exists. |
| F11 | Training load view: weekly distance next to average pain, and pain against run distance. |

### Milestone 3: Ambitious extras

| ID | Requirement |
|---|---|
| F12 | Home screen and lock screen widgets: current averages and trend arrow. Needs a native Swift widget target next to the React Native app. |
| F13 | Apple Watch app: rate during pain on the wrist when the run ends, rate after pain from the watch notification. Needs a native Swift watchOS target. |
| F14 | Insights: best and worst weeks, pain-free streak, days since last run above a chosen threshold, "load you tolerated" summary. |
| F15 | Extra context per run: surface, shoes, and rest-day morning pain as an optional third series. |
| F16 | PDF report for a physiotherapist: chart and table for a chosen period. |
| F17 | Automatic backup of the database to iCloud Drive or a chosen folder. |

## 6. Non-functional requirements

- **Privacy:** no backend, no analytics, no tracking SDKs. Health data never leaves the device, except user-initiated export and optional backup.
- **Platform:** iPhone, iOS 18 or later. React Native with Expo and TypeScript. Expo Router for navigation, expo-sqlite for storage, expo-notifications for reminders. Chart library is chosen in Milestone 1.
- **Structure:** rolling average and trend logic lives in plain TypeScript with no React or database imports, so it is testable with Jest.
- **Notifications:** local, scheduled on the device. No push server is needed.
- **Quality:** unit tests for rolling average and trend logic, including gaps, single-run windows and edited runs. UI in English, dark mode supported, VoiceOver labels on rating controls and charts.
- **Speed:** app start to saved rating in under 10 seconds.

## 7. Success criteria

- At least 90 % of runs over 4 weeks have both ratings logged.
- I can answer "better or worse than the week before?" from the home screen in 5 seconds.

## 8. Decisions

| # | Decision | Outcome |
|---|---|---|
| D1 | Pain scale | 0–10 (NRS). 0 = pain-free. Decided 2026-11-30. |
| D2 | Rating per leg | One rating per run covering both legs. Decided 2026-11-30. |
| D3 | App and repo name | ShinLog, repo `shinlog`. Decided 2026-11-30. |
| D4 | Repo visibility | Public. Decided 2026-11-30. |
| D5 | Tech stack | React Native with Expo. Decided 2026-11-30. |
| D6 | Apple Developer membership | **Open.** Not needed for Milestone 1 if it runs in Expo Go (see section 9). A standalone app on the phone needs either Xcode with a free Apple ID (reinstall every 7 days) or the paid membership (USD 99/year), which also enables cloud builds and TestFlight. |

## 9. Prerequisites and risks

- **Milestone 1 is assumed to run in Expo Go** on the phone, with Node.js on the Mac and no Xcode or Apple Developer account. This is not verified. The first task in Milestone 1 is to confirm that local notifications with a text-input action (F2, F3) and CSV export (F8) work there. If not, Milestone 1 also needs a development build.
- **Milestone 2 and 3 need a development build**, because HealthKit, widgets and the Watch app use native code that Expo Go does not contain. That requires Xcode or a cloud build with a paid Apple Developer account.
- Expo Go is a test host, not a permanent install. For daily use over months the app should become a standalone build (see D6).
- iOS limits background execution. Auto-detection (F10) can be delayed. Manual logging (F1) always works.
- A 7-day window can hold only one or two runs. The UI shows the number of runs behind each average.
