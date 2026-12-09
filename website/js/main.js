// QLOCKIT website: partner stalls (live from qlockit.in), search and filters,
// mobile menu, FAQ tabs and small page niceties.

// The live Qlockit web app. Stall pages, login, offers and vendor sign-up live here.
const SITE = 'https://qlockit.in';
// Public list of partner stalls. On qlockit.in itself it is requested from the same
// origin; anywhere else the browser may block it (CORS), so we fall back to the
// saved copy in data/partners.json (refresh it with scripts/update-partners.mjs).
const VENDORS_API = location.hostname.endsWith('qlockit.in') ? '/api/vendors' : SITE + '/api/vendors';
// Resolved from this script's URL so it also works on pages inside guides/.
const SNAPSHOT = new URL('../data/partners.json', document.currentScript?.src || location.href).href;
const MAX_DISHES = 16;
// Site root (folder that holds index.html), worked out from this script's URL.
const ROOT = new URL('../', document.currentScript?.src || location.href).href;
// Demo mode (<html data-demo>): the shareable preview keeps visitors on this site.
// Links to the live app open the demo ordering pages in demo/ or the matching guide instead.
const DEMO = document.documentElement.hasAttribute('data-demo');
const fmtDate = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// Feature board: switch the cards between what customers get and what restaurants get.
function setupBoard() {
  const board = document.querySelector('.board');
  const btn = document.getElementById('sw-btn');
  if (!board || !btn) return;
  btn.addEventListener('click', () => {
    const toR = board.dataset.mode !== 'restaurant';
    board.dataset.mode = toR ? 'restaurant' : 'customer';
    board.querySelectorAll('[data-c]').forEach((n) => (n.textContent = toR ? n.dataset.r : n.dataset.c));
    document.getElementById('sw-title').textContent = toR ? 'For restaurants' : 'For customers';
    btn.textContent = toR ? 'See it for customers' : 'See it for restaurants';
    btn.setAttribute('aria-pressed', String(toR));
  });
}

document.addEventListener('DOMContentLoaded', () => {
  if (DEMO) setupDemoLinks();
  setupHeader();
  setupReveal();
  setupFaqTabs();
  setupBoard();
  setupStory();
  setupPromises();
  setupPlate([]);
  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = String(new Date().getFullYear())));
  if (document.getElementById('stall-grid')) setupStalls();
  else if (document.getElementById('strips')) loadStalls().then((d) => setupStrips(d.stalls)).catch(() => (document.getElementById('strips').hidden = true));
});

/* ---------- Header, mobile menu, mobile action bar ---------- */
function setupHeader() {
  const header = document.querySelector('.site-header');
  const btn = document.getElementById('menu-btn');
  const panel = document.getElementById('site-menu');
  if (btn && panel) {
    const setOpen = (open, focusBtn) => {
      panel.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      if (open) panel.querySelector('a')?.focus();
      else if (focusBtn) btn.focus();
    };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(panel.hidden);
    });
    document.addEventListener('click', (e) => !panel.hidden && !panel.contains(e.target) && setOpen(false));
    document.addEventListener('keydown', (e) => e.key === 'Escape' && !panel.hidden && setOpen(false, true));
    panel.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  }
  const bar = document.getElementById('mobile-bar');
  const hero = document.querySelector('.hero, .page-hero');
  const onScroll = () => {
    if (header) header.classList.toggle('scrolled', window.scrollY > 8);
    if (bar && hero) bar.classList.toggle('show', window.scrollY > hero.offsetHeight * 0.6);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function setupReveal() {
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) return items.forEach((el) => el.classList.add('visible'));
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          io.unobserve(entry.target);
        }
      }),
    { threshold: 0.12 }
  );
  items.forEach((el) => io.observe(el));
}

/* ---------- Motion: progress bar, staggered reveals, spotlight, live demos ---------- */
function setupMotion() {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Thin lime bar at the top that fills as you scroll.
  const bar = document.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.append(bar);
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', max > 0 ? String(Math.min(1, scrollY / max)) : '0');
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Items that reveal together come in one after another.
  const groups = new Map();
  document.querySelectorAll('.reveal').forEach((n) => {
    const list = groups.get(n.parentElement) || [];
    list.push(n);
    groups.set(n.parentElement, list);
  });
  groups.forEach((list) => list.forEach((n, i) => n.style.setProperty('--i', String(Math.min(i, 6)))));

  // A soft lime spotlight follows the pointer over cards.
  const CARDS = '.tile, .step, .stall, .g-card, .leg-card, .compare-col, .card, .dash';
  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest?.(CARDS);
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.classList.add('spot');
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });

  if (calm) return;

  // Hero picture tilts gently with the pointer.
  const visual = document.querySelector('.hero-dark .hero-visual');
  if (visual && matchMedia('(hover: hover)').matches) {
    visual.parentElement.addEventListener('pointermove', (e) => {
      const r = visual.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      visual.style.transform = `rotateY(${x * 8}deg) rotateX(${-y * 6}deg)`;
    });
    visual.parentElement.addEventListener('pointerleave', () => (visual.style.transform = ''));
    visual.style.transition = 'transform 0.3s ease-out';
  }

  // The phone in the hero plays an order from "placed" to "ready", then starts again.
  const steps = [...document.querySelectorAll('#demo-steps li')];
  const badge = document.getElementById('demo-badge');
  if (steps.length === 4 && badge && visual) {
    const labels = ['Placed', 'Accepted', 'Preparing', 'Ready'];
    let at = 0;
    const show = (k) => {
      steps.forEach((li, i) => {
        li.classList.toggle('done', i < k || (k === 3 && i === 3));
        li.classList.toggle('now', i === k && k < 3);
      });
      badge.textContent = labels[k];
      document.getElementById('demo-ring')?.style.setProperty('--ring', String(100 - (k + 1) * 25));
      visual.classList.toggle('is-ready', k === 3);
    };
    const tick = () => {
      at = (at + 1) % 4;
      show(at);
      setTimeout(tick, at === 3 ? 3800 : 1700);
    };
    show(0);
    setTimeout(tick, 1700);
  }

  // Live-orders dashboards: a new order arrives every few seconds and the others move along.
  const dishes = ['2 × Pani Puri', '1 × Paneer Frankie', '1 × Veg Pizza', '2 × Vada Pav', '1 × Oreo Shake', '1 × Veg Momos', '1 × Fresh Lime', '1 × Pav Bhaji'];
  const times = ['7:30 PM', '7:40 PM', '7:45 PM', '8:00 PM', '8:10 PM', '8:15 PM'];
  document.querySelectorAll('.dash').forEach((d) => {
    const list = d.querySelector('.dash-list');
    const next = d.querySelector('.dash-foot b');
    if (!list) return;
    let n = 30;
    setInterval(() => {
      if (document.hidden) return;
      const items = [...list.children];
      items.forEach((li) => {
        const st = li.querySelector('.st');
        if (st.classList.contains('new')) { st.className = 'st prep'; st.textContent = 'Preparing'; }
        else if (st.classList.contains('prep')) { st.className = 'st ready'; st.textContent = 'Ready'; }
      });
      const last = items[items.length - 1];
      if (items.length >= 3 && last) {
        last.classList.add('leave');
        setTimeout(() => last.remove(), 380);
      }
      const t = times[n % times.length];
      const li = el('li', { class: 'enter' },
        el('b', { text: `A-${n}` }),
        el('span', { text: `${dishes[n % dishes.length]} · Pickup ${t}` }),
        el('em', { class: 'st new', text: 'New' })
      );
      list.prepend(li);
      if (next) next.textContent = t;
      n = n >= 99 ? 30 : n + 1;
    }, 2600);
  });
}

/* ---------- Hero: a turning plate of real dishes ---------- */
const plate = { dishes: [], at: 0, rot: 180, timer: 0, pausedUntil: 0 };
const ACCENTS = ['#f5b43c', '#ff6347', '#e8743b', '#f6c744', '#d93a25', '#ff9f43'];

// Up to `n` dishes with photos, taking turns between stalls so no single stall dominates.
function mixDishes(stalls, n) {
  const lists = stalls.map((st) => st.menu.filter((m) => safeUrl(m.imageUrl)).map((m) => ({ ...m, stall: st })).sort(() => Math.random() - 0.5));
  const out = [];
  for (let i = 0; out.length < n && lists.some((l) => l.length); i++) {
    const l = lists[i % lists.length];
    if (l.length) out.push(l.shift());
  }
  return out;
}

