# Qlockit SEO, GEO and AEO plan

**SEO** = ranking in Google and Bing. **AEO** (answer engine optimisation) = being the answer Google shows in a box, or reads out on a voice assistant. **GEO** (generative engine optimisation) = being the source ChatGPT, Gemini, Perplexity and Claude quote when people ask them.

All three reward the same things: pages a crawler can read without running JavaScript, clear direct answers, structured data, the same facts everywhere, and other trusted websites mentioning Qlockit. Nobody can guarantee the #1 spot. What follows is everything that is in our control.

## What is done in this repository

| Item | File(s) | Why it matters |
|---|---|---|
| 14 guides plus a guides hub | `guides/`, content in `scripts/guides-content.mjs` | Answer the questions people search ("Qlockit customer care number", "how to order ahead", "Qlockit refund"). Each guide opens with a 40–80 word **Quick answer**, the text Google snippets and AI assistants quote. |
| Structured data on every page | `<script type="application/ld+json">` in each page | Organization, WebSite, FAQPage, HowTo, Article, BreadcrumbList, Service and FoodEstablishment (for Flavoria). Helps Google show rich results and helps AI models understand what Qlockit is. |
| Titles, descriptions, canonical URLs, Open Graph | every page `<head>` | One unique, keyword-led title and description per page. Clean previews on WhatsApp, Instagram, Facebook and X (`assets/og-image.png`). |
| Readable without JavaScript | `index.html` (stall list between the `seo:stalls` markers) | ChatGPT's, Perplexity's and Claude's crawlers do not run JavaScript. The partner stalls are now written into the HTML; the live list replaces them in browsers. |
| `robots.txt` | `robots.txt` | Lets every search engine and AI crawler in (Googlebot, Bingbot, OAI-SearchBot, ChatGPT-User, GPTBot, Google-Extended, ClaudeBot, PerplexityBot, Applebot and others). |
| `sitemap.xml` | `sitemap.xml` | Lists the landing pages, every guide, the live app's public pages and every partner stall page. |
| `llms.txt`, `llms-full.txt` | site root | A plain-text summary of Qlockit and the full text of all guides, made for AI assistants ([llmstxt.org](https://llmstxt.org)). |
| Fact checks | `scripts/build-seo.mjs` | The build fails if a guide mentions the 10-minute rule, links to a guide that doesn't exist, or has an over-long description or answer. |

Rebuild after editing a guide or refreshing the stall list:

```bash
node scripts/update-partners.mjs   # refresh data/partners.json from qlockit.in
node scripts/build-seo.mjs         # rebuild guides, sitemap, robots.txt, llms.txt
```

## Keyword map

Each search phrase has one page that should rank for it. Don't make two pages compete for the same phrase.

| Search intent | Example phrases | Page |
|---|---|---|
| Brand | qlockit, qlockit.in, qlockit app, qlockit order ahead | `/` and `/guides/what-is-qlockit/` |
| How it works | how to order ahead, pre-order food online for pickup, order food online and pick up, takeaway order online | `/guides/how-to-order-ahead/` |
| Costs | qlockit platform fee, qlockit charges, no delivery fee food app, pay with UPI food order | `/guides/fees-and-payments/` |
| Refunds | qlockit refund, qlockit cancel order, payment deducted order not placed | `/guides/cancellation-and-refunds/` |
| Order tracking | qlockit token, digital pickup token, qlockit order status | `/guides/pickup-token-order-status/` |
| Wallet and offers | qlockit wallet, qlockit coupons, qlockit cashback | `/guides/qlockit-wallet-and-coupons/` |
| Referral | qlockit refer and earn, refer a restaurant earn money | `/guides/refer-a-restaurant/` |
| Account | qlockit login, qlockit sign up, qlockit vendor login | `/guides/how-to-sign-up-and-log-in/` |
| Support | qlockit customer care number, qlockit contact, qlockit help desk | `/guides/qlockit-customer-support/` |
| Comparison | pickup vs delivery, takeaway vs delivery, cheaper than food delivery | `/guides/pickup-vs-delivery/` |
| Use cases | skip queue food court, canteen pre-order app, tech park food pre-order | `/guides/skip-queues-food-courts-campuses-tech-parks/` |
| Local | Chanda Nagar food court, Taste Buds Food Court, Flavoria Chandanagar, pani puri Chanda Nagar | `/guides/order-ahead-chanda-nagar-hyderabad/` and the stall page |
| Local | Tokyo & Fusion Madhapur, tacos Madhapur, dumplings Kavuri Hills, boba Madhapur | `/guides/order-ahead-madhapur-hyderabad/` and the stall page |
| Vendors | list my restaurant online, food stall online ordering system, restaurant pre-order system India, queue management for restaurants | `/partners.html` and `/guides/list-your-restaurant/` |

**Growing it:** for every new partner stall, add a local guide like the Chanda Nagar and Madhapur ones (set `stall: /name/i` and the menu table and map data are filled in automatically) (area name plus food court plus top dishes). For every new city, add a city page. That is the most reliable way to rank for "order food pickup in [area]".

## For the developer of qlockit.in (most important)

These pages only count once they are served from **qlockit.in**. Today qlockit.in is a single-page app: every address returns the same HTML with the title "Qlockit - Order Ahead", and the text only appears after JavaScript runs. Google copes with that slowly; most AI crawlers don't cope with it at all.

1. **Serve this folder from qlockit.in.** Serve `guides/`, `llms.txt`, `llms-full.txt`, `assets/og-image.png`, `robots.txt` and `sitemap.xml` from the web server, before the app's catch-all route. Ideally make `index.html` and `partners.html` the public home and restaurants pages too. Keep the URLs exactly as in `sitemap.xml` (the canonical tags point there).
2. **Give every app route its own title, description and canonical.** Today all 14 public routes share one title. Use `react-helmet-async` or prerendering, at least for `/menu/food`, `/menu/food/<id>`, `/about`, `/customer-hub`, `/refer-restaurant`, `/offers`, `/faqs`, `/contact`, `/refund`, `/terms` and `/privacy`.
3. **Prerender or server-render the public pages**, especially every stall page `/menu/food/<id>`, so that the stall name, address, menu and prices are in the HTML. Add `FoodEstablishment` and `Menu` structured data there (`scripts/build-seo.mjs` has a `foodEstablishment()` example).
4. **Return a real 404 for unknown URLs.** Right now `https://qlockit.in/llms.txt` (and any made-up address) returns the app with status 200. Google treats those as duplicate pages ("soft 404").
5. **Make the facts match everywhere.** AI assistants trust facts that agree across sources:
   - The structured data and home page on qlockit.in still mention the **10-minute** auto-cancel rule. Remove it there too, or confirm it and bring it back here.
   - `/menu/food` says **"Bengaluru marketplace"** and lists Bengaluru areas, but the only stall is in Hyderabad. Show the real city.
   - `/offers` shows "Hair & Styling", "Beauty & Skin" and "Spa & Wellness" categories. Remove them while Qlockit is food-only; mixed topics weaken relevance.
6. **Speed.** Dish photos are 0.5–1.5 MB each. Serve them as WebP at about 800 px wide. Page speed (Core Web Vitals) is a Google ranking factor.
7. **Keep `google-site-verification`** in the page head (it is already there) and add Bing's verification tag too.

## Off-site work (the part that decides rankings for non-brand searches)

Google and AI assistants rank sites that other trusted sites talk about. Do these once, in this order:

1. **Google Search Console**: the property is already verified. Submit `https://qlockit.in/sitemap.xml`, then use "URL inspection → Request indexing" for the home page and the guides hub.
2. **Bing Webmaster Tools**: add qlockit.in (you can import it from Search Console) and submit the sitemap. **ChatGPT search draws heavily on Bing's index**, so this step matters for ChatGPT. Turn on IndexNow there.
3. **Google Business Profile for each partner stall**: ask Flavoria (and every new partner) to add their Qlockit stall link as the "Order ahead" / "Pickup" link on their Google Maps listing. This is the strongest local signal, and it also brings in customers.
4. **Same name, phone and links everywhere**: "Qlockit", +91 63643 99738, qlockitsupport@gmail.com, qlockit.in. Use it on Instagram, Facebook, a LinkedIn company page, Crunchbase, Justdial, Sulekha and IndiaMART (vendor side), and later Product Hunt.
5. **Earned mentions**: a launch story in Hyderabad food blogs and startup media (YourStory, Inc42, local news), food-court tie-up posts, and college or tech-park newsletters. Each mention with a link to qlockit.in helps both Google and AI assistants.
6. **Communities**: answer real questions on Reddit (r/hyderabad, r/developersIndia for tech parks) and Quora about skipping food-court queues. Be open that you work at Qlockit, and link the matching guide.
7. **Reviews**: ask customers to review the partner stall on Google Maps and mention ordering ahead on Qlockit.
8. **Short videos**: a 30-second Reel or YouTube Short of "ordered on the way, collected with no queue" at Taste Buds Food Court. Put the guide link in the description.
9. **Wikidata** (later): once there is independent press coverage, create a Wikidata item for Qlockit (website, logo, social accounts, founding date). AI models use it to recognise brands.

## Measuring it

- **Google Search Console → Performance**: impressions and clicks for "qlockit" and for each guide. Expect the brand phrase to show up within days of indexing. Non-brand phrases take 2–6 months and depend on the off-site work.
- **Bing Webmaster Tools → Search performance**.
- **AI check, once a month**: ask ChatGPT (with search on), Perplexity, Gemini and Google's AI Overviews the same questions and note whether Qlockit is mentioned and quoted correctly:
  - "What is Qlockit?"
  - "How do I order ahead at a food court in Hyderabad?"
  - "Apps to skip the queue at restaurants in India"
  - "Qlockit customer care number"
  - "How do I list my food stall for online pickup orders?"

## Writing new guides

Add an entry to `scripts/guides-content.mjs` and run `node scripts/build-seo.mjs`. Rules:

- One guide per question people actually ask. Put the question in the title, and the answer in the first sentence of `answer`.
- Use question headings. Answer in the first sentence under each heading.
- Only state facts that qlockit.in or the app's code back up. When a fact changes on qlockit.in (fees, refund timings, support hours), change it here the same day.
- Never invent reviews, ratings, customer numbers or awards. Search engines and AI assistants penalise or ignore them, and they damage trust.
