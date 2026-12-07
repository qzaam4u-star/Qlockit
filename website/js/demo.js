/* Qlockit ordering preview (demo/ pages).
   A clickable preview of ordering ahead in the website's design: stall menu,
   cart, pickup time, sign-in, payment and the live pickup token.
   Nothing is sent anywhere: the cart, the demo sign-in and demo orders live in
   this browser only (demoStore in main.js). Uses helpers from main.js. */

document.addEventListener('DOMContentLoaded', () => {
  const page = location.pathname.split('/').pop();
  const run = {
    'stall.html': demoStall, 'cart.html': demoCart, 'login.html': demoLogin, 'order.html': demoOrder, 'orders.html': demoOrders,
    'cash.html': demoCashPage, 'coupons.html': demoCoupons, 'vendor-login.html': demoVendorLogin,
    'vendor-register.html': demoVendorRegister, 'admin.html': demoAdmin,
  }[page];
  if (run) run();
});

const cartGet = () => demoStore.get('qlk-cart') || { stallId: null, items: {} };
const cartSet = (c) => demoStore.set('qlk-cart', c);
const ordersGet = () => demoStore.get('qlk-orders') || [];
const cartCount = (c) => Object.values(c.items).reduce((t, q) => t + q, 0);
const money = (n) => rupees(Math.round(n * 100) / 100);
const go = (p) => (location.href = new URL(p, location.href).href);
const couponsGet = () => demoStore.get('qlk-coupons') || [];
const couponOff = (c, sub) => (!c || sub < c.minOrder ? 0 : c.type === 'flat' ? Math.min(c.value, sub) : Math.min((sub * c.value) / 100, c.maxDiscount ?? Infinity));

async function stallsOnce() {
  const d = await loadStalls();
  return d.stalls;
}

