/* Qlockit ordering preview (demo/ pages).
   A clickable preview of ordering ahead: restaurant menu, checkout (order type, arrival
   time, instructions, restaurant coupon, Qlockit Cash), the order summary and payment,
   and live order tracking. Nothing is sent anywhere: accounts, cart and orders live in
   this browser only (demoStore in main.js). Uses helpers from main.js.

   Money rules (same as qlockit.in):
   - a restaurant coupon is applied first, then Qlockit Cash, then the rest is paid online;
   - online payments include the payment gateway charge (2% + 18% GST), folded into the
     amount payable, so "Total payable now" always equals what is sent to Razorpay. */

document.addEventListener('DOMContentLoaded', () => {
  const page = location.pathname.split('/').pop();
  const run = {
    'stall.html': demoStall, 'cart.html': demoCart, 'login.html': demoLogin, 'order.html': demoOrder, 'orders.html': demoOrders,
    'cash.html': demoCashPage, 'coupons.html': demoCouponsPage, 'vendor-login.html': demoVendorLogin,
    'vendor-register.html': demoVendorRegister, 'admin.html': demoAdmin,
  }[page];
  if (run) run();
});

const GATEWAY_RATE = 0.02 * 1.18; // Razorpay 2% + 18% GST on it
const ACCEPT_MINUTES = 5; // preview: how long the restaurant has to accept
const r2 = (n) => Math.round(n * 100) / 100;
const cartGet = () => demoStore.get('qlk-cart') || { stallId: null, items: {} };
const cartSet = (c) => demoStore.set('qlk-cart', c);
const ordersGet = () => demoStore.get('qlk-orders') || [];
const ordersSet = (o) => demoStore.set('qlk-orders', o);
const cartCount = (c) => Object.values(c.items).reduce((t, q) => t + q, 0);
const money = (n) => rupees(r2(n));
const money2 = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const userGet = () => demoStore.get('qlk-user');
const phoneText = (u) => (u.phone ? u.phone : u.last4 ? `••••••${u.last4}` : '');
const timeText = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
function dayText(t) {
  const d = new Date(t), today = new Date();
  const k = (x) => x.toDateString();
  if (k(d) === k(today)) return 'Today';
  if (k(d) === k(new Date(today.getTime() + 864e5))) return 'Tomorrow';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}
const whenText = (t) => `${dayText(t)}, ${timeText(t)}`;

// Go to another preview page. Uses a link click (the way every other link here works),
// and shows a Continue button in case the viewer does not follow it.
function go(p, fallback) {
  const href = new URL(p, location.href).href;
  const a = el('a', { href, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  if (fallback) setTimeout(() => { fallback.href = href; fallback.hidden = false; }, 1200);
}

// A small in-page question (the viewer blocks the browser's confirm()).
function ask(text, yes, no = 'Cancel') {
  return new Promise((done) => {
    const close = (v) => { box.remove(); done(v); };
    const box = el('div', { class: 'cash-pop', role: 'dialog', 'aria-modal': 'true' },
      el('div', { class: 'cash-pop-card ask-card' },
        el('b', { text }),
        el('div', { class: 'pc-actions' },
          el('button', { type: 'button', class: 'btn btn-outline', text: no, onclick: () => close(false) }),
          el('button', { type: 'button', class: 'btn btn-ink', text: yes, onclick: () => close(true) }))));
    box.addEventListener('click', (e) => { if (e.target === box) close(false); });
    document.body.append(box);
    box.querySelector('.btn-ink').focus();
  });
}

function toast(text) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = text;
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
}

async function stallsOnce() {
  const d = await loadStalls();
  return d.stalls;
}

// Minutes since midnight from "16:00".
const hm = (s, d) => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : d; };
const hmText = (s) => { const n = hm(s, null); if (n === null) return ''; const d = new Date(); d.setHours(Math.floor(n / 60), n % 60, 0, 0); return timeText(d); };
function openNow(s) {
  if (!s.openingTime || !s.closingTime) return s.openStatus === 'open';
  const now = new Date(), n = now.getHours() * 60 + now.getMinutes();
  const o = hm(s.openingTime, 540), c = hm(s.closingTime, 1380);
  return c > o ? n >= o && n < c : n >= o || n < c;
}
const prepOf = (s, items) => s.prepMinutes || Math.max(15, ...items.map((m) => m.prepTime || 0));

