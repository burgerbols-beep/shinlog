# ShinLog

An iPhone app that tracks shin pain during and after runs, and shows whether it is getting better or worse over time. Built for runners with medial tibial stress syndrome (MTSS, "shin splints").

**Status:** Milestone 1 is in progress. The project skeleton is in place, and the screens are placeholders. The requirements are in [PRD.md](PRD.md), and the work is tracked in the [issues](https://github.com/burgerbols-beep/shinlog/issues).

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

You need Node.js 24 and an iPhone with the [Expo Go](https://apps.apple.com/app/expo-go/id982107779) app. Xcode is not needed.

```bash
npm install
```

```bash
npx expo start
```

Scan the QR code from the terminal with the iPhone camera. The app opens in Expo Go and shows five tabs: Home, Log run, History, Chart and Settings.

## Development

| Command | What it does |
|---|---|
| `npm run typecheck` | Type check with TypeScript |
| `npm run lint` | Lint with ESLint |
| `npm test` | Run the Jest tests |

All three run in GitHub Actions on every pull request.

- Routes live in `src/app/`, one file per screen.
- Logic without React or database imports lives in `src/domain/`. The shared `Run` type is in `src/domain/types.ts`.
- One issue is one pull request. Each issue lists the files it owns.
- Add packages with `npx expo install <package>`, so the versions match the Expo SDK.

## Disclaimer

ShinLog is a personal tracking tool. It gives no medical advice or diagnosis.
