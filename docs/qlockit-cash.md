# Qlockit Cash, My Coupons and username sign-in

This page has the owner's requirements and shows how this repository meets them. It is also the spec for whoever builds the same features into the live web app at **qlockit.in**.

| Where | What is done |
| --- | --- |
| `mobile/` (Expo app + Supabase) | Everything below: database, server functions, customer screens, admin screens. Works in live mode (Supabase) and demo mode (on the phone). |
| `website/` (landing pages) | Marketing text, guides, and a clickable **preview** of the new screens (`demo/*.html`). The preview stores everything in the browser and never charges anyone. |
| qlockit.in (separate code base) | **Not done here.** A developer should follow "Spec for qlockit.in" at the end. Until then, the website's buttons still open the current qlockit.in pages. |

---

## 1. Rules from the owner

1. **Qlockit Cash replaces the Wallet.** Customers never see the word "wallet".
2. Qlockit Cash is a **promotional reward issued only by the Qlockit team** (or automatically by the system for welcome and referral rewards).
   - Customers **cannot add money**, **withdraw** it, or **send** it to anyone.
   - Every reward has an **expiry date**.
3. Welcome promotion text: **"Register Now & Get Up to ₹50 in Qlockit Cash!"** New customers automatically get ₹50, valid for 30 days. Both values are changeable in the setting `welcome_cash`.
4. **Coupons are separate** and appear in **My Coupons**. On an order the coupon is applied first, then Qlockit Cash, and the customer pays the rest.
5. The promises stay: **No packaging fees, No delivery fees, No hidden charges.** The website's third promise card says "No waiting time".
6. Customers can sign in with a **username and password**, as well as the existing email and email-code sign-in.
7. "List your business" opens the **vendor login**. Its "Not registered? Create account" link leads to vendor sign-up. The fields are copied from qlockit.in.
8. **RBI:** cash that can be spent at many independent restaurants may count as a payment instrument. Until the owner confirms the position with a lawyer or the RBI, setting `qlockit_cash_multi_restaurant` stays **false**. While it is false, a Qlockit-wide reward locks to the **first restaurant it is used at** (see 3.4).

---

## 2. What the customer sees

- **Home:** a Qlockit Cash card with the available amount, the next expiry date, a **View Rewards** button and a **NEW** badge when something new has arrived.
- **Popup when cash arrives:** "Congratulations! ₹50 Qlockit Cash has been added to your account." with **View Rewards** and **Later**. It is shown once per reward, and also arrives as a push notification.
- **My Qlockit Cash** (Profile → My Qlockit Cash):
  - available, used, expired and total received;
  - each reward with its reason (Welcome Bonus, Referral Reward, Festival Offer, Compensation, Qlockit Reward) and expiry;
  - history: credits, uses, returns and expiries;
  - the rules in plain words (no add money, no withdraw, no transfer).
- **My Coupons:** the coupons given to this customer, each with an **Apply** button that opens the cart with the coupon applied.
- **Checkout:**
  - "Use Qlockit Cash" switch showing the usable amount; the customer can also choose a smaller amount;
  - coupon chips;
  - bill rows: Item total, Packaging fee ₹0, Delivery fee ₹0, Coupon, Qlockit Cash, To pay.
  - If cash covers the whole bill, there is no payment step. Otherwise at least ₹1 is paid online, because Razorpay needs a payment.
- **Cancel, decline, or not accepted in time:** the cash comes back (with a notification), the coupon is freed, and money paid online goes back to the original payment method.

## 3. Money rules (how the code works)

### 3.1 Life of one reward

Each `user_rewards` row always satisfies:

```
remaining + held + redeemed + expired_amount + cancelled_amount = amount
```

The database enforces this with a CHECK constraint.

| Event | What moves |
| --- | --- |
| Issue | `remaining = amount` |
| Order placed | `remaining → held`. A `reward_redemptions` row is added with status `held`. |
| Payment confirmed (or nothing left to pay) | `held → redeemed`, status `confirmed` |
| Payment never finished (30 min) | `held → remaining`, status `released` |
| Order cancelled, declined or expired after payment | `redeemed → remaining`, status `restored`. If the reward is already past (or within a day of) its expiry, it gets **7 more days** (setting `cash_restore_grace_days`). |
| Expiry date passes | `remaining → expired_amount` (held cash waits for its order) |
| Admin cancels | `remaining → cancelled_amount`. Cash already used or held is not touched. |

### 3.2 Order of use

The rewards that expire soonest are used first.

### 3.3 No double use