/* ---------- Restaurant menu ---------- */
async function demoStall() {
  const id = decodeURIComponent(location.hash.slice(1));
  const stalls = await stallsOnce();
  const s = stalls.find((x) => x.id === id) || stalls[0];
  if (!s) return;
  if (location.hash.slice(1) !== s.id) history.replaceState(null, '', `#${s.id}`);
  const name = titleCase(s.name);
  document.title = `${name}: order ahead | Qlockit preview`;
  document.getElementById('sh-crumb').textContent = name;
  document.getElementById('sh-name').textContent = name;
  const a = splitAddress(s.address, s.city);
  document.getElementById('sh-addr').textContent = [a.place, a.area, a.city].filter(Boolean).join(', ');
  const open = openNow(s);
  const st = document.getElementById('sh-status');
  st.textContent = open ? `Open · closes ${hmText(s.closingTime)}` : s.openingTime ? `Closed · opens ${hmText(s.openingTime)}` : 'Closed now';
  st.classList.toggle('open', open);
  const logo = safeUrl(s.logo) || safeUrl(s.image);
  if (logo) Object.assign(document.getElementById('sh-logo'), { src: logo, hidden: false });
  else document.getElementById('sh-logo-box').textContent = catEmoji(s.categories[0] || '');
  const types = [s.offersTakeaway && 'Takeaway', s.offersDineIn && 'Dine-in'].filter(Boolean).join(' · ');
  document.getElementById('sh-facts').replaceChildren(
    ...[`⏱ ~${prepOf(s, s.menu)} min prep`, types, s.openingTime && `${hmText(s.openingTime)} – ${hmText(s.closingTime)}`, `${s.menu.length} items`].filter(Boolean).map((t) => el('span', { text: t }))
  );

  // Offers: this restaurant's coupons.
  const offers = demoCoupons.forStall(stalls, s.id).filter((c) => !demoCoupons.used(c.id));
  document.getElementById('sh-offers').hidden = !offers.length;
  document.getElementById('sh-offer-row').replaceChildren(
    ...offers.map((c) => el('div', { class: 'offer-chip' }, el('span', { class: 'oc-ic', text: '🏷️' }), el('span', {}, el('b', { text: demoCoupons.label(c) }), el('small', { text: `Use code ${c.code}${c.sample ? ' · sample offer (preview)' : ''}` }))))
  );

  // Location
  const where = s.latitude != null && s.longitude != null ? `${s.latitude},${s.longitude}` : s.address;
  document.getElementById('map-addr').textContent = s.address.replace(/_/g, ' ');
  const dir = safeUrl(s.directionsUrl) || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(where)}`;
  document.getElementById('map-go').href = dir;
  mapInto(document.getElementById('map-box'), where, [a.place, a.area].filter(Boolean).join(', '), safeUrl(s.locationUrl) || dir);

  const cats = [...new Set(s.menu.map((m) => m.category).filter(Boolean))];
  let cat = '';
  let q = '';
  const catsEl = document.getElementById('menu-cats');
  const drawCats = () =>
    catsEl.replaceChildren(
      ...['', ...cats].map((c) =>
        el('button', { type: 'button', class: `chip${c === cat ? ' active' : ''}`, role: 'tab', 'aria-selected': String(c === cat), onclick: () => { cat = c; drawCats(); drawMenu(); } }, c ? titleCase(c) : 'All')
      )
    );
  document.getElementById('menu-q').addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); drawMenu(); });

  const list = document.getElementById('menu-list');
  const drawMenu = () => {
    const cart = cartGet();
    const shown = s.menu.filter((m) => (!cat || m.category === cat) && (!q || m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q)));
    const groups = cat ? [cat] : cats.length ? cats : [''];
    const out = [];
    for (const g of groups) {
      const items = shown.filter((m) => !g || m.category === g);
      if (!items.length) continue;
      out.push(el('h2', { class: 'mi-cat' }, titleCase(g || 'Menu'), el('small', { text: ` (${items.length})` })));
      out.push(...items.map((m) => itemRow(m, cart.stallId === s.id ? cart.items[m.id] || 0 : 0)));
    }
    list.replaceChildren(...(out.length ? out : [el('p', { class: 'muted', text: 'No dishes match your search.' })]));
    drawBar();
  };

  const control = (m, qty) =>
    qty
      ? el('div', { class: 'stepper' },
          el('button', { type: 'button', 'aria-label': `One less ${titleCase(m.name)}`, text: '−', onclick: () => change(m, -1) }),
          el('b', { text: String(qty) }),
          el('button', { type: 'button', 'aria-label': `One more ${titleCase(m.name)}`, text: '+', onclick: () => change(m, 1) }))
      : el('button', { type: 'button', class: 'dc-add', text: 'ADD', 'aria-label': `Add ${titleCase(m.name)}`, onclick: () => change(m, 1) });
  const itemRow = (m, qty) =>
    el('article', { class: 'mi' },
      el('div', { class: 'mi-txt' },
        el('b', { class: 'mi-name', text: titleCase(m.name) }),
        el('span', { class: 'mi-price' }, rupees(m.price), m.originalPrice && m.originalPrice > m.price ? el('s', { text: rupees(m.originalPrice) }) : null),
        m.description ? el('p', { class: 'mi-desc', text: m.description }) : null,
        m.prepTime ? el('small', { class: 'mi-meta', text: `⏱ ${m.prepTime} min` }) : null),
      el('div', { class: `mi-side${safeUrl(m.imageUrl) ? '' : ' no-img'}` },
        safeUrl(m.imageUrl) ? el('img', { src: m.imageUrl, alt: '', loading: 'lazy', decoding: 'async' }) : null,
        control(m, qty)));

  const change = async (m, d) => {
    let cart = cartGet();
    if (cart.stallId && cart.stallId !== s.id && cartCount(cart) && d > 0) {
      if (!(await ask('Your cart has items from another restaurant. Start a new cart with this one?', 'Start new cart'))) return;
      cart = { stallId: s.id, items: {} };
    }
    cart.stallId = s.id;
    const n = (cart.items[m.id] || 0) + d;
    if (n > 0) cart.items[m.id] = n;
    else delete cart.items[m.id];
    cartSet(cart);
    drawMenu();
  };

  const drawBar = () => {
    const cart = cartGet();
    const bar = document.getElementById('cart-bar');
    const n = cart.stallId === s.id ? cartCount(cart) : 0;
    bar.hidden = !n;
    if (!n) return;
    const sub = Object.entries(cart.items).reduce((t, [k, qn]) => t + Number(s.menu.find((m) => m.id === k)?.price || 0) * qn, 0);
    document.getElementById('cb-count').textContent = `${n} item${n > 1 ? 's' : ''} added`;
    document.getElementById('cb-total').textContent = money(sub);
    document.querySelector('.cart-fab')?.remove();
  };

  const hdr = document.querySelector('.site-header');
  const fitBar = () => document.documentElement.style.setProperty('--hdr', `${hdr ? hdr.getBoundingClientRect().height : 72}px`);
  fitBar();
  addEventListener('resize', fitBar);
  drawCats();
  drawMenu();
}

// Map preview: Google Maps where the page may embed it; otherwise a drawn map with a pin.
function mapInto(box, where, label, link) {
  const drawn = () =>
    box.replaceChildren(
      el('a', { class: 'map-art', href: link, target: '_blank', rel: 'noopener', 'aria-label': `Open ${label || 'the restaurant'} in Google Maps` },
        el('span', { class: 'map-pin', 'aria-hidden': 'true', text: '📍' }),
        el('span', { class: 'map-tag' }, el('b', { text: label || 'Restaurant' }), el('small', { text: 'Tap to open in Google Maps' }))));
  const frame = el('iframe', { title: 'Restaurant location on Google Maps', loading: 'lazy', referrerpolicy: 'no-referrer-when-downgrade', src: `https://www.google.com/maps?q=${encodeURIComponent(where)}&z=16&output=embed` });
  const blocked = (e) => { if (/google\.com/.test(e.blockedURI || '')) { removeEventListener('securitypolicyviolation', blocked); drawn(); } };
  // The shareable preview cannot embed other sites: show the drawn map there.
  if (DEMO && window.top !== window) return drawn();
  addEventListener('securitypolicyviolation', blocked);
  box.replaceChildren(frame);
}

