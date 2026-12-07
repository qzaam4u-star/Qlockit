// Builds everything search engines and AI assistants read, from scripts/guides-content.mjs
// and data/partners.json:
//
//   guides/index.html, guides/<slug>/index.html   the guide pages (plain HTML, readable without JavaScript)
//   sitemap.xml, robots.txt                        for Google, Bing and AI crawlers
//   llms.txt, llms-full.txt                        short and full summaries for ChatGPT, Claude, Perplexity
//   index.html (between the seo:stalls markers)    partner stalls as plain HTML, for crawlers that don't run JavaScript
//
// Run after changing a guide or refreshing data/partners.json:
//   node scripts/build-seo.mjs
//
// Needs Node.js 18 or newer. No packages.

import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { guides, groups, facts, UPDATED } from './guides-content.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://qlockit.in'; // where these pages are served; used for canonical URLs
const ORG_ID = `${BASE}/#organization`;
const OG_IMAGE = `${BASE}/assets/og-image.png`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = (html) =>
  html
    .replace(/<(br|\/p|\/li|\/tr|\/h\d|\/ol|\/ul|\/table)>/g, '\n')
    .replace(/<\/t[dh]>/g, ' | ')
    .replace(/<li>/g, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const titleCase = (s) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
const json = (o) => JSON.stringify(o, null, 1).replace(/</g, '\\u003c');

/* ---------- Shared header and footer, copied from index.html ---------- */
const indexHtml = await readFile(join(ROOT, 'index.html'), 'utf8');
const pick = (re) => {
  const m = indexHtml.match(re);
  if (!m) throw new Error('index.html: could not find ' + re);
  return m[0];
};
const header = pick(/<header class="site-header">[\s\S]*?<\/header>/);
const footer = pick(/<footer class="site-footer">[\s\S]*?<\/footer>/);
// The promise section (tap to reveal + ₹50 offer) is shared with the home page.
const promises = pick(/<section class="section promise-sec" id="promises">[\s\S]*?<\/section>/);
const trust = '<div class="trust"><span>No packaging fees</span><span>No delivery fees</span><span>No waiting time</span></div>';
// Live dish strips (filled by js/main.js) plus the shared promise section, at the end of every guide.
const extras = (up) => `
    <section class="section dish-band">
      <div class="container">
        <div class="dish-band-head reveal">
          <div><span class="eyebrow">Hungry already?</span><h2 class="band-title">Popular on Qlockit <span class="hl">right now</span></h2></div>
          <a class="btn btn-primary" href="${'../'.repeat(up)}index.html#stalls">See partner stalls <span class="arrow" aria-hidden="true"></span></a>
        </div>
        <div class="strips reveal" id="strips" aria-hidden="true"></div>
      </div>
    </section>
    ${relink(promises, up)}`;

// Links in index.html are relative to the site root. Rewrite them for pages `up` folders deep.
function relink(html, up) {
  const p = '../'.repeat(up);
  return html
    .replace(/href="#([^"]*)"/g, `href="${p}index.html#$1"`)
    .replace(/(href|src)="(index\.html|partners\.html|assets\/|guides\/)/g, `$1="${p}$2`);
}

/* ---------- Partner stalls ---------- */
const partners = JSON.parse(await readFile(join(ROOT, 'data', 'partners.json'), 'utf8')).data || [];
const stallUrl = (s) => `${BASE}/menu/food/${encodeURIComponent(s.id)}`;
const prepOf = (s) => {
  const t = s.menu.map((m) => Number(m.prepTime)).filter((n) => n > 0);
  if (!t.length) return '';
  const lo = Math.min(...t), hi = Math.max(...t);
  return lo === hi ? `${lo} min` : `${lo}–${hi} min`;
};

function stallMenuHtml(s) {
  const byCat = new Map();
  for (const m of s.menu) {
    if (!byCat.has(m.category)) byCat.set(m.category, []);
    byCat.get(m.category).push(m);
  }
  const cats = s.categories.map(titleCase);
  let h = `<p>${esc(titleCase(s.name))} has ${s.menuCount} items on Qlockit across ${cats.length} categories: ${esc(cats.join(', '))}. Prices start from ₹${esc(s.startingPrice)}${prepOf(s) ? ` and dishes are ready in about ${prepOf(s)}` : ''}. A few examples:</p>\n<table class="g-table"><thead><tr><th>Dish</th><th>Category</th><th>Price</th></tr></thead><tbody>`;
  for (const [cat, items] of byCat) {
    for (const m of items.slice(0, 2)) h += `<tr><td>${esc(titleCase(m.name))}</td><td>${esc(titleCase(cat))}</td><td>₹${esc(m.price)}</td></tr>`;
  }
  return h + `</tbody></table>\n<p>Prices and availability can change. See the <a href="${stallUrl(s)}">full live menu on Qlockit</a>.</p>`;
}

function foodEstablishment(s) {
  return {
    '@type': 'FoodEstablishment',
    '@id': `${stallUrl(s)}#place`,
    name: titleCase(s.name),
    url: stallUrl(s),
    hasMenu: stallUrl(s),
    image: s.image || undefined,
    address: { '@type': 'PostalAddress', streetAddress: s.address, addressLocality: 'Hyderabad', addressRegion: 'Telangana', postalCode: (s.address.match(/\b\d{6}\b/) || [])[0], addressCountry: 'IN' },
    servesCuisine: s.categories.map(titleCase),
    priceRange: '₹',
    acceptsReservations: false,
    potentialAction: { '@type': 'OrderAction', target: stallUrl(s), deliveryMethod: 'http://purl.org/goodrelations/v1#DeliveryModePickUp' },
  };
}

