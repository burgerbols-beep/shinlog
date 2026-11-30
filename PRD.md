# PRD: ShinLog, a shin pain tracker for runners

Status: **Draft for agreement** · 2026-11-30 · Owner: Eirik

## 1. Problem

I have medial tibial stress syndrome (MTSS, "shin splints") in both legs. Pain varies from run to run, so single runs say little about whether I am getting better or worse. I need a low-friction way to rate pain during and after every run, and to see the trend over time.

## 2. Goals

1. Log pain **during** a run in under 10 seconds.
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
| Rolling average | For day D and window N (7 or 14): the mean of all ratings from runs with end date in the N days up to and including D. Averaged per run, not per day. Days with no runs in the window show no value. |
| Trend | 7-day average compared with 14-day average. 7-day below 14-day = improving, above = worsening, within ±0.5 = stable. |

## 5. Functional requirements

### Milestone 1: Core loop (MVP)

| ID | Requirement |
|---|---|
| F1 | Log a run with during pain on one screen: big rating control, end time defaults to now, optional distance, duration and note. |
| F2 | When a run is saved, schedule a local notification for end time + 2 hours. Delay is configurable (default 120 min). |
| F3 | The notification has rating actions, so after pain can be logged without opening the app. Tapping it opens the rating screen for that run. |
| F4 | If after pain is not logged, the run shows as "pending" on the home screen, and one follow-up reminder fires in the evening. |
| F5 | Home screen: current 7-day and 14-day averages for during and after pain, trend indicator for each, and pending ratings. |
| F6 | Trend chart (Swift Charts): per-run points plus 7-day and 14-day rolling average lines, toggle between during and after, range 4 weeks / 3 months / all. |
| F7 | History list: all runs, edit and delete, backfill of missed ratings and past runs. |
| F8 | Data stored on the device (SwiftData). Export and import as CSV. |

### Milestone 2: Automatic detection

| ID | Requirement |
|---|---|
| F9 | Read running workouts from Apple Health (HealthKit, read-only). Runs recorded with Apple Watch, Garmin, Strava and similar appear without manual entry, with distance and duration. |
| F10 | When a new run workout arrives, notify "Rate the pain during your run" and schedule the 2-hour notification from the workout's real end time. Background delivery is best effort in iOS, so manual logging remains the fallback. |
| F11 | Training load view: weekly distance next to average pain, and pain against run distance. |

### Milestone 3: Ambitious extras

| ID | Requirement |
|---|---|
| F12 | Home screen and lock screen widgets: current averages and trend arrow. |
| F13 | Apple Watch app: rate during pain on the wrist when the run ends, rate after pain from the watch notification. |
| F14 | Insights: best and worst weeks, pain-free streak, days since last run above a chosen threshold, "load you tolerated" summary. |
| F15 | Extra context per run: surface, shoes, and rest-day morning pain as an optional third series. |
| F16 | PDF report for a physiotherapist: chart and table for a chosen period. |
| F17 | iCloud sync and backup (requires paid Apple Developer membership). |

## 6. Non-functional requirements

- **Privacy:** no backend, no analytics, no third-party SDKs. Health data never leaves the device, except user-initiated export and optional iCloud.
- **Platform:** iPhone, iOS 18 or later. SwiftUI, SwiftData, Swift Charts, UserNotifications, HealthKit, WidgetKit.
- **Notifications:** local, scheduled on the device. No push server is needed.
- **Quality:** unit tests for rolling average and trend logic, including gaps, single-run windows and edited runs. UI in English, dark mode supported, VoiceOver labels on rating controls and charts.
- **Speed:** app start to saved rating in under 10 seconds.

## 7. Success criteria

- At least 90 % of runs over 4 weeks have both ratings logged.
- I can answer "better or worse than two weeks ago?" from the home screen in 5 seconds.

## 8. Decisions

| # | Decision | Outcome |
|---|---|---|
| D1 | Pain scale | 0–10 (NRS). 0 = pain-free. Decided 2026-11-30. |
| D2 | Rating per leg | One rating per run covering both legs. Decided 2026-11-30. |
| D3 | App and repo name | ShinLog, repo `shinlog`. Decided 2026-11-30. |
| D4 | Repo visibility | Public. Decided 2026-11-30. |
| D5 | Apple Developer membership | **Open.** A free Apple ID works, but the app must be reinstalled from Xcode every 7 days. Paid (USD 99/year) removes that and enables iCloud and TestFlight. |

## 9. Prerequisites and risks

- **Xcode is not installed on this Mac** (only Command Line Tools). It must be installed from the App Store before anything can be built or run in the simulator.
- **GitHub CLI (`gh`) is not installed**, and a GitHub login is needed to create the repo.
- iOS limits background execution. Auto-detection (F10) can be delayed. Manual logging (F1) always works.
- A 7-day window can hold only one or two runs. The UI shows the number of runs behind each average.