/* ---------- Checkout: order details, then order summary and payment ---------- */
async function demoCart() {
  const stalls = await stallsOnce();
  const cart = cartGet();
  const s = stalls.find((x) => x.id === cart.stallId);
  if (!s || !cartCount(cart)) {
    document.querySelector('.co-wrap').replaceChildren(
      el('div', { class: 'cl-card empty-tray' }, el('span', { text: '🛒' }), el('h1', { class: 'cl-h1', text: 'Your cart is empty' }), el('p', { class: 'cl-sub', text: 'Add something from a restaurant menu to place an order.' }), el('a', { class: 'btn btn-ink', href: '../index.html#stalls', text: 'Browse restaurants' }))
    );
    return;
  }
  const user = userGet();
  const name = titleCase(s.name);
  document.getElementById('cart-back').href = stallUrl(s);
  document.getElementById('cart-stall-name').textContent = name;
  const ad = splitAddress(s.address, s.city);
  document.getElementById('cart-stall').textContent = [ad.place, ad.area, ad.city].filter(Boolean).join(', ');
  const err = document.getElementById('c-err');

  // Order type
  const types = [s.offersTakeaway && ['takeaway', 'Takeaway'], s.offersDineIn && ['dine_in', 'Dine-in']].filter(Boolean);
  if (!types.length) types.push(['takeaway', 'Takeaway']);
  let otype = types[0][0];
  const drawTypes = () =>
    document.getElementById('otype').replaceChildren(
      ...types.map(([k, l]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === otype), class: k === otype ? 'on' : '', onclick: () => { otype = k; drawTypes(); } }, k === 'takeaway' ? `🥡 ${l}` : `🍽️ ${l}`))
    );
  drawTypes();

  // Arrival time: the next 7 days, every 15 minutes within opening hours, from prep time on.
  const prep = () => prepOf(s, s.menu.filter((m) => cartGet().items[m.id]));
  document.getElementById('prep-label').textContent = `~${prep()} min`;
  const open = hm(s.openingTime, 540);
  let close = hm(s.closingTime, 1380);
  if (close <= open) close = 1440 - 15;
  const slotsFor = (day) => {
    const out = [];
    const earliest = Date.now() + Math.max(5, prep()) * 60000;
    for (let m = Math.ceil(open / 15) * 15; m <= close; m += 15) {
      const t = new Date(day); t.setHours(Math.floor(m / 60), m % 60, 0, 0);
      if (t.getTime() >= earliest) out.push(t.getTime());
    }
    return out;
  };
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d.getTime(); });
  let day = days.find((d) => slotsFor(d).length) ?? days[0];
  let slot = slotsFor(day)[0] ?? null;
  const drawSlots = () => {
    document.getElementById('days').replaceChildren(
      ...days.map((d, i) => {
        const none = !slotsFor(d).length;
        return el('button', { type: 'button', role: 'radio', 'aria-checked': String(d === day), class: `day${d === day ? ' on' : ''}${none ? ' off' : ''}`, onclick: () => { day = d; slot = slotsFor(d)[0] ?? null; drawSlots(); } },
          i === 0 ? (none ? 'Today (Closed)' : 'Today') : i === 1 ? 'Tomorrow' : new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }));
      })
    );
    const list = slotsFor(day);
    document.getElementById('slots').replaceChildren(
      ...(list.length
        ? list.map((t) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(t === slot), class: `slot${t === slot ? ' on' : ''}`, onclick: () => { slot = t; drawSlots(); } }, timeText(t)))
        : [el('p', { class: 'closed-note', text: `⚠️ The restaurant is closed for orders on this day. Opening hours are ${hmText(s.openingTime) || '9:00 am'} – ${hmText(s.closingTime) || '11:00 pm'}. Please pick another day.` })])
    );
    document.getElementById('arr-label').textContent = slot ? whenText(slot) : 'Not chosen yet';
  };
  drawSlots();

  // Special instructions
  const note = document.getElementById('c-note');
  const draft = demoStore.get('qlk-note');
  if (draft && draft.stallId === s.id) note.value = draft.text;
  const noteN = () => { document.getElementById('c-note-n').textContent = `${note.value.length}/300`; demoStore.set('qlk-note', { stallId: s.id, text: note.value }); };
  note.addEventListener('input', noteN);
  noteN();

  // Coupon (from this restaurant)
  let coupon = null;
  const code = document.getElementById('cp-code');
  const applyBtn = document.getElementById('cp-apply');
  const cpErr = document.getElementById('cp-err');
  code.addEventListener('input', () => { code.value = code.value.toUpperCase().replace(/\s/g, ''); applyBtn.disabled = !code.value; cpErr.textContent = ''; });
  const tryCoupon = (txt) => {
    const c = demoCoupons.forStall(stalls, s.id).find((x) => x.code === txt.trim().toUpperCase());
    const { sub } = calc();
    if (!c) return (cpErr.textContent = 'This coupon does not exist for this restaurant.');
    if (demoCoupons.used(c.id)) return (cpErr.textContent = 'You have already used this coupon.');
    if (sub < c.minOrder) return (cpErr.textContent = `Add ${money(c.minOrder - sub)} more to use ${c.code}.`);
    coupon = c;
    cpErr.textContent = '';
    code.value = '';
    applyBtn.disabled = true;
    draw();
  };
  applyBtn.addEventListener('click', () => tryCoupon(code.value));
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (code.value) tryCoupon(code.value); } });
  document.getElementById('cp-remove').addEventListener('click', () => { coupon = null; draw(); });

  // Qlockit Cash
  const useCash = document.getElementById('c-use-cash');
  const avail = user ? demoCash.available(s.id) : 0;
  useCash.checked = avail > 0;
  useCash.disabled = !avail;
  useCash.addEventListener('change', () => draw());

  function calc() {
    const c = cartGet();
    const rows = s.menu.filter((m) => c.items[m.id]);
    const orig = r2(rows.reduce((t, m) => t + Number(m.originalPrice > m.price ? m.originalPrice : m.price) * c.items[m.id], 0));
    const sub = r2(rows.reduce((t, m) => t + Number(m.price) * c.items[m.id], 0));
    const off = coupon ? demoCoupons.discount(coupon, sub) : 0;
    const cash = useCash.checked ? r2(Math.min(avail, sub - off)) : 0;
    const total = r2(sub - off - cash);
    const fee = total > 0 ? r2(total * GATEWAY_RATE) : 0;
    return { c, rows, orig, sub, restOff: r2(orig - sub), off, cash, total, fee, payNow: r2(total + fee) };
  }

  const wrap = document.getElementById('cart-items');
  function draw() {
    const x = calc();
    if (!x.rows.length) return location.reload();
    if (coupon && x.sub < coupon.minOrder) { cpErr.textContent = `${coupon.code} was removed: it needs an order above ${money(coupon.minOrder)}.`; coupon = null; return draw(); }
    wrap.replaceChildren(
      ...x.rows.map((m) =>
        el('div', { class: 'ci' },
          el('div', { class: 'ci-name' }, el('b', { text: titleCase(m.name) }), el('small', { text: rupees(m.price) })),
          el('div', { class: 'stepper' },
            el('button', { type: 'button', 'aria-label': 'One less', text: '−', onclick: () => step(m, -1) }),
            el('b', { text: String(x.c.items[m.id]) }),
            el('button', { type: 'button', 'aria-label': 'One more', text: '+', onclick: () => step(m, 1) })),
          el('b', { class: 'ci-sum', text: money(m.price * x.c.items[m.id]) })))
    );
    // Coupon box
    document.getElementById('cp-entry').hidden = !!coupon;
    document.getElementById('cp-applied').hidden = !coupon;
    if (coupon) {
      document.getElementById('cp-a-code').textContent = coupon.code;
      document.getElementById('cp-a-save').textContent = `${demoCoupons.label(coupon)} · You save ${money2(x.off)}`;
    }
    const offers = demoCoupons.forStall(stalls, s.id).filter((c) => !demoCoupons.used(c.id));
    document.getElementById('cp-chips').replaceChildren(
      ...(coupon ? [] : offers.slice(0, 4).map((c) =>
        el('button', { type: 'button', class: 'cp-chip', title: c.title, onclick: () => tryCoupon(c.code) },
          el('span', { class: 'cp-chip-code', text: c.code }), el('span', { text: demoCoupons.label(c) }))))
    );
    // Qlockit Cash
    const next = user && demoCash.usable(s.id).sort((a, b) => a.expiresAt - b.expiresAt)[0];
    document.getElementById('c-cash-bal').textContent = !user
      ? 'Log in to use your Qlockit Cash'
      : avail ? `${money2(avail)} available here${x.cash ? ` · ${money2(x.cash)} applied` : ''}${next ? ` · expires ${demoCash.fmtDate(next.expiresAt)}` : ''}` : 'No Qlockit Cash usable at this restaurant';
    // Bill summary: coupon and cash rows only when applied
    document.getElementById('c-sub').textContent = money2(x.sub);
    document.getElementById('c-off-row').hidden = !x.off;
    document.getElementById('c-off-label').textContent = coupon ? `Coupon (${coupon.code})` : 'Coupon';
    document.getElementById('c-off').textContent = `−${money2(x.off)}`;
    document.getElementById('c-cash-row').hidden = !x.cash;
    document.getElementById('c-cash').textContent = `−${money2(x.cash)}`;
    document.getElementById('c-total').textContent = money2(x.total);
    document.getElementById('c-next').textContent = user ? 'Continue →' : 'Log in to continue →';
    return x;
  }
  const step = (m, d) => {
    const c = cartGet();
    c.items[m.id] = (c.items[m.id] || 0) + d;
    if (c.items[m.id] <= 0) delete c.items[m.id];
    cartSet(c);
    document.getElementById('prep-label').textContent = `~${prep()} min`;
    draw();
  };
  document.getElementById('c-who').textContent = user ? `Ordering as ${user.name}${phoneText(user) ? ` · ${phoneText(user)}` : ''}` : '';
  draw();

  // Step 2: order summary and payment
  const edit = document.getElementById('co-edit');
  const pay = document.getElementById('co-pay');
  const show = (n) => {
    edit.hidden = n !== 1;
    pay.hidden = n !== 2;
    document.getElementById('st-1').classList.toggle('on', n === 1);
    document.getElementById('st-2').classList.toggle('on', n === 2);
    scrollTo({ top: 0, behavior: 'smooth' });
  };
  document.getElementById('c-next').addEventListener('click', () => {
    if (!userGet()) return go('login.html#cart');
    if (!slot) return (err.textContent = 'Please choose an arrival time.');
    err.textContent = '';
    const x = draw();
    const u = userGet();
    document.getElementById('pc-rest').textContent = name.toUpperCase();
    document.getElementById('pc-type').textContent = otype === 'dine_in' ? 'Dine-in' : 'Takeaway';
    document.getElementById('pc-arr').textContent = whenText(slot);
    document.getElementById('pc-cust').textContent = `${u.name}${phoneText(u) ? ` · ${phoneText(u)}` : ''}`;
    document.getElementById('pc-items').replaceChildren(
      ...x.rows.map((m) => el('li', {}, el('span', { text: `${x.c.items[m.id]} × ${m.name.trim().toUpperCase()}` }), el('b', { text: money2(m.price * x.c.items[m.id]) })))
    );
    const pn = document.getElementById('pc-note');
    pn.hidden = !note.value.trim();
    pn.replaceChildren(el('b', { text: 'Instructions: ' }), note.value.trim());
    const row = (l, v, cls = '') => el('div', { class: cls }, el('dt', { text: l }), el('dd', { text: v }));
    document.getElementById('pc-bill').replaceChildren(
      row('Original item total', money2(x.orig)),
      x.restOff ? row('Restaurant discounts', `−${money2(x.restOff)}`, 'save') : '',
      row('Food Order Subtotal', money2(x.sub)),
      x.off ? row(`Coupon (${coupon.code})`, `−${money2(x.off)}`, 'save') : '',
      x.cash ? row('Qlockit Cash', `−${money2(x.cash)}`, 'save') : '',
      row('Total', money2(x.total), 'tot')
    );
    document.getElementById('pc-pay').textContent = money2(x.payNow);
    document.getElementById('pc-fine').textContent = x.fee ? 'Includes online payment charges.' : x.cash ? 'Fully covered by Qlockit Cash. Nothing to pay online.' : '';
    document.querySelector('.pc-methods').hidden = !x.payNow;
    document.getElementById('pc-go').textContent = x.payNow > 0 ? `Pay ${money2(x.payNow)} now` : `Confirm Order (${money2(x.cash)} Qlockit Cash)`;
    show(2);
  });
  document.getElementById('pc-back').addEventListener('click', () => show(1));

  document.getElementById('pc-go').addEventListener('click', () => {
    const pErr = document.getElementById('pc-err');
    if (!document.getElementById('pc-agree').checked) return (pErr.textContent = 'Please accept the refund & cancellation policy to proceed.');
    pErr.textContent = '';
    const x = calc();
    const u = userGet();
    const id = Date.now().toString(36);
    const ref = 'QLK' + Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
    const payingT = document.getElementById('paying-t');
    payingT.textContent = x.payNow > 0 ? `Opening Razorpay for ${money2(x.payNow)}…` : 'Placing your order…';
    document.getElementById('paying').hidden = false;
    setTimeout(() => (payingT.textContent = x.payNow > 0 ? 'Confirming your payment…' : 'Confirming with the restaurant…'), 900);
    setTimeout(() => {
      // Spent only once the (preview) payment goes through.
      const spent = x.cash ? demoCash.spend(x.cash, `Used on order ${ref}`, s.id, name) : { used: 0, parts: [] };
      if (coupon) demoCoupons.use(coupon, id);
      const now = Date.now();
      const order = {
        id, ref, stallId: s.id, stallName: name, directionsUrl: safeUrl(s.directionsUrl) || '',
        otype, arrivalAt: slot, prep: prep(),
        items: x.rows.map((m) => ({ name: titleCase(m.name), qty: x.c.items[m.id], price: m.price })),
        orig: x.orig, restOff: x.restOff, sub: x.sub, off: x.off, coupon: coupon ? coupon.code : null, cash: spent.used, cashParts: spent.parts,
        total: x.total, fee: x.fee, paid: x.payNow, payBy: x.payNow > 0 ? 'UPI / card via Razorpay' : 'Qlockit Cash',
        note: note.value.trim(), customer: { name: u.name, phone: phoneText(u) },
        placedAt: now, acceptBy: now + ACCEPT_MINUTES * 60000, status: 'pending', at: { pending: now },
      };
      ordersSet([order, ...ordersGet()]);
      demoStore.del('qlk-cart');
      demoStore.del('qlk-note');
      go(`order.html#${order.id}`);
    }, 1900);
  });
}

