# Qlockit monorepo

Two independent projects live here. Work inside the right folder and run commands from it.

- `mobile/` — Expo / React Native app. **Read `mobile/AGENTS.md` before changing anything there** (Expo version rules, Expo Router, lint/typecheck commands). Run all `npx expo …`, `npm …` and `eas` commands from `mobile/`.
- `website/` — static landing pages (HTML/CSS/JS, no build) for the live web app at https://qlockit.in; every action links there. Brand colours and fonts must match `mobile/src/theme.js`. Shared header/footer markup is repeated in `index.html` and `partners.html`: change both. Partner stalls load from `https://qlockit.in/api/vendors` with `website/data/partners.json` as fallback (refresh with `node website/scripts/update-partners.mjs`). Only state product facts that qlockit.in or the app's code back up.
