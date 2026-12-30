# Incline Reps

An offline-first Android workout logbook built with Expo and React Native. Your data stays on your device, and no account is needed to use the installed app.

## Features

**Log**
- Training splits: Push/Pull/Legs, Upper/Lower, Anterior/Posterior, Torso/Limbs, Full body, Body part, or your own custom workouts
- Weight, reps and RIR (0–10) for every set
- kg or lbs, and bilateral or unilateral tracking, per exercise
- Drag to reorder exercises
- Export and restore a backup of your exercise list

**Calendar**
- Set up a weekly training plan with workout and rest days
- Tap any date to change its workout

**Rest timer**
- Presets from 60 seconds to 5 minutes, adjustable in 15-second steps
- Keeps accurate time when the app is minimized or the phone is locked
- Notification, sound and vibration when rest ends
- In-app "Rest complete" banner

**Home**
- Today's planned workout and an overview of your training

## Tech stack

Expo SDK 58, React Native, Expo Router, TypeScript, Expo SQLite, Reanimated and Expo Notifications.

## Run locally

Requires Node.js 22.13 or newer (Node 24 LTS recommended).

```powershell
npm ci
npm run typecheck
npm test
npx expo start
```

Test notifications in a standalone build rather than Expo Go.

## Build an Android APK

```powershell
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

If you fork this project, run `npx eas-cli@latest init` to link your own Expo project, and replace the project ID and update URL in `app.json`.

## Publish an update

For changes to JavaScript and assets:

```powershell
npx eas-cli@latest update --channel preview --environment preview --platform android --message "Describe the change"
```

Changes to native settings, such as permissions or the notification icon, need a new build.

## Project structure

- `app/` – screens and navigation
- `src/screens/` – Home, Log, Calendar, Timer and other screens
- `src/` – shared components, data and logic
- `tests/` – automated tests
- `assets/` – icons and splash image

## Notification notes

Some phones delay background alerts to save battery. If that happens, set the app's battery use to **Unrestricted**. Silent mode, Do Not Disturb or force-stopping the app can also block alerts.