function setupPlate(stalls) {
  const ring = document.getElementById('plate-ring');
  if (!ring) return;
  const btns = [...ring.children];
  const step = 360 / btns.length;
  btns.forEach((b, i) => {
    b.style.setProperty('--a', `${i * step}deg`);
    if (!b.dataset.bound) {
      b.dataset.bound = '1';
      b.addEventListener('click', () => {
        plate.pausedUntil = Date.now() + 9000;
        selectDish(i);
      });
    }
  });
  if (stalls.length) {
    plate.dishes = mixDishes(stalls, btns.length);
    plate.dishes.forEach((d, i) => {
      btns[i].setAttribute('aria-label', `${titleCase(d.name)}, ${rupees(d.price)}`);
      btns[i].replaceChildren(el('img', { src: d.imageUrl, alt: '', decoding: 'async' }));
    });
    selectDish(0);
  } else {
    turnPlate(0);
  }
  if (!plate.timer && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    plate.timer = setInterval(() => {
      if (document.hidden || Date.now() < plate.pausedUntil || !plate.dishes.length) return;
      const r = ring.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      selectDish((plate.at + 1) % plate.dishes.length);
    }, 3400);
  }
}

// Rotate the plate so dish `i` sits at the bottom, just above its name.
function turnPlate(i) {
  const ring = document.getElementById('plate-ring');
  const n = ring.children.length;
  let target = 90 - i * (360 / n);
  while (target - plate.rot > 180) target -= 360;
  while (plate.rot - target > 180) target += 360;
  plate.rot = target;
  plate.at = i;
  ring.style.setProperty('--rot', `${target}deg`);
  [...ring.children].forEach((b, k) => b.classList.toggle('active', k === i));
}

function selectDish(i) {
  const d = plate.dishes[i];
  turnPlate(i);
  if (!d) return;
  const words = titleCase(d.name).replace(/\s+/g, ' ').split(' ');
  const half = Math.ceil(words.length / 2);
  const spot = document.getElementById('dish-spot');
  document.getElementById('spot-1').textContent = words.slice(0, half).join(' ');
  document.getElementById('spot-2').textContent = words.slice(half).join(' ');
  document.getElementById('spot-stall').textContent = titleCase(d.stall.name);
  document.getElementById('spot-price').textContent = rupees(d.price);
  document.getElementById('spot-prep').textContent = d.prepTime ? `⏱️ Ready in ${d.prepTime} min` : '⏱️ Order ahead';
  document.getElementById('spot-link').href = stallUrl(d.stall);
  document.querySelector('.plate-hero')?.style.setProperty('--accent', ACCENTS[i % ACCENTS.length]);
  spot.classList.remove('swap');
  void spot.offsetWidth; // restart the text animation
  spot.classList.add('swap');
}

/* ---------- Build your order: real dishes, real bill ---------- */
function setupBuild(stalls) {
  const tabs = document.getElementById('build-tabs');
  const list = document.getElementById('build-list');
  if (!tabs || !list || !stalls.length) return;
  const cart = new Map();
  let current = stalls[0];
  let cartStall = null;
  const token = `A-${20 + Math.floor(Math.random() * 70)}`;
  document.getElementById('bill-token').textContent = token;

  const showTabs = () =>
    tabs.replaceChildren(
      ...stalls.map((st) =>
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(st === current), text: titleCase(st.name), onclick: () => { current = st; showTabs(); showList(); } })
      )
    );

  const dishesOf = (st) => {
    const seen = new Set();
    const firstPerCat = st.menu.filter((m) => safeUrl(m.imageUrl) && !seen.has(m.category) && seen.add(m.category));
    const rest = st.menu.filter((m) => safeUrl(m.imageUrl) && !firstPerCat.includes(m));
    return [...firstPerCat, ...rest].slice(0, 8);
  };

  const showList = () =>
    list.replaceChildren(
      ...dishesOf(current).map((m) => {
        const img = el('img', { src: m.imageUrl, alt: '', loading: 'lazy', decoding: 'async' });
        return el('li', {},
          img,
          el('div', { class: 'bl-name' }, el('b', { text: titleCase(m.name) }), el('small', { text: `${titleCase(m.category)}${m.prepTime ? ` · ⏱️ ${m.prepTime} min` : ''}` })),
          el('span', { class: 'bl-price', text: rupees(m.price) }),
          el('button', { class: 'bl-add', type: 'button', 'aria-label': `Add ${titleCase(m.name)}`, text: '+', onclick: () => add(m, img) })
        );
      })
    );

  const add = (m, img) => {
    if (cartStall && cartStall !== current) cart.clear(); // one order = one stall
    cartStall = current;
    const row = cart.get(m.id) || { m, qty: 0 };
    row.qty += 1;
    cart.set(m.id, row);
    fly(img);
    draw();
  };

  const fly = (img) => {
    const tray = document.getElementById('tray');
    if (!img || !tray || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = img.getBoundingClientRect(), b = tray.getBoundingClientRect();
    if (!a.width) return;
    const ghost = img.cloneNode();
    ghost.className = 'fly';
    Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    document.body.append(ghost);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    ghost.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(1.4)`, opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(0.6)`, opacity: 0.2 }], { duration: 650, easing: 'ease-in-out' }).onfinish = () => ghost.remove();
  };

  const money = (n) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;
  const draw = () => {
    const rows = [...cart.values()];
    const sub = rows.reduce((t, r) => t + Number(r.m.price || 0) * r.qty, 0);
    const total = Math.round(sub * 100) / 100;
    const tray = document.getElementById('tray');
    tray.replaceChildren(
      ...(rows.length
        ? rows.slice(0, 7).map((r, i) => el('span', { class: 'tray-dish', style: `--i:${i}` }, el('img', { src: r.m.imageUrl, alt: '' }), r.qty > 1 ? el('em', { text: `×${r.qty}` }) : null))
        : [el('p', { class: 'tray-empty' }, 'Your tray is empty.', el('br'), 'Add a dish →')])
    );
    document.getElementById('bill-items').replaceChildren(
      ...(rows.length
        ? rows.map((r) =>
            el('li', {},
              el('span', { text: `${r.qty} × ${titleCase(r.m.name)}` }),
              el('span', { text: money(Number(r.m.price || 0) * r.qty) }),
              el('button', { type: 'button', class: 'bill-x', 'aria-label': `Remove ${titleCase(r.m.name)}`, text: '×', onclick: () => { r.qty > 1 ? (r.qty -= 1) : cart.delete(r.m.id); draw(); } })
            )
          )
        : [el('li', { class: 'muted', text: 'No dishes yet' })])
    );
    document.getElementById('bill-sub').textContent = money(sub);
    const totalEl = document.getElementById('bill-total');
    totalEl.textContent = money(total);
    totalEl.classList.remove('bump');
    void totalEl.offsetWidth;
    totalEl.classList.add('bump');
    document.getElementById('bill-go').href = cartStall ? stallUrl(cartStall) : DEMO ? `${ROOT}index.html#stalls` : `${SITE}/menu/food`;
  };

  showTabs();
  showList();
  draw();
}

/* ---------- Photo strips that open up on hover or tap ---------- */
function setupStrips(stalls) {
  const box = document.getElementById('strips');
  if (!box) return;
  const picks = mixDishes(stalls, 7);
  if (picks.length < 4) return (box.hidden = true);
  box.replaceChildren(
    ...picks.map((d, i) =>
      el('div', { class: `strip-item${i === 0 ? ' open' : ''}`, onclick: (e) => { box.querySelectorAll('.open').forEach((x) => x.classList.remove('open')); e.currentTarget.classList.add('open'); }, onmouseenter: (e) => { box.querySelectorAll('.open').forEach((x) => x.classList.remove('open')); e.currentTarget.classList.add('open'); } },
        el('img', { src: d.imageUrl, alt: '', loading: 'lazy', decoding: 'async' }),
        el('a', { class: 'strip-label', href: stallUrl(d.stall), tabindex: '-1' }, el('b', { text: titleCase(d.name) }), el('small', { text: `${titleCase(d.stall.name)} · ${rupees(d.price)} · Order ahead →` }))
      )
    )
  );
}

