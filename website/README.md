# Qlockit website

Landing pages for **Qlockit**, the order-ahead pickup platform: *Order ahead. Skip the queue.*

The pages are the "front door". Ordering, login, offers, help and vendor sign-up stay on the live web app at **https://qlockit.in**, and every button links there. The partner stalls section shows the real stalls, menus and photos from qlockit.in.

> Split out of the [Qlockit app repository](https://github.com/qzaam4u-star/Qlockit) (`website/` folder), with its history.

## Tech stack

| Part | Technology |
| --- | --- |
| Pages | **HTML5**: semantic, accessible markup (landmarks, labelled controls, ARIA tabs) |
| Styling | **CSS3**: custom properties (design tokens), Grid and Flexbox, `clamp()` fluid type, media queries for mobile-first layouts. No CSS framework. |
| Behaviour | **Vanilla JavaScript (ES2020+)**: `fetch` with timeouts, `IntersectionObserver` scroll animations, safe DOM building. No framework, no build step. |
| Fonts | **Google Fonts**: Bricolage Grotesque (headings), DM Sans (text), the same as the mobile app |
| Live data | Qlockit **REST API** `https://qlockit.in/api/vendors` (JSON), with a saved copy in `data/partners.json` as fallback |
| Data script | **Node.js** (18+) script `scripts/update-partners.mjs` that refreshes the saved copy |
| SEO / GEO / AEO | Static guide pages, **schema.org JSON-LD** structured data, Open Graph, `sitemap.xml`, `robots.txt`, `llms.txt`, all built by `scripts/build-seo.mjs` (Node.js, no packages). See [SEO.md](SEO.md). |
| Images | Qlockit logo as PNG (dark and light versions), favicon and app icon |
| Hosting | Any static host: **qlockit.in** itself (recommended), Cloudflare Pages, Netlify, Vercel or GitHub Pages |

## Files

```
.
├── index.html      Customers: hero + search, live partner stalls and dishes, how it works,
│                   why Qlockit, fee comparison, refer & earn, for restaurants, FAQ (tabs)
├── partners.html   Restaurants & stalls: benefits, 3 steps to go live, dashboard, partner FAQ
├── css/styles.css  All styles. Brand: navy #10143F, lime #D4FF2A, logo yellow #F6C744
├── js/main.js      Partner stalls (load, search, filters), mobile menu, FAQ tabs, animations
├── data/partners.json           Saved copy of the partner stalls (fallback, see below)
├── scripts/update-partners.mjs  Refreshes data/partners.json from qlockit.in
├── scripts/guides-content.mjs   Text of the guides (edit this)
├── scripts/build-seo.mjs        Builds guides/, sitemap.xml, robots.txt, llms.txt, llms-full.txt
├── guides/         14 guides + hub (generated, don't edit by hand)
├── sitemap.xml, robots.txt, llms.txt, llms-full.txt   (generated)
├── SEO.md          SEO / GEO / AEO plan, keyword map, to-do list for qlockit.in
└── assets/         Qlockit logo (dark + light), favicon, app icon, og-image.png (link previews)
```

## Update the stalls and guides

```bash
node scripts/update-partners.mjs   # refresh data/partners.json from qlockit.in
node scripts/build-seo.mjs         # rebuild guides, sitemap, robots.txt, llms.txt
```

## Run locally

Any static file server works. With Node.js:

```bash
npx serve . -l 8080
```

Or with Python:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Partner stalls

The "Order from stalls near you" section reads the live list from `https://qlockit.in/api/vendors`: names, photos, menus, prices, open/closed status and map links. Each stall's **Order now** button opens its menu on qlockit.in (`/menu/food/<stall id>`).

That API only answers browsers on **qlockit.in** (and `localhost` for testing). Anywhere else, the page shows the saved copy in `data/partners.json` and says so under the list. Refresh that copy when stalls change, then commit it:

```bash
node scripts/update-partners.mjs
```

## Settings

At the top of `js/main.js`:

- `SITE`: the live web app (`https://qlockit.in`), used for stall links.
- `VENDORS_API`: where the stall list comes from.

Support phone, email and social links are written in the footer of both pages. The header and footer are repeated in `index.html` and `partners.html`, so change both.

## Going live

To show live stalls, serve these files from **qlockit.in**, for example as its home page next to the existing web app. Any other address (such as a Cloudflare Pages preview) also works, but then it shows the saved stall list.

Cloudflare Pages example:

```bash
npx wrangler pages deploy . --project-name qlockit-site
```

Dish photos come straight from qlockit.in and many are 0.5–1.5 MB each. They load lazily, but compressing uploads on the server (for example to WebP at about 800 px) would make the page faster on mobile data.

## Ordering preview (`demo/`) and legal pages (`legal/`)

`node scripts/build-seo.mjs` also builds:

- `demo/`: a clickable preview of ordering ahead in the website's design: stall menu (`stall.html#<stall id>`), cart with pickup time and payment choice (`cart.html`), sign-in (`login.html`), live pickup token (`order.html`), my orders (`orders.html`) and offers (`offers.html`). Logic is in `js/demo.js`. **It places no real orders and takes no payment**: the cart, demo sign-in (first name and last 4 digits only) and demo orders stay in the visitor's browser. Every demo page shows a "Preview" banner and is `noindex`.
- `legal/terms/`, `legal/privacy/`, `legal/disclaimer/`: the text of qlockit.in's own legal pages (`scripts/legal-content.json`, copied 7 Dec 2026). Keep it in sync with qlockit.in.

**Demo mode.** Add `data-demo` to a page's `<html>` tag and every link to the live app (qlockit.in) opens the matching demo page or guide instead (see `DEMO_ROUTES` in `js/main.js`). The demo pages always run in demo mode. The shareable preview turns it on for every page; on qlockit.in leave it off so visitors order in the real app. This is also a design reference for restyling the real ordering screens.
