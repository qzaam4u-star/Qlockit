# Qlockit backend setup (Supabase + Razorpay + Firebase + Cloudflare)

The app works in two modes:

- **Demo mode** (now): no keys. Everything stays on one phone. This is what you test in Expo Go today.
- **Live mode**: once the Supabase keys are in `.env.local`, the app uses the real backend.
  - Customers and vendors sign in.
  - Orders reach the vendor's phone instantly.
  - Payments go through Razorpay.
  - Order alerts arrive as push notifications.

Do the parts in order. Type every key and password **yourself**. Never paste a secret key into chat, the app, or a file inside the project.

Open a terminal in the app folder (`Documents\Qlockit\mobile`) for all commands. The marketing website is separate, in `website/`.

---

## Part 1: Supabase (database and login), about 15 minutes

1. Go to supabase.com → **New project**.
   - Name: `qlockit`
   - Region: **Mumbai (ap-south-1)**
   - Save the database password somewhere safe.
2. Wait until the project is ready.
3. Open **Project Settings → API**. Note two values:
   - the **Project URL**
   - the **publishable key** (older projects call it the **anon public key**)
4. In the project folder, copy `.env.example` to a new file named `.env.local`.
   - Put in your Project URL and publishable key.
   - Leave `EXPO_PUBLIC_SITE_URL` as it is for now. You will fix it in Part 4.
5. Log in to Supabase from the terminal:

```powershell
npx.cmd supabase@latest login
```

6. Link this folder to your project. Your project ref is the part of the URL before `.supabase.co`. It asks for the database password from step 1.

```powershell
npx.cmd supabase@latest link --project-ref YOUR-PROJECT-REF
```

7. Create all the tables, security rules and sample restaurants:

```powershell
npx.cmd supabase@latest db push
```

8. In the Supabase dashboard, open **Authentication → Sign In / Providers → Email**. Turn **off** "Confirm email" while you are testing. Accounts then work right away.
9. Optional, for the "Email code" sign-in: open **Authentication → Emails → Magic Link** and add this line to the message:
   `Your Qlockit code is {{ .Token }}`
   The free Supabase email service only sends a few emails per hour. Password sign-in has no such limit.
10. Start the app with `npx.cmd expo start --clear`. Open **Profile → Sign in → Create account**. Make two accounts:
    - one for yourself as a customer
    - one for the restaurant owner (a second email)
11. Make the restaurant account a vendor and give it a restaurant.
    - Open **SQL Editor** in Supabase and run the code below, with the owner's email in place of the example.
    - `r01` is Dosa Junction. Any `id` from the `restaurants` table works.

```sql
update profiles set role = 'vendor' where email = 'owner@example.com';
update restaurants set owner_id = (select id from profiles where email = 'owner@example.com') where id = 'r01';
```

12. To give yourself the Qlockit team tools (restaurant referrals), run this with your own email:

```sql
update profiles set role = 'admin' where email = 'you@example.com';
```

The vendor now signs in and opens **Profile → Restaurant partner dashboard**. All sections work:
- Live Orders, Scheduled Orders, Digital QR, Settings, Reviews
- Menu & Items, Outlet Photos, Announcements, Wallet & Payouts
- Refer & Earn, Coupons, Reward Card, Guidelines

---

## Part 2: Razorpay payment links, about 10 minutes

Use **Test Mode** first (switch at the top of the Razorpay dashboard).

1. In Razorpay, open **Account & Settings → API Keys → Generate Key**. You get a **Key Id** and a **Key Secret**. Keep the Key Secret private.
2. Server functions are the small programs that create payment links and receive payment confirmations. Send them to Supabase:

```powershell
npx.cmd supabase@latest functions deploy --use-api
```

3. In Razorpay, open **Account & Settings → Webhooks → Add New Webhook**.
   - Webhook URL: `https://YOUR-PROJECT-REF.supabase.co/functions/v1/razorpay-webhook`
   - Secret: make up a long random password and remember it.
   - Active events: tick **payment_link.paid**.
   - Save.
4. Give the keys to Supabase. Type this **in your own terminal** with your real values. It is one line:

```powershell
npx.cmd supabase@latest secrets set RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=your-webhook-password SITE_URL=https://qlockit.pages.dev
```

Now **Pay & place order** opens a Razorpay page. (Qlockit Cash cannot be bought, so there is no "add money" page.)
- In test mode, use Razorpay's test UPI `success@razorpay` or a test card.
- The order turns "Waiting for restaurant" the moment Razorpay confirms the payment.

When you go live, generate **Live** keys, add a live webhook the same way, and run the `secrets set` command again with the live values.

### Refunds to the original payment method (every minute)

Money a customer paid online goes back to the way they paid (UPI, card…) when an order is cancelled, declined or not accepted. Refunds wait in the `payment_refunds` table and the `refund-payment` server function sends them to Razorpay.

1. Make up another long random password (the "cron secret") and save it **in your own terminal**:

```powershell
npx.cmd supabase@latest secrets set REFUNDS_CRON_SECRET=another-long-random-password
```

2. In Supabase open **Integrations → Cron → Create job**:
   - Name: `send-refunds`, schedule: every minute (`* * * * *`)
   - Type: **Supabase Edge Function**, function `refund-payment`, method POST
   - Add a header `x-cron-secret` with the same password. Type it there yourself.
3. An admin can also press **Send pending refunds now** in **Profile → Qlockit Cash Management**.

### Username sign-in