/* ---------- Stall menu ---------- */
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
  document.getElementById('sh-addr').textContent = ['📍', [a.place, a.area, a.city].filter(Boolean).join(', ')].join(' ');
  const open = s.openStatus === 'open';
  const st = document.getElementById('sh-status');
  st.textContent = open ? '● Open now' : '● Closed now';
  st.classList.toggle('open', open);
  const photo = safeUrl(s.gallery[0]) || safeUrl(s.image) || safeUrl(s.menu.find((m) => safeUrl(m.imageUrl))?.imageUrl);
  if (photo) document.getElementById('sh-bg').style.backgroundImage = `url("${photo}")`;
  const logo = safeUrl(s.logo);
  if (logo) Object.assign(document.getElementById('sh-logo'), { src: logo, hidden: false });
  const prep = prepText(s.menu);
  const facts = document.getElementById('sh-facts');
  facts.replaceChildren(
    ...[prep && `⏱️ Ready in ${prep}`, s.startingPrice != null && `From ${rupees(s.startingPrice)}`, `${s.menu.length} dishes`].filter(Boolean).map((t) => el('span', { text: t })),
    safeUrl(s.directionsUrl) ? el('a', { href: s.directionsUrl, target: '_blank', rel: 'noopener', text: '🧭 Directions' }) : null
  );

  const cats = [...new Set(s.menu.map((m) => m.category).filter(Boolean))];
  let cat = '';
  let q = '';
  const catsEl = document.getElementById('menu-cats');
  const drawCats = () =>
    catsEl.replaceChildren(
      ...['', ...cats].map((c) =>
        el('button', { type: 'button', class: `chip${c === cat ? ' active' : ''}`, role: 'tab', 'aria-selected': String(c === cat), onclick: () => { cat = c; drawCats(); drawMenu(); } }, c ? `${catEmoji(c)} ${titleCase(c)}` : '🍽️ All')
      )
    );
  document.getElementById('menu-q').addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); drawMenu(); });

  const list = document.getElementById('menu-list');
  const drawMenu = () => {
    const cart = cartGet();
    const shown = s.menu.filter((m) => (!cat || m.category === cat) && (!q || m.name.toLowerCase().includes(q)));
    const groups = cat ? [cat] : cats.length ? cats : [''];
    const out = [];
    for (const g of groups) {
      const items = shown.filter((m) => !g || m.category === g);
      if (!items.length) continue;
      out.push(el('h2', { class: 'menu-cat' }, `${catEmoji(g)} ${titleCase(g || 'Menu')}`, el('small', { text: ` ${items.length}` })));
      out.push(el('div', { class: 'menu-grid' }, ...items.map((m) => dishCard(m, cart.stallId === s.id ? cart.items[m.id] || 0 : 0))));
    }
    list.replaceChildren(...(out.length ? out : [el('p', { class: 'muted', text: 'No dishes match your search.' })]));
    drawBar();
  };

  const dishCard = (m, qty) =>
    el('article', { class: 'dish-card' },
      el('div', { class: 'dc-img' }, safeUrl(m.imageUrl) ? el('img', { src: m.imageUrl, alt: '', loading: 'lazy', decoding: 'async' }) : el('span', { text: catEmoji(m.category) })),
      el('div', { class: 'dc-body' },
        el('b', { text: titleCase(m.name) }),
        el('small', { text: m.prepTime ? `⏱️ ${m.prepTime} min` : titleCase(m.category) }),
        el('div', { class: 'dc-foot' },
          el('span', { class: 'dc-price' }, rupees(m.price), m.originalPrice && m.originalPrice > m.price ? el('s', { text: rupees(m.originalPrice) }) : null),
          qty
            ? el('div', { class: 'stepper' },
                el('button', { type: 'button', 'aria-label': `One less ${titleCase(m.name)}`, text: '−', onclick: () => change(m, -1) }),
                el('b', { text: String(qty) }),
                el('button', { type: 'button', 'aria-label': `One more ${titleCase(m.name)}`, text: '+', onclick: () => change(m, 1) }))
            : el('button', { type: 'button', class: 'dc-add', text: 'ADD +', onclick: () => change(m, 1) })
        )
      )
    );

  const change = (m, d) => {
    let cart = cartGet();
    if (cart.stallId && cart.stallId !== s.id && cartCount(cart) && d > 0) {
      if (!confirm('Your tray has dishes from another stall. Start a new tray with this stall?')) return;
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
    document.getElementById('cb-count').textContent = `${n} item${n > 1 ? 's' : ''}`;
    document.getElementById('cb-total').textContent = money(sub);
    document.querySelector('.cart-fab')?.remove();
  };

  // Keep the category bar just under the sticky header, whatever its height.
  const hdr = document.querySelector('.site-header');
  const fitBar = () => document.documentElement.style.setProperty('--hdr', `${hdr ? hdr.getBoundingClientRect().height : 72}px`);
  fitBar();
  addEventListener('resize', fitBar);
  drawCats();
  drawMenu();
}