- Rows are locked while cash is held: `select … for update`.
- `reward_redemptions` has `unique (order_id, user_reward_id)`.
- `coupon_redemptions` has `unique (order_id)`.
- Customers have **no write access** to any reward table. All changes go through `SECURITY DEFINER` functions.

### 3.4 RBI lock

When `qlockit_cash_multi_restaurant` is false and a reward has no restaurant:
- the reward gets `locked_restaurant_id` the first time it is used;
- after that it can only be used there;
- the lock is cleared if all its uses are given back.

Rewards issued for one restaurant (`restaurant_id`) always work only there. An admin can turn the setting on in **Qlockit Cash Management** once the owner confirms the RBI position.

### 3.5 Who pays

Qlockit funds the cash. The restaurant still receives the full food bill in its ledger.

### 3.6 Refunds

Money paid online is refunded to the **original payment method**:
- refunds go into the `payment_refunds` table;
- the `refund-payment` edge function sends them through the Razorpay Refund API, every minute by cron, or when an admin presses **Send pending refunds now**.

Customers are told it takes 5–7 working days to reach their bank.

### 3.7 Old wallet

- `profiles.wallet_balance` and `wallet_txns` are kept but are no longer used for new orders.
- Wallet top-up was removed: the `wallet-topup` function was deleted and the `wallet_topup_paid` database function was dropped.
- Orders placed before this change that used wallet money still get it back if cancelled.
- **Owner decision needed:** what to do with existing wallet balances, for example refund them to the original payment, or convert them once into Qlockit Cash with an expiry. Converting stored money into promotional cash may need customer consent; check with the lawyer.

## 4. Database (`mobile/supabase/migrations/20261208000000_qlockit_cash.sql`)

**Tables**

| Table | Purpose |
| --- | --- |
| `app_settings` | `qlockit_cash_multi_restaurant` (false), `welcome_cash` ({enabled, amount 50, valid_days 30}), `referral_cash` ({amount 2000, valid_days 365}), `cash_restore_grace_days` (7) |
| `rewards` | One row per issue: amount (≤ ₹10,000), reason, note, optional restaurant, expiry, audience (selected / all / system), recipients, issued by |
| `user_rewards` | One row per customer per issue, with the five amounts above, status, the RBI lock, and `seen` for the NEW badge |
| `reward_redemptions` | Cash used on an order: held / confirmed / released / restored |
| `reward_notifications` | Notification history: cash, coupon, cash_restored, cash_expiring |
| `reward_audit_logs` | Every issue, cancel, use, return, expiry and setting change, with the actor (null means system) |
| `coupons.issued_only` | A coupon that works only for customers who were given it |
| `user_coupons` | My Coupons: available / used / expired / cancelled |
| `coupon_redemptions` | A coupon used on an order (one per order) |
| `payment_refunds` | Refund queue: pending / processing / processed / failed (one per payment) |
| `profiles.username` | Lower-case `a-z 0-9 _ .`, 3–20 characters, unique |

**Customer functions**
- `my_qlockit_cash()`
- `usable_qlockit_cash(restaurant)`
- `mark_rewards_seen(ids)`
- `username_available(name)` (also works before sign-in)
- `place_order(…, p_use_cash, …, p_cash_amount)`
- `cancel_order(order)`

**Admin functions**

All of these check that the caller is an admin.
- `admin_search_customers(query)`
- `admin_issue_cash(users[], all, amount, reason, note, expires_at, restaurant)`
- `admin_cancel_reward(user_reward)`
- `admin_cancel_issue(reward)`
- `admin_cash_summary()`
- `admin_issue_coupon(code, users[], all)`
- `admin_set_setting(key, value)`

**Service-role only**
- `claim_refunds()`
- `finish_refund()`

**Automatic**
- Welcome cash when a profile is created.
- Referral cash when a referred restaurant is onboarded.
- Expiry runs inside `expire_orders` (pg_cron, every minute).
- Push notifications for credits and refunds.

**Tests:** `mobile/supabase/tests/qlockit_cash_test.sql` (66 checks) runs against `supabase_stub.sql` on plain Postgres 16. It covers issue, hold, confirm, release, restore with grace, duplicate use, expiry, admin cancel, coupons, the RBI lock, refunds and permissions.

## 5. App screens (`mobile/src`)

| Screen | File |
| --- | --- |
| Home card + NEW badge | `components/CashCard.js`, `app/(tabs)/index.js` |
| Credit popup | `components/CashPopup.js` (in `app/_layout.js`) |
| My Qlockit Cash | `app/qlockit-cash.js` |
| My Coupons | `app/my-coupons.js` |
| Checkout | `app/cart.js`, `lib/pricing.js` |
| Admin: Qlockit Cash Management | `app/admin-cash.js` (Profile → Qlockit Cash Management, admins only). Includes customer search, issue to one, many or all, cancel, totals, history, coupons, the RBI switch and "Send pending refunds now". Big actions need a second tap to confirm. |
| Sign in (Username / Email / Email code) | `app/login.js`, edge function `username-login` |
| Demo-mode logic (same rules as the database) | `lib/cash.js` |