/* ---------- Log in / create account: mobile number and password ----------
   Accounts are kept in this browser only: the password is stored only as a SHA-256 hash.
   New accounts get the welcome Qlockit Cash: "Register Now & Get Up to ₹50 in Qlockit Cash!" */
async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function demoLogin() {
  const form = document.getElementById('login-form');
  const cont = document.getElementById('a-cont');
  const back = location.hash === '#cart' ? 'cart.html' : 'orders.html';
  let creating = location.hash === '#create';
  const tabs = [...document.querySelectorAll('.auth-tabs button')];
  const nameIn = document.getElementById('a-name');
  const phone = document.getElementById('a-phone');
  const pass = document.getElementById('a-pass');
  const pass2 = document.getElementById('a-pass2');
  const err = document.getElementById('a-err');
  const draw = () => {
    tabs.forEach((t) => { const on = (t.dataset.mode === 'create') === creating; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); });
    document.getElementById('a-title').textContent = creating ? 'Create your account' : 'Welcome back';
    document.getElementById('a-name-row').hidden = !creating;
    document.getElementById('a-pass2-row').hidden = !creating;
    document.getElementById('a-forgot').hidden = creating;
    document.getElementById('a-forgot-msg').hidden = true;
    document.getElementById('a-go').textContent = creating ? 'Create account' : 'Log in';
    pass.autocomplete = creating ? 'new-password' : 'current-password';
    pass.placeholder = creating ? 'At least 6 characters' : 'Password';
    err.replaceChildren();
  };
  tabs.forEach((t) => t.addEventListener('click', () => { creating = t.dataset.mode === 'create'; draw(); }));
  document.getElementById('a-forgot').addEventListener('click', () => (document.getElementById('a-forgot-msg').hidden = false));
  document.getElementById('a-eye').addEventListener('click', (e) => {
    pass.type = pass.type === 'password' ? 'text' : 'password';
    e.currentTarget.setAttribute('aria-label', pass.type === 'password' ? 'Show password' : 'Hide password');
  });
  phone.addEventListener('input', () => (phone.value = phone.value.replace(/\D/g, '').slice(0, 10)));
  draw();
  const signIn = (user, isNew) => {
    demoStore.set('qlk-user', user);
    if (isNew) demoCash.welcome();
    document.getElementById('a-go').textContent = isNew ? 'Account created ✓' : 'Logged in ✓';
    go(back, cont);
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = phone.value;
    if (creating && nameIn.value.trim().length < 2) return (err.textContent = 'Please enter your name.');
    if (!/^[6-9]\d{9}$/.test(n)) return (err.textContent = 'Please enter a valid 10-digit mobile number.');
    if (pass.value.length < 6) return (err.textContent = creating ? 'Password: at least 6 characters.' : 'Please enter your password.');
    if (creating && pass.value !== pass2.value) return (err.textContent = 'Passwords do not match.');
    const accounts = demoStore.get('qlk-accounts-v2') || {};
    const key = await sha256(`qlk:${n}`);
    const hash = await sha256(`${n}:${pass.value}`);
    if (creating) {
      if (accounts[key]) {
        err.replaceChildren('This number already has an account. ', el('button', { type: 'button', class: 'link-btn', text: 'Log in instead', onclick: () => { creating = false; draw(); } }));
        return;
      }
      accounts[key] = { name: nameIn.value.trim().split(/\s+/)[0], hash };
      demoStore.set('qlk-accounts-v2', accounts);
      return signIn({ name: accounts[key].name, phone: n }, true);
    }
    if (!accounts[key]) {
      err.replaceChildren('No account with this number. ', el('button', { type: 'button', class: 'link-btn', text: 'Create account', onclick: () => { creating = true; draw(); } }));
      return;
    }
    if (accounts[key].hash !== hash) return (err.textContent = 'Wrong password. Try again or tap "Forgot password?".');
    signIn({ name: accounts[key].name, phone: n }, false);
  });
}