/* ---------- Cart, pickup time and payment ---------- */
async function demoCart() {
  const stalls = await stallsOnce();
  const wrap = document.getElementById('cart-items');
  const cart = cartGet();
  const s = stalls.find((x) => x.id === cart.stallId);
  if (!s || !cartCount(cart)) {
    document.querySelector('.flow').replaceChildren(
      el('div', { class: 'empty-tray' }, el('span', { text: '🍽️' }), el('h1', { class: 'mega flow-title', text: 'Your tray is empty' }), el('p', { class: 'muted', text: 'Pick a partner stall and add a dish or two.' }), el('a', { class: 'btn btn-primary', href: '../index.html#stalls', text: 'See partner stalls' }))
    );
    return;
  }
  document.getElementById('cart-back').href = stallUrl(s);
  document.getElementById('cart-stall').textContent = `From ${titleCase(s.name)} · ${[splitAddress(s.address, s.city).place, splitAddress(s.address, s.city).city].filter(Boolean).join(', ')}`;
  const user = demoStore.get('qlk-user');
  // Coupons from My Coupons, then Qlockit Cash on what is left.
  let coupon = null;
  const useCash = document.getElementById('c-use-cash');
  const drawCoupons = (sub) => {
    const mine = couponsGet().filter((c) => c.status === 'available');
    document.getElementById('c-coupons').replaceChildren(
      ...(mine.length
        ? mine.map((c) => {
            const ok = sub >= c.minOrder;
            return el('button', { type: 'button', class: `coupon-chip${coupon === c.code ? ' on' : ''}`, disabled: !ok && coupon !== c.code, onclick: () => { coupon = coupon === c.code ? null : c.code; draw(); } },
              el('b', { text: c.code }), el('small', { text: ok ? c.title : `Add ${money(c.minOrder - sub)} more` }));
          })
        : [el('small', { class: 'muted', text: user ? 'No coupons in My Coupons right now.' : 'Log in to use your coupons.' })])
    );
  };
  useCash.addEventListener('change', () => draw());

  // Pickup slots: as soon as ready, then every 15 minutes for the next 3 hours.
  const prep = Math.max(...s.menu.filter((m) => cart.items[m.id]).map((m) => m.prepTime || 15));
  const now = new Date();
  const fmt = (d) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const start = new Date(now.getTime() + prep * 60000);
  const slots = [{ label: `As soon as it's ready`, sub: `about ${fmt(start)}`, at: start }];
  const t = new Date(start);
  t.setMinutes(Math.ceil((t.getMinutes() + 1) / 15) * 15, 0, 0);
  for (let i = 0; i < 12; i++) slots.push({ label: fmt(new Date(t.getTime() + i * 15 * 60000)), at: new Date(t.getTime() + i * 15 * 60000) });
  let slot = 0;
  const slotsEl = document.getElementById('slots');
  const drawSlots = () =>
    slotsEl.replaceChildren(
      ...slots.map((x, i) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(i === slot), class: `slot${i === slot ? ' on' : ''}`, onclick: () => { slot = i; drawSlots(); } }, el('b', { text: x.label }), x.sub ? el('small', { text: x.sub }) : null))
    );
  drawSlots();
  if (s.openStatus !== 'open') document.getElementById('slot-card').prepend(el('p', { class: 'closed-note', text: `${titleCase(s.name)} shows Closed right now. This is a preview, so you can still try the steps.` }));

  const draw = () => {
    const c = cartGet();
    const rows = s.menu.filter((m) => c.items[m.id]);
    if (!rows.length) return location.reload();
    wrap.replaceChildren(
      ...rows.map((m) =>
        el('div', { class: 'cart-row' },
          safeUrl(m.imageUrl) ? el('img', { src: m.imageUrl, alt: '' }) : el('span', { class: 'cr-emoji', text: catEmoji(m.category) }),
          el('div', { class: 'cr-name' }, el('b', { text: titleCase(m.name) }), el('small', { text: rupees(m.price) })),
          el('div', { class: 'stepper' },
            el('button', { type: 'button', 'aria-label': 'One less', text: '−', onclick: () => step(m, -1) }),
            el('b', { text: String(c.items[m.id]) }),
            el('button', { type: 'button', 'aria-label': 'One more', text: '+', onclick: () => step(m, 1) })),
          el('b', { class: 'cr-sum', text: money(m.price * c.items[m.id]) })
        )
      )
    );
    const sub = rows.reduce((tt, m) => tt + Number(m.price) * c.items[m.id], 0);
    const cp = couponsGet().find((x) => x.code === coupon && x.status === 'available');
    const off = Math.round(couponOff(cp, sub) * 100) / 100;
    const avail = user ? demoCash.available() : 0;
    const cash = useCash.checked ? Math.min(avail, sub - off) : 0;
    const total = Math.round((sub - off - cash) * 100) / 100;
    drawCoupons(sub);
    document.getElementById('c-cash-bal').textContent = user ? `${money(avail)} available · applied after coupons` : 'Log in to use your Qlockit Cash';
    document.getElementById('c-sub').textContent = money(sub);
    document.getElementById('c-off-label').textContent = cp ? `Coupon ${cp.code}` : 'Coupon';
    document.getElementById('c-off').textContent = `−${money(off)}`;
    document.getElementById('c-off-row').hidden = !off;
    document.getElementById('c-cash').textContent = `−${money(cash)}`;
    document.getElementById('c-cash-row').hidden = !cash;
    document.getElementById('c-total').textContent = money(total);
    document.getElementById('c-pay').textContent = user ? `Pay ${money(total)} & place order` : 'Log in to place order';
    return { rows, sub, off, cash, total, cp };
  };
  const step = (m, d) => {
    const c = cartGet();
    c.items[m.id] = (c.items[m.id] || 0) + d;
    if (c.items[m.id] <= 0) delete c.items[m.id];
    cartSet(c);
    draw();
  };
  document.getElementById('c-who').textContent = user ? `Ordering as ${user.name}${user.last4 ? ` · +91 ••••••${user.last4}` : user.username ? ` (@${user.username})` : ''}` : '';
  draw();

  document.getElementById('c-pay').addEventListener('click', () => {
    if (!demoStore.get('qlk-user')) return go('login.html#cart');
    const { rows, sub, off, cash, total, cp } = draw();
    const pay = total > 0 ? document.querySelector('input[name="pay"]:checked').value : 'Qlockit Cash';
    document.getElementById('paying').hidden = false;
    const id = Date.now().toString(36);
    // Spent only once the (preview) payment goes through.
    const spent = cash ? demoCash.spend(cash, 'Used on an order') : { used: 0, parts: [] };
    if (cp) demoStore.set('qlk-coupons', couponsGet().map((x) => (x.code === cp.code ? { ...x, status: 'used', orderId: id, usedAt: Date.now() } : x)));
    const order = {
      id,
      token: Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join(''),
      stallId: s.id,
      stallName: titleCase(s.name),
      items: rows.map((m) => ({ name: titleCase(m.name), qty: cartGet().items[m.id], price: m.price })),
      sub, off, coupon: cp ? cp.code : null, cash: spent.used, cashParts: spent.parts, total, pay: spent.used && total > 0 ? `Qlockit Cash + ${pay}` : pay,
      slot: slots[slot].label === `As soon as it's ready` ? `As soon as it's ready (about ${fmt(slots[slot].at)})` : slots[slot].label,
      placedAt: Date.now(),
      status: 0,
    };
    setTimeout(() => {
      demoStore.set('qlk-orders', [order, ...ordersGet()]);
      demoStore.del('qlk-cart');
      go(`order.html#${order.id}`);
    }, 1600);
  });
}