/* ---------- Promises: tap to reveal ---------- */
function setupPromises() {
  const head = document.getElementById('promise-head');
  const btn = document.getElementById('reveal-all');
  const cards = [...document.querySelectorAll('.promise')];
  if (!head || !cards.length) return;
  const flip = (c, on = true) => {
    c.classList.toggle('flipped', on);
    c.setAttribute('aria-pressed', String(on));
  };
  cards.forEach((c) => c.addEventListener('click', () => {
    flip(c, !c.classList.contains('flipped'));
    if (cards.every((x) => x.classList.contains('flipped'))) head.classList.add('revealed');
  }));
  const all = () => {
    head.classList.add('revealed');
    cards.forEach((c, i) => setTimeout(() => flip(c), 500 + i * 250));
    btn.textContent = 'Real prices, always';
    btn.disabled = true;
  };
  btn.addEventListener('click', all);
  head.addEventListener('click', all);
}

function setupFaqTabs() {
  const tabs = [...document.querySelectorAll('.tabs [role="tab"]')];
  if (!tabs.length) return;
  const select = (tab) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') select(tabs[(i + 1) % tabs.length]);
      if (e.key === 'ArrowLeft') select(tabs[(i - 1 + tabs.length) % tabs.length]);
    });
  });
}

/* ---------- Helpers ---------- */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c);
  return node;
}
const safeUrl = (u) => (typeof u !== 'string' ? null : /^https:\/\//i.test(u) || u.startsWith(location.origin + '/') ? u : /^img\//.test(u) ? new URL('../' + u, SNAPSHOT).href : null);
const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
function titleCase(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/(^|[\s(/&-])([a-z])/g, (m, p, c) => p + c.toUpperCase());
}
// Google Maps links for a restaurant: its saved latitude/longitude when it has them,
// otherwise its address (the same place qlockit.in's own map links point to).
function mapsFor(s) {
  const lat = Number(s.latitude), lng = Number(s.longitude);
  const hasPoint = s.latitude != null && s.longitude != null && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
  const where = hasPoint ? `${lat},${lng}` : String(s.address || s.name || '').trim();
  const q = encodeURIComponent(where);
  const google = (u) => (safeUrl(u) && /^https:\/\/www\.google\.com\/maps\//.test(u) ? u : null);
  return {
    where,
    hasPoint,
    view: hasPoint ? `https://www.google.com/maps/search/?api=1&query=${q}` : google(s.locationUrl) || `https://www.google.com/maps/search/?api=1&query=${q}`,
    dir: hasPoint ? `https://www.google.com/maps/dir/?api=1&destination=${q}` : google(s.directionsUrl) || `https://www.google.com/maps/dir/?api=1&destination=${q}`,
    embed: `https://www.google.com/maps?q=${q}&z=${hasPoint ? 17 : 16}&output=embed`,
  };
}
const PIN_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>';
// A small map-pin link that opens the restaurant in Google Maps.
function pinLink(s, label) {
  const a = el('a', { class: 'pin-link' + (label ? ' labeled' : ''), href: mapsFor(s).view, target: '_blank', rel: 'noopener', title: 'Open location in Google Maps', 'aria-label': `Open ${titleCase(s.name)} location in Google Maps` });
  a.innerHTML = PIN_SVG; // fixed markup written here, not data
  if (label) a.append(el('span', { text: label }));
  return a;
}
const clock = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); if (!m) return ''; const h = Number(m[1]) % 24; return `${h % 12 || 12}${m[2] === '00' ? '' : ':' + m[2]} ${h < 12 ? 'am' : 'pm'}`; };

function stallUrl(s) {
  if (DEMO) return `${ROOT}demo/stall.html#${encodeURIComponent(s.id)}`;
  return `${SITE}/menu/${encodeURIComponent(s.vendorType || 'food')}/${encodeURIComponent(s.id)}`;
}