/* ---------- Order tracking ---------- */
const STEPS = [
  { status: 'pending', label: 'Payment confirmed' },
  { status: 'accepted', label: 'Accepted' },
  { status: 'preparing', label: 'Preparing' },
  { status: 'ready', label: 'Ready' },
  { status: 'completed', label: 'Completed' },
];
const STATUS_TEXT = { pending: 'Awaiting acceptance', accepted: 'Accepted', preparing: 'Preparing', ready: 'Ready', completed: 'Completed', cancelled: 'Cancelled' };
function demoOrder() {
  const id = location.hash.slice(1);
  let order = ordersGet().find((o) => o.id === id);
  if (!order) return go('orders.html');
  if (!order.at) return go('orders.html'); // an order from an older preview version
  const save = () => ordersSet(ordersGet().map((o) => (o.id === order.id ? order : o)));
  const $ = (k) => document.getElementById(k);
  const row = (l, v, cls = '') => el('div', { class: cls }, el('dt', { text: l }), el('dd', { text: v }));
  $('o-rest').textContent = order.stallName;
  $('o-ref').textContent = `Order ${order.ref}`;
  $('o-ref2').textContent = order.ref;
  $('o-type').textContent = `${order.otype === 'dine_in' ? 'Dine-in' : 'Takeaway'} · arriving ${whenText(order.arrivalAt)}`;
  $('o-arr').textContent = whenText(order.arrivalAt);
  $('o-items').replaceChildren(...order.items.map((i) => el('li', {}, el('span', { text: `${i.qty} × ${i.name}` }), el('b', { text: money2(i.price * i.qty) }))));
  $('o-bill').replaceChildren(
    row('Original item total', money2(order.orig)),
    order.restOff ? row('Restaurant discounts', `−${money2(order.restOff)}`, 'save') : '',
    order.off ? row(`Coupon (${order.coupon})`, `−${money2(order.off)}`, 'save') : '',
    order.cash ? row('Qlockit Cash', `−${money2(order.cash)}`, 'save') : '',
    row('Total', money2(order.total), 'tot')
  );
  if (order.note) { $('o-note').hidden = false; $('o-note').replaceChildren(el('b', { text: 'Instructions: ' }), order.note); }
  const dir = $('o-dir');
  if (order.directionsUrl) dir.href = order.directionsUrl;
  else dir.hidden = true;

  let last = order.status;
  const draw = () => {
    const dead = order.status === 'cancelled';
    const idx = STEPS.findIndex((x) => x.status === order.status);
    // Banner for a cancelled order
    $('o-banner').hidden = !dead;
    if (dead) $('o-banner').replaceChildren(el('b', { text: 'Cancelled' }), el('span', { text: 'You cancelled this order.' }));
    $('o-tl').hidden = dead;
    $('o-tl').style.setProperty('--done', String(Math.max(0, idx) / (STEPS.length - 1)));
    $('o-tl').replaceChildren(
      ...STEPS.map((x, i) => {
        const done = idx >= i, now = idx === i;
        return el('li', { class: `${done ? 'done' : ''}${now ? ' now' : ''}` },
          el('span', { class: 'tl-dot', 'aria-hidden': 'true', text: done && !now ? '✓' : '' }),
          el('div', {},
            el('span', { class: 'tl-l' }, x.label, done && order.at[x.status] ? el('small', { text: ` · ${timeText(order.at[x.status])}` }) : null),
            now && x.status === 'pending' ? el('p', { class: 'tl-sub', text: `Waiting for the restaurant to accept (by ${timeText(order.acceptBy)})` }) : null,
            now && x.status === 'accepted' ? el('p', { class: 'tl-sub', text: 'The restaurant will start on your food in time for your arrival.' }) : null,
            now && x.status === 'preparing' ? el('p', { class: 'tl-sub', text: `Your food is being prepared. Ready by ${timeText(order.readyBy)}.` }) : null,
            now && x.status === 'ready' ? el('p', { class: 'tl-sub' }, 'Show order ID ', el('b', { text: order.ref }), ' at the counter.') : null,
            now && x.status === 'completed' ? el('p', { class: 'tl-sub', text: 'Enjoy your meal!' }) : null));
      })
    );
    $('o-ready').hidden = order.status !== 'ready';
    $('o-prep-l').textContent = order.readyBy ? 'Ready by' : 'Prep estimate';
    $('o-prep').textContent = order.readyBy ? timeText(order.readyBy) : `~${order.prep} min after acceptance`;
    // Payment
    $('o-pay').replaceChildren(
      row('Final amount', money2(order.total)),
      order.cash ? row('Qlockit Cash used', money2(order.cash)) : '',
      row(order.fee ? 'Paid online (incl. payment charges)' : 'Paid online', order.paid ? money2(order.paid) : '—'),
      row('Paid by', order.payBy)
    );
    const rf = $('o-refund');
    rf.hidden = !dead;
    if (dead) rf.replaceChildren(
      order.paid ? el('span', {}, el('b', { text: `Refund ${money2(order.paid)}` }), ' · Refund initiated to your original payment method · usually 5–7 working days. ') : '',
      order.cash ? el('span', { text: `${money2(order.cash)} Qlockit Cash is back in your account. ` }) : '',
      order.coupon ? el('span', { text: `Coupon ${order.coupon} can be used again.` }) : ''
    );
    $('o-cancel').hidden = order.status !== 'pending';
    $('o-locked').hidden = !['accepted', 'preparing', 'ready'].includes(order.status);
    $('o-dir').hidden = !order.directionsUrl || dead || order.status === 'completed';
    if (order.status !== last) {
      toast({ accepted: `✓ ${order.stallName} accepted your order`, preparing: '🍳 Your food is being prepared', ready: '🎉 Your order is ready!', completed: 'Order completed. Enjoy!', cancelled: 'Order cancelled' }[order.status] || '');
      last = order.status;
    }
  };
  // The preview moves the order along on its own: accepted, preparing, ready.
  const tick = () => {
    order = ordersGet().find((o) => o.id === id) || order;
    if (['cancelled', 'completed', 'ready'].includes(order.status)) return;
    const age = (Date.now() - order.placedAt) / 1000;
    const want = age > 30 ? 'ready' : age > 16 ? 'preparing' : age > 8 ? 'accepted' : 'pending';
    const order_ = STEPS.map((x) => x.status);
    if (order_.indexOf(want) > order_.indexOf(order.status)) {
      for (const st of order_.slice(order_.indexOf(order.status) + 1, order_.indexOf(want) + 1)) order.at[st] = order.at[st] || Date.now();
      if (!order.readyBy && order.at.accepted) order.readyBy = Math.max(order.at.accepted + order.prep * 60000, order.arrivalAt);
      order.status = want;
      save();
      draw();
    }
  };
  $('o-cancel').addEventListener('click', () => {
    $('o-confirm-t').replaceChildren('Cancel this order? ', order.paid ? el('b', { text: money2(order.paid) }) : '', order.paid ? ' will be refunded to your original payment method' : '', order.cash ? `${order.paid ? ' and ' : ''}${money2(order.cash)} Qlockit Cash comes back` : '', '.');
    $('o-confirm').hidden = false;
    $('o-cancel').hidden = true;
  });
  $('o-keep').addEventListener('click', () => { $('o-confirm').hidden = true; draw(); });
  $('o-yes').addEventListener('click', () => {
    if (order.status !== 'pending') { $('o-confirm').hidden = true; return draw(); }
    order.status = 'cancelled';
    order.at.cancelled = Date.now();
    demoCash.giveBack(order.cashParts, `Order ${order.ref} cancelled · returned`);
    if (order.coupon) demoCoupons.giveBack(order.id);
    save();
    $('o-confirm').hidden = true;
    draw();
  });
  $('o-collect').addEventListener('click', () => { order.status = 'completed'; order.at.completed = Date.now(); save(); draw(); });
  draw();
  tick();
  setInterval(tick, 1000);
}

