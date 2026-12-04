# Qlockit website

Static marketing site. No framework and no build step: open the HTML files or serve the folder.

```
website/
├── index.html      Customers: hero, how it works, why Qlockit, pricing, offers, app download, FAQ
├── partners.html   Restaurants: benefits, vendor dashboard features, onboarding steps, sign-up form, FAQ
├── about.html      Story, values and contact form
├── privacy.html    Privacy policy (DRAFT – get it reviewed before launch)
├── terms.html      Terms of use (DRAFT – get it reviewed before launch)
├── css/styles.css  All styles. Brand colours match mobile/src/theme.js
├── js/main.js      Mobile menu, scroll animations, app links, forms
└── assets/         Logo and favicon (copied from mobile/assets)
```

## Run locally

```bash
python3 -m http.server 8080
```

## Settings to check before going live

At the top of `js/main.js`:

- `APP_URL` – where "Order now" and other app buttons go. Today this is the Expo web build of the mobile app (`https://qlockit.pages.dev`).
- `CONTACT_EMAIL` – the inbox for partner sign-ups and contact messages (`hello@qlockit.in`). The forms open the visitor's email app with the details filled in; swap in a form service later if you prefer.

Also update the Google Play / App Store badges in `index.html` (`#download`) with real store links once the app is published.

## Deploy to Cloudflare Pages

Use a separate Pages project from the app (the app uses `qlockit`):

```bash
npx wrangler pages deploy website --project-name qlockit-site
```

Suggested domains: website on `qlockit.in`, ordering app on `app.qlockit.in` (then update `APP_URL` and the app's `EXPO_PUBLIC_SITE_URL`).