/* ---------- Sign-in (preview: nothing is sent) ----------
   Username + password (accounts kept in this browser, password stored only as a
   SHA-256 hash) or mobile number + WhatsApp code. New accounts get the welcome
   Qlockit Cash: "Register Now & Get Up to ₹50 in Qlockit Cash!" */
async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function demoLogin() {
  const form = document.getElementById('login-form');
  const next = () => go(location.hash === '#cart' ? 'cart.html' : 'orders.html');
  const signIn = (user, isNew) => {
    demoStore.set('qlk-user', user);
    if (isNew) demoCash.welcome();
    next();
  };
  // Tabs
  let mode = 'user';
  const tabs = [...document.querySelectorAll('.lg-tab')];
  const showMode = (m) => {
    mode = m;
    tabs.forEach((t) => { const on = t.dataset.mode === m; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); });
    document.getElementById('mode-user').hidden = m !== 'user';
    document.getElementById('mode-phone').hidden = m !== 'phone';
  };
  tabs.forEach((t) => t.addEventListener('click', () => showMode(t.dataset.mode)));

  // Username + password
  let creating = location.hash === '#create';
  const uName = document.getElementById('u-name');
  const uUser = document.getElementById('u-user');
  const uPass = document.getElementById('u-pass');
  const uErr = document.getElementById('u-err');
  const drawUser = () => {
    document.getElementById('u-title').textContent = creating ? 'Create your account' : 'Log in';
    document.getElementById('u-name-row').hidden = !creating;
    document.getElementById('u-go').textContent = creating ? 'Create account' : 'Log in';
    document.getElementById('u-q').textContent = creating ? 'Already have an account?' : 'New to Qlockit?';
    document.getElementById('u-toggle').textContent = creating ? 'Log in' : 'Create account';
    uPass.autocomplete = creating ? 'new-password' : 'current-password';
    uErr.textContent = '';
  };
  document.getElementById('u-toggle').addEventListener('click', () => { creating = !creating; drawUser(); });
  drawUser();
  const loginUser = async () => {
    const u = uUser.value.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,20}$/.test(u)) return (uErr.textContent = 'Username: 3–20 letters, numbers, dots or underscores.');
    if (uPass.value.length < 6) return (uErr.textContent = 'Password: at least 6 characters.');
    const accounts = demoStore.get('qlk-accounts') || {};
    const hash = await sha256(`${u}:${uPass.value}`);
    if (creating) {
      if (uName.value.trim().length < 2) return (uErr.textContent = 'Please enter your name.');
      if (accounts[u]) return (uErr.textContent = 'This username is taken. Try another one.');
      accounts[u] = { name: uName.value.trim().split(/\s+/)[0], hash };
      demoStore.set('qlk-accounts', accounts);
      return signIn({ name: accounts[u].name, username: u }, true);
    }
    if (!accounts[u] || accounts[u].hash !== hash) return (uErr.textContent = 'Wrong username or password.');
    signIn({ name: accounts[u].name, username: u }, false);
  };

  // Mobile number + WhatsApp code
  const s1 = document.getElementById('step-1');
  const s2 = document.getElementById('step-2');
  const name = document.getElementById('lg-name');
  const phone = document.getElementById('lg-phone');
  const boxes = [...document.querySelectorAll('#otp input')];
  phone.addEventListener('input', () => (phone.value = phone.value.replace(/\D/g, '').slice(0, 10)));
  boxes.forEach((b, i) => {
    b.addEventListener('input', () => {
      b.value = b.value.replace(/\D/g, '').slice(-1);
      if (b.value && boxes[i + 1]) boxes[i + 1].focus();
    });
    b.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !b.value && boxes[i - 1]) boxes[i - 1].focus(); });
    b.addEventListener('paste', (e) => {
      const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
      if (!d) return;
      e.preventDefault();
      boxes.forEach((x, k) => (x.value = d[k] || ''));
      boxes[Math.min(d.length, 5)].focus();
    });
  });
  document.getElementById('lg-change').addEventListener('click', () => { s2.hidden = true; s1.hidden = false; phone.focus(); });
  const loginPhone = () => {
    if (!s1.hidden) {
      const err = document.getElementById('lg-err');
      if (name.value.trim().length < 2) return (err.textContent = 'Please enter your name.');
      if (!/^[6-9]\d{9}$/.test(phone.value)) return (err.textContent = 'Please enter a valid 10-digit mobile number.');
      err.textContent = '';
      document.getElementById('lg-sent').textContent = `We'd send a code to WhatsApp on +91 ${phone.value.slice(0, 5)} ${phone.value.slice(5)}.`;
      s1.hidden = true;
      s2.hidden = false;
      boxes[0].focus();
      return;
    }
    const code = boxes.map((b) => b.value).join('');
    if (!/^\d{6}$/.test(code)) return (document.getElementById('lg-err2').textContent = 'Enter all 6 digits.');
    // Only the first name and the last 4 digits are kept, in this browser.
    const known = demoStore.get('qlk-phones') || [];
    const last4 = phone.value.slice(-4);
    const isNew = !known.includes(last4);
    if (isNew) demoStore.set('qlk-phones', [...known, last4]);
    signIn({ name: name.value.trim().split(/\s+/)[0], last4 }, isNew);
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (mode === 'user') loginUser();
    else loginPhone();
  });
}