### Username sign-in

The `username-login` edge function looks up the username, signs in with Supabase Auth and returns the session, so the password is checked by Supabase itself.

When an account is created with only a username, it gets the private sign-in address `<username>@users.qlockit.in`. No email is ever sent to that address. A customer who already has an account can add a username in Profile.

## 6. Spec for qlockit.in

Build the same features into the live web app. The website preview at `website/demo/` shows each screen. The pages are `cash.html`, `coupons.html`, `cart.html`, `login.html`, `vendor-login.html`, `vendor-register.html` and `admin.html`.

1. **Remove the Wallet** from all customer pages: menu, checkout, profile, refund text. Replace it with **Qlockit Cash**. Remove "Add money".
2. **Welcome banner and sign-up:** "Register Now & Get Up to ₹50 in Qlockit Cash!". Credit ₹50 (valid 30 days) when the account is created.
3. **Home card, NEW badge, popup and notification history** as described in section 2.
4. **My Qlockit Cash** and **My Coupons** pages.
5. **Checkout:**
   - coupon first, then Qlockit Cash, then online payment;
   - hold the cash when the order is created and spend it only after the payment is confirmed;
   - give it back on cancel, reject or expiry;
   - refund online payments to the source.
6. **Admin "Qlockit Cash Management":**
   - search customers;
   - issue to one, many or all, with amount, reason, note, expiry and optional restaurant;
   - cancel unused rewards;
   - totals (issued, used, expired, cancelled, available);
   - full audit history;
   - issue coupons;
   - the RBI switch, **off** by default.
7. **Sign-in with mobile number + password** (see section 7; this replaces the username idea on the web).
8. **"List your business"** opens `/vendor/login`. It already has "Not registered? Create account" → `/auth/register?vendor=true`, so keep that.
9. If qlockit.in uses its own database, copy the tables and rules from section 4. The safest choice is to point it at the same Supabase project, so the app and the web app share one balance.
10. Keep the promises: no packaging, delivery or hidden charges.

## 7. Round 2 decisions (owner, 8 Dec 2026)

These come after sections 1–6 and win where they differ. The website preview (`website/demo/`) shows each one working.

| Topic | Rule |
| --- | --- |
| Customer sign-in | **Mobile number + password** only. "Create account" asks for name, mobile and password. |
| Coupons | **Vendor-based.** A restaurant creates its own coupons (code, ₹ or % off, maximum discount, minimum order, valid till). They work only at that restaurant and show under its offers, at checkout and in My Coupons. Admin-issued coupons from section 4 are no longer the main path. |
| Qlockit Cash | **Qlockit-based.** Only the admin issues it: amount, reason (Welcome Bonus, Christmas Special Reward, Secret Santa Reward, …), expiry and optionally the restaurant it works at. Shown as its own section on the customer home screen. Not withdrawable. Never mixed with coupons. |
| Checkout | Order type, arrival time (15-minute slots from now + prep time, within opening hours, next 7 days), optional instructions (max 300 characters, e.g. "less spicy"), an "Apply a Coupon" box with code input and the restaurant's coupon chips, and a Qlockit Cash switch. |
| Bill | Item total, Packaging fee ₹0, Delivery fee ₹0, then **Coupon** and **Qlockit Cash** rows only when applied (never −₹0), then To pay. |
| Payment step | An **Order Summary**: restaurant, order type, arrival time, customer (name · mobile), items, instructions, bill breakdown (original item total, food subtotal, coupon, Qlockit Cash, total) and **Total Payable Now**. Payment methods are one short line (UPI · Cards · Netbanking via Razorpay), not big buttons. |
| Razorpay charge | `charge = round(total × 0.02 × 1.18, 2)` when total > 0, and `payable = total + charge` (₹50 → ₹51.18). It is **inside** Total Payable Now, never a "Platform Fee" row. Total Payable Now must be exactly the amount sent to Razorpay. The preview prints a small "Includes online payment charges." under it; the owner can remove that line. |
| Order tracking | Restaurant, order ID, type, expected arrival; timeline Payment confirmed → Accepted → Preparing → Ready → Completed with times; acceptance deadline and preparation estimate; payment summary (items, original total, coupon, Qlockit Cash, paid online); Get Directions (Google Maps); Cancel only while the restaurant has not accepted, with the refund note "usually 5–7 working days". |
| Restaurant page | Compact menu rows (name, price, short description, small photo with ADD), category chips and search, and a location card: map, address and Get Directions, from the restaurant's latitude/longitude, or its address when those are empty (both live restaurants have none today). |
| Vendor sign-up | qlockit.in's fields plus a required **FSSAI licence number (14 digits)** and **FSSAI certificate upload (PDF, up to 5 MB)**. GSTIN is asked only when "GST registered" is ticked. |
| Design | The home page keeps its vibrant branding. Every other page is clean: small type, white cards, minimal colour, no big gradients, mobile first. |