/* ---------- Your orders (customer hub) ---------- */
async function demoOrders() {
  const user = userGet();
  const orders = ordersGet().filter((o) => o.at);
  if (user) {
    document.getElementById('hub-title').textContent = `Hi ${user.name}, your orders`;
    const out = document.getElementById('hub-logout');
    out.hidden = false;
    out.addEventListener('click', () => { demoStore.del('qlk-user'); location.reload(); });
  }
  const cash = demoCash.get();
  document.getElementById('hub-cash').textContent = money2(demoCash.available());
  document.getElementById('hub-new').hidden = !cash.notes.some((n) => !n.seen);
  const live = cash.rewards.filter((r) => r.remaining > 0).sort((a, b) => a.expiresAt - b.expiresAt)[0];
  if (live) document.getElementById('hub-exp').textContent = `${money(live.remaining)} expires ${demoCash.fmtDate(live.expiresAt)}`;
  const stalls = await stallsOnce();
  document.getElementById('hub-coupons').textContent = `${demoCoupons.all(stalls).filter((c) => c.endsAt > Date.now() && !demoCoupons.used(c.id)).length} available`;
  const box = document.getElementById('hub-orders');
  if (!orders.length) {
    box.replaceChildren(
      el('div', { class: 'cl-card empty-orders' },
        el('span', { text: '🧾' }),
        el('b', { text: 'No orders yet' }),
        el('p', { class: 'cl-sub', text: user ? 'Pick a restaurant to place your first order.' : 'Log in to see your orders. Register Now & Get Up to ₹50 in Qlockit Cash!' }),
        el('a', { class: 'btn btn-ink btn-sm', href: user ? '../index.html#stalls' : 'login.html', text: user ? 'Browse restaurants' : 'Log in or sign up' }))
    );
    return;
  }
  box.replaceChildren(
    ...orders.map((o) =>
      el('a', { class: 'cl-card order-row', href: `order.html#${o.id}` },
        el('div', {}, el('b', { text: o.stallName }), el('small', { text: `${o.ref} · ${o.items.reduce((t, i) => t + i.qty, 0)} items · ${whenText(o.placedAt)}` })),
        el('span', { class: `or-status s-${o.status}`, text: STATUS_TEXT[o.status] || o.status }),
        el('b', { text: money2(o.total) })))
  );
}

