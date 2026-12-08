# Spore-Cast

Phone-first tracker for home mushroom grows (Expo + TypeScript + Expo Router, on-device AsyncStorage (one JSON document)).
The design doc (`Mushroom Cultivation Tracker Design Doc.pdf`) is the source of truth.

```bash
npm install
npm start          # Expo dev server
npm run typecheck
npm test
```

Layout: `app/` routes, `src/theme` colour tokens, `src/store` persisted app state,
`src/data` bundled species presets, `src/lib` pure date/schedule logic (unit tested),
`src/notifications` local reminders.