**Database changes this needs (not yet in the migration):** `vendors.fssai_number`, `vendors.fssai_certificate_path` (private storage bucket), coupons owned by a restaurant with vendor write access through a checked function, `orders.instructions` (≤ 300), `orders.gateway_charge` and `orders.amount_payable`.

**Mobile app parity (still to do):** the app in `mobile/` still offers username/email sign-in and shows the gateway charge as its own "Platform Fee" row. Bring it in line with this section next.

## 8. Round 3 decisions (owner, 8 Dec 2026)

| Topic | Rule |
| --- | --- |
| Stall cards | The whole card opens the restaurant's menu (the "Order now" button still works), with a subtle hover/tap effect. |
| Stall photos | Cover image = the vendor's uploaded stall photo (`gallery`). The logo (`profileImage`) is a separate small badge. With no photo, show a placeholder; never blow up the logo. The menu page shows every gallery photo in a swipeable strip. Note: the API's `coverImage` for Flavoria is its logo, so it must not be used as the cover. |
| Image fit | Food and stall images are shown whole (`object-fit: contain`) on a light background: no cropping or stretching. |
| Map | Google Maps embed at the restaurant's saved `latitude`/`longitude`; if missing, its address (the same place qlockit.in's `locationUrl`/`directionsUrl` point to). Get Directions opens Google Maps directions there. **Both live restaurants have no latitude/longitude saved yet**, so vendors (or admin) should set them for an exact pin. |
| Pin icon | A small map-pin after the opening hours on stall cards and on the menu page opens the location in Google Maps. |
| Customer sign-in state | Signed in: no "Log in / Sign Up"; show an account button, "My orders" and an account menu (My orders, Qlockit Cash, My Coupons, Log out), and on the menu page a "Hi, name · My orders · Qlockit Cash" row. It updates at once, also when another tab signs in or out. |
| Vendor login | Always qlockit.in's existing Vendor Portal (`/vendor/login`), which after sign-in opens that vendor's own `/vendor/dashboard`. Vendor dashboards, routes and vendor sign-in are not changed. qlockit.in already has `/vendor/coupons`, so restaurant coupons belong there. |

## 9. Round 4: Explore, map markers, vendor photos (owner, 8 Dec 2026)

| Topic | How it works |
| --- | --- |
| Near me | `explore/#near-me`. Asks for the customer's location; chips 5 / 10 / 15 / 20 km (each shows how many restaurants it holds). Cards show photo, name, distance and area; the whole card opens the menu. If location is refused, the page says how to allow it and offers typing an area instead. |
| Along my route | `explore/#route`. From and To addresses (or "use my location" for From), driving route drawn on the map, restaurants within 1 / 2 / 5 km **of the route line**, listed in trip order ("8.5 km into your trip · 300 m off the route"). Empty results suggest a wider band. |
| Data | Only Qlockit partners from `/api/vendors`, once each (deduplicated by id). Position = the `latitude`/`longitude` saved in the vendor's Profile (qlockit.in already has these fields and a "Use current location" button). **Today neither live restaurant has saved one**, so both are listed as "hasn't added a map location yet" until they do. |
| Map provider | Google Maps (Maps JavaScript, Directions, Geocoding, Places Autocomplete) when the owner adds a browser key to `website/js/maps-config.js`, restricted to the site's address. Without a key: OpenStreetMap tiles, Nominatim address search and the OSRM demo router, which are fine for light use but not meant for heavy production traffic. |
| Markers | Small restaurant icon **with the name beside it**; names flip side or shorten (full name on hover) to avoid overlapping. Clicking opens a card with photos, distance, address and "View menu & pre-order". |
| Photos | Cards and menu pages read the vendor's uploaded photos (`gallery`, Vendor Dashboard → Images) from the live API every visit, so new uploads appear by themselves. Several photos = swipeable carousel. Logo stays separate; no photo = placeholder. The preview viewer can't call the API, so the preview uses a saved copy (refreshed with `node website/scripts/update-partners.mjs`). |