/* ---------- Page shell ---------- */
function page({ up, path, title, description, keywords, body, ld, type = 'article', noindex = false, bodyClass = '', scripts = [], canonical }) {
  const p = '../'.repeat(up);
  const url = BASE + path;
  return `<!DOCTYPE html>
<html lang="en-IN"${bodyClass.includes('demo-page') ? ' data-demo' : ''}>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  ${keywords ? `<meta name="keywords" content="${esc(keywords.join(', '))}" />` : ''}
  <meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large'}" />
  <link rel="canonical" href="${canonical || url}" />
  <meta name="theme-color" content="#10143F" />
  <meta property="og:type" content="${type}" />
  <meta property="og:site_name" content="Qlockit" />
  <meta property="og:locale" content="en_IN" />
  <meta property="og:url" content="${url}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:image" content="${OG_IMAGE}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${OG_IMAGE}" />
  ${type === 'article' ? `<meta property="article:modified_time" content="${UPDATED}" />` : ''}
  <link rel="icon" type="image/png" href="${p}assets/favicon.png" />
  <link rel="apple-touch-icon" href="${p}assets/icon-512.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,500..800&family=DM+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="${p}css/styles.css" />
  <script src="${p}js/main.js" defer></script>
${scripts.map((x) => `  <script src="${p}${x}" defer></script>\n`).join('')}  ${ld ? `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': ld })}</script>` : ''}
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
  <a class="skip-link" href="#main">Skip to content</a>

  ${relink(header, up)}

  <main id="main">
${body}
  </main>

  ${relink(footer, up)}
</body>
</html>
`;
}

const publisher = { '@type': 'Organization', '@id': ORG_ID, name: 'Qlockit', url: BASE + '/', logo: `${BASE}/assets/icon-512.png` };
const crumbs = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: BASE + path })),
});

/* ---------- One guide ---------- */
const bySlug = Object.fromEntries(guides.map((g) => [g.slug, g]));
// A guide with `stall: /name/i` describes that partner stall (menu table + FoodEstablishment data).
const stallFor = (g) => (g.stall ? partners.find((p) => g.stall.test(p.name)) : null);

function guidePage(g) {
  const path = `/guides/${g.slug}/`;
  const stall = stallFor(g);
  if (g.stall && !stall) throw new Error(`Guide ${g.slug}: no partner stall matches ${g.stall} in data/partners.json`);
  const fill = (html) =>
    html
      .replace('{{STALL_MENU}}', stall ? stallMenuHtml(stall) : '<p>See the live menu on Qlockit.</p>')
      .replace('{{STALL_LINK}}', stall ? `<a href="${stallUrl(stall)}">${esc(titleCase(stall.name))}</a>` : 'the stall');
  const sections = g.sections.map((s, i) => ({ ...s, id: 's' + (i + 1), html: fill(s.html) }));
  const toc = [
    ...(g.steps ? [['steps', 'Step by step']] : []),
    ...sections.map((s) => [s.id, s.h]),
    ['faq', 'Frequently asked questions'],
  ];

  const stepsHtml = g.steps
    ? `<section class="g-sec" id="steps"><h2>Step by step</h2><ol class="g-steps">${g.steps
        .map((s) => `<li><b>${esc(s.name)}</b><span>${esc(s.text)}</span></li>`)
        .join('')}</ol></section>`
    : '';

  const body = `
    <article class="guide">
      <div class="g-top">
      <div class="hero-bg" aria-hidden="true"><span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span></div>
      <div class="container g-wrap">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="../../index.html">Home</a> <span aria-hidden="true">›</span> <a href="../">Guides</a> <span aria-hidden="true">›</span> <span aria-current="page">${esc(g.short)}</span></nav>
        <header class="g-head">
          <span class="eyebrow">${esc(groups.find((x) => x.id === g.group).title)}</span>
          <h1>${esc(g.title)}</h1>
          ${trust}
          <p class="g-meta">By the Qlockit team · Updated <time datetime="${UPDATED}">${new Date(UPDATED).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</time></p>
        </header>
        <div class="g-answer" id="answer">
          <b>Quick answer</b>
          <p>${esc(g.answer)}</p>
        </div>
      </div>
      </div>
      <div class="container g-wrap">
        <div class="g-grid">
          <aside class="g-toc" aria-label="On this page"><b>On this page</b><ol>${toc.map(([id, h]) => `<li><a href="#${id}">${esc(h)}</a></li>`).join('')}</ol></aside>
          <div class="g-body">
            ${stepsHtml}
            ${sections.map((s) => `<section class="g-sec" id="${s.id}"><h2>${esc(s.h)}</h2>${s.html}</section>`).join('\n            ')}
            <section class="g-sec" id="faq"><h2>Frequently asked questions</h2>
              ${g.faqs.map((f) => `<details class="g-faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n              ')}
            </section>
            <div class="g-cta">
              <div><b>Skip the queue. <span class="hl">Eat it fresh.</span></b><span>Register and order now: get ₹50 off your first order.</span></div>
              <a class="btn btn-lime shine" href="${BASE}/login-selection">Register &amp; get ₹50 off <span class="arrow" aria-hidden="true"></span></a>
            </div>
            <section class="g-related" aria-labelledby="rel-h"><h2 id="rel-h">Related guides</h2><div class="g-cards">${g.related
              .map((r) => bySlug[r])
              .map((r) => `<a class="g-card" href="../${r.slug}/"><b>${esc(r.short)}</b><span>${esc(r.description)}</span><i aria-hidden="true">Read →</i></a>`)
              .join('')}</div></section>
          </div>
        </div>
      </div>
    </article>${extras(2)}`;

  const ld = [
    {
      '@type': 'Article',
      '@id': BASE + path + '#article',
      headline: g.title,
      description: g.description,
      abstract: g.answer,
      keywords: g.keywords.join(', '),
      inLanguage: 'en-IN',
      datePublished: UPDATED,
      dateModified: UPDATED,
      mainEntityOfPage: BASE + path,
      image: OG_IMAGE,
      author: { '@id': ORG_ID },
      publisher,
      about: { '@id': ORG_ID },
      speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.g-answer p', 'h1'] },
    },
    crumbs([['Home', '/'], ['Guides', '/guides/'], [g.short, path]]),
    { '@type': 'FAQPage', '@id': BASE + path + '#faq', mainEntity: g.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
  if (g.steps) {
    ld.push({
      '@type': 'HowTo',
      name: g.title,
      description: g.answer,
      step: g.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.name, text: s.text, url: `${BASE}${path}#steps` })),
    });
  }
  if (stall) ld.push(foodEstablishment(stall));

  return {
    html: page({ up: 2, path, title: `${g.title} | Qlockit`.length <= 70 ? `${g.title} | Qlockit` : g.title, description: g.description, keywords: g.keywords, body, ld }),
    plain: `# ${g.title}\nURL: ${BASE}${path}\n\n${g.answer}\n\n${g.steps ? 'Steps:\n' + g.steps.map((s, i) => `${i + 1}. ${s.name}: ${s.text}`).join('\n') + '\n\n' : ''}${sections.map((s) => `## ${s.h}\n${text(s.html)}`).join('\n\n')}\n\n## FAQ\n${g.faqs.map((f) => `Q: ${f.q}\nA: ${f.a}`).join('\n\n')}`,
  };
}

/* ---------- Guides hub ---------- */
function hubPage() {
  const allFaqs = guides.flatMap((g) => g.faqs.slice(0, 1).map((f) => ({ ...f, slug: g.slug })));
  const body = `
    <section class="guide g-hub">
      <div class="g-top">
      <div class="hero-bg" aria-hidden="true"><span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span></div>
      <div class="container g-wrap">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="../index.html">Home</a> <span aria-hidden="true">›</span> <span aria-current="page">Guides</span></nav>
        <header class="g-head">
          <span class="eyebrow">Qlockit guides</span>
          <h1>Qlockit guides: order ahead, pay, pick up and grow your stall</h1>
          ${trust}
          <p class="lead">Short, plain answers about ordering ahead on Qlockit, payments and refunds, and taking pickup orders as a restaurant or food stall.</p>
        </header>
        <div class="g-answer"><b>Qlockit in one paragraph</b><p>${esc(guides[0].answer)}</p></div>
      </div>
      </div>
      <div class="container g-wrap">
        ${groups
          .map(
            (gr) => `<section class="g-group" id="${gr.id}"><h2>${esc(gr.title)}</h2><p class="muted">${esc(gr.intro)}</p><div class="g-cards">${guides
              .filter((g) => g.group === gr.id)
              .map((g) => `<a class="g-card" href="${g.slug}/"><b>${esc(g.short)}</b><span>${esc(g.description)}</span><i aria-hidden="true">Read →</i></a>`)
              .join('')}</div></section>`
          )
          .join('\n        ')}
        <section class="g-group" id="faq"><h2>Top questions</h2>
          ${allFaqs.map((f) => `<details class="g-faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)} <a href="${f.slug}/">Read the guide →</a></p></details>`).join('\n          ')}
        </section>
      </div>
    </section>${extras(1)}`;
  const ld = [
    { '@type': 'CollectionPage', '@id': `${BASE}/guides/#page`, name: 'Qlockit guides', url: `${BASE}/guides/`, description: 'Guides to ordering ahead, payments, refunds and listing a restaurant on Qlockit.', publisher, inLanguage: 'en-IN', dateModified: UPDATED },
    { '@type': 'ItemList', itemListElement: guides.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: `${BASE}/guides/${g.slug}/`, name: g.title })) },
    crumbs([['Home', '/'], ['Guides', '/guides/']]),
    { '@type': 'FAQPage', mainEntity: allFaqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
  return page({
    up: 1,
    path: '/guides/',
    title: 'Qlockit Guides: Order Ahead, Payments, Refunds & Vendor Help',
    description: 'Everything about Qlockit: how to order ahead and skip the queue, fees, UPI and wallet payments, refunds, pickup tokens, referrals and listing your restaurant.',
    keywords: ['Qlockit guide', 'Qlockit help', 'how Qlockit works', 'order ahead guide'],
    body,
    ld,
    type: 'website',
  });
}

