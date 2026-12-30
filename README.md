# Incline Reps

An offline-first Android bodybuilding logbook built with Expo, React Native, Expo Router, TypeScript and Expo SQLite. The app stores workout data on the device. No account is needed to use an installed build.

## Run locally

Install a Node.js LTS release compatible with Expo SDK 58 (minimum 22.13). The included tests use Node's built-in TypeScript support and SQLite module; Node 24 LTS is recommended.

In PowerShell, from the project folder

```powershell
npm ci
npm run typecheck
npm test
npx expo start
```

Open the development app using a compatible Expo Go installation if supported by the installed SDK, or create a development build using Expo's development-build instructions. Native notification behavior should be checked in a standalone build. The development server is only needed for development.

## Generate an Android APK

An EAS account and internet access are needed for the cloud build. The build uploads the project to Expo's build service. Review the project and your Expo account's build allowance before starting.

```powershell
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
```

Follow the prompts to configure the EAS project and Android signing credentials. Keep the signing credentials available for future updates. Download the APK from the build result page. Open it on your Android device and allow installation from the app you used to open it if Android asks. The production profile creates an Android App Bundle for store distribution.

The installed APK bundles the app and does not require Expo Go or Metro. Export a JSON backup before uninstalling or moving devices.

## Project structure

- `app/` — Expo Router screens and navigation.
- `src/screens/` — dashboard, library, routines, logging, history, analytics, tools and settings.
- `src/db.ts` — SQLite migrations, exercise seed data and session creation.
- `src/actions.ts` — routine and session operations.
- `src/logic.ts` — progression, records, conversions and plate calculations.
- `src/backupData.ts` — versioned backup validation and transactional restoration.
- `src/backup.ts` — local file picker, sharing and CSV export.
- `src/ui.tsx` — shared components and themes.
- `tests/` — Node tests for calculations, SQLite migrations, snapshots and backup restoration.
- `assets/` — bundled app branding.

## Main dependencies

- Expo, React, React Native and Expo Router for the app and navigation.
- Expo SQLite for persistent records and migrations.
- Expo File System, Document Picker and Sharing for local backup files.
- Expo Notifications, Haptics and Keep Awake for optional workout controls.
- TypeScript and Node's test runner for development checks.

## Using the app

Create a routine in Workouts, add exercises and configure targets. Start it from Workouts or use Start empty workout on Home. Complete sets explicitly to record them. A running session is saved locally and can be resumed from Home after reopening the app. History opens completed sessions for review and editing. Progress shows exercise trends and direct working sets by muscle.

Use Settings to change units, theme and workout defaults, export JSON or CSV, and restore a JSON backup. Restore currently replaces local data after confirmation. Keep a separate copy of your backup before restoring.

## Calculation notes

Weights are stored in kilograms and converted for display. Normal progression and record calculations use completed working sets. Deload sessions are excluded from previous-session comparisons. Estimated 1RM uses the Epley formula and is labeled as an estimate. Direct muscle volume counts the primary muscle for each working set. Separate-side volume sums the recorded load and repetitions for each side. Assisted and bodyweight exercises have limited load-based analytics.

## Verification and limitations

The source was checked with TypeScript, automated calculation and SQLite tests, and an Android JavaScript bundle export. SQLite tests use Node's SQLite adapter, not an Android device. Standalone APK generation, installation, device notifications, and airplane-mode behavior require an Android build and device verification.

Optional training blocks, readiness ratings, exercise rotation and extended recovery views are deferred. Plateau detection, full top-set analysis, undo, a configurable reminder time and advanced indirect muscle-volume estimates remain incomplete. Group rounds use a shared group label and automatic rest after a completed round. Backup merge is unavailable. This project should receive device testing before being relied on as a production release.

