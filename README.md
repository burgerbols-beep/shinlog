# ShinLog

An iPhone app that tracks shin pain during and after runs, and shows whether it is getting better or worse over time. Built for runners with medial tibial stress syndrome (MTSS, "shin splints").

**Status:** planning. The requirements are agreed in [PRD.md](PRD.md). No app code exists yet.

## What it will do

- **Log a run in seconds.** Rate the pain you had during the run on a 0–10 scale, right after finishing.
- **Remind you 2 hours later.** A notification asks for the after pain, and you can answer from the notification without opening the app.
- **Show the trend.** 7-day and 14-day rolling averages for both during and after pain, a chart, and a trend that compares the last 7 days with the 7 days before.
- **Keep data on the phone.** No account, no backend, no analytics. Export and import as CSV.

## Roadmap

| Milestone | Scope |
|---|---|
| 1. Core loop | Logging, reminders, rolling averages, chart, history, CSV |
| 2. Automatic detection | Runs imported from Apple Health, reminders scheduled from the real end time, pain against training load |
| 3. Extras | Widgets, Apple Watch app, insights, PDF report, automatic backup |

Details, definitions and the data model are in [PRD.md](PRD.md).

## Tech stack

- React Native with Expo, TypeScript
- Expo Router for navigation
- expo-sqlite for storage
- expo-notifications for local reminders
- Jest for tests of the average and trend logic

## Getting started

There is nothing to run yet. Setup instructions come with the first code in Milestone 1.

## Disclaimer

ShinLog is a personal tracking tool. It gives no medical advice or diagnosis.