/* ---------- Live order token ---------- */
const STATUS = ['Scheduled', 'Preparing', 'Ready', 'Completed'];
function demoOrder() {
  const id = location.hash.slice(1);
  const order = ordersGet().find((o) => o.id === id);
  if (!order) return go('orders.html');
  const save = () => demoStore.set('qlk-orders', ordersGet().map((o) => (o.id === order.id ? order : o)));
  document.getElementById('o-token').textContent = order.token;
  document.getElementById('o-stall').textContent = order.stallName;
  document.getElementById('o-slot').textContent = `🕒 Pickup: ${order.slot}`;
  document.getElementById('o-items').replaceChildren(...order.items.map((i) => el('li', {}, el('span', { text: `${i.qty} × ${i.name}` }), el('span', { text: money(i.price * i.qty) }))));
  document.getElementById('o-paid').textContent = money(order.total);
  document.getElementById('o-meta').textContent = `Paid by ${order.pay}${order.off ? ` · coupon ${order.coupon || ''} −${money(order.off)}` : ''}${order.cash ? ` · Qlockit Cash −${money(order.cash)}` : ''} · Order ${order.id.toUpperCase()}`;
  const msg = document.getElementById('o-msg');
  const collect = document.getElementById('o-collect');
  const cancel = document.getElementById('o-cancel');
  const draw = () => {
    if (order.status === -1) {
      document.getElementById('o-steps').classList.add('cancelled');
      msg.textContent = [
        order.total > 0 ? `${money(order.total)} goes back to your original payment method (5–7 working days to your bank).` : '',
        order.cash ? `${money(order.cash)} Qlockit Cash is back in your account.` : '',
        order.coupon ? `Coupon ${order.coupon} is back in My Coupons.` : '',
      ].filter(Boolean).join(' ') || 'Order cancelled.';
      cancel.hidden = collect.hidden = true;
      return;
    }
    document.querySelectorAll('#o-steps li').forEach((li) => {
      const k = Number(li.dataset.s);
      li.classList.toggle('done', k < order.status);
      li.classList.toggle('now', k === order.status);
    });
    msg.textContent = [
      'The stall has your order. You can still cancel until they start preparing.',
      'Your food is being prepared. Head over now: it will be ready when you arrive.',
      '🎉 Your order is ready! Show this token at the counter and collect it. No queue.',
      'Order completed. Enjoy your meal!',
    ][order.status];
    cancel.hidden = order.status !== 0;
    collect.hidden = order.status !== 2;
    document.querySelector('.token-card').classList.toggle('ready', order.status === 2);
  };
  // The preview moves the order along on its own: Preparing after a few seconds, Ready a bit later.
  const tick = () => {
    const age = (Date.now() - order.placedAt) / 1000;
    const want = age > 20 ? 2 : age > 6 ? 1 : 0;
    if (order.status >= 0 && order.status < 2 && want > order.status) { order.status = want; save(); draw(); }
  };
  cancel.addEventListener('click', () => {
    if (!confirm('Cancel this order?')) return;
    order.status = -1;
    demoCash.giveBack(order.cashParts, 'Order cancelled · returned');
    if (order.coupon) demoStore.set('qlk-coupons', couponsGet().map((x) => (x.orderId === order.id ? { ...x, status: 'available', orderId: null } : x)));
    save();
    draw();
  });
  collect.addEventListener('click', () => { order.status = 3; save(); draw(); });
  draw();
  tick();
  setInterval(tick, 1000);
}