/* ---------- My Qlockit Cash ---------- */
function demoCashPage() {
  const user = userGet();
  const c = demoCash.get();
  const sum = (k) => c.rewards.reduce((t, r) => t + (r[k] || 0), 0);
  document.getElementById('cash-avail').textContent = money2(demoCash.available());
  document.getElementById('cash-total').textContent = money(sum('amount'));
  document.getElementById('cash-used').textContent = money(sum('used'));
  document.getElementById('cash-expired').textContent = money(sum('expired'));
  const live = c.rewards.filter((r) => r.remaining > 0).sort((a, b) => a.expiresAt - b.expiresAt)[0];
  document.getElementById('cash-next').replaceChildren(
    live ? `${money(live.remaining)} expires on ${demoCash.fmtDate(live.expiresAt)}` : user ? 'No Qlockit Cash right now.' : 'Register Now & Get Up to ₹50 in Qlockit Cash! ',
    !user ? el('a', { href: 'login.html#create', text: 'Create account →' }) : ''
  );
  document.getElementById('cash-rewards').replaceChildren(
    ...(c.rewards.length
      ? c.rewards.map((r) => el('li', { class: r.remaining > 0 ? '' : 'off' },
          el('span', { class: 'ch-i', text: '🎁' }),
          el('div', {},
            el('b', { text: r.reason }),
            el('small', { text: `${r.stallName ? `Usable at ${r.stallName}` : r.lockedName ? `Usable at ${r.lockedName} (first used there)` : 'Usable at all restaurants'} · ${r.remaining > 0 ? `expires ${demoCash.fmtDate(r.expiresAt)}` : r.expired ? 'expired' : 'used'}` })),
          el('b', { class: 'ch-amt', text: `${money(r.remaining)} / ${money(r.amount)}` })))
      : [el('li', { class: 'muted', text: 'No rewards yet.' })])
  );
  const icon = { credit: '🎁', debit: '🍽️', returned: '↩︎', expired: '⌛' };
  const sign = { credit: '+', returned: '+', debit: '−', expired: '' };
  document.getElementById('cash-hist').replaceChildren(
    ...(c.log.length
      ? c.log.map((h) => el('li', { class: `ch-${h.type}` }, el('span', { class: 'ch-i', text: icon[h.type] || '•' }),
          el('div', {}, el('b', { text: h.label }), el('small', { text: `${new Date(h.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}${h.expiresAt ? ` · expires ${demoCash.fmtDate(h.expiresAt)}` : ''}` })),
          el('b', { class: 'ch-amt', text: `${sign[h.type]}${money(h.amount)}` })))
      : [el('li', { class: 'muted', text: 'No Qlockit Cash yet.' })])
  );
  document.getElementById('cash-notes').replaceChildren(
    ...(c.notes.length
      ? c.notes.map((n) => el('li', {}, n.seen ? null : el('em', { class: 'new-badge', text: 'NEW' }), el('b', { text: n.title }), el('small', { text: n.body })))
      : [el('li', { class: 'muted', text: 'No notifications yet.' })])
  );
  demoCash.markSeen(); // viewing clears the NEW badge
}

/* ---------- My Coupons: restaurant offers ---------- */
async function demoCouponsPage() {
  const stalls = await stallsOnce();
  const nameOf = (id) => titleCase(stalls.find((s) => s.id === id)?.name || 'Restaurant');
  let tab = 'available';
  const tabs = document.getElementById('cp-tabs');
  const list = document.getElementById('cp-list');
  const draw = () => {
    tabs.replaceChildren(...['available', 'used'].map((t) =>
      el('button', { type: 'button', role: 'tab', class: `chip${t === tab ? ' active' : ''}`, 'aria-selected': String(t === tab), onclick: () => { tab = t; draw(); } }, t === 'available' ? 'Available' : 'Used')));
    const all = demoCoupons.all(stalls);
    const rows = tab === 'available'
      ? all.filter((c) => c.endsAt > Date.now() && !demoCoupons.used(c.id))
      : demoCoupons.uses().filter((u) => u.status === 'used').map((u) => ({ ...(all.find((c) => c.id === u.couponId) || { code: u.code, stallId: u.stallId, type: 'flat', value: 0, minOrder: 0 }), usedAt: u.at }));
    list.replaceChildren(...(rows.length
      ? rows.map((c) => {
          const s = stalls.find((x) => x.id === c.stallId);
          return el('article', { class: `coupon-card cl-card${tab !== 'available' ? ' off' : ''}` },
            el('div', { class: 'cc-left' }, el('b', { text: c.type === 'flat' ? money(c.value) : `${c.value}%` }), el('small', { text: 'OFF' })),
            el('div', { class: 'cc-body' },
              el('b', { text: c.code }),
              el('span', { text: `${nameOf(c.stallId)} · ${demoCoupons.label(c)}` }),
              el('small', { text: tab === 'used' ? `Used ${demoCash.fmtDate(c.usedAt)}` : `Valid till ${demoCash.fmtDate(c.endsAt)}${c.sample ? ' · sample offer (preview)' : ''}` })),
            tab === 'available' && s ? el('a', { class: 'btn btn-outline btn-sm', href: stallUrl(s), text: 'Order' }) : null);
        })
      : [el('p', { class: 'cl-sub', text: tab === 'available' ? 'No restaurant offers right now.' : 'No used coupons yet.' })]));
  };
  draw();
}

/* ---------- Vendor login and sign-up (copied from qlockit.in, plus FSSAI) ---------- */
async function demoVendorLogin() {
  const form = document.getElementById('vl-form');
  const dash = document.getElementById('vl-dash');
  const stalls = await stallsOnce();
  const show = (v) => {
    form.hidden = !!v;
    dash.hidden = !v;
    if (!v) return;
    document.getElementById('vd-name').textContent = v.name;
    const reg = demoStore.get('qlk-vendor-reg') || {};
    document.getElementById('vd-fssai').textContent = reg.fssai ? `FSSAI licence ••••${reg.fssai.slice(-4)} · certificate ${reg.fssaiFile || 'uploaded'} (preview: not sent)` : '';
    drawCoupons();
  };
  form.querySelector('.pw-eye').addEventListener('click', (e) => {
    const p = document.getElementById('vl-pass');
    p.type = p.type === 'password' ? 'text' : 'password';
    e.currentTarget.setAttribute('aria-label', p.type === 'password' ? 'Show password' : 'Hide password');
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('vl-id').value.trim();
    const err = document.getElementById('vl-err');
    if (!/^[6-9]\d{9}$/.test(id) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)) return (err.textContent = 'Enter your merchant email or 10-digit mobile number.');
    if (document.getElementById('vl-pass').value.length < 6) return (err.textContent = 'Enter your password.');
    err.textContent = '';
    const v = { name: (demoStore.get('qlk-vendor-reg') || {}).outlet || 'partner' };
    demoStore.set('qlk-vendor', v);
    show(v);
  });
  document.getElementById('vd-out').addEventListener('click', () => { demoStore.del('qlk-vendor'); show(null); });

  // Coupons: created by the vendor for their restaurant.
  const sel = document.getElementById('vc-stall');
  sel.replaceChildren(...stalls.map((s) => el('option', { value: s.id, text: titleCase(s.name) })));
  const end = document.getElementById('vc-end');
  end.value = new Date(Date.now() + 30 * 864e5).toLocaleDateString('en-CA');
  end.min = new Date(Date.now() + 864e5).toLocaleDateString('en-CA');
  function drawCoupons() {
    document.getElementById('vc-list').replaceChildren(
      ...demoCoupons.mine().map((c) => el('li', {},
        el('div', {}, el('b', { text: c.code }), el('small', { text: `${titleCase(stalls.find((s) => s.id === c.stallId)?.name || '')} · ${demoCoupons.label(c)} · till ${demoCash.fmtDate(c.endsAt)}` })),
        el('button', { type: 'button', class: 'link-btn', text: 'Delete', onclick: () => { demoCoupons.removeVendor(c.id); drawCoupons(); } })))
    );
  }
  document.getElementById('vc-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (k) => document.getElementById(k).value.trim();
    const err = document.getElementById('vc-err');
    const code = v('vc-code').toUpperCase();
    const type = v('vc-type');
    const val = Number(v('vc-val'));
    const until = new Date(`${end.value}T23:59:59`).getTime();
    const problem = !/^[A-Z0-9]{4,15}$/.test(code) ? 'Code: 4–15 letters or numbers.'
      : demoCoupons.all(stalls).some((c) => c.code === code && c.stallId === sel.value) ? 'This restaurant already has that code.'
      : !(val > 0) || (type === 'percent' && val > 90) ? 'Enter a discount value (up to 90%).'
      : !(until > Date.now()) ? 'Pick a date in the future.' : '';
    if (problem) return (err.textContent = problem);
    err.textContent = '';
    demoCoupons.addVendor({ id: 'v-' + Date.now().toString(36), stallId: sel.value, code, type, value: val, minOrder: Number(v('vc-min')) || 0, maxDiscount: Number(v('vc-max')) || null, endsAt: until, title: '' });
    ['vc-code', 'vc-val', 'vc-min', 'vc-max'].forEach((k) => (document.getElementById(k).value = ''));
    drawCoupons();
  });
  show(demoStore.get('qlk-vendor'));
}

