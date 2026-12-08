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
    .replace(/(href|src)="(index\.html|partners\.html|assets\/|guides\/|explore\/)/g, `$1="${p}$2`);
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
function page({ up, path, title, description, keywords, body, ld, type = 'article', noindex = false, bodyClass = '', scripts = [], styles = [], canonical }) {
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
${styles.map((x) => `  <link rel="stylesheet" href="${p}${x}" />\n`).join('')}  <link rel="stylesheet" href="${p}css/styles.css" />
  <script src="${p}js/main.js" defer></script>
${scripts.map((x) => `  <script src="${p}${x}" defer></script>\n`).join('')}  ${ld ? `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': ld })}</script>` : ''}
</head>
<body class="${['clean', ...bodyClass.split(' ')].filter((c, i, a) => c && a.indexOf(c) === i).join(' ')}">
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
              <div><b>Skip the queue. <span class="hl">Eat it fresh.</span></b><span>Register Now &amp; Get Up to ₹50 in Qlockit Cash!</span></div>
              <a class="btn btn-lime shine" href="${BASE}/login-selection">Register &amp; get up to ₹50 <span class="arrow" aria-hidden="true"></span></a>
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
    description: 'Everything about Qlockit: how to order ahead and skip the queue, fees, UPI payments, Qlockit Cash, refunds, pickup tokens, referrals and listing your restaurant.',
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
  ['/explore/', '0.8', 'weekly'],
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
- Payment: 100% online while ordering, by UPI or debit/credit card. Customers pay the menu price plus ${facts.fee}. No delivery fee, nothing to pay at the counter.
- Cancellation: allowed before the restaurant starts preparing. 100% refund if the restaurant cancels or cannot fulfil the order. Bank refunds take 5–7 working days. No refund for orders not collected in the pickup window.
- Qlockit Cash (replaces the old Qlockit Wallet): a promotional reward issued by Qlockit, applied as a discount at checkout after coupons. It cannot be bought, topped up, withdrawn or transferred, and each reward can expire. Register Now & Get Up to ₹50 in Qlockit Cash! Refer a restaurant and earn up to ₹2,000 in Qlockit Cash per onboarded restaurant. Coupons are separate (My Coupons).
- For restaurants and stalls: free vendor sign-up at ${BASE}/auth/register?vendor=true. Prepaid pickup orders, no delivery riders, vendor dashboard on phone or tablet.
- Sign-in: username and password, or name + 10-digit mobile number with a 6-digit one-time code on WhatsApp. Vendors log in at ${BASE}/vendor/login.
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
- [Customer Hub](${BASE}/customer-hub): Qlockit Cash, coupons, referrals, how Qlockit works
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
    <section class="cl-page">
      <div class="container cl-narrow">
        <nav class="crumbs cl-crumbs" aria-label="Breadcrumb"><a href="../index.html">Home</a> <span aria-hidden="true">›</span> <a href="../index.html#stalls">Restaurants</a> <span aria-hidden="true">›</span> <span id="sh-crumb">Stall</span></nav>
        <header class="rs-head">
          <div class="rs-logo" id="sh-logo-box"><img id="sh-logo" alt="" hidden /></div>
          <div class="rs-info">
            <h1 id="sh-name">Loading menu…</h1>
            <p class="rs-addr" id="sh-addr"></p>
            <div class="rs-facts" id="sh-facts"></div>
          </div>
          <span class="rs-status" id="sh-status"></span>
        </header>
        <div class="rs-acct" id="sh-acct" hidden></div>
        <section class="rs-gallery" id="sh-gallery" aria-label="Stall photos" hidden>
          <div class="rg-track" id="sh-gal-track" tabindex="0"></div>
          <button type="button" class="rg-nav prev" id="sh-gal-prev" aria-label="Previous photo">‹</button>
          <button type="button" class="rg-nav next" id="sh-gal-next" aria-label="Next photo">›</button>
          <span class="rg-count" id="sh-gal-count"></span>
        </section>
        <div class="rs-promise"><span>✓ No packaging fees</span><span>✓ No delivery fees</span><span>✓ No waiting time</span></div>
        <div class="rs-offers" id="sh-offers" hidden>
          <h2 class="cl-h2">Offers from this restaurant</h2>
          <div class="offer-row" id="sh-offer-row"></div>
        </div>
        <div class="menu-tools cl-tools">
          <div class="chips cl-chips" id="menu-cats" role="tablist" aria-label="Menu categories"></div>
          <label class="menu-search"><span class="visually-hidden">Search this menu</span><input id="menu-q" type="search" placeholder="Search for dishes" autocomplete="off" /></label>
        </div>
        <div id="menu-list" class="mi-list"><p class="muted">Loading dishes…</p></div>
        <section class="rs-map" aria-labelledby="map-h">
          <h2 class="cl-h2" id="map-h">Location</h2>
          <div class="map-box" id="map-box"></div>
          <p class="map-addr" id="map-addr"></p>
          <a class="btn btn-ink btn-sm" id="map-go" href="#" target="_blank" rel="noopener">🧭 Get Directions</a>
        </section>
      </div>
    </section>
    <a class="cart-bar" id="cart-bar" href="cart.html" hidden><span id="cb-count">0 items</span><b id="cb-total">₹0</b><span class="cb-go">View cart →</span></a>`,
  },
  {
    file: 'cart.html',
    title: 'Checkout | Qlockit preview',
    bodyClass: 'demo-cart-page',
    body: `
    <section class="cl-page">
      <div class="container co-wrap">
        <a class="cl-back" id="cart-back" href="../index.html#stalls">← Add more items</a>
        <ol class="co-steps" aria-label="Checkout steps"><li class="on" id="st-1">Order details</li><li id="st-2">Confirm &amp; pay</li></ol>
        <div class="co-grid" id="co-edit">
          <div class="co-main">
            <div class="cl-card">
              <h1 class="cl-h1" id="cart-stall-name">Your order</h1>
              <p class="cl-sub" id="cart-stall"></p>
              <div id="cart-items" class="ci-list"></div>
            </div>
            <div class="cl-card" id="type-card">
              <h2 class="cl-h2">Order type</h2>
              <div class="seg" id="otype" role="radiogroup" aria-label="Order type"></div>
            </div>
            <div class="cl-card" id="slot-card">
              <h2 class="cl-h2">Arrival time</h2>
              <p class="cl-sub">Choose when you'll reach the restaurant. Your food is timed for then.</p>
              <div class="day-row" id="days" role="radiogroup" aria-label="Day"></div>
              <div class="slot-row" id="slots" role="radiogroup" aria-label="Arrival time"></div>
              <div class="slot-sum"><div><span>Your arrival</span><b id="arr-label">Not chosen yet</b></div><div><span>Restaurant prep time</span><b id="prep-label">~15 min</b></div></div>
            </div>
            <div class="cl-card">
              <label class="cl-label" for="c-note">Special instructions <span>(optional)</span></label>
              <textarea id="c-note" rows="2" maxlength="300" placeholder="Less spicy, no onions, extra cutlery…"></textarea>
              <small class="note-count" id="c-note-n">0/300</small>
            </div>
            <div class="cl-card apply-cp">
              <h2 class="cp-title">Apply a Coupon</h2>
              <p class="cl-sub">Have a discount promo or streak reward coupon? Enter it below.</p>
              <h3 class="cp-label"><span aria-hidden="true">🏷️</span> COUPON</h3>
              <div id="cp-box">
                <div class="cp-input" id="cp-entry"><label class="visually-hidden" for="cp-code">Coupon code</label><input id="cp-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ENTER COUPON CODE" maxlength="20" /><button type="button" id="cp-apply" disabled>Apply</button></div>
                <div class="cp-applied" id="cp-applied" hidden><div><b id="cp-a-code"></b><small id="cp-a-save"></small></div><button type="button" class="link-btn" id="cp-remove">Remove</button></div>
                <p class="form-err" id="cp-err" role="alert"></p>
                <div class="cp-chips" id="cp-chips"></div>
              </div>
            </div>
            <div class="cl-card cash-pick" id="cash-card">
              <label class="cash-toggle"><input type="checkbox" id="c-use-cash" /><span><b>🎁 Use Qlockit Cash</b><small id="c-cash-bal">₹0 available</small></span></label>
              <small class="cl-sub" id="c-cash-note">Qlockit Cash is a reward from Qlockit, applied after coupons.</small>
            </div>
          </div>
          <aside class="cl-card co-bill" aria-label="Bill summary">
            <h2 class="cl-h2">Bill summary</h2>
            <dl class="bl">
              <div><dt>Item total</dt><dd id="c-sub">₹0</dd></div>
              <div class="free"><dt>Packaging fee</dt><dd><em>FREE</em> ₹0</dd></div>
              <div class="free"><dt>Delivery fee</dt><dd><em>FREE</em> ₹0</dd></div>
              <div class="save" id="c-off-row" hidden><dt id="c-off-label">Coupon</dt><dd id="c-off"></dd></div>
              <div class="save" id="c-cash-row" hidden><dt>Qlockit Cash</dt><dd id="c-cash"></dd></div>
            </dl>
            <div class="bl-total"><span>Total</span><b id="c-total">₹0</b></div>
            <p class="cl-sub" id="c-who"></p>
            <p class="form-err" id="c-err" role="alert"></p>
            <button class="btn btn-ink co-go" id="c-next" type="button">Continue →</button>
          </aside>
        </div>

        <div class="co-pay" id="co-pay" hidden>
          <article class="cl-card pay-card" aria-labelledby="pc-h">
            <h1 class="pc-h" id="pc-h">Order summary</h1>
            <dl class="pc-dl">
              <div><dt>Restaurant</dt><dd id="pc-rest"></dd></div>
              <div><dt>Order type</dt><dd id="pc-type"></dd></div>
              <div><dt>Arrival time</dt><dd id="pc-arr"></dd></div>
              <div><dt>Customer</dt><dd id="pc-cust"></dd></div>
            </dl>
            <h2 class="pc-sec">Item details</h2>
            <ul class="pc-items" id="pc-items"></ul>
            <p class="pc-note" id="pc-note" hidden></p>
            <h2 class="pc-sec">Bill breakdown</h2>
            <dl class="bl" id="pc-bill"></dl>
            <div class="pc-total"><span>Total payable now</span><b id="pc-pay">₹0</b></div>
            <small class="pc-fine" id="pc-fine"></small>
            <p class="pc-methods">Pay securely with <b>UPI</b> · <b>Cards</b> · <b>Netbanking</b> <span>via Razorpay</span></p>
            <label class="pc-agree"><input type="checkbox" id="pc-agree" /> I agree to the <a href="../guides/cancellation-and-refunds/index.html">refund &amp; cancellation policy</a></label>
            <p class="form-err" id="pc-err" role="alert"></p>
            <div class="pc-actions"><button class="btn btn-outline" type="button" id="pc-back">Back</button><button class="btn btn-ink" type="button" id="pc-go">Pay</button></div>
            <small class="pc-fine">Preview: no payment is taken.</small>
          </article>
        </div>
      </div>
      <div class="paying" id="paying" hidden><div><span class="spinner" aria-hidden="true"></span><b id="paying-t">Confirming your payment…</b><small>Preview: nothing is charged.</small></div></div>
    </section>`,
  },
  {
    file: 'login.html',
    title: 'Log in or sign up | Qlockit preview',
    body: `
    <section class="cl-page">
      <div class="container auth-wrap">
        <form class="cl-card auth-card" id="login-form" novalidate>
          <p class="auth-promo">🎁 Register Now &amp; Get Up to ₹50 in Qlockit Cash!</p>
          <div class="seg auth-tabs" role="tablist">
            <button type="button" role="tab" class="on" data-mode="login" aria-selected="true">Log in</button>
            <button type="button" role="tab" data-mode="create" aria-selected="false">Create account</button>
          </div>
          <h1 class="cl-h1" id="a-title">Welcome back</h1>
          <label class="cl-label" id="a-name-row" hidden>Full name<input id="a-name" autocomplete="name" placeholder="e.g. Priya Sharma" /></label>
          <label class="cl-label">Mobile number<span class="phone-in"><span>+91</span><input id="a-phone" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10-digit mobile number" /></span></label>
          <label class="cl-label">Password<span class="pw-wrap"><input id="a-pass" type="password" autocomplete="current-password" placeholder="Password" /><button type="button" class="pw-eye" id="a-eye" aria-label="Show password">👁</button></span></label>
          <label class="cl-label" id="a-pass2-row" hidden>Confirm password<input id="a-pass2" type="password" autocomplete="new-password" placeholder="Confirm password" /></label>
          <button type="button" class="link-btn auth-forgot" id="a-forgot">Forgot password?</button>
          <p class="cl-sub" id="a-forgot-msg" hidden>On qlockit.in you get a 6-digit code on WhatsApp to set a new password. In this preview, create a new account instead.</p>
          <p class="form-err" id="a-err" role="alert"></p>
          <button class="btn btn-ink auth-go" type="submit" id="a-go">Log in</button>
          <a class="btn btn-outline auth-cont" id="a-cont" href="orders.html" hidden>Continue →</a>
          <p class="cl-sub auth-hint">Preview: accounts stay in this browser only. Passwords are never sent anywhere.</p>
          <p class="auth-alt">Restaurant or stall? <a href="https://qlockit.in/vendor/login">Vendor login</a></p>
        </form>
      </div>
    </section>`,
  },
  {
    file: 'order.html',
    title: 'Your order | Qlockit preview',
    body: `
    <section class="cl-page">
      <div class="container cl-narrow trk" id="trk">
        <a class="cl-back" href="orders.html">← Your orders</a>
        <header class="trk-head">
          <p class="cl-sub" id="o-rest"></p>
          <h1 class="cl-h1" id="o-ref">Order</h1>
          <p class="cl-sub" id="o-type"></p>
        </header>
        <div class="cl-card trk-status" id="o-status-card">
          <div class="trk-banner" id="o-banner" hidden></div>
          <ol class="tl" id="o-tl"></ol>
          <div class="trk-ready" id="o-ready" hidden>
            <span class="tr-tick" aria-hidden="true">✓</span>
            <div><b>Your food is ready for pickup!</b><small>Show order ID <b id="o-ref2"></b> at the counter, collect your food, and tap below.</small></div>
            <button class="btn btn-ink" id="o-collect" type="button">✅ Mark as Completed (Food Collected)</button>
          </div>
        </div>
        <div class="trk-facts"><div class="cl-card"><span>Your arrival</span><b id="o-arr"></b></div><div class="cl-card"><span id="o-prep-l">Prep estimate</span><b id="o-prep"></b></div></div>
        <div class="cl-card">
          <h2 class="cl-h2">Payment</h2>
          <dl class="bl" id="o-pay"></dl>
          <p class="cl-sub" id="o-refund" hidden></p>
        </div>
        <div class="cl-card">
          <h2 class="cl-h2">Items</h2>
          <ul class="pc-items" id="o-items"></ul>
          <dl class="bl" id="o-bill"></dl>
          <p class="pc-note" id="o-note" hidden></p>
        </div>
        <div class="trk-actions">
          <a class="btn btn-outline" id="o-dir" href="#" target="_blank" rel="noopener">🧭 Get Directions</a>
          <button class="btn btn-outline danger" id="o-cancel" type="button" hidden>Cancel order</button>
        </div>
        <div class="cl-card trk-confirm" id="o-confirm" hidden>
          <p id="o-confirm-t"></p>
          <div class="pc-actions"><button class="btn btn-outline" id="o-keep" type="button">Keep order</button><button class="btn btn-ink danger" id="o-yes" type="button">Yes, cancel</button></div>
        </div>
        <p class="cl-sub" id="o-locked" hidden>The restaurant has accepted this order, so it can't be cancelled here. <a href="../guides/qlockit-customer-support/index.html">Contact support</a></p>
      </div>
      <div class="toast" id="toast" role="status" aria-live="polite"></div>
    </section>`,
  },
  {
    file: 'orders.html',
    title: 'Your orders | Qlockit preview',
    body: `
    <section class="cl-page">
      <div class="container cl-narrow">
        <h1 class="cl-h1" id="hub-title">Your orders</h1>
        <div class="hub-grid">
          <div class="hub-orders" id="hub-orders"></div>
          <aside class="hub-side">
            <div class="cl-card qc-card"><span>🎁 Qlockit Cash <em class="new-badge" id="hub-new" hidden>NEW</em></span><b id="hub-cash">₹0</b><small id="hub-exp">Rewards from Qlockit, used at checkout after coupons.</small><a class="btn btn-ink btn-sm" href="cash.html">View Rewards</a></div>
            <div class="cl-card hub-mini"><span>🏷️ Restaurant offers</span><b id="hub-coupons">0 available</b><small>Coupons come from restaurants. Apply them at checkout.</small><a href="coupons.html">See offers →</a></div>
            <div class="cl-card hub-mini"><span>🤝 Refer a restaurant</span><b>Earn up to ₹2,000</b><small>Know a great stall? Refer it. Once it's onboarded, you earn up to ₹2,000 in Qlockit Cash.</small><a href="../guides/refer-a-restaurant/index.html">How referrals work →</a></div>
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
    <section class="cl-page">
      <div class="container cl-narrow">
        <h1 class="cl-h1">Offers</h1>
        <p class="cl-sub">Coupons come from restaurants. Qlockit Cash comes from Qlockit.</p>
        <div class="offer-tiles cl-tiles">
          <a class="cl-card offer-tile" href="login.html#create"><span class="ot-big">₹50</span><b>Register Now &amp; Get Up to ₹50 in Qlockit Cash!</b><small>A reward from Qlockit, applied at checkout. Each reward has an expiry date.</small><i>Create account →</i></a>
          <a class="cl-card offer-tile" href="coupons.html"><span class="ot-big">🏷️</span><b>Restaurant offers</b><small>Coupons that each restaurant sets: discount, minimum order and validity.</small><i>See offers →</i></a>
          <a class="cl-card offer-tile" href="../guides/refer-a-restaurant/index.html"><span class="ot-big">₹2,000</span><b>Refer a restaurant</b><small>Earn up to ₹2,000 in Qlockit Cash when a stall you refer is onboarded.</small><i>Refer a stall →</i></a>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'cash.html',
    title: 'My Qlockit Cash | Qlockit preview',
    body: `
    <section class="cl-page">
      <div class="container cl-narrow">
        <h1 class="cl-h1">My Qlockit Cash</h1>
        <div class="cl-card qc-hero">
          <span>Available Qlockit Cash</span>
          <b id="cash-avail">₹0</b>
          <small id="cash-next">Sign up to get your welcome reward.</small>
        </div>
        <div class="qc-stats">
          <div class="cl-card"><b id="cash-total">₹0</b><span>Total received</span></div>
          <div class="cl-card"><b id="cash-used">₹0</b><span>Redeemed</span></div>
          <div class="cl-card"><b id="cash-expired">₹0</b><span>Expired</span></div>
        </div>
        <div class="cl-card">
          <h2 class="cl-h2">Your rewards</h2>
          <ul class="rw-list" id="cash-rewards"></ul>
        </div>
        <div class="cash-cols">
          <div class="cl-card">
            <h2 class="cl-h2">History</h2>
            <ul class="cash-hist" id="cash-hist"></ul>
          </div>
          <aside>
            <div class="cl-card">
              <h2 class="cl-h2">Notifications</h2>
              <ul class="cash-notes" id="cash-notes"></ul>
            </div>
            <div class="cl-card cash-rules">
              <b>About Qlockit Cash</b>
              <ul>
                <li>A reward from Qlockit, applied at checkout after any restaurant coupon.</li>
                <li>It cannot be bought, topped up, withdrawn or sent to anyone else.</li>
                <li>Each reward has an expiry date and may be limited to certain restaurants. Soonest-expiring rewards are used first.</li>
                <li>A reward for all restaurants works at the first restaurant you use it at.</li>
                <li>Cancelled or declined order? The Qlockit Cash you used comes back.</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'coupons.html',
    title: 'Restaurant offers | Qlockit preview',
    body: `
    <section class="cl-page">
      <div class="container cl-narrow">
        <h1 class="cl-h1">My Coupons</h1>
        <p class="cl-sub">Coupons come from restaurants, and each works only at its own restaurant. Your <a href="cash.html">Qlockit Cash</a> is separate and can be used on the same order.</p>
        <div class="chips cl-chips" id="cp-tabs" role="tablist"></div>
        <div class="coupon-list" id="cp-list"></div>
      </div>
    </section>`,
  },
  {
    file: 'vendor-login.html',
    title: 'Vendor Portal Login | Qlockit preview',
    bodyClass: 'vendor-auth',
    body: `
    <section class="cl-page">
      <div class="container vendor-wrap">
        <div class="vendor-card vl-hand">
          <h1>Vendor Portal Login</h1>
          <p class="muted">Manage and grow your business with Qlockit. Sign in on the Qlockit Vendor Portal and you go straight to your own restaurant dashboard.</p>
          <a class="btn btn-ink" id="vl-go" href="https://qlockit.in/vendor/login">Continue to Vendor Login →</a>
          <p class="vl-alt">Not registered? <a href="vendor-register.html">Create account</a></p>
          <p class="demo-hint">Opens qlockit.in/vendor/login, the existing Vendor Portal.</p>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'vendor-register.html',
    title: 'Vendor Onboarding | Qlockit preview',
    bodyClass: 'vendor-auth',
    body: `
    <section class="cl-page">
      <div class="container vendor-wrap">
        <form class="vendor-card" id="vr-form" novalidate>
          <h1>Vendor Onboarding</h1>
          <p class="muted">Fill in your details to create your vendor account and start growing your business with Qlockit.</p>
          <input id="vr-name" autocomplete="name" placeholder="Full Name" aria-label="Full Name" />
          <input id="vr-email" type="email" autocomplete="email" placeholder="Email Address" aria-label="Email Address" />
          <input id="vr-mobile" type="tel" inputmode="numeric" maxlength="10" placeholder="10-digit Mobile Number" aria-label="10-digit Mobile Number" />
          <button type="button" class="vr-type on" aria-pressed="true">🍴 Restaurant &amp; Food Vendor</button>
          <input id="vr-outlet" placeholder="Outlet Name" aria-label="Outlet Name" />
          <input id="vr-prep" type="number" min="1" max="120" placeholder="Average Prep Time (minutes)" aria-label="Average Prep Time (minutes)" />
          <textarea id="vr-addr" rows="3" placeholder="Business Address" aria-label="Business Address"></textarea>
          <fieldset class="vr-fssai">
            <legend>FSSAI licence <span>(required)</span></legend>
            <input id="vr-fssai" inputmode="numeric" maxlength="14" placeholder="14-digit FSSAI licence number" aria-label="14-digit FSSAI licence number" />
            <label class="vr-file" for="vr-fssai-pdf"><span class="vr-file-btn">📄 Upload FSSAI certificate (PDF)</span><span class="vr-file-name" id="vr-fssai-name">PDF only, up to 5 MB</span></label>
            <input id="vr-fssai-pdf" type="file" accept="application/pdf,.pdf" class="visually-hidden" />
          </fieldset>
          <label class="vr-check"><input type="checkbox" id="vr-gst" /> Do you have GST?</label>
          <input id="vr-gstin" maxlength="15" placeholder="15-digit GSTIN" aria-label="15-digit GSTIN" hidden />
          <input id="vr-ref" placeholder="Referral Code (Optional)" aria-label="Referral Code (Optional)" />
          <input id="vr-pass" type="password" autocomplete="new-password" placeholder="Password" aria-label="Password" />
          <input id="vr-pass2" type="password" autocomplete="new-password" placeholder="Confirm Password" aria-label="Confirm Password" />
          <label class="vr-check"><input type="checkbox" id="vr-agree" /> I agree to the <a href="../legal/terms/index.html">Terms &amp; Conditions</a> and <a href="../legal/privacy/index.html">Privacy Policy</a></label>
          <p class="form-err" id="vr-err" role="alert"></p>
          <button class="btn btn-ink" type="submit" id="vr-go" disabled>Create Account</button>
          <p class="vl-alt">Already have an account? <a href="https://qlockit.in/vendor/login">Login here</a></p>
          <p class="demo-hint">Preview: nothing is sent and the PDF never leaves your device. The real form is at qlockit.in/auth/register?vendor=true.</p>
        </form>
        <div class="vendor-card vl-hand" id="vr-done" hidden>
          <h1>Details checked ✓</h1>
          <p class="muted">This preview shows the sign-up form with the FSSAI licence and certificate. Nothing was sent and no account was made: vendor accounts are created and used on the Qlockit Vendor Portal.</p>
          <a class="btn btn-ink" data-real href="https://qlockit.in/auth/register?vendor=true">Create your account on qlockit.in →</a>
          <p class="vl-alt">Already registered? <a href="https://qlockit.in/vendor/login">Vendor login</a></p>
        </div>
      </div>
    </section>`,
  },
  {
    file: 'admin.html',
    title: 'Qlockit Cash Management | Qlockit preview',
    body: `
    <section class="cl-page">
      <div class="container cl-narrow">
        <h1 class="cl-h1">Qlockit Cash Management</h1>
        <p class="cl-sub">Qlockit team · preview. In this preview the only customer is you (this browser). Issue a reward and watch the customer side update.</p>
        <div class="qc-stats admin-stats" id="ad-stats"></div>
        <form class="cl-card admin-form" id="ad-form" novalidate>
          <h2 class="cl-h2">Issue Qlockit Cash</h2>
          <label class="cl-label">Customers<select id="ad-who"><option value="me">You (this browser)</option><option value="all">All eligible customers</option></select></label>
          <label class="cl-label">Amount (₹)<input id="ad-amt" type="number" min="1" max="10000" value="50" /></label>
          <label class="cl-label">Reward<select id="ad-reason"><option>Welcome Bonus</option><option>Referral Reward</option><option>Festival Offer</option><option selected>Christmas Special Reward</option><option>Secret Santa Reward</option><option>Compensation</option></select></label>
          <label class="cl-label">Usable at<select id="ad-stall"><option value="">All restaurants</option></select></label>
          <label class="cl-label">Expires on<input id="ad-exp" type="date" /></label>
          <p class="form-err" id="ad-err" role="alert"></p>
          <button class="btn btn-ink" type="submit">Issue Qlockit Cash</button>
          <p class="ok-msg" id="ad-ok" aria-live="polite"></p>
        </form>
        <div class="cl-card">
          <h2 class="cl-h2">Rewards issued</h2>
          <ul class="cash-hist" id="ad-list"></ul>
        </div>
        <p class="cl-sub">The real tool is in the Qlockit app for Qlockit admins: search customers, issue to one, several or all, set the reward, eligible restaurants and expiry, cancel unused rewards, see balances, history and totals. Every action is recorded.</p>
      </div>
    </section>`,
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
// Explore: partner restaurants near you or along your route (js/explore.js).
await mkdir(join(ROOT, 'explore'), { recursive: true });
await writeFile(join(ROOT, 'explore', 'index.html'), page({
  up: 1,
  path: '/explore/',
  title: 'Qlockit restaurants near me and along my route | Qlockit',
  description: 'Find Qlockit partner restaurants and food stalls within 5, 10, 15 or 20 km of you, or along your driving route, on a map. Pre-order and pick up without waiting.',
  keywords: ['restaurants near me', 'food stalls near me', 'order ahead near me', 'restaurants on my route', 'Qlockit map'],
  type: 'website',
  ld: null,
  styles: ['css/leaflet.css'],
  scripts: ['js/maps-config.js', 'js/explore.js'],
  body: `
    <section class="cl-page ex-page" id="ex-app">
      <div class="container ex-wrap">
        <nav class="crumbs cl-crumbs" aria-label="Breadcrumb"><a href="../index.html">Home</a> <span aria-hidden="true">›</span> <span aria-current="page">Explore</span></nav>
        <header class="ex-head">
          <h1 class="cl-h1">Find Qlockit restaurants</h1>
          <p class="cl-sub"><span id="ex-count">Loading partner restaurants…</span>. Only Qlockit partners are shown.</p>
        </header>
        <div class="ex-tabs" role="tablist" aria-label="Explore">
          <button type="button" role="tab" class="ex-tab on" data-mode="near" aria-selected="true" aria-controls="ex-near">📍 Near me</button>
          <button type="button" role="tab" class="ex-tab" data-mode="route" aria-selected="false" aria-controls="ex-route">🛣️ Along my route</button>
        </div>
        <div class="ex-grid">
          <div class="ex-side">
            <div class="ex-panel" id="ex-near" role="tabpanel">
              <button type="button" class="btn btn-ink ex-locate" id="ex-locate">📍 Use my location</button>
              <div class="ex-area" id="ex-area-row" hidden>
                <form id="ex-area-form" class="ex-inline" novalidate>
                  <label class="visually-hidden" for="ex-area">Your area or address</label>
                  <input id="ex-area" placeholder="Type your area, e.g. Madhapur, Hyderabad" autocomplete="street-address" />
                  <button class="btn btn-outline btn-sm" type="submit">Search</button>
                </form>
              </div>
              <p class="ex-label">Distance</p>
              <div class="chips cl-chips ex-chips" id="ex-km" aria-label="Distance from you"></div>
              <p class="ex-sum" id="ex-near-sum" aria-live="polite"></p>
            </div>
            <div class="ex-panel" id="ex-route" role="tabpanel" hidden>
              <form id="ex-route-form" class="ex-route-form" novalidate>
                <div class="ex-field"><span class="ex-dot from" aria-hidden="true"></span><label class="visually-hidden" for="ex-from">From address</label><input id="ex-from" placeholder="From: starting address" autocomplete="off" /><button type="button" class="ex-mini" id="ex-from-me" title="Use my location" aria-label="Use my location as the start">◎</button></div>
                <div class="ex-field"><span class="ex-dot to" aria-hidden="true"></span><label class="visually-hidden" for="ex-to">To address</label><input id="ex-to" placeholder="To: destination address" autocomplete="off" /><button type="button" class="ex-mini" id="ex-swap" title="Swap From and To" aria-label="Swap From and To">⇅</button></div>
                <p class="ex-label">Show restaurants within</p>
                <div class="chips cl-chips ex-chips" id="ex-off" aria-label="Distance from the route"></div>
                <button class="btn btn-ink" type="submit" id="ex-route-go">Find restaurants on my route</button>
              </form>
              <p class="ex-sum" id="ex-route-sum" aria-live="polite"></p>
            </div>
            <div class="ex-msg" id="ex-msg" role="status" hidden></div>
            <div class="ex-list" id="ex-list" aria-live="polite"></div>
            <p class="ex-missing" id="ex-missing" hidden></p>
          </div>
          <div class="ex-mapcol"><div class="ex-map" id="ex-map" aria-label="Map of Qlockit partner restaurants"></div></div>
        </div>
      </div>
    </section>`,
}));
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

// The old wallet guide moved: keep its address working for old links and search results.
await mkdir(join(ROOT, 'guides', 'qlockit-wallet-and-coupons'), { recursive: true });
await writeFile(
  join(ROOT, 'guides', 'qlockit-wallet-and-coupons', 'index.html'),
  `<!doctype html><html lang="en-IN"><head><meta charset="utf-8" /><title>Qlockit Cash and My Coupons</title><meta name="robots" content="noindex" /><link rel="canonical" href="${BASE}/guides/qlockit-cash-and-coupons/" /><meta http-equiv="refresh" content="0; url=../qlockit-cash-and-coupons/index.html" /></head><body><p>This guide moved to <a href="../qlockit-cash-and-coupons/index.html">Qlockit Cash and My Coupons</a>.</p></body></html>\n`
);

// Fact checks: words that must never appear on the site (see AGENTS.md).
const banned = [/10[- ]?minute/i, /within 10 min/i, /wallet/i];
for (const g of guides) {
  const all = JSON.stringify(g);
  for (const b of banned) if (b.test(all)) throw new Error(`Guide ${g.slug} mentions ${b}`);
  if (g.description.length > 165) console.warn(`! ${g.slug}: description is ${g.description.length} chars (aim for ≤ 160)`);
  const words = g.answer.split(/\s+/).length;
  if (words < 35 || words > 90) console.warn(`! ${g.slug}: quick answer is ${words} words (aim for 40–80)`);
  for (const r of g.related) if (!bySlug[r]) throw new Error(`Guide ${g.slug}: unknown related guide ${r}`);
}
console.log(`Built ${guides.length} guides, guides hub, sitemap.xml (${urls.length} URLs), robots.txt, llms.txt, llms-full.txt`);
