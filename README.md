# Spore-Cast

Phone-first tracker for home mushroom grows. Expo + TypeScript + Expo Router; all data
stays on the device (AsyncStorage, one JSON document). The design doc
(`Mushroom Cultivation Tracker Design Doc.pdf`) is the source of truth.

## Develop

```bash
npm install
npm start          # Expo dev server (notifications need a dev/preview build, not Expo Go)
npm run typecheck
npm test
```

## Layout

- `app/` routes: tabs (Today, Batches, History, Settings), `batch/new`, `batch/[id]`, `compare`, `species/[id]`
- `src/lib` pure logic, unit tested: schedule generator and regeneration, dates, stats, units
- `src/store` app state, pure actions, custom species, backup format (+ file I/O, photos)
- `src/notifications` notification plan (pure, tested) and scheduler
- `src/data/species-presets.json` built-in species, copied into state on first launch
- `src/theme` colour tokens (light / espresso dark)

## Build for your phone (EAS)

One-time setup:

```bash
npm install -g eas-cli
eas login
eas init           # links the project and writes the projectId into app.json
```

Android APK you can sideload:

```bash
eas build --platform android --profile preview
```

iOS preview build (needs an Apple Developer account; register your iPhone first):

```bash
eas device:create
eas build --platform ios --profile preview
```

`development` profile builds a dev client instead (`--profile development`), for `npm start` with hot reload.
