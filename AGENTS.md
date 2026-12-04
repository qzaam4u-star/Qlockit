# Qlockit monorepo

Two independent projects live here. Work inside the right folder and run commands from it.

- `mobile/` — Expo / React Native app. **Read `mobile/AGENTS.md` before changing anything there** (Expo version rules, Expo Router, lint/typecheck commands). Run all `npx expo …`, `npm …` and `eas` commands from `mobile/`.
- `website/` — static marketing site (HTML/CSS/JS, no build). Brand colours and fonts must match `mobile/src/theme.js`. Shared header/footer markup is repeated in every page: when you change it, change it in all `website/*.html` files. The ordering-app URL and contact email live at the top of `website/js/main.js`.