/* ---------- Write everything ---------- */
await rm(join(ROOT, 'guides'), { recursive: true, force: true });
const plains = [];
for (const g of guides) {
  const { html, plain } = guidePage(g);
  await mkdir(join(ROOT, 'guides', g.slug), { recursive: true });
  await writeFile(join(ROOT, 'guides', g.slug, 'index.html'), html);
  plains.push(plain);
}
await writeFile(join(ROOT, 'guides', 'index.html'), hubPage());

// Partner stalls as plain HTML inside #stall-grid. main.js replaces them with live cards.
const staticStalls = partners
  .map(
    (s) => `<article class="stall stall-static"><div class="stall-body"><h3><a href="${stallUrl(s)}">${esc(titleCase(s.name))}</a></h3><p class="stall-addr">📍 ${esc(s.address)}</p><p>${esc(s.categories.slice(0, 6).map(titleCase).join(' · '))}</p><p><b>From ₹${esc(s.startingPrice)}</b>${prepOf(s) ? ` · ⏱️ Ready in ${prepOf(s)}` : ''}</p><a class="btn btn-primary btn-sm" href="${stallUrl(s)}">Order now</a></div></article>`
  )
  .join('\n          ');
const HOME_GUIDES = ['what-is-qlockit', 'how-to-order-ahead', 'fees-and-payments', 'cancellation-and-refunds', 'list-your-restaurant', 'refer-a-restaurant'];
const guideCards = HOME_GUIDES.map((s) => bySlug[s])
  .map((g) => `<a class="g-card" href="guides/${g.slug}/"><b>${esc(g.short)}</b><span>${esc(g.description)}</span></a>`)
  .join('\n          ');
