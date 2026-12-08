# Spore-Cast

Phone-first tracker for home mushroom grows (Expo + TypeScript + Expo Router, local SQLite).
The design doc (`Mushroom Cultivation Tracker Design Doc.pdf`) is the source of truth.

```bash
npm install
npm start          # Expo dev server
npm run typecheck
npm test
```

Layout: `app/` routes, `src/theme` colour tokens, `src/db` SQLite schema and queries,
`src/data` bundled species presets, `src/lib` pure date/schedule logic (unit tested),
`src/notifications` local reminders.
