# Qlockit website

Landing pages for Qlockit, the order-ahead pickup platform. Plain HTML, CSS and JavaScript: no framework and no build step.

The pages are the "front door". Ordering, login, offers, help and vendor sign-up stay on the live web app at **https://qlockit.in**, and every button links there.

```
website/
├── index.html      Customers: hero + search, live partner stalls and dishes, how it works,
│                   why Qlockit, fee comparison, refer & earn, for restaurants, FAQ (tabs)
├── partners.html   Restaurants & stalls: benefits, 3 steps to go live, dashboard, partner FAQ
├── css/styles.css  All styles. Brand colours match mobile/src/theme.js; logo yellow as accent
├── js/main.js      Partner stalls (load, search, filters), mobile menu, FAQ tabs, animations
├── data/partners.json        Saved copy of the partner stalls (fallback, see below)
├── scripts/update-partners.mjs  Refreshes data/partners.json from qlockit.in
└── assets/         Qlockit logo (dark + light), favicon, app icon
```

## Partner stalls

The "Order from stalls near you" section reads the live list from `https://qlockit.in/api/vendors`: names, photos, menus, prices, open/closed status and map links. Each stall's **Order now** button opens its menu on qlockit.in (`/menu/food/<stall id>`).

That API only answers browsers on **qlockit.in** (and `localhost` for testing). Anywhere else, the page shows the saved copy in `data/partners.json` and says so under the list. Refresh that copy when stalls change:

```bash
node website/scripts/update-partners.mjs
node website/scripts/build-seo.mjs   # rebuild guides, sitemap, robots.txt, llms.txt (see SEO.md)
```

## Run locally

```bash
cd website
python3 -m http.server 8080   # then open http://localhost:8080
```

## Settings

At the top of `js/main.js`:

- `SITE` – the live web app (`https://qlockit.in`), used for stall links.
- `VENDORS_API` – where the stall list comes from.

Support phone, email and social links are written in the footer of both pages.

## Going live

To show live stalls, serve these files from **qlockit.in**, for example as its home page, next to the existing web app. Any other address (such as a Cloudflare Pages preview) works too, but then it shows the saved stall list.

Dish photos come straight from qlockit.in and many are 0.5–1.5 MB each. They load lazily, but compressing uploads on the server (for example to WebP at about 800 px) would make the page faster on mobile data.