Customers can sign in with a **username and password**. The `username-login` server function (deployed with the others in step 2) checks the password with Supabase Auth. Nothing to set up. Accounts made with only a username get a private sign-in address `<username>@users.qlockit.in`; no email is ever sent to it.

---

## Part 3: Firebase push notifications, about 20 minutes

Push needs an installed build of the app. Expo Go cannot receive pushes.

1. Go to console.firebase.google.com → **Add project** → name it `qlockit`.
2. Inside the project: **Add app → Android**.
   - Package name: `in.qlockit.app`
   - Download **google-services.json** and put it in the project folder, next to `app.json`.
3. In Firebase, open **Project settings → Service accounts → Generate new private key**.
   - This file is secret. Save it **outside** the project folder, for example in Documents.
4. Log in to Expo and connect the project (this adds a project id to `app.json`):

```powershell
npx.cmd eas-cli@latest login
```

```powershell
npx.cmd eas-cli@latest init
```

5. Upload the Firebase key to Expo:
   - Run the command below.
   - Choose **Android → preview → Google Service Account → Manage your Google Service Account Key for Push Notifications (FCM V1) → Set up → Upload**.
   - Pick the file from step 3.

```powershell
npx.cmd eas-cli@latest credentials
```

6. Give the build your two public Supabase values. Run each command with your values:

```powershell
npx.cmd eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://YOUR-PROJECT-REF.supabase.co --environment preview --environment production --visibility plaintext
```

```powershell
npx.cmd eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value YOUR-PUBLISHABLE-KEY --environment preview --environment production --visibility plaintext
```

```powershell
npx.cmd eas-cli@latest env:create --name EXPO_PUBLIC_SITE_URL --value https://qlockit.pages.dev --environment preview --environment production --visibility plaintext
```

7. Build an installable Android app. It takes about 15 minutes, and you get a download link to open on the phone:

```powershell
npx.cmd eas-cli@latest build -p android --profile preview
```

Sign in on the installed app and allow notifications. The vendor phone now gets **"🔔 New order"**. The customer gets **"Order accepted"** and **"🎉 Your Order Is Ready!"**, even when the app is closed.

---

## Part 4: Cloudflare hosting (website + QR menu link), about 10 minutes

1. Log in to Cloudflare from the terminal:

```powershell
npx.cmd wrangler login
```

2. Build and upload the web version. The first time, it asks to create the `qlockit` project. Answer yes, and use `main` as the production branch.

```powershell
npm.cmd run deploy:web
```

3. It prints your address, for example `https://qlockit.pages.dev`. If the address is different:
   - put it in `.env.local` as `EXPO_PUBLIC_SITE_URL`
   - run `npx.cmd eas-cli@latest env:update` for the same name
   - run the `supabase secrets set ... SITE_URL=...` line from Part 2 with the new address
   - run `npm.cmd run deploy:web` again
4. Optional: in Cloudflare, open **Workers & Pages → qlockit → Custom domains** to use your own domain (for example `app.qlockit.in`).

The Digital QR in the vendor dashboard now opens the store's menu in any phone browser.

---

## Everyday admin jobs (Supabase dashboard → Table Editor)

| Job | Where |
| --- | --- |
| Approve a vendor announcement | `announcements` → set `status` to `approved` (or `rejected`) |
| Mark a settlement as paid (after you pay the vendor) | `vendor_ledger` → that `payout` row → set `status` to `completed` |
| Add a new restaurant | `restaurants` → Insert row (id like `r20`, name, area, address, latitude, longitude, opens, closes, `is_approved` = true), then link the owner as in Part 1 step 11 |
| Record who referred a new restaurant | `restaurants` → new store → `referred_by` = the referrer's id (their code is in `referral_code`) |
| Move a customer's restaurant referral along | Sign in as admin → vendor dashboard menu → **Restaurant referrals** (onboarded gives ₹2,000 Qlockit Cash) |
| Issue or cancel Qlockit Cash, give coupons, see totals | Sign in as admin → **Profile → Qlockit Cash Management** |
| Change the welcome Qlockit Cash (₹50, 30 days) or the referral reward | `app_settings` → `welcome_cash` / `referral_cash` |
| Allow Qlockit Cash at more than one restaurant (only after RBI confirmation) | Qlockit Cash Management → **Use across restaurants** (setting `qlockit_cash_multi_restaurant`) |
| Make a coupon that only works from My Coupons | `coupons` → `issued_only` = true, then give it in Qlockit Cash Management |
| Change the Platform Fee rate | `supabase/migrations/...schema.sql` → `place_order` (2% + 18% GST) and `src/lib/pricing.js` |

## How money flows

- **Customer pays:** Food bill + Platform Fee (covers Razorpay charges). Coupon first, then Qlockit Cash, then Razorpay for the rest.
- **Qlockit Cash** is a promotional reward that only the Qlockit team issues (full rules: `docs/qlockit-cash.md`). It is held when the order is placed and spent only once the payment is confirmed. Qlockit funds it: the restaurant still receives the full food bill.
- **Order completed:** the food bill is added to the vendor's wallet. The vendor requests settlement; you pay them and mark it completed.
- **Order rejected, not accepted in time, or cancelled by the customer before preparation:** the Qlockit Cash used comes back to the customer, the coupon is freed, and money paid online is refunded to the original payment method (see "Refunds" in Part 2).
- **Payment not finished in 30 minutes:** the order closes and the Qlockit Cash held for it is released.
- **Old wallet balances** from before Qlockit Cash stay in the database (`profiles.wallet_balance`, `wallet_txns`) but customers can no longer use them. Decide what to do with them (see `docs/qlockit-cash.md`).