/* ---------- Demo mode: map live-app links to pages on this site ---------- */
const DEMO_ROUTES = [
  [/^\/?$/, 'index.html'],
  [/^\/menu\/[^/]+\/([^/?#]+)/, (m) => `demo/stall.html#${m[1]}`],
  [/^\/menu(\/[^/?#]*)?\/?$/, 'all-restaurants.html'],
  [/^\/login-selection/, 'demo/login.html'],
  [/^\/auth\/register/, 'demo/vendor-register.html'],
  [/^\/offers/, 'demo/offers.html'],
  [/^\/customer-hub/, 'demo/orders.html'],
  [/^\/refer-restaurant/, 'guides/refer-a-restaurant/index.html'],
  [/^\/(help-desk|contact|report-issue)/, 'guides/qlockit-customer-support/index.html'],
  [/^\/refund/, 'guides/cancellation-and-refunds/index.html'],
  [/^\/faqs/, 'guides/index.html#faq'],
  [/^\/about/, 'guides/what-is-qlockit/index.html'],
  [/^\/(terms|privacy|disclaimer)/, (m) => `legal/${m[1]}/index.html`],
  [/^\/guides\/([^?#]*?)\/?(#.*)?$/, (m) => `guides/${m[1] ? m[1] + '/' : ''}index.html${m[2] || ''}`],
  [/^\/partners\.html/, 'partners.html'],
];
function demoUrl(href) {
  let u;
  try { u = new URL(href, location.href); } catch { return null; }
  if (!/(^|\.)qlockit\.in$/.test(u.hostname)) return null;
  // Preview: vendor login stays on this site (look-alike of qlockit.in's). Dashboards stay on qlockit.in.
  if (/^\/vendor\/login\/?$/.test(u.pathname)) return ROOT + 'demo/vendor-login.html';
  if (/^\/vendor(\/|$)/.test(u.pathname)) return null;
  const path = u.pathname + u.hash;
  for (const [re, to] of DEMO_ROUTES) {
    const m = path.match(re);
    if (m) return ROOT + (typeof to === 'function' ? to(m) : to);
  }
  return ROOT + 'index.html';
}
function setupDemoLinks() {
  const fix = (a) => { if (a.hasAttribute('data-real')) return; const to = demoUrl(a.href); if (to) { a.href = to; a.removeAttribute('target'); } };
  document.querySelectorAll('a[href*="qlockit.in"]').forEach(fix);
  // Links added later by scripts are fixed at click time.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href*="qlockit.in"]');
    if (!a || a.hasAttribute('data-real')) return;
    const to = demoUrl(a.href);
    if (to) { e.preventDefault(); location.href = to; }
  }, true);
  setupAuthUi();
  heroRewards();
  addEventListener('storage', heroRewards);
  addEventListener('pageshow', heroRewards);
  // Floating cart button on every page while the demo cart has items.
  const cart = demoStore.get('qlk-cart');
  const n = cart ? Object.values(cart.items || {}).reduce((t, q) => t + q, 0) : 0;
  if (n && !document.body.classList.contains('demo-cart-page')) {
    document.body.append(el('a', { class: 'cart-fab', href: ROOT + 'demo/cart.html', 'aria-label': `Cart, ${n} items` }, 'Cart ', el('b', { text: String(n) }), el('span', { text: ' View cart' })));
  }
}
// Customer sign-in state in the header and on the menu page. Signed out: "Log in" and
// "Log in or sign up". Signed in: an account button, "My orders" and an account menu.
// Re-applied when another tab signs in or out and when a page comes back from the back button.
function setupAuthUi() {
  const links = [...document.querySelectorAll('.nav-links a, .menu-panel a.menu-item')].filter((a) => /^log ?in( or sign up)?$/i.test(a.textContent.trim()));
  links.forEach((a) => a.setAttribute('data-auth', 'out'));
  const cta = document.querySelector('.nav-cta');
  const panel = document.getElementById('site-menu');
  const navList = document.querySelector('.nav-links');
  const mk = () => {
    if (navList && !navList.querySelector('[data-auth="in"]')) {
      navList.append(el('li', { 'data-auth': 'in', hidden: true }, el('a', { href: ROOT + 'demo/orders.html', class: 'nav-orders' }, 'My orders')));
    }
    if (cta && !cta.querySelector('.acct-btn')) {
      cta.prepend(el('a', { class: 'acct-btn', 'data-auth': 'in', hidden: true, href: ROOT + 'demo/orders.html', 'aria-label': 'Your account' },
        el('span', { class: 'acct-av', 'aria-hidden': 'true' }), el('span', { class: 'acct-name' })));
    }
    if (panel && !panel.querySelector('.menu-acct')) {
      const first = panel.querySelector('.menu-title');
      const box = el('div', { class: 'menu-acct', 'data-auth': 'in', hidden: true },
        el('div', { class: 'ma-head' }, el('span', { class: 'acct-av', 'aria-hidden': 'true' }), el('span', {}, el('b', { class: 'ma-name' }), el('small', { class: 'ma-phone' }))),
        el('a', { class: 'menu-item', href: ROOT + 'demo/orders.html' }, 'My orders'),
        el('a', { class: 'menu-item', href: ROOT + 'demo/coupons.html' }, 'My Coupons'),
        el('button', { type: 'button', class: 'menu-item ma-out', onclick: () => { demoStore.del('qlk-user'); location.reload(); } }, '↩ Log out'));
      first ? first.after(box) : panel.prepend(box);
    }
  };
  mk();
  applyAuthUi();
  addEventListener('storage', (e) => { if (!e.key || e.key === 'qlk-user') applyAuthUi(); });
  addEventListener('pageshow', (e) => { if (e.persisted) applyAuthUi(); });
  addEventListener('focus', applyAuthUi);
}
function applyAuthUi() {
  const user = demoStore.get('qlk-user');
  const first = user ? String(user.name || 'You').trim().split(/\s+/)[0] : '';
  const initials = user ? String(user.name || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() : '';
  document.querySelectorAll('[data-auth="out"]').forEach((n) => { (n.closest('li') || n).hidden = Boolean(user); });
  document.querySelectorAll('[data-auth="in"]').forEach((n) => { n.hidden = !user; });
  document.querySelectorAll('.acct-av').forEach((n) => { n.textContent = initials; });
  document.querySelectorAll('.acct-name').forEach((n) => { n.textContent = first; });
  document.querySelectorAll('.ma-name').forEach((n) => { n.textContent = user ? `Hi, ${first}` : ''; });
  document.querySelectorAll('.ma-phone').forEach((n) => { n.textContent = user && user.phone ? `+91 ${user.phone}` : ''; });
  // The menu page's own account row.
  const row = document.getElementById('sh-acct');
  if (row) {
    row.hidden = false;
    row.replaceChildren(...(user
      ? [el('span', { class: 'sa-hi' }, el('span', { class: 'acct-av', 'aria-hidden': 'true', text: initials }), `Hi, ${first}`),
         el('a', { href: ROOT + 'demo/orders.html', text: 'My orders' }),
         el('a', { href: ROOT + 'demo/coupons.html', text: 'My Coupons' })]
      : [el('span', { class: 'sa-hi', text: 'Log in to place an order and use restaurant coupons.' }),
         el('a', { class: 'sa-login', href: ROOT + 'demo/login.html', text: 'Log in / Sign up' })]));
  }
}

// Storage for the demo: localStorage, or window.name when storage is blocked (it survives page changes in a tab).
const demoStore = (() => {
  let ls = null;
  try { localStorage.setItem('qlk-t', '1'); localStorage.removeItem('qlk-t'); ls = localStorage; } catch {}
  const all = () => { try { return JSON.parse(window.name || '{}') || {}; } catch { return {}; } };
  return {
    get(k) { try { return JSON.parse(ls ? ls.getItem(k) : JSON.stringify(all()[k] ?? null)); } catch { return null; } },
    set(k, v) {
      if (ls) return ls.setItem(k, JSON.stringify(v));
      const a = all(); a[k] = v; window.name = JSON.stringify(a);
    },
    del(k) { if (ls) return ls.removeItem(k); const a = all(); delete a[k]; window.name = JSON.stringify(a); },
  };
})();
// Home hero for a signed-in customer: a "Your coupons" toggle listing restaurant coupons they can use.
let heroStalls = [];
function heroRewards() {
  // Owner (9 Dec 2026): no coupons on the home hero. Coupons stay on stall cards, menus and My Coupons.
  document.querySelector('#top .hero-rewards')?.remove();
  return;
  const user = demoStore.get('qlk-user');
  const actions = document.querySelector('#top .hero-actions');
  if (!actions) return;
  actions.querySelector('.hero-rewards')?.remove();
  if (!user) return;
  const nameOf = (id) => titleCase(heroStalls.find((x) => x.id === id)?.name || '');
  const coupons = heroStalls.length ? demoCoupons.all(heroStalls).filter((c) => c.endsAt > Date.now() && !demoCoupons.used(c.id)).sort((a, b) => a.endsAt - b.endsAt) : [];
  if (!coupons.length) return;
  const summary = `${coupons.length} coupon${coupons.length > 1 ? 's' : ''}`;
  const list = el('ul', { class: 'hr-list', id: 'hr-list', hidden: true },
    ...coupons.map((c) => el('li', {}, el('a', { href: stallUrl({ id: c.stallId, vendorType: 'food' }) },
      el('span', { class: 'hr-kind', text: 'Restaurant coupon' }),
      el('b', { text: `${demoCoupons.label(c)} · code ${c.code}` }),
      el('small', { text: `Only at ${nameOf(c.stallId)} · valid till ${fmtDate(c.endsAt)}${c.sample ? ' · sample offer (preview)' : ''}` })))),
    el('li', { class: 'hr-links' }, el('a', { href: ROOT + 'demo/coupons.html', text: 'My Coupons' })));
  const btn = el('button', { type: 'button', class: 'hr-toggle', 'aria-expanded': 'false', 'aria-controls': 'hr-list' },
    el('span', {}, 'Your coupons: ', el('b', { text: summary })), el('span', { class: 'hr-caret', 'aria-hidden': 'true' }));
  btn.addEventListener('click', () => { list.hidden = !list.hidden; btn.setAttribute('aria-expanded', String(!list.hidden)); });
  actions.append(el('div', { class: 'hero-rewards' }, btn, list));
}
// Offers a restaurant has set (its own coupons). In the preview they come from the demo store;
// on the live site only if the vendors API sends them.
function stallOffers(s, all) {
  if (DEMO) return demoCoupons.forStall(all, s.id).filter((c) => !demoCoupons.used(c.id));
  return (s.coupons || []).filter((c) => !c.endsAt || c.endsAt > Date.now());
}
// Highlighted count of the restaurant's active offers; none when it has no active offers.
function offerBadge(n) {
  if (!n) return null;
  return el('span', { class: 'offer-badge', text: `🎁 ${n} ${n === 1 ? 'OFFER' : 'OFFERS'} AVAILABLE` });
}
function offerBox(s, all) {
  const offers = stallOffers(s, all);
  if (!offers.length) return null;
  return el('div', { class: 'stall-offers' },
    ...offers.map((c) => el('div', { class: 'so-row' },
      el('span', { class: 'so-label', text: demoCoupons.label(c) }),
      el('small', { text: [c.code ? `Code ${c.code}` : '', c.minOrder > 0 ? `min. order ₹${c.minOrder}` : '', c.endsAt ? `valid till ${new Date(c.endsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : '', c.sample ? 'sample (preview)' : ''].filter(Boolean).join(' · ') }))));
}
// Restaurant coupons in the preview. Coupons belong to restaurants (vendors set them).
// Sample offers are marked as samples; a vendor can add their own
// in the vendor dashboard preview. Each coupon can be used once per customer.
const demoCoupons = (() => {
  const DAY = 864e5;
  const samples = (stalls) =>
    stalls.flatMap((s) => {
      const word = (s.name.match(/[A-Za-z]+/) || ['QLK'])[0].toUpperCase().slice(0, 8);
      return [
        { id: `s-${s.id}-1`, stallId: s.id, code: `${word}20`, title: `₹20 off on orders above ₹149`, type: 'flat', value: 20, minOrder: 149, maxDiscount: null, endsAt: Date.now() + 30 * DAY, sample: true },
        { id: `s-${s.id}-2`, stallId: s.id, code: `${word}10`, title: `10% off up to ₹40 on orders above ₹99`, type: 'percent', value: 10, minOrder: 99, maxDiscount: 40, endsAt: Date.now() + 30 * DAY, sample: true },
      ];
    });
  const mine = () => demoStore.get('qlk-vendor-coupons') || [];
  const uses = () => demoStore.get('qlk-coupon-uses') || [];
  const api = {
    all: (stalls) => [...mine(), ...samples(stalls)],
    forStall: (stalls, stallId) => api.all(stalls).filter((c) => c.stallId === stallId && c.endsAt > Date.now()),
    used: (id) => uses().some((u) => u.couponId === id && u.status === 'used'),
    discount: (c, sub) => (!c || sub < c.minOrder ? 0 : Math.round((c.type === 'flat' ? Math.min(c.value, sub) : Math.min((sub * c.value) / 100, c.maxDiscount || Infinity)) * 100) / 100),
    label: (c) => `${c.type === 'flat' ? `₹${c.value} off` : `${c.value}% off${c.maxDiscount ? ` up to ₹${c.maxDiscount}` : ''}`}${c.minOrder > 0 ? ` on ₹${c.minOrder}+` : ''}`,
    use(c, orderId) { demoStore.set('qlk-coupon-uses', [...uses(), { couponId: c.id, code: c.code, stallId: c.stallId, orderId, status: 'used', at: Date.now() }]); },
    giveBack(orderId) { demoStore.set('qlk-coupon-uses', uses().map((u) => (u.orderId === orderId ? { ...u, status: 'returned' } : u))); },
    addVendor(c) { demoStore.set('qlk-vendor-coupons', [c, ...mine()]); },
    removeVendor(id) { demoStore.set('qlk-vendor-coupons', mine().filter((c) => c.id !== id)); },
    mine,
    uses,
  };
  return api;
})();
// "Taste Buds Food Court, …, Chanda Nagar, Hyderabad, Telangana 502032" ->
// { place: "Taste Buds Food Court", area: "Chanda Nagar", city: "Hyderabad" }
function splitAddress(address, city) {
  const parts = String(address || '')
    .split(',')
    .map((p) => p.trim().replace(/_/g, ' '))
    .filter((p) => p && !/^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}$/i.test(p)); // skip Google plus codes like C9VV+RFX
  const pin = parts.findIndex((p) => /\b\d{6}\b/.test(p));
  const c = city || (pin > 0 ? parts[pin - 1] : '');
  const area = pin > 1 ? parts[pin - 2] : '';
  return { place: parts[0] || '', area, city: c };
}
const CATEGORY_EMOJI = [
  [/biryani|rice/i, '🍚'], [/pani|chaat|puri/i, '🥙'], [/vada|pav|bhaji/i, '🍔'], [/pizza|sandwich/i, '🍕'], [/frank|roll|wrap/i, '🌯'],
  [/taco/i, '🌮'], [/momo|dumpling/i, '🥟'], [/fries|starter|quick|bite|snack/i, '🍟'], [/maggi|noodle|pasta/i, '🍜'],
  [/juice/i, '🧃'], [/shake/i, '🥤'], [/mojito|cooler|mocktail/i, '🍹'], [/beverage|drink|soda/i, '🥤'],
  [/coffee|tea|chai/i, '☕'], [/cake/i, '🍰'], [/dessert|sweet|\bice/i, '🍨'], [/omelet|egg/i, '🍳'], [/bun|bread|bak/i, '🍞'],
  [/chip/i, '🥔'], [/dosa|idli|south/i, '🥞'], [/burger/i, '🍔'], [/chicken|meat/i, '🍗'],
]
const catEmoji = (c) => (CATEGORY_EMOJI.find(([re]) => re.test(c)) || [null, '🍽️'])[1];
const isAddOn = (c) => /add-?on|extra/i.test(c);
// Preparation time the vendor set for its dishes, e.g. "15 min" or "10–20 min".
function prepText(items) {
  const t = items.map((m) => m.prepTime).filter(Boolean);
  if (!t.length) return '';
  const lo = Math.min(...t), hi = Math.max(...t);
  return lo === hi ? `${lo} min` : `${lo}–${hi} min`;
}

// The live API and the saved snapshot have slightly different shapes.
function normalizeStall(v) {
  const menu = (v.menu || [])
    .filter((m) => m.isAvailable !== false)
    .map((m) => ({
      id: m.id,
      name: String(m.name || '').trim(),
      category: String(m.category || '').trim(),
      price: m.price,
      originalPrice: m.originalPrice ?? null,
      imageUrl: safeUrl(m.imageUrl) || '',
      description: String(m.description || '').trim(),
      prepTime: Number(m.prepTime) > 0 ? Number(m.prepTime) : null,
    }));
  return {
    id: v.id,
    name: String(v.outletName || v.name || '').trim(),
    vendorType: v.vendorType || 'food',
    address: v.address || '',
    city: v.city || '',
    image: safeUrl(v.coverImage || v.image || v.profileImage) || '',
    logo: safeUrl(v.profileImage) || '',
    gallery: Array.isArray(v.gallery) ? v.gallery.map(safeUrl).filter(Boolean) : [],
    startingPrice: v.startingPrice ?? null,
    rating: Number(v.averageRating ?? v.rating ?? 0),
    reviews: Number(v.totalReviews ?? v.reviewsCount ?? v.reviews ?? 0),
    openStatus: String(v.openStatus || '').toLowerCase(),
    directionsUrl: v.directionsUrl || v.locationUrl || '',
    menuCount: v.menuCount ?? menu.length,
    categories: v.categories || [...new Set(menu.map((m) => m.category).filter(Boolean))],
    locationUrl: v.locationUrl || '',
    openingTime: v.openingTime || null,
    closingTime: v.closingTime || null,
    prepMinutes: Number(v.averagePrepTime) > 0 ? Number(v.averagePrepTime) : null,
    offersDineIn: v.offersDineIn !== false,
    // Restaurant coupons, if the vendors API includes them (it does not yet).
    coupons: (Array.isArray(v.coupons) ? v.coupons : []).filter((c) => c && c.isActive !== false).map((c) => ({
      code: String(c.code || '').toUpperCase(), type: /percent/i.test(c.discountType || c.type || '') ? 'percent' : 'flat',
      value: Number(c.discountValue ?? c.value ?? 0), minOrder: Number(c.minOrderAmount ?? c.minOrder ?? 0),
      maxDiscount: c.maxDiscount != null ? Number(c.maxDiscount) : null, endsAt: c.validUntil || c.endsAt ? new Date(c.validUntil || c.endsAt).getTime() : null,
    })).filter((c) => c.value > 0),
    offersTakeaway: v.offersTakeaway !== false,
    latitude: v.latitude ?? null,
    longitude: v.longitude ?? null,
    menu,
  };
}

async function fetchJson(url, ms = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function loadStalls() {
  if (DEMO) {
    const body = await fetchJson(SNAPSHOT);
    return { stalls: (body.data || []).map(normalizeStall), live: false, savedAt: body.savedAt };
  }
  try {
    const body = await fetchJson(VENDORS_API);
    if (body && body.success && Array.isArray(body.data)) return { stalls: body.data.map(normalizeStall), live: true };
  } catch (e) {
    /* fall through to the saved copy */
  }
  const body = await fetchJson(SNAPSHOT);
  return { stalls: (body.data || []).map(normalizeStall), live: false, savedAt: body.savedAt };
}

const SAMPLE_STALLS = [
  ['Mumbai Pav Bhaji Co.', 'img/05a222b3c4.jpg', ['pav bhaji', 'street food', 'snacks'], 60, 4.4, 'Ameerpet'],
  ['Himalayan Momo Hut', 'img/196ad95dc8.jpg', ['momos', 'chinese'], 80, 4.2, 'Kukatpally'],
  ['Slice & Crust Pizzeria', 'img/261769b090.jpg', ['pizza', 'garlic bread'], 149, 4.5, 'Gachibowli'],
  ['Cocoa Brownie Bar', 'img/3f9ffb73a2.jpg', ['desserts', 'shakes'], 99, 4.6, 'Banjara Hills'],
].map(([name, img, categories, startingPrice, rating, area], i) => ({ id: 'sample-' + i, sample: true, name, gallery: [img], categories, startingPrice, rating, reviews: 0, address: `${area}, Hyderabad`, city: 'Hyderabad', menu: [] }));
/* ---------- Partner stalls section ---------- */
function setupStalls() {
  const grid = document.getElementById('stall-grid');
  const chips = document.getElementById('cat-chips');
  const q = document.getElementById('hero-q');
  const openBtn = document.getElementById('open-only');
  const dishesWrap = document.getElementById('dishes-wrap');
  const dishRow = document.getElementById('dish-row');
  const note = document.getElementById('data-note');
  const status = document.getElementById('search-status');
  const state = { q: '', cat: '', openOnly: false, stalls: [] };

  // The hero search is the only search box. Typing filters the stalls below;
  // pressing Search (or Enter) also scrolls down to the results.
  const setQuery = (value) => {
    state.q = value.trim().toLowerCase();
    status.hidden = !state.q;
    document.getElementById('search-term').textContent = value.trim();
    render();
  };
  q.addEventListener('input', () => setQuery(q.value));
  document.getElementById('hero-search').addEventListener('submit', (e) => {
    e.preventDefault();
    setQuery(q.value);
    document.getElementById('stalls').scrollIntoView({ behavior: 'smooth' });
  });
  document.getElementById('search-clear').addEventListener('click', () => {
    q.value = '';
    setQuery('');
  });
  document.getElementById('search-edit').addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    q.focus({ preventScroll: true });
  });
  openBtn.addEventListener('click', () => {
    state.openOnly = !state.openOnly;
    openBtn.setAttribute('aria-pressed', String(state.openOnly));
    render();
  });

  loadStalls()
    .then(({ stalls, live, savedAt }) => {
      state.stalls = stalls.filter((s) => s.id && s.name);
      buildChips();
      fillHero();
      heroStalls = state.stalls;
      if (DEMO) heroRewards();
      setupPlate(state.stalls);
      setupBuild(state.stalls);
      setupStrips(state.stalls);
      render();
      if (!live && note) {
        const when = savedAt ? new Date(savedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
        note.textContent = `Showing our saved list of partner stalls${when ? ' (updated ' + when + ')' : ''}. Open a stall to see its live menu and timings.`;
      }
    })
    .catch(() => {
      grid.replaceChildren(
        el('div', { class: 'empty' }, el('b', { text: "We couldn't load the stalls right now." }), 'Please try again, or ', el('a', { href: SITE + '/menu/food', text: 'browse them on Qlockit' }), '.'),
        joinCard()
      );
    });

  function buildChips() {
    const counts = new Map();
    state.stalls.forEach((s) => s.menu.forEach((m) => m.category && !isAddOn(m.category) && counts.set(m.category, (counts.get(m.category) || 0) + 1)));
    const cats = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
    // Round food photos (Option A): the first dish photo a partner uploaded in each category.
    const circles = chips.classList.contains('a-cats');
    const photoFor = (cat) => {
      for (const s of state.stalls) for (const m of s.menu) if ((!cat || m.category === cat) && safeUrl(m.imageUrl)) return safeUrl(m.imageUrl);
      return null;
    };
    const make = (cat, label, emoji) => {
      const pic = circles && cat ? photoFor(cat) : null;
      // "All" shows a small collage of four dishes from different categories, in the same arch as the others.
      const allPics = circles && !cat ? cats.map(photoFor).filter(Boolean).slice(0, 4) : [];
      if (allPics.length === 4) {
        const face = el('span', { class: 'cc-img cc-all', 'aria-hidden': 'true' }, ...allPics.map((u) => el('img', { src: u, alt: '', loading: 'lazy', decoding: 'async' })));
        const b = el('button', { class: 'chip cat-c', type: 'button', 'aria-pressed': String(state.cat === cat) }, face, el('span', { class: 'cc-l', text: label }));
        b.addEventListener('click', () => { state.cat = ''; chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b))); render(); document.getElementById('stalls').scrollIntoView({ behavior: 'smooth' }); });
        b.dataset.cat = '';
        return b;
      }
      const face = circles
        ? el('span', { class: 'cc-img' + (pic ? '' : ' cc-txt'), 'aria-hidden': 'true' }, pic ? el('img', { src: pic, alt: '', loading: 'lazy', decoding: 'async' }) : cat ? emoji : 'All')
        : el('span', { class: 'e', 'aria-hidden': 'true', text: emoji });
      const b = el('button', { class: 'chip' + (circles ? ' cat-c' : ''), type: 'button', 'aria-pressed': String(state.cat === cat) }, face, el('span', { class: 'cc-l', text: label }));
      b.addEventListener('click', () => {
        state.cat = state.cat === cat ? '' : cat;
        chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
        chips.querySelector(`[data-cat="${CSS.escape(state.cat)}"]`)?.setAttribute('aria-pressed', 'true');
        render();
        if (circles) document.getElementById('stalls').scrollIntoView({ behavior: 'smooth' });
      });
      b.dataset.cat = cat;
      return b;
    };
    chips.replaceChildren(make('', 'All', '🍽️'), ...cats.map((c) => make(c, titleCase(c), catEmoji(c))));
    chips.hidden = cats.length === 0;
  }

  function fillHero() {
    // A wide band of real dishes from different partner stalls: photo, dish, price, stall and prep time.
    const band = document.getElementById('hero-photo');
    const dishes = state.stalls.flatMap((x) => x.menu.filter((m) => safeUrl(m.imageUrl) && !isAddOn(m.category || '')).map((m) => ({ ...m, stall: x })));
    const pick = [];
    const seen = new Set();
    for (const d of [...dishes].sort(() => Math.random() - 0.5)) {
      if (pick.length >= 5) break;
      if (seen.has(d.imageUrl)) continue;
      seen.add(d.imageUrl);
      pick.push(d);
    }
    if (band && band.classList.contains('a-wall')) {
      // Option A hero: a wall of real partner dishes behind the search box.
      // A row of real partner dishes under the text (never behind it).
      band.replaceChildren(...pick.map((d, i) => el('span', { class: 'aw-tile' }, el('img', { src: safeUrl(d.imageUrl), alt: '', loading: i < 2 ? 'eager' : 'lazy', decoding: 'async' }))));
    } else if (band) {
      band.replaceChildren(...pick.map((d, i) => el('a', { class: 'db-tile' + (i === 1 ? ' raised' : ''), href: stallUrl(d.stall) },
        el('img', { src: safeUrl(d.imageUrl), alt: titleCase(d.name), loading: i < 2 ? 'eager' : 'lazy', decoding: 'async' }),
        el('span', { class: 'db-cap' }, el('b', { text: `${titleCase(d.name)} · ${rupees(d.price)}` }), el('small', { text: `${titleCase(d.stall.name)}${d.prepTime ? ` · ready in ~${d.prepTime} min` : ''}` })))));
      band.hidden = !pick.length;
    }
    // Offer tiles: one real dish photo each.
    storyPhotos(dishes);
    const rest = dishes.filter((d) => !seen.has(d.imageUrl)).sort(() => Math.random() - 0.5);
    document.querySelectorAll('.promo img').forEach((img, i) => {
      const d = rest[i] || pick[i];
      if (d) { img.src = safeUrl(d.imageUrl); img.hidden = false; }
    });
    // Step 2 of "How it works": a real dish from a partner stall.
    const stepImg = document.querySelector('#step-dish img');
    const d0 = pick[0] || dishes[0];
    if (stepImg && d0) { stepImg.src = safeUrl(d0.imageUrl); stepImg.alt = titleCase(d0.name); stepImg.hidden = false; }
    // Partner logos on the feature board.
    const wall = document.getElementById('logo-wall');
    if (wall) wall.replaceChildren(...state.stalls.filter((x) => safeUrl(x.logo)).slice(0, 8).map((x) => el('a', { class: 'lw-logo', href: stallUrl(x), title: titleCase(x.name) }, el('img', { src: safeUrl(x.logo), alt: titleCase(x.name), loading: 'lazy' }))));
    const cities = [...new Set(state.stalls.map((x) => splitAddress(x.address, x.city).city).filter(Boolean))];
    const pill = document.getElementById('live-pill');
    if (pill && cities.length) pill.textContent = `Now live in ${cities.slice(0, 2).join(' and ')}`;
  }

  function stallMatches(s) {
    if (state.openOnly && s.openStatus !== 'open') return false;
    if (state.cat && !s.categories.includes(state.cat)) return false;
    if (!state.q) return true;
    const hay = [s.name, s.address, ...s.categories, ...s.menu.map((m) => m.name)].join(' ').toLowerCase();
    return hay.includes(state.q);
  }

  function render() {
    const stalls = state.stalls.filter(stallMatches);
    const browsing = !state.q && !state.cat && !state.openOnly;
    // Home page shows six restaurants; the rest are one tap away. Preview fills empty places with labelled samples.
    const showAll = grid.hasAttribute('data-all');
    const pool = browsing ? [...stalls, ...(DEMO ? SAMPLE_STALLS : [])] : stalls;
    const shown = showAll ? pool : pool.slice(0, 6);
    const count = document.getElementById('ar-count');
    if (count) count.textContent = `${stalls.length} ${stalls.length === 1 ? 'restaurant' : 'restaurants'}${state.q || state.cat || state.openOnly ? ' found' : ''}`;
    const cards = shown.map(stallCard);
    if (!cards.length) {
      const why = state.q ? `No stall or dish matches “${q.value.trim()}”.` : state.openOnly ? 'No partner stall is open right now.' : 'No stalls match this filter.';
      const help = state.openOnly ? 'Turn off “Open now” to see all stalls and their menus.' : 'Try another search or category.';
      cards.push(el('div', { class: 'empty' }, el('b', { text: why }), help));
    }
    grid.replaceChildren(...cards);
    let more = document.getElementById('sw-explore');
    if (!more && !showAll) { more = el('div', { class: 'sw-explore', id: 'sw-explore' }, el('a', { class: 'btn sw-explore-btn', href: DEMO ? ROOT + 'all-restaurants.html' : SITE + '/menu/food' }, 'Explore more restaurants', el('span', { 'aria-hidden': 'true', text: ' →' }))); grid.after(more); }
    renderDishes(stalls);
  }

  const CLOCK_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const SPARK_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="#F7C948" d="M12 2c.5 4.8 2.7 7 7.5 7.5v1C14.7 11 12.5 13.2 12 18h-1c-.5-4.8-2.7-7-7.5-7.5v-1C8.3 9 10.5 6.8 11 2z"/></svg>';
  const CHEV_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  const ico = (svg, cls) => { const i = el('span', { class: 'ic' + (cls ? ' ' + cls : '') }); i.innerHTML = svg; return i; }; // fixed markup, not data
  // Restaurant card: photo with the name on it, plain details below (layout like the big food apps).
  function stallCard(s) {
    const { place, area, city } = splitAddress(s.address, s.city);
    const photos = s.gallery.map(safeUrl).filter(Boolean);
    const photo = photos[0] || null;
    const hours = s.openingTime && s.closingTime ? `${clock(s.openingTime)} – ${clock(s.closingTime)}` : '';
    const open = s.openStatus === 'open';
    const cats = s.categories.filter((c) => !isAddOn(c)).map(titleCase);
    const nOffers = s.sample ? 0 : stallOffers(s, state.stalls).length;
    const href = s.sample ? null : stallUrl(s);
    const media = el('div', { class: 'stall-media' + (photo ? '' : ' no-photo') },
      photo ? el('img', { class: 'sw-blur', src: photo, alt: '', 'aria-hidden': 'true', loading: 'lazy', decoding: 'async' }) : null,
      photos.length > 1 ? photoCarousel(photos, s)
        : photo ? el('img', { class: 'stall-photo', src: photo, alt: `${titleCase(s.name)} stall`, loading: 'lazy', decoding: 'async' })
        : el('div', { class: 'stall-ph', 'aria-hidden': 'true' }, el('small', { text: 'Stall photos coming soon' })),
      el('div', { class: 'sw-shade', 'aria-hidden': 'true' }),
      s.sample ? el('span', { class: 'sw-sample', text: 'Sample' })
        : s.openStatus ? el('span', { class: 'sw-status' + (open ? ' open' : ''), text: open ? 'Open now' : 'Closed now' }) : null,
      el('div', { class: 'sw-title' },
        el('h3', {}, href ? el('a', { class: 'stall-link', href, text: titleCase(s.name) }) : titleCase(s.name)),
        s.reviews > 0 ? el('span', { class: 'sw-rate' }, el('i', { text: '★' }), s.rating.toFixed(1)) : el('span', { class: 'sw-rate new', text: 'New' })));
    return el('article', { class: 'stall rc' + (s.sample ? ' is-sample' : ''), onclick: (e) => { if (href && !e.target.closest('a,button')) location.href = href; } },
      media,
      el('div', { class: 'stall-body' },
        el('div', { class: 'sw-row' }, el('span', { class: 'sw-cats', text: cats.slice(0, 2).join(', ') || 'Food stall' }), el('span', { text: s.startingPrice != null ? `From ${rupees(s.startingPrice)}` : '' })),
        el('div', { class: 'sw-row' }, el('span', { class: 'sw-area', title: s.address || '', text: [area || place, city].filter(Boolean).join(', ') }), el('span', { text: prepText(s.menu) ? `Ready in ${prepText(s.menu)}` : '' })),
        nOffers ? el('div', { class: 'sw-offer' }, el('span', { class: 'sw-pct', text: '%' }), el('b', { text: `${nOffers} ${nOffers === 1 ? 'offer' : 'offers'} available` }), el('span', { class: 'sw-more', text: 'View →' })) : null,
        el('div', { class: 'sw-foot' }, el('span', { text: s.sample ? 'Example card for the preview' : hours ? `Open ${hours}` : open ? 'Taking orders now' : 'Hours on the menu' }), s.sample ? null : pinLink(s, 'Location')),
        s.sample ? el('span', { class: 'rc-order soon', text: 'Coming soon' }) : el('a', { class: 'rc-order', href, tabindex: '-1' }, 'Order now', el('span', { 'aria-hidden': 'true', text: ' →' }))));
  }

  // Every stall photo the vendor uploaded, swipeable; a tap on a photo opens the menu.
  function photoCarousel(photos, s) {
    const name = titleCase(s.name);
    const track = el('div', { class: 'sm-track' }, ...photos.map((u, i) =>
      el('a', { class: 'sm-slide', href: stallUrl(s), tabindex: '-1', 'aria-label': `${name} menu` },
        el('img', { class: 'stall-photo', src: u, alt: `${name} stall photo ${i + 1} of ${photos.length}`, loading: 'lazy', decoding: 'async' }))));
    const dots = el('div', { class: 'sm-dots', 'aria-hidden': 'true' }, ...photos.map((_, i) => el('span', { class: i ? '' : 'on' })));
    const at = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    const goTo = (i) => track.scrollTo({ left: Math.max(0, Math.min(photos.length - 1, i)) * track.clientWidth, behavior: 'smooth' });
    track.addEventListener('scroll', () => [...dots.children].forEach((d, i) => d.classList.toggle('on', i === at())), { passive: true });
    return el('div', { class: 'sm-wrap' }, track, dots,
      el('button', { type: 'button', class: 'sm-nav prev', 'aria-label': `Previous photo of ${name}`, text: '‹', onclick: () => goTo(at() - 1) }),
      el('button', { type: 'button', class: 'sm-nav next', 'aria-label': `Next photo of ${name}`, text: '›', onclick: () => goTo(at() + 1) }));
  }

  function joinCard() {
    return el(
      'article',
      { class: 'stall join' },
      el('h3', { text: 'Your stall could be here' }),
      el('p', { text: 'Join Qlockit and let customers order ahead from you. Free to sign up.' }),
      el('div', { class: 'btn-row' }, el('a', { class: 'btn btn-primary', href: SITE + '/auth/register?vendor=true' }, 'List your business')),
      el('a', { href: SITE + '/refer-restaurant', text: 'Or refer a stall and earn up to ₹2,000 →' })
    );
  }

  function renderDishes(stalls) {
    if (!dishesWrap || !dishRow) return;
    const dishes = [];
    for (const s of stalls) {
      const stallHit = state.q && [s.name, s.address].join(' ').toLowerCase().includes(state.q);
      for (const m of s.menu) {
        if (isAddOn(m.category)) continue;
        if (state.cat && m.category !== state.cat) continue;
        if (state.q && !stallHit && !`${m.name} ${m.category}`.toLowerCase().includes(state.q)) continue;
        dishes.push({ ...m, stall: s });
      }
    }
    // Dishes with photos first, then a varied mix across categories.
    dishes.sort((a, b) => Boolean(b.imageUrl) - Boolean(a.imageUrl));
    const picked = [];
    const perCat = new Map();
    for (const d of dishes) {
      const n = perCat.get(d.category) || 0;
      if (!state.cat && n >= 2) continue;
      perCat.set(d.category, n + 1);
      picked.push(d);
      if (picked.length >= MAX_DISHES) break;
    }
    dishesWrap.hidden = picked.length === 0;
    document.getElementById('dishes-title').textContent = state.cat ? titleCase(state.cat) : state.q ? 'Matching dishes' : 'Popular at our stalls';
    document.getElementById('dishes-count').textContent = picked.length ? `Tap a dish to order` : '';
    dishRow.replaceChildren(
      ...picked.map((d) =>
        el(
          'a',
          { class: 'dish', href: stallUrl(d.stall) },
          el('div', { class: 'dish-img' }, safeUrl(d.imageUrl) ? el('img', { src: d.imageUrl, alt: '', loading: 'lazy', decoding: 'async' }) : null),
          el(
            'div',
            { class: 'dish-body' },
            el('b', { text: titleCase(d.name) }),
            state.stalls.length > 1 ? el('small', { text: titleCase(d.stall.name) }) : null,
            el(
              'div',
              { class: 'dish-meta' },
              el('span', { class: 'dish-price' }, d.originalPrice && d.originalPrice > d.price ? el('s', { text: rupees(d.originalPrice) }) : null, rupees(d.price)),
              d.prepTime ? el('small', { title: 'Preparation time', text: `${d.prepTime} min` }) : null
            ),
            d.originalPrice && d.originalPrice > d.price ? el('span', { class: 'off-pill', text: `${Math.round((1 - d.price / d.originalPrice) * 100)}% Off` }) : null,
            DEMO ? dishAddCtl(d) : el('span', { class: 'dish-add', text: 'Add' })
          )
        )
      )
    );
  }
}

// Homepage intro: a short food story over full-screen dish photos ("Rushing?" ... "Order ahead.").
// Each line appears letter by letter, every letter clearing from a soft blur. "Skip intro" jumps to the end.
// Wanted dish per scene, best match first: street vada pav, cheesy pizza, momos, pav bhaji, then a pizza for the final screen.
const STORY_DISHES = [[/viral crispy cheese vada pav/i, /cheese vada pav/i, /vada pav/i, /burger|sandwich/i], [/peppy paneer/i, /pizza/i], [/chicken cheese momo/i, /cheese momo/i, /momo/i], [/cheese pav bhaji/i, /pav bhaji/i, /biryani|rice/i], [/veg pizza/i, /pizza/i]];
let storyStart = null;
function storyPhotos(dishes) {
  const bgs = [...document.querySelectorAll('.q-story .st-bgs i')];
  if (!bgs.length) return;
  const used = new Set();
  const pool = dishes.filter((d) => safeUrl(d.imageUrl));
  bgs.forEach((b, i) => {
    const free = pool.filter((x) => !used.has(x.imageUrl));
    const d = STORY_DISHES[i].map((re) => free.find((x) => re.test(x.name || ''))).find(Boolean) || free[0];
    if (!d) return;
    used.add(d.imageUrl);
    b.style.backgroundImage = `url("${safeUrl(d.imageUrl).replace(/"/g, '%22')}")`;
  });
  if (storyStart) storyStart();
}
function setupStory() {
  const st = document.querySelector('.q-story');
  if (!st) return;
  const lines = [...st.querySelectorAll('.st-line')];
  const bgs = [...st.querySelectorAll('.st-bgs i')];
  const dots = [...st.querySelectorAll('.st-dots i')];
  const fin = st.querySelector('.st-final');
  const timers = [];
  let done = false;
  let started = false;
  const soft = (root) => {
    let n = 0;
    root.querySelectorAll('.st-big, .st-small, .st-h1').forEach((t) => {
      const nodes = [...t.childNodes];
      t.textContent = '';
      nodes.forEach((node) => {
        if (node.nodeType !== 3) { node.classList.add('stl'); node.style.setProperty('--i', n++); t.append(node); return; }
        node.textContent.split(/(\s+)/).forEach((w) => {
          if (!w) return;
          if (/^\s+$/.test(w)) { t.append(' '); return; }
          const word = el('span', { class: 'stw' });
          [...w].forEach((c) => { const l = el('span', { class: 'stl', text: c }); l.style.setProperty('--i', n++); word.append(l); });
          t.append(word);
        });
      });
    });
  };
  lines.forEach(soft);
  soft(fin);
  const scene = (i) => {
    bgs.forEach((b, j) => b.classList.toggle('on', j === i));
    dots.forEach((d, j) => d.classList.toggle('on', j === i));
  };
  const finale = () => {
    if (done) return;
    done = true;
    timers.forEach(clearTimeout);
    lines.forEach((l) => { l.classList.remove('in'); l.classList.add('out'); });
    scene(bgs.length - 1);
    st.classList.add('final');
    fin.classList.add('in');
  };
  st.querySelector('.st-skip')?.addEventListener('click', finale);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { finale(); return; }
  const T = 2900;
  storyStart = () => {
    if (started || done) return;
    started = true;
    lines.forEach((l, i) => {
      timers.push(setTimeout(() => { scene(i); l.classList.add('in'); }, 200 + i * T));
      timers.push(setTimeout(() => { l.classList.remove('in'); l.classList.add('out'); }, 200 + i * T + T - 650));
    });
    timers.push(setTimeout(finale, 200 + lines.length * T));
  };
  // Start when the dish photos arrive, or after a moment without them.
  setTimeout(() => storyStart && storyStart(), 1500);
}

/* Colour palette for this preview */
(function(){function go(){document.body.setAttribute('data-pal','fastfood')}document.body?go():document.addEventListener('DOMContentLoaded',go)})();

/* Headings: colour the last words of section titles (used by the Spice palette) */
(function(){
  function go(){[].forEach.call(document.querySelectorAll('main section h2'),function(h){
    if(h.querySelector('.h2-accent,.hl')||h.closest('.q-vid'))return;
    var t=h.textContent.trim(),w=t.split(' ');if(w.length<3)return;
    var n=w.length>4?3:2,a=w.slice(0,w.length-n).join(' '),b=w.slice(-n).join(' ');
    h.textContent=a+' ';var s=document.createElement('span');s.className='hl';s.textContent=b;h.appendChild(s)})}
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go();
})();


// Preview: "Add" on a dish card puts it in the cart right here, then offers the cart or the rest of the menu.
function dishCart() { return demoStore.get('qlk-cart') || { stallId: null, items: {} }; }
function dishAddCtl(d) {
  const box = el('div', { class: 'dish-ctl' });
  const draw = () => {
    const c = dishCart();
    const n = c.stallId === d.stall.id ? c.items[d.id] || 0 : 0;
    if (!n) {
      box.replaceChildren(el('button', { class: 'dish-add', type: 'button', text: 'Add', onclick: (e) => change(e, 1) }));
    } else {
      box.replaceChildren(el('div', { class: 'dish-step' },
        el('button', { type: 'button', 'aria-label': 'Remove one', text: '−', onclick: (e) => change(e, -1) }),
        el('b', { text: String(n) }),
        el('button', { type: 'button', 'aria-label': 'Add one more', text: '+', onclick: (e) => change(e, 1) })));
    }
  };
  const change = (e, delta) => {
    e.preventDefault(); e.stopPropagation();
    let c = dishCart();
    const count = Object.values(c.items).reduce((t, q) => t + q, 0);
    if (delta > 0 && c.stallId && c.stallId !== d.stall.id && count) {
      if (!confirm('Your cart has items from another restaurant. Start a new cart with ' + titleCase(d.stall.name) + '?')) return;
      c = { stallId: null, items: {} };
    }
    c.stallId = d.stall.id;
    const n = (c.items[d.id] || 0) + delta;
    if (n > 0) c.items[d.id] = n; else delete c.items[d.id];
    demoStore.set('qlk-cart', c);
    draw();
    document.querySelectorAll('.dish-ctl').forEach((x) => x !== box && x._draw && x._draw());
    dishBar(d, c);
  };
  box._draw = draw;
  draw();
  return box;
}
function dishBar(d, c) {
  document.getElementById('dish-bar')?.remove();
  const count = Object.values(c.items).reduce((t, q) => t + q, 0);
  if (!count) return;
  const total = Object.entries(c.items).reduce((t, [k, q]) => t + Number(d.stall.menu.find((m) => m.id === k)?.price || 0) * q, 0);
  const bar = el('div', { class: 'dish-bar', id: 'dish-bar', role: 'status' },
    el('div', { class: 'db-txt' }, el('b', { text: `${count} item${count > 1 ? 's' : ''} · ${rupees(total)}` }),
      el('a', { href: stallUrl(d.stall), text: `See more from ${titleCase(d.stall.name)} →` })),
    el('a', { class: 'db-cart', href: `${ROOT}demo/cart.html`, text: 'View cart' }));
  document.body.append(bar);
}
