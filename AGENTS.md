# Qlockit monorepo

Two independent projects live here. Work inside the right folder and run commands from it.

- `mobile/` — Expo / React Native app. **Read `mobile/AGENTS.md` before changing anything there** (Expo version rules, Expo Router, lint/typecheck commands). Run all `npx expo …`, `npm …` and `eas` commands from `mobile/`.
- `website/` — static landing pages (HTML/CSS/JS, no build) for the live web app at https://qlockit.in; every action links there. Brand colours and fonts must match `mobile/src/theme.js`. Shared header/footer markup is repeated in `index.html` and `partners.html`: change both. Partner stalls load from `https://qlockit.in/api/vendors` with `website/data/partners.json` as fallback (refresh with `node website/scripts/update-partners.mjs`). Only state product facts that qlockit.in or the app's code back up.

## Product decisions from the owner (keep these everywhere)

- **Qlockit Cash replaces the Wallet.** Never say "wallet" to customers. Qlockit Cash is an admin-issued promotional reward: customers cannot add money, withdraw it or transfer it, and each reward can expire. Coupons are separate ("My Coupons").
- **No Qlockit Cash on the website (owner, December 2026).** The website and its preview show restaurant coupons only: no Qlockit Cash, no ₹50 welcome offer, no My Qlockit Cash or admin Cash pages. Old guide addresses forward to `guides/restaurant-coupons/`. The build fails if a guide says "Qlockit Cash". The rules below about Qlockit Cash now apply to the app only.
- Welcome promotion text: **"Register Now & Get Up to ₹50 in Qlockit Cash!"**
- **Brand palette and font (owner, December 2026: colours taken from the Qlockit logo; replaces the tomato palette):**
  - warm cream `#FFFBF2` for page backgrounds, white `#FFFFFF` for cards and the header;
  - sunshine yellow `#F7C948` (the logo's underline) for the highlight: "No waiting time", the Search and "List your business" buttons, underlines, always with dark text;
  - sage `#D3E8CF` and blush `#F9D6D4` (the logo's sparks) for soft tints: offer tiles, the pickup card, chips and glows;
  - black `#111111` only for text and main buttons (white text on them). Keep big black areas out: the owner found an all-black page too dark.

  The font is **Urbanist** (as on prsnn.in): semibold for headings, light or regular for text. No blue anywhere; green only for veg marks, "Open now" and the sage tints above. Keep the website and `mobile/src/theme.js` in step. Keep the existing logo.
- **Homepage intro (owner, December 2026):** a short food story over full-screen partner dish photos, each line revealed letter by letter from a soft blur (like prsnn.in): "Rushing?", "Craving your favourite?" ("So delicious… but no time."), "No time? We got you.", "Your order is ready before you reach.", then "Order ahead." with the subtext "Skip the queue. Get your favourite food, right on time." and the search bar. It has a "Skip intro" button and is skipped for reduced motion. Photos come live from vendor menus (`STORY_DISHES` in `js/main.js`). No cartoon characters.
- Promises: No packaging fees, No delivery fees, No hidden charges (the website's third promise card says "No waiting time").
- Customers log in with **mobile number and password** only (round 2; this replaced the earlier username idea on the website).
- **Coupons are vendor-based:** each restaurant creates its own (discount, minimum order, validity) and they work only at that restaurant ("Restaurant offers", "My Coupons"). **Qlockit Cash is Qlockit-based:** only the admin issues it (value, expiry, reason such as Welcome, Christmas Special Reward, Secret Santa Reward, and optionally which restaurant it works at). Keep the two completely separate. On an order: coupon first, then Qlockit Cash.
- Bill rows for Coupon and Qlockit Cash appear only when applied (never "−₹0").
- The Razorpay charge (2% + 18% GST) is added into **Total Payable Now** automatically. Never show it as "Platform Fee" or as its own row. Total Payable Now must equal the amount sent to Razorpay.
- Vendors must give an **FSSAI licence number (14 digits) and upload the FSSAI certificate as a PDF** when they create an account.
- Customer screens are built inside this site (no jump to qlockit.in in the preview). The home page keeps its vibrant branding; every other page uses the clean `body.clean` style (small type, white cards, minimal colour, mobile first).
- **Vendor login and create account live on this site (owner, 9 December 2026; replaces "vendors log in only on qlockit.in").** The pages look the same as qlockit.in's, and sign-up includes the FSSAI number and certificate PDF. The PDF is stored privately and reviewed by the admin before the store goes live. Until qlockit.in's server accepts these requests, the website pages are previews: they never send or keep passwords, and real sign-in stays at `https://qlockit.in/vendor/login`. Vendor dashboards stay on qlockit.in. Spec: `docs/vendor-fssai-review.md`.
- Stall cards: the whole card opens the menu. Cover = the vendor's stall photo (`gallery`), logo (`profileImage`) stays a small badge; no photo → placeholder, never an enlarged logo. Food and stall images use `object-fit: contain`.
- Maps use the restaurant's saved latitude/longitude, else its address (as qlockit.in's own map links do). Never hard-code a location.
- **No map feature.** The Explore page (Near me / Along my route) and every map link to it were taken out at the owner's request (December 2026). Do not add a map page or map links back. Stall cards keep their small "Location" link, which opens Google Maps for that stall.
- Stall photos come live from the vendor API `gallery` (Vendor Dashboard → Images); never copy image URLs into the site by hand.
- "List your business" opens the **vendor login**, with "Not registered? Create account" leading to vendor sign-up (copied from qlockit.in).
- Redemption of platform-wide Qlockit Cash across independent restaurants stays switched off until the owner confirms the RBI position (setting `qlockit_cash_multi_restaurant`).
- Full requirements: `docs/qlockit-cash.md`.
