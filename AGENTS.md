# Qlockit monorepo

Two independent projects live here. Work inside the right folder and run commands from it.

- `mobile/` — Expo / React Native app. **Read `mobile/AGENTS.md` before changing anything there** (Expo version rules, Expo Router, lint/typecheck commands). Run all `npx expo …`, `npm …` and `eas` commands from `mobile/`.
- `website/` — static landing pages (HTML/CSS/JS, no build) for the live web app at https://qlockit.in; every action links there. Brand colours and fonts must match `mobile/src/theme.js`. Shared header/footer markup is repeated in `index.html` and `partners.html`: change both. Partner stalls load from `https://qlockit.in/api/vendors` with `website/data/partners.json` as fallback (refresh with `node website/scripts/update-partners.mjs`). Only state product facts that qlockit.in or the app's code back up.

## Product decisions from the owner (keep these everywhere)

- **Qlockit Cash replaces the Wallet.** Never say "wallet" to customers. Qlockit Cash is an admin-issued promotional reward: customers cannot add money, withdraw it or transfer it, and each reward can expire. Coupons are separate ("My Coupons").
- Welcome promotion text: **"Register Now & Get Up to ₹50 in Qlockit Cash!"**
- Promises: No packaging fees, No delivery fees, No hidden charges (the website's third promise card says "No waiting time").
- Customers can log in with a **username and password** (as well as the existing sign-in).
- "List your business" opens the **vendor login**, with "Not registered? Create account" leading to vendor sign-up (copied from qlockit.in).
- Redemption of platform-wide Qlockit Cash across independent restaurants stays switched off until the owner confirms the RBI position (setting `qlockit_cash_multi_restaurant`).
- Full requirements: `docs/qlockit-cash.md`.
