/* Qlockit ordering preview (demo/ pages).
   A clickable preview of ordering ahead in the website's design: stall menu,
   cart, pickup time, sign-in, payment and the live pickup token.
   Nothing is sent anywhere: the cart, the demo sign-in and demo orders live in
   this browser only (demoStore in main.js). Uses helpers from main.js. */

document.addEventListener('DOMContentLoaded', () => {
  const page = location.pathname.split('/').pop();
  const run = { 'stall.html': demoStall, 'cart.html': demoCart, 'login.html': demoLogin, 'order.html': demoOrder, 'orders.html': demoOrders }[page];
  if (run) run();
});

const cartGet = () => demoStore.get('qlk-cart') || { stallId: null, items: {} };
const cartSet = (c) => demoStore.set('qlk-cart', c);
const ordersGet = () => demoStore.get('qlk-orders') || [];
const cartCount = (c) => Object.values(c.items).reduce((t, q) => t + q, 0);
const money = (n) => rupees(Math.round(n * 100) / 100);
const go = (p) => (location.href = new URL(p, location.href).href);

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
  const firstOrder = !ordersGet().length;
  const user = demoStore.get('qlk-user');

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
    const off = firstOrder ? Math.min(FIRST_ORDER_OFF, sub) : 0;
    document.getElementById('c-sub').textContent = money(sub);
    document.getElementById('c-off').textContent = `−${money(off)}`;
    document.getElementById('c-off-row').hidden = !off;
    document.getElementById('c-total').textContent = money(sub - off);
    document.getElementById('c-pay').textContent = user ? `Pay ${money(sub - off)} & place order` : 'Log in to place order';
    return { rows, sub, off };
  };
  const step = (m, d) => {
    const c = cartGet();
    c.items[m.id] = (c.items[m.id] || 0) + d;
    if (c.items[m.id] <= 0) delete c.items[m.id];
    cartSet(c);
    draw();
  };
  document.getElementById('c-who').textContent = user ? `Ordering as ${user.name} · +91 ••••••${user.last4}` : '';
  draw();

  document.getElementById('c-pay').addEventListener('click', () => {
    if (!demoStore.get('qlk-user')) return go('login.html#cart');
    const { rows, sub, off } = draw();
    const pay = document.querySelector('input[name="pay"]:checked').value;
    if (pay === 'Qlockit Wallet') return alert('Your Qlockit Wallet balance is ₹0. Choose UPI or card, or top up first.');
    document.getElementById('paying').hidden = false;
    const order = {
      id: Date.now().toString(36),
      token: Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join(''),
      stallId: s.id,
      stallName: titleCase(s.name),
      items: rows.map((m) => ({ name: titleCase(m.name), qty: cartGet().items[m.id], price: m.price })),
      sub, off, total: sub - off, pay,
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

/* ---------- Sign-in (preview: nothing is sent) ---------- */
function demoLogin() {
  const form = document.getElementById('login-form');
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
  form.addEventListener('submit', (e) => {
    e.preventDefault();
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
    demoStore.set('qlk-user', { name: name.value.trim().split(/\s+/)[0], last4: phone.value.slice(-4) });
    go(location.hash === '#cart' ? 'cart.html' : 'orders.html');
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
  document.getElementById('o-meta').textContent = `Paid by ${order.pay}${order.off ? ` · first-order coupon −${money(order.off)}` : ''} · Order ${order.id.toUpperCase()}`;
  const msg = document.getElementById('o-msg');
  const collect = document.getElementById('o-collect');
  const cancel = document.getElementById('o-cancel');
  const draw = () => {
    if (order.status === -1) {
      document.getElementById('o-steps').classList.add('cancelled');
      msg.textContent = 'Order cancelled. Your refund goes back to the original payment method (5–7 working days to your bank).';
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
  cancel.addEventListener('click', () => { if (confirm('Cancel this order?')) { order.status = -1; save(); draw(); } });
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
  const box = document.getElementById('hub-orders');
  if (!orders.length) {
    box.replaceChildren(
      el('div', { class: 'flow-card empty-orders' },
        el('span', { text: '🧾' }),
        el('b', { text: 'No orders yet' }),
        el('p', { class: 'muted', text: user ? 'Your first order gets ₹50 off. Pick a stall to start.' : 'Log in to see your orders. New here? Your first order gets ₹50 off.' }),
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