/* ---------- My orders (customer hub) ---------- */
function demoOrders() {
  const user = demoStore.get('qlk-user');
  const orders = ordersGet();
  if (user) {
    document.getElementById('hub-title').replaceChildren('Hi ', el('span', { class: 'hl', text: user.name }));
    const out = document.getElementById('hub-logout');
    out.hidden = false;
    out.addEventListener('click', () => { demoStore.del('qlk-user'); location.reload(); });
  }
  const cash = demoCash.get();
  document.getElementById('hub-cash').textContent = money(demoCash.available());
  document.getElementById('hub-new').hidden = !cash.notes.some((n) => !n.seen);
  const live = cash.rewards.filter((r) => r.remaining > 0).sort((a, b) => a.expiresAt - b.expiresAt)[0];
  if (live) document.getElementById('hub-exp').textContent = `${money(live.remaining)} expires ${demoCash.fmtDate(live.expiresAt)}`;
  document.getElementById('hub-coupons').textContent = `${couponsGet().filter((c) => c.status === 'available').length} available`;
  const box = document.getElementById('hub-orders');
  if (!orders.length) {
    box.replaceChildren(
      el('div', { class: 'flow-card empty-orders' },
        el('span', { text: '🧾' }),
        el('b', { text: 'No orders yet' }),
        el('p', { class: 'muted', text: user ? 'Use your Qlockit Cash on your first order. Pick a stall to start.' : 'Log in to see your orders. Register Now & Get Up to ₹50 in Qlockit Cash!' }),
        el('a', { class: 'btn btn-primary', href: user ? '../index.html#stalls' : 'login.html', text: user ? 'See partner stalls' : 'Log in or sign up' }))
    );
    return;
  }
  box.replaceChildren(
    ...orders.map((o) =>
      el('a', { class: 'order-row', href: `order.html#${o.id}` },
        el('b', { class: 'or-token', text: o.token }),
        el('div', {}, el('b', { text: o.stallName }), el('small', { text: `${o.items.reduce((t, i) => t + i.qty, 0)} items · ${new Date(o.placedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` })),
        el('span', { class: `or-status s${o.status}`, text: o.status === -1 ? 'Cancelled' : STATUS[o.status] }),
        el('b', { text: money(o.total) })
      )
    )
  );
}