function demoVendorRegister() {
  const form = document.getElementById('vr-form');
  const btn = document.getElementById('vr-go');
  const agree = document.getElementById('vr-agree');
  agree.addEventListener('change', () => (btn.disabled = !agree.checked));
  const digits = (id, n) => { const i = document.getElementById(id); i.addEventListener('input', () => (i.value = i.value.replace(/\D/g, '').slice(0, n))); };
  digits('vr-mobile', 10);
  digits('vr-fssai', 14);
  const gst = document.getElementById('vr-gst');
  const gstin = document.getElementById('vr-gstin');
  gst.addEventListener('change', () => (gstin.hidden = !gst.checked));
  gstin.addEventListener('input', () => (gstin.value = gstin.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15)));
  // FSSAI certificate: a PDF chosen on this device. The preview only reads its name and size.
  const pdf = document.getElementById('vr-fssai-pdf');
  const pdfName = document.getElementById('vr-fssai-name');
  let file = null;
  pdf.addEventListener('change', () => {
    const f = pdf.files && pdf.files[0];
    file = null;
    if (!f) return (pdfName.textContent = 'PDF only, up to 5 MB');
    if (!(f.type === 'application/pdf' || /\.pdf$/i.test(f.name))) return (pdfName.textContent = '⚠️ Please choose a PDF file.');
    if (f.size > 5 * 1024 * 1024) return (pdfName.textContent = '⚠️ The PDF is larger than 5 MB.');
    file = f;
    pdfName.textContent = `✓ ${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)`;
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (id) => document.getElementById(id).value.trim();
    const err = document.getElementById('vr-err');
    const problem =
      v('vr-name').length < 2 ? 'Enter your full name.'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('vr-email')) ? 'Enter a valid email address.'
      : !/^[6-9]\d{9}$/.test(v('vr-mobile')) ? 'Enter a valid 10-digit mobile number.'
      : v('vr-outlet').length < 2 ? 'Enter your outlet name.'
      : !(Number(v('vr-prep')) > 0) ? 'Enter the average prep time in minutes.'
      : v('vr-addr').length < 5 ? 'Enter your business address.'
      : !/^\d{14}$/.test(v('vr-fssai')) ? 'Enter your 14-digit FSSAI licence number.'
      : !file ? 'Upload your FSSAI certificate as a PDF.'
      : gst.checked && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v('vr-gstin')) ? 'Enter a valid 15-digit GSTIN.'
      : document.getElementById('vr-pass').value.length < 6 ? 'Password: at least 6 characters.'
      : document.getElementById('vr-pass').value !== document.getElementById('vr-pass2').value ? 'Passwords do not match.'
      : '';
    if (problem) return (err.textContent = problem);
    // Preview: keep only the outlet name, the FSSAI number and the PDF's file name.
    demoStore.set('qlk-vendor-reg', { outlet: v('vr-outlet'), fssai: v('vr-fssai'), fssaiFile: file.name });
    demoStore.set('qlk-vendor', { name: v('vr-outlet') });
    err.textContent = '';
    btn.textContent = 'Your vendor account was created! Opening the dashboard…';
    go('vendor-login.html');
  });
}

/* ---------- Qlockit Cash Management (admin preview) ---------- */
async function demoAdmin() {
  const stalls = await stallsOnce();
  const sel = document.getElementById('ad-stall');
  sel.append(...stalls.map((s) => el('option', { value: s.id, text: `${titleCase(s.name)} only` })));
  const exp = document.getElementById('ad-exp');
  exp.value = new Date(Date.now() + 30 * 864e5).toLocaleDateString('en-CA');
  exp.min = new Date(Date.now() + 864e5).toLocaleDateString('en-CA');
  const draw = () => {
    const c = demoCash.get();
    const sum = (k) => c.rewards.reduce((t, r) => t + (r[k] || 0), 0);
    document.getElementById('ad-stats').replaceChildren(
      ...[['Issued', sum('amount')], ['Redeemed', sum('used')], ['Expired', sum('expired')], ['Available', demoCash.available()]].map(([l, n]) => el('div', { class: 'cl-card' }, el('b', { text: money(n) }), el('span', { text: l })))
    );
    document.getElementById('ad-list').replaceChildren(
      ...(c.rewards.length
        ? c.rewards.map((r) => el('li', {}, el('span', { class: 'ch-i', text: '🎁' }),
            el('div', {}, el('b', { text: `${r.reason} · ${money(r.amount)}` }), el('small', { text: `${money(r.remaining)} left · ${r.stallName || 'All restaurants'}${r.lockedName ? ` (locked to ${r.lockedName})` : ''} · expires ${demoCash.fmtDate(r.expiresAt)}` })),
            r.remaining > 0 ? el('button', { type: 'button', class: 'link-btn', text: 'Cancel unused', onclick: async () => {
              if (!(await ask(`Cancel the unused ${money(r.remaining)} of this reward?`, 'Cancel unused', 'Keep'))) return;
              const all = demoCash.get();
              const x = all.rewards.find((y) => y.id === r.id);
              all.log.unshift({ type: 'expired', amount: x.remaining, label: `${x.reason} withdrawn by Qlockit`, at: Date.now() });
              x.remaining = 0;
              demoStore.set('qlk-cash', all);
              draw();
            } }) : null))
        : [el('li', { class: 'muted', text: 'Nothing issued yet.' })])
    );
  };
  document.getElementById('ad-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const amt = Number(document.getElementById('ad-amt').value);
    const err = document.getElementById('ad-err');
    const until = new Date(`${exp.value}T23:59:59`).getTime();
    if (!(amt >= 1 && amt <= 10000)) return (err.textContent = 'Enter an amount between ₹1 and ₹10,000.');
    if (!(until > Date.now())) return (err.textContent = 'Pick an expiry date in the future.');
    err.textContent = '';
    const stall = stalls.find((s) => s.id === sel.value);
    demoCash.issue(r2(amt), document.getElementById('ad-reason').value, until, '', stall ? stall.id : null, stall ? titleCase(stall.name) : '');
    document.getElementById('ad-ok').textContent = `✓ ${money(amt)} Qlockit Cash issued${stall ? ` for ${titleCase(stall.name)}` : ''}. The customer gets a notification now.`;
    draw();
    demoCash.popup();
  });
  draw();
}
