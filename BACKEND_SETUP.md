# Qlockit backend setup (Supabase + Razorpay + Firebase + Cloudflare + Google Maps)

The app works in two modes:

- **Demo mode** (now): no keys. Everything stays on one phone. This is what you test in Expo Go today.
- **Live mode**: once the Supabase keys are in `.env.local`, the app uses the real backend.
  - Customers and vendors sign in.
  - Orders reach the vendor's phone instantly.
  - Payments go through Razorpay.
  - Order alerts arrive as push notifications.

Do the parts in order. Type every key and password **yourself**. Never paste a secret key into chat, the app, or a file inside the project.

Open a terminal in the project folder (`Documents\Qlockit`) for all commands.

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

Now **Pay & place order** and **Wallet → Add money** open a Razorpay page.
- In test mode, use Razorpay's test UPI `success@razorpay` or a test card.
- The order turns "Waiting for restaurant" the moment Razorpay confirms the payment.

When you go live, generate **Live** keys, add a live webhook the same way, and run the `secrets set` command again with the live values.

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

## Part 5: Google Maps (Nearby and Along my route), about 25 minutes

The Nearby and Explore tabs use Google Maps on Android. You make two keys. Never paste either one into chat or into a file inside the project.

1. Go to console.cloud.google.com and sign in.
   - Top bar → project picker → **New project** → name it `qlockit` → **Create**. (Or reuse the project Firebase made in Part 3.)
   - Left menu → **Billing** → link a billing account.
   - **Billing → Budgets & alerts → Create budget**, for example ₹2,000 a month, with email alerts at 50%, 90% and 100%.
2. Left menu → **APIs & Services → Library**. Search for each and press **Enable**:
   - **Maps SDK for Android**
   - **Routes API**
   - **Places API (New)**
   - **Geocoding API**
3. **Android key** (shows the map inside the app):
   - **APIs & Services → Credentials → Create credentials → API key**. Copy it to a safe place.
   - Open the key → **Edit**. Name: `Qlockit Android`.
   - **API restrictions → Restrict key** → tick only **Maps SDK for Android** → **Save**.
   - Leave **Application restrictions** for now. You lock it to the app in step 7.
4. **Server key** (routes, address search, area names):
   - **Create credentials → API key** again. Name: `Qlockit Server`.
   - **API restrictions → Restrict key** → tick **Routes API**, **Places API (New)**, **Geocoding API** → **Save**.
5. Give the server key to Supabase and switch on the map function (type your key in place of the example):

```powershell
npx.cmd supabase@latest secrets set GOOGLE_MAPS_SERVER_KEY=your-server-key
```

```powershell
npx.cmd supabase@latest functions deploy maps --use-api
```

6. Give the Android key to Expo, then build the app:

```powershell
npx.cmd eas-cli@latest env:create --name GOOGLE_MAPS_ANDROID_API_KEY --value your-android-key --environment preview --environment production --visibility sensitive
```

```powershell
npx.cmd eas-cli@latest build -p android --profile preview
```

7. Lock the Android key to your app:
   - Run the command below → **Android** → **preview**. Copy the **SHA1 Fingerprint** it shows.

```powershell
npx.cmd eas-cli@latest credentials
```

   - Google Cloud → **Credentials** → `Qlockit Android` → **Application restrictions → Android apps → Add**.
   - Package name: `in.qlockit.app`. SHA-1: the fingerprint you copied → **Done → Save**.
   - When you publish on Google Play, add a second entry with the **App signing key** SHA-1 from Play Console → **Test and release → App integrity**. Without it, the map is grey for Play Store users.

**Check on the phone:** Nearby shows a Google map with black and lime pins, and the header names your area. In Explore, address suggestions come from Google, and Bike/Car/Walk routes show real times with no "Times are estimates" note.

Without the server key (or in demo mode) the app still works: address search and routes fall back to free OpenStreetMap services (fine for testing, not for real customers), and bike and walk times are marked as estimates.

**Outlet locations:** every restaurant needs its real `latitude` and `longitude` in the `restaurants` table. Outlets without them are counted but never placed on the map, so check new outlets before approving them.

---

## Everyday admin jobs (Supabase dashboard → Table Editor)

| Job | Where |
| --- | --- |
| Approve a vendor announcement | `announcements` → set `status` to `approved` (or `rejected`) |
| Mark a settlement as paid (after you pay the vendor) | `vendor_ledger` → that `payout` row → set `status` to `completed` |
| Add a new restaurant | `restaurants` → Insert row (id like `r20`, name, area, address, latitude, longitude, opens, closes, `is_approved` = true), then link the owner as in Part 1 step 11 |
| Record who referred a new restaurant | `restaurants` → new store → `referred_by` = the referrer's id (their code is in `referral_code`) |
| Move a customer's restaurant referral along | Sign in as admin → vendor dashboard menu → **Restaurant referrals** |
| Change the Platform Fee rate | `supabase/migrations/...schema.sql` → `place_order` (2% + 18% GST) and `src/lib/pricing.js` |

## How money flows

- **Customer pays:** Food bill + Platform Fee (covers Razorpay charges). The wallet is used first, then Razorpay for the rest.
- **Order completed:** the food bill is added to the vendor's wallet. The vendor requests settlement; you pay them and mark it completed.
- **Order rejected, not accepted in 10 minutes, or cancelled by the customer before preparation:** 100% instant refund to the customer's Qlockit Wallet.
- **Payment not finished in 30 minutes:** the order closes and any wallet money used is returned.