/* ---------- My Qlockit Cash ---------- */
function demoCashPage() {
  const user = demoStore.get('qlk-user');
  const c = demoCash.get();
  const sum = (k) => c.rewards.reduce((t, r) => t + (r[k] || 0), 0);
  document.getElementById('cash-avail').textContent = money(demoCash.available());
  document.getElementById('cash-total').textContent = money(sum('amount'));
  document.getElementById('cash-used').textContent = money(sum('used'));
  document.getElementById('cash-expired').textContent = money(sum('expired'));
  const live = c.rewards.filter((r) => r.remaining > 0).sort((a, b) => a.expiresAt - b.expiresAt)[0];
  document.getElementById('cash-next').replaceChildren(
    live ? `${money(live.remaining)} expires on ${demoCash.fmtDate(live.expiresAt)}` : user ? 'No Qlockit Cash right now.' : 'Register Now & Get Up to ₹50 in Qlockit Cash! ',
    !user ? el('a', { href: 'login.html#create', text: 'Create account →' }) : ''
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

/* ---------- My Coupons ---------- */
function demoCoupons() {
  const all = couponsGet();
  let tab = 'available';
  const tabs = document.getElementById('cp-tabs');
  const list = document.getElementById('cp-list');
  const draw = () => {
    tabs.replaceChildren(...['available', 'used', 'expired'].map((t) =>
      el('button', { type: 'button', role: 'tab', class: `chip${t === tab ? ' active' : ''}`, 'aria-selected': String(t === tab), onclick: () => { tab = t; draw(); } }, t[0].toUpperCase() + t.slice(1))));
    const rows = all.filter((c) => (c.status === 'available' && c.endsAt < Date.now() ? 'expired' : c.status) === tab);
    list.replaceChildren(...(rows.length
      ? rows.map((c) => el('article', { class: `coupon-card${tab !== 'available' ? ' off' : ''}` },
          el('div', { class: 'cc-left' }, el('b', { text: c.type === 'flat' ? money(c.value) : `${c.value}%` }), el('small', { text: 'OFF' })),
          el('div', { class: 'cc-body' },
            el('b', {}, c.code, !c.seen && tab === 'available' ? el('em', { class: 'new-badge', text: 'NEW' }) : null),
            el('span', { text: c.title }),
            el('small', { text: `Min. order ${money(c.minOrder)} · ${c.status === 'used' ? 'used' : `valid till ${demoCash.fmtDate(c.endsAt)}`}` })),
          tab === 'available' ? el('a', { class: 'btn btn-outline btn-sm', href: cartCount(cartGet()) ? 'cart.html' : '../index.html#stalls', text: 'Use' }) : null))
      : [el('p', { class: 'muted', text: `No ${tab} coupons.${tab === 'available' && !demoStore.get('qlk-user') ? ' Create an account to get your welcome coupon.' : ''}` })]));
  };
  draw();
  demoCash.markSeen();
}

/* ---------- Vendor login and sign-up (copied from qlockit.in) ---------- */
function demoVendorLogin() {
  const form = document.getElementById('vl-form');
  const dash = document.getElementById('vl-dash');
  const show = (v) => {
    form.hidden = !v ? false : true;
    dash.hidden = !v;
    if (v) document.getElementById('vd-name').textContent = v.name;
  };
  show(demoStore.get('qlk-vendor'));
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
}

function demoVendorRegister() {
  const form = document.getElementById('vr-form');
  const btn = document.getElementById('vr-go');
  const agree = document.getElementById('vr-agree');
  agree.addEventListener('change', () => (btn.disabled = !agree.checked));
  const mobile = document.getElementById('vr-mobile');
  mobile.addEventListener('input', () => (mobile.value = mobile.value.replace(/\D/g, '').slice(0, 10)));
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
      : document.getElementById('vr-pass').value.length < 6 ? 'Password: at least 6 characters.'
      : document.getElementById('vr-pass').value !== document.getElementById('vr-pass2').value ? 'Passwords do not match.'
      : '';
    if (problem) return (err.textContent = problem);
    // Preview: keep only the outlet name, to greet you on the dashboard.
    demoStore.set('qlk-vendor-reg', { outlet: v('vr-outlet') });
    demoStore.set('qlk-vendor', { name: v('vr-outlet') });
    go('vendor-login.html');
  });
}