for (const m of ['seo:stalls', 'seo:guides']) if (!indexHtml.includes(`<!-- ${m}:start -->`)) throw new Error(`index.html: ${m} markers missing`);
const marked = indexHtml
  .replace(/(<!-- seo:stalls:start -->)[\s\S]*?(<!-- seo:stalls:end -->)/, `$1\n          ${staticStalls}\n          $2`)
  .replace(/(<!-- seo:guides:start -->)[\s\S]*?(<!-- seo:guides:end -->)/, `$1\n          ${guideCards}\n          $2`);
await writeFile(join(ROOT, 'index.html'), marked);

// Sitemap: these pages, the guides, the live app's public pages and every partner stall.
const appPages = ['/menu/food', '/about', '/customer-hub', '/refer-restaurant', '/offers', '/faqs', '/help-desk', '/contact', '/terms', '/privacy', '/refund', '/disclaimer'];
const urls = [
  ['/', '1.0', 'daily'],
  ['/partners.html', '0.8', 'weekly'],
  ['/guides/', '0.9', 'weekly'],
  ...guides.map((g) => [`/guides/${g.slug}/`, '0.8', 'monthly']),
  ...appPages.map((p) => [p, '0.6', 'weekly']),
  ...partners.map((s) => [`/menu/food/${encodeURIComponent(s.id)}`, '0.9', 'daily']),
];
await writeFile(
  join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map(([p, pr, cf]) => `  <url><loc>${BASE}${p}</loc><lastmod>${UPDATED}</lastmod><changefreq>${cf}</changefreq><priority>${pr}</priority></url>`)
    .join('\n')}\n</urlset>\n`
);

await writeFile(
  join(ROOT, 'robots.txt'),
  `# Qlockit: everyone, including AI search and assistants, is welcome to read and cite these pages.
