# Qlockit monorepo

Two independent projects live here. Work inside the right folder and run commands from it.

- `mobile/` — Expo / React Native app. **Read `mobile/AGENTS.md` before changing anything there** (Expo version rules, Expo Router, lint/typecheck commands). Run all `npx expo …`, `npm …` and `eas` commands from `mobile/`.
- `website/` — static landing pages (HTML/CSS/JS, no build) for the live web app at https://qlockit.in; every action links there. Brand colours and fonts must match `mobile/src/theme.js`. Shared header/footer markup is repeated in `index.html` and `partners.html`: change both. Partner stalls load from `https://qlockit.in/api/vendors` with `website/data/partners.json` as fallback (refresh with `node website/scripts/update-partners.mjs`). Only state product facts that qlockit.in or the app's code back up.

## Product decisions from the owner (keep these everywhere)

- **Qlockit Cash replaces the Wallet.** Never say "wallet" to customers. Qlockit Cash is an admin-issued promotional reward: customers cannot add money, withdraw it or transfer it, and each reward can expire. Coupons are separate ("My Coupons").
- Welcome promotion text: **"Register Now & Get Up to ₹50 in Qlockit Cash!"**
- **Brand palette and font (approved December 2026, homepage Option A "search over food"):**
  - tomato red `#D93A25` for the brand, buttons and bands, always with white text (`#B92E1C` deeper tomato for links and hover);
  - white `#FFFFFF` for pages and cards, with a warm `#FFF8F5` background;
  - saffron `#F5B43C` for the one highlight (Qlockit Cash, offer badges, "Ready"), always with dark text;
  - blush `#FFEDE7` for soft tints and chips;
  - warm dark brown `#2B1D1A` for all text.

  The font is **Urbanist** (as on prsnn.in): semibold for headings, light or regular for text. No blue anywhere; green only for veg marks and "Open now". Keep the website and `mobile/src/theme.js` in step. Keep the existing logo.
- Promises: No packaging fees, No delivery fees, No hidden charges (the website's third promise card says "No waiting time").
- Customers log in with **mobile number and password** only (round 2; this replaced the earlier username idea on the website).
- **Coupons are vendor-based:** each restaurant creates its own (discount, minimum order, validity) and they work only at that restaurant ("Restaurant offers", "My Coupons"). **Qlockit Cash is Qlockit-based:** only the admin issues it (value, expiry, reason such as Welcome, Christmas Special Reward, Secret Santa Reward, and optionally which restaurant it works at). Keep the two completely separate. On an order: coupon first, then Qlockit Cash.
- Bill rows for Coupon and Qlockit Cash appear only when applied (never "−₹0").
- The Razorpay charge (2% + 18% GST) is added into **Total Payable Now** automatically. Never show it as "Platform Fee" or as its own row. Total Payable Now must equal the amount sent to Razorpay.
- Vendors must give an **FSSAI licence number (14 digits) and upload the FSSAI certificate as a PDF** when they create an account.
- Customer screens are built inside this site (no jump to qlockit.in in the preview). The home page keeps its vibrant branding; every other page uses the clean `body.clean` style (small type, white cards, minimal colour, mobile first).
- **Vendors log in only on qlockit.in** (`https://qlockit.in/vendor/login`), which sends each vendor to their own `/vendor/dashboard`. Never build, change or imitate vendor dashboards, routes or vendor sign-in on this site.
- Stall cards: the whole card opens the menu. Cover = the vendor's stall photo (`gallery`), logo (`profileImage`) stays a small badge; no photo → placeholder, never an enlarged logo. Food and stall images use `object-fit: contain`.
- Maps use the restaurant's saved latitude/longitude, else its address (as qlockit.in's own map links do). Never hard-code a location.
- **Explore** (`website/explore/`, `js/explore.js`): Near me (5/10/15/20 km from the customer's location) and Along my route (From/To, proximity measured to the route line). Only Qlockit partners, placed by the latitude/longitude saved in their Vendor Profile; restaurants without one are counted, not guessed. Markers always show icon + name. Google Maps when `js/maps-config.js` has a key (the owner types it), otherwise OpenStreetMap.
- Stall photos come live from the vendor API `gallery` (Vendor Dashboard → Images); never copy image URLs into the site by hand.
- "List your business" opens the **vendor login**, with "Not registered? Create account" leading to vendor sign-up (copied from qlockit.in).
- Redemption of platform-wide Qlockit Cash across independent restaurants stays switched off until the owner confirms the RBI position (setting `qlockit_cash_multi_restaurant`).
- Full requirements: `docs/qlockit-cash.md`.