/* ---------- Qlockit Cash Management (admin preview) ---------- */
function demoAdmin() {
  const exp = document.getElementById('ad-exp');
  const d = new Date(Date.now() + 30 * 864e5);
  exp.value = d.toISOString().slice(0, 10);
  exp.min = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const draw = () => {
    const c = demoCash.get();
    const sum = (k) => c.rewards.reduce((t, r) => t + (r[k] || 0), 0);
    document.getElementById('ad-stats').replaceChildren(
      ...[['Issued', sum('amount')], ['Redeemed', sum('used')], ['Expired', sum('expired')], ['Available', demoCash.available()]].map(([l, n]) => el('div', {}, el('b', { text: money(n) }), el('span', { text: l })))
    );
    document.getElementById('ad-list').replaceChildren(
      ...(c.rewards.length
        ? c.rewards.map((r) => el('li', {}, el('span', { class: 'ch-i', text: '🎁' }), el('div', {}, el('b', { text: `${r.reason} · ${money(r.amount)}` }), el('small', { text: `${money(r.remaining)} left · expires ${demoCash.fmtDate(r.expiresAt)}` })),
            r.remaining > 0 ? el('button', { type: 'button', class: 'link-btn', text: 'Cancel unused', onclick: () => {
              if (!confirm(`Cancel the unused ${money(r.remaining)} of this reward?`)) return;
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
    demoCash.issue(Math.round(amt * 100) / 100, document.getElementById('ad-reason').value, until);
    document.getElementById('ad-ok').textContent = `✓ ${money(amt)} Qlockit Cash issued. The customer gets a notification now.`;
    draw();
    demoCash.popup();
  });
  draw();
}