User-agent: *
Allow: /
Disallow: /admin/

# Search engines
User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

# AI search and assistants (ChatGPT, Gemini, Claude, Perplexity, Apple, Meta, DuckDuckGo)
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: GPTBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Applebot
Allow: /

User-agent: Applebot-Extended
Allow: /

User-agent: meta-externalagent
Allow: /

User-agent: DuckAssistBot
Allow: /

Sitemap: ${BASE}/sitemap.xml
`
);

const stallLines = partners.map((s) => `- [${titleCase(s.name)}](${stallUrl(s)}): ${s.address}. ${s.categories.map(titleCase).join(', ')}. From ₹${s.startingPrice}${prepOf(s) ? `, ready in about ${prepOf(s)}` : ''}.`);
const llms = `# Qlockit

> Qlockit (qlockit.in) is an order-ahead food pickup platform in India. Customers order and pay online from restaurants, cafés, food courts and food stalls, then collect their food at the counter with a digital token instead of waiting in a queue. Qlockit is not a delivery app: there is no delivery fee.

Key facts:
- Website: ${BASE} (works in any browser). Order at ${BASE}/menu/food
- How it works: choose a restaurant, add dishes, pick a pickup slot, pay online, track the order (Scheduled → Preparing → Ready → Completed), show your token and collect.
- Payment: 100% online while ordering, by UPI, debit/credit card or Qlockit Wallet. Customers pay the menu price plus ${facts.fee}. No delivery fee, nothing to pay at the counter.
- Cancellation: allowed before the restaurant starts preparing. 100% refund if the restaurant cancels or cannot fulfil the order. Bank refunds take 5–7 working days. No refund for orders not collected in the pickup window.
- Qlockit Wallet: top up via Razorpay/UPI; coupons apply first, then wallet balance. Refer a restaurant and earn up to ₹2,000 per onboarded restaurant.
- For restaurants and stalls: free vendor sign-up at ${BASE}/auth/register?vendor=true. Prepaid pickup orders, no delivery riders, vendor dashboard on phone or tablet.
- Sign-in: name + 10-digit mobile number, 6-digit one-time code on WhatsApp.
- Support: ${facts.phone} (${facts.phoneHours}), ${facts.email}, Help Desk ${BASE}/help-desk
- Social: https://www.instagram.com/qlockit.in/ and https://www.facebook.com/share/1ceXVrFZ97/

## Partner stalls
${stallLines.join('\n')}

## Guides
${guides.map((g) => `- [${g.title}](${BASE}/guides/${g.slug}/): ${g.description}`).join('\n')}

## Main pages
- [Home](${BASE}/): order ahead from partner stalls near you
- [For restaurants](${BASE}/partners.html): list your restaurant, café or food stall
- [About Qlockit](${BASE}/about)
- [Customer Hub](${BASE}/customer-hub): wallet, referrals, how Qlockit works
- [FAQs](${BASE}/faqs)
- [Refund policy](${BASE}/refund)
- [Contact](${BASE}/contact)

## Optional
- [Full text of all guides](${BASE}/llms-full.txt)
`;
await writeFile(join(ROOT, 'llms.txt'), llms);
await writeFile(join(ROOT, 'llms-full.txt'), `${llms}\n\n---\n\n${plains.join('\n\n---\n\n')}\n`);

/* ---------- Demo ordering pages (demo/) and legal pages (legal/) ----------
   demo/ is a clickable preview of the ordering flow in the website's design:
   stall menu, cart, sign-in, payment and the live order token. It places no
   real orders. The shareable preview turns on demo mode (<html data-demo>) so
   links to the live app open these pages; on qlockit.in they stay unused. */
const demoBanner = `<div class="demo-banner" role="note"><b>Preview</b> This is a design preview of ordering on Qlockit. No real order is placed and no payment is taken.</div>`;
const demoPages = [
  {
    file: 'stall.html',
    title: 'Stall menu | Qlockit preview',
    body: `
    <section class="stall-hero hero-dark" id="stall-hero">
      <div class="stall-hero-bg" id="sh-bg" aria-hidden="true"></div>
      <div class="container stall-hero-in">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="../index.html">Home</a> <span aria-hidden="true">›</span> <a href="../index.html#stalls">Partner stalls</a> <span aria-hidden="true">›</span> <span id="sh-crumb">Stall</span></nav>
        <div class="sh-row">
          <img class="sh-logo" id="sh-logo" alt="" hidden />
          <div>
            <span class="sh-status" id="sh-status">Loading…</span>
            <h1 class="mega sh-name" id="sh-name">Loading menu…</h1>
            <p class="sh-addr" id="sh-addr"></p>
            <div class="sh-facts" id="sh-facts"></div>
          </div>
        </div>
        <div class="trust"><span>No packaging fees</span><span>No delivery fees</span><span>No waiting time</span></div>
      </div>
    </section>
    <section class="section menu-sec">
      <div class="container">
        <div class="menu-tools">
          <div class="chips" id="menu-cats" role="tablist" aria-label="Menu categories"></div>
          <label class="menu-search"><span class="visually-hidden">Search this menu</span><input id="menu-q" type="search" placeholder="Search this menu…" autocomplete="off" /></label>
        </div>
        <div id="menu-list" class="menu-list"><p class="muted">Loading dishes…</p></div>
      </div>
    </section>
    <a class="cart-bar" id="cart-bar" href="cart.html" hidden><span id="cb-count">0 items</span><b id="cb-total">₹0</b><span class="cb-go">View cart →</span></a>`,
  },
  {
    file: 'cart.html',
    title: 'Your cart | Qlockit preview',
    bodyClass: 'demo-cart-page',
    body: `
    <section class="section flow-sec">
      <div class="container flow">
        <div class="flow-main">
          <a class="flow-back" id="cart-back" href="../index.html#stalls">← Add more dishes</a>
          <h1 class="mega flow-title">Your <span class="hl">tray</span></h1>
          <p class="muted" id="cart-stall"></p>
          <div id="cart-items" class="cart-items"></div>
          <div class="flow-card" id="slot-card">
            <h2>Pickup time</h2>
            <p class="muted">Pick when you'll arrive. The stall times your food for then.</p>
            <div class="slots" id="slots" role="radiogroup" aria-label="Pickup time"></div>
          </div>
          <div class="flow-card" id="pay-card">
            <h2>Pay with</h2>
            <div class="pay-opts" role="radiogroup" aria-label="Payment method">
              <label class="pay-opt"><input type="radio" name="pay" value="UPI" checked /><span>📲 UPI</span><small>GPay, PhonePe, Paytm…</small></label>
              <label class="pay-opt"><input type="radio" name="pay" value="Card" /><span>💳 Debit / credit card</span><small>Visa, Mastercard, RuPay</small></label>
              <label class="pay-opt"><input type="radio" name="pay" value="Qlockit Wallet" /><span>👛 Qlockit Wallet</span><small id="wallet-bal">Balance ₹0</small></label>
            </div>
          </div>
        </div>
        <aside class="bill flow-bill" aria-label="Bill">
          <div class="bill-head"><span>Bill summary</span><b>Pickup</b></div>
          <dl class="bill-lines">
            <div><dt>Item total</dt><dd id="c-sub">₹0</dd></div>
            <div class="zero"><dt>Packaging fee</dt><dd>₹0</dd></div>
            <div class="zero"><dt>Delivery fee</dt><dd>₹0</dd></div>
            <div class="save" id="c-off-row"><dt>First-order coupon</dt><dd id="c-off">−₹0</dd></div>
          </dl>
          <div class="bill-total"><span>To pay</span><b id="c-total">₹0</b></div>
          <p class="bill-who" id="c-who"></p>
          <button class="btn btn-lime shine" id="c-pay" type="button">Pay &amp; place order</button>
          <small class="bill-note">Preview: no payment is taken.</small>
        </aside>
      </div>
      <div class="paying" id="paying" hidden><div><span class="spinner" aria-hidden="true"></span><b>Confirming your payment…</b><small>Preview: nothing is charged.</small></div></div>
    </section>`,
  },
  {
    file: 'login.html',
    title: 'Log in or sign up | Qlockit preview',
    body: `
    <section class="section flow-sec login-sec hero-dark">
      <div class="hero-bg" aria-hidden="true"><span class="blob b1"></span><span class="blob b2"></span></div>
      <div class="container login-wrap">
        <div class="login-copy">
          <span class="eyebrow on-dark">Welcome to Qlockit</span>
          <h1 class="mega">Order ahead. <span class="hl">Skip the queue.</span></h1>
          <p class="lead">Log in with your name and mobile number. New here? Your first order gets ₹50 off.</p>
        </div>
        <form class="login-card" id="login-form" novalidate>
          <div id="step-1">
            <h2>Log in or sign up</h2>
            <label>Your name<input id="lg-name" autocomplete="name" required placeholder="e.g. Priya" /></label>
            <label>Mobile number<span class="phone-in"><span>+91</span><input id="lg-phone" inputmode="numeric" maxlength="10" autocomplete="tel-national" required placeholder="10-digit number" /></span></label>
            <p class="form-err" id="lg-err" role="alert"></p>
            <button class="btn btn-primary" type="submit">Get code on WhatsApp</button>
          </div>
          <div id="step-2" hidden>
            <h2>Enter the 6-digit code</h2>
            <p class="muted" id="lg-sent"></p>
            <div class="otp" id="otp">${'<input inputmode="numeric" maxlength="1" aria-label="Digit" />'.repeat(6)}</div>
            <p class="demo-hint">Preview: no message is sent. Type any 6 digits.</p>
            <p class="form-err" id="lg-err2" role="alert"></p>
            <button class="btn btn-primary" type="submit">Verify &amp; continue</button>
            <button class="link-btn" type="button" id="lg-change">Change number</button>
          </div>
        </form>
      </div>
    </section>`,
  },
  {
    file: 'order.html',
    title: 'Your order | Qlockit preview',
    body: `
    <section class="section flow-sec order-sec hero-dark">
      <div class="hero-bg" aria-hidden="true"><span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span></div>
      <div class="container order-wrap" id="order-wrap">
        <div class="token-card">
          <span class="eyebrow">Your pickup token</span>
          <b class="token-code" id="o-token">·····</b>
          <p id="o-stall"></p>
          <div class="o-slot" id="o-slot"></div>
          <ol class="o-steps" id="o-steps">
            <li data-s="0"><b>Scheduled</b><small>The stall has your order</small></li>
            <li data-s="1"><b>Preparing</b><small>Your food is being made</small></li>
            <li data-s="2"><b>Ready</b><small>Show this token at the counter</small></li>
            <li data-s="3"><b>Completed</b><small>Enjoy your meal!</small></li>
          </ol>
          <p class="o-msg" id="o-msg" aria-live="polite"></p>
          <div class="o-actions">
            <button class="btn btn-lime" id="o-collect" type="button" hidden>I've collected my food</button>
            <button class="btn btn-outline on-dark" id="o-cancel" type="button">Cancel order</button>
          </div>
        </div>
        <div class="o-side">
          <h2>Order details</h2>
          <ul class="o-items" id="o-items"></ul>
          <div class="bill-total"><span>Paid</span><b id="o-paid">₹0</b></div>
          <p class="muted" id="o-meta"></p>
          <a class="btn btn-outline" href="orders.html">My orders</a>
          <a class="o-help" href="../guides/qlockit-customer-support/index.html">Need help with this order?</a>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'orders.html',
    title: 'My orders | Qlockit preview',
    body: `
    <section class="section flow-sec">
      <div class="container">
        <span class="eyebrow">Customer hub</span>
        <h1 class="mega flow-title" id="hub-title">My <span class="hl">orders</span></h1>
        <div class="hub-grid">
          <div class="hub-orders" id="hub-orders"></div>
          <aside class="hub-side">
            <div class="flow-card wallet-card"><span>👛 Qlockit Wallet</span><b id="hub-wallet">₹0</b><small>Top up with UPI. Coupons apply first, then your wallet balance.</small><a href="../guides/qlockit-wallet-and-coupons/index.html">How the wallet works →</a></div>
            <div class="flow-card refer-mini"><span>🤝 Refer a restaurant</span><b>Earn up to ₹2,000</b><small>Know a great stall? Refer it. Once it's onboarded, you earn up to ₹2,000.</small><a href="../guides/refer-a-restaurant/index.html">How referrals work →</a></div>
            <button class="link-btn" id="hub-logout" type="button" hidden>Log out</button>
          </aside>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'offers.html',
    title: 'Offers | Qlockit preview',
    body: `
    <section class="section offers-hero hero-dark">
      <div class="hero-bg" aria-hidden="true"><span class="blob b1"></span><span class="blob b2"></span></div>
      <div class="container">
        <span class="eyebrow on-dark">Offers</span>
        <h1 class="mega">Real prices. <span class="hl">Real savings.</span></h1>
        <div class="offer-tiles">
          <a class="offer-tile lime" href="login.html"><span class="ot-big">₹50 OFF</span><b>Your first order</b><small>Register and order now. The coupon is applied at checkout.</small><i>Register now →</i></a>
          <a class="offer-tile" href="../guides/refer-a-restaurant/index.html"><span class="ot-big">₹2,000</span><b>Refer a restaurant</b><small>Earn up to ₹2,000 in your Qlockit Wallet when a stall you refer is onboarded.</small><i>Refer a stall →</i></a>
          <a class="offer-tile" href="../guides/qlockit-wallet-and-coupons/index.html"><span class="ot-big">👛</span><b>Qlockit Wallet</b><small>Top up once with UPI and pay in one tap. Coupons apply first, then the wallet.</small><i>Learn more →</i></a>
        </div>
      </div>
    </section>
    ${promises}`,
  },
];
const legal = JSON.parse(await readFile(join(ROOT, 'scripts', 'legal-content.json'), 'utf8'));
await mkdir(join(ROOT, 'demo'), { recursive: true });
for (const d of demoPages) {
  const html = page({
    up: 1,
    path: `/demo/${d.file}`,
    title: d.title,
    description: 'A clickable preview of ordering ahead on Qlockit: menu, cart, pickup time, payment and your pickup token.',
    body: demoBanner + relink(d.body, 1),
    ld: null,
    type: 'website',
    noindex: true,
    bodyClass: ['demo-page', d.bodyClass].filter(Boolean).join(' '),
    scripts: ['js/demo.js'],
  });
  await writeFile(join(ROOT, 'demo', d.file), html);
}
for (const key of ['terms', 'privacy', 'disclaimer']) {
  const L = legal[key];
  const blocks = L.blocks
    .map((b) => (b.t === 'li' ? `<li>${esc(b.x)}</li>` : b.t === 'p' ? `<p>${esc(b.x)}</p>` : `<h2>${esc(b.x)}</h2>`))
    .join('\n')
    .replace(/(?:<li>[\s\S]*?<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`);
  const body = `
    <article class="guide">
      <div class="g-top"><div class="hero-bg" aria-hidden="true"><span class="blob b1"></span><span class="blob b2"></span></div>
        <div class="container g-wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="../../index.html">Home</a> <span aria-hidden="true">›</span> <span aria-current="page">${esc(L.title)}</span></nav>
        <header class="g-head"><span class="eyebrow">Legal</span><h1>${esc(L.title)}</h1></header></div></div>
      <div class="container g-wrap"><div class="g-body legal-body">${blocks}</div></div>
    </article>`;
  await mkdir(join(ROOT, 'legal', key), { recursive: true });
  await writeFile(join(ROOT, 'legal', key, 'index.html'), page({ up: 2, path: `/legal/${key}/`, canonical: `${BASE}/${key}`, title: `${L.title} | Qlockit`, description: `Qlockit ${L.title}.`, body, ld: null, type: 'website', noindex: true }));
}

// Fact checks: words that must never appear on the site (see AGENTS.md).
const banned = [/10[- ]?minute/i, /within 10 min/i];
for (const g of guides) {
  const all = JSON.stringify(g);
  for (const b of banned) if (b.test(all)) throw new Error(`Guide ${g.slug} mentions ${b}`);
  if (g.description.length > 165) console.warn(`! ${g.slug}: description is ${g.description.length} chars (aim for ≤ 160)`);
  const words = g.answer.split(/\s+/).length;
  if (words < 35 || words > 90) console.warn(`! ${g.slug}: quick answer is ${words} words (aim for 40–80)`);
  for (const r of g.related) if (!bySlug[r]) throw new Error(`Guide ${g.slug}: unknown related guide ${r}`);
}
console.log(`Built ${guides.length} guides, guides hub, sitemap.xml (${urls.length} URLs), robots.txt, llms.txt, llms-full.txt`);
