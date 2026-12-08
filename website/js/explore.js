/* Explore: Qlockit partner restaurants near you, or along your route.
   - Only Qlockit partners are shown (from the vendor API / saved copy, via loadStalls in main.js),
     placed by the latitude and longitude each restaurant saved in its Vendor Profile.
   - Near me: the customer's current location (with permission), within 5, 10, 15 or 20 km.
   - Along my route: driving route between the From and To addresses; a restaurant counts as
     "on the route" by its distance to the route line, not to the start.
   - Map: Google Maps when a key is set in js/maps-config.js, otherwise OpenStreetMap (Leaflet).
   Uses el(), safeUrl(), titleCase(), splitAddress(), stallUrl(), loadStalls(), DEMO and ROOT from main.js. */

document.addEventListener('DOMContentLoaded', () => { if (document.getElementById('ex-app')) explore(); });

const KM_CHOICES = [5, 10, 15, 20];
const ROUTE_CHOICES = [1, 2, 5];
const toRad = (d) => (d * Math.PI) / 180;

// Great-circle distance in km.
function haversine(a, b) {
  const dLat = toRad(b[0] - a[0]), dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Distance from a point to a route (list of [lat, lng]) and how far along the route that closest point is.
function nearRoute(p, path) {
  let best = { off: Infinity, along: 0 };
  let walked = 0;
  const kx = 111.32 * Math.cos(toRad(p[0])), ky = 110.57; // km per degree around the point
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const ax = (a[1] - p[1]) * kx, ay = (a[0] - p[0]) * ky;
    const bx = (b[1] - p[1]) * kx, by = (b[0] - p[0]) * ky;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    const cx = ax + t * dx, cy = ay + t * dy;
    const off = Math.hypot(cx, cy);
    const seg = haversine(a, b);
    if (off < best.off) best = { off, along: walked + t * seg };
    walked += seg;
  }
  return { ...best, total: walked };
}

const kmText = (km) => (km < 1 ? `${Math.round(km * 1000 / 10) * 10} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);
const point = (s) => {
  const lat = Number(s.latitude), lng = Number(s.longitude);
  return s.latitude != null && s.longitude != null && s.latitude !== '' && s.longitude !== '' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0) ? [lat, lng] : null;
};

// "17.44,78.39" typed or filled in by "use my location".
const asPoint = (t) => { const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(t || ''); return m ? point({ latitude: m[1], longitude: m[2] }) : null; };

/* ---------- Map providers: same small interface for Google Maps and OpenStreetMap ---------- */
function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src; s.async = true; s.onload = ok; s.onerror = () => fail(new Error('script'));
    document.head.append(s);
  });
}

// A marker: small icon plus the restaurant's name.
function markerNode(name, kind) {
  const n = el('div', { class: `mk mk-${kind}` }, el('span', { class: 'mk-ic', 'aria-hidden': 'true' }), name ? el('span', { class: 'mk-name', text: name }) : null);
  return n;
}

// Keep names readable: flip a label to the left when it would cover another, and shorten it
// (full name on hover) when both sides are taken.
function declutter(root) {
  const marks = [...root.querySelectorAll('.mk-stall')];
  marks.forEach((m) => m.classList.remove('flip', 'tight'));
  const placed = [];
  const hit = (r) => placed.some((q) => r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top);
  // You / Start / End markers and every icon stay clear first; restaurant names fit around them.
  root.querySelectorAll('.mk:not(.mk-stall) .mk-ic, .mk:not(.mk-stall) .mk-name').forEach((n) => placed.push(n.getBoundingClientRect()));
  for (const m of marks) placed.push(m.querySelector('.mk-ic').getBoundingClientRect());
  for (const m of marks) {
    const lab = m.querySelector('.mk-name');
    if (!lab) continue;
    let r = lab.getBoundingClientRect();
    if (hit(r)) { m.classList.add('flip'); r = lab.getBoundingClientRect(); }
    if (hit(r)) { m.classList.remove('flip'); m.classList.add('tight'); r = lab.getBoundingClientRect(); }
    placed.push(r);
  }
}

function leafletProvider() {
  return {
    name: 'osm',
    async load() {
      if (!window.L) await loadScript(ROOT + 'js/vendor/leaflet.js');
    },
    init(box) {
      const map = L.map(box, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([17.44, 78.39], 11);
      map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map);
      this.map = map;
      this.layer = L.layerGroup().addTo(map);
      const tidy = () => declutter(box);
      map.on('zoomend moveend', tidy);
      this.tidy = tidy;
    },
    clear() { this.layer.clearLayers(); this.map.closePopup(); },
    mark(p, name, kind, popup) {
      const node = markerNode(name, kind);
      const m = L.marker(p, { icon: L.divIcon({ className: 'mk-wrap', html: node, iconSize: [0, 0] }), keyboard: true, title: name || '', zIndexOffset: kind === 'stall' ? 500 : 1000 }).addTo(this.layer);
      if (popup) m.bindPopup(() => popup(), { maxWidth: 260, minWidth: 220, closeButton: true, autoPanPadding: [16, 16] });
      return { open: () => m.openPopup() };
    },
    circle(c, km) { L.circle(c, { radius: km * 1000, color: '#D93A25', weight: 1, opacity: 0.35, fillColor: '#F5B43C', fillOpacity: 0.12 }).addTo(this.layer); },
    line(path) {
      L.polyline(path, { color: '#ffffff', weight: 8, opacity: 0.9 }).addTo(this.layer);
      L.polyline(path, { color: '#D93A25', weight: 4, opacity: 0.9 }).addTo(this.layer);
    },
    fit(points) {
      if (!points.length) return;
      if (points.length === 1) this.map.setView(points[0], 13);
      else this.map.fitBounds(L.latLngBounds(points), { padding: [36, 36] });
      setTimeout(this.tidy, 350);
    },
    resize() { this.map.invalidateSize(); },
    async geocode(text) {
      const xy = asPoint(text);
      if (xy) return { p: xy, label: 'Your location' };
      const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(text)}`;
      const r = await fetch(u, { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('geocode');
      const [hitOne] = await r.json();
      if (!hitOne) return null;
      return { p: [Number(hitOne.lat), Number(hitOne.lon)], label: hitOne.display_name };
    },
    async route(from, to) {
      const [a, b] = await Promise.all([this.geocode(from), this.geocode(to)]);
      if (!a) return { error: 'from' };
      if (!b) return { error: 'to' };
      const u = `https://router.project-osrm.org/route/v1/driving/${a.p[1]},${a.p[0]};${b.p[1]},${b.p[0]}?overview=full&geometries=geojson`;
      const r = await fetch(u);
      if (!r.ok) throw new Error('route');
      const j = await r.json();
      const rt = j.routes && j.routes[0];
      if (!rt) return { error: 'route' };
      return { path: rt.geometry.coordinates.map(([lng, lat]) => [lat, lng]), km: rt.distance / 1000, mins: rt.duration / 60, from: a, to: b };
    },
  };
}

function googleProvider(key) {
  return {
    name: 'google',
    async load() {
      if (window.google && google.maps) return;
      await new Promise((ok, fail) => {
        window.__qlkMaps = ok;
        loadScript(`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=places&callback=__qlkMaps&loading=async`).catch(fail);
        setTimeout(() => fail(new Error('timeout')), 15000);
      });
    },
    init(box) {
      const map = new google.maps.Map(box, { center: { lat: 17.44, lng: 78.39 }, zoom: 11, mapTypeControl: false, streetViewControl: false, fullscreenControl: false, clickableIcons: false, gestureHandling: 'cooperative',
        styles: [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }, { featureType: 'transit', stylers: [{ visibility: 'off' }] }] });
      this.map = map;
      this.items = [];
      this.info = new google.maps.InfoWindow();
      // HTML markers (icon + name) drawn over the map.
      class Html extends google.maps.OverlayView {
        constructor(p, node, onClick) { super(); this.p = new google.maps.LatLng(p[0], p[1]); this.node = node; this.onClick = onClick; }
        onAdd() {
          this.node.style.position = 'absolute';
          this.node.tabIndex = 0;
          if (this.onClick) {
            this.node.addEventListener('click', (e) => { e.stopPropagation(); this.onClick(); });
            this.node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.onClick(); } });
          }
          this.getPanes().overlayMouseTarget.append(this.node);
        }
        draw() { const xy = this.getProjection().fromLatLngToDivPixel(this.p); if (xy) { this.node.style.left = `${xy.x}px`; this.node.style.top = `${xy.y}px`; } }
        onRemove() { this.node.remove(); }
      }
      this.Html = Html;
      this.tidy = () => declutter(box);
      map.addListener('idle', this.tidy);
      this.dirs = new google.maps.DirectionsService();
      this.geo = new google.maps.Geocoder();
    },
    clear() { this.items.forEach((x) => x.setMap(null)); this.items = []; this.info.close(); },
    mark(p, name, kind, popup) {
      let o;
      const open = () => { this.info.setContent(popup()); this.info.setPosition(o.p); this.info.setOptions({ pixelOffset: new google.maps.Size(0, -14) }); this.info.open({ map: this.map }); };
      o = new this.Html(p, markerNode(name, kind), popup ? open : null);
      o.setMap(this.map);
      this.items.push(o);
      return { open };
    },
    circle(c, km) { this.items.push(new google.maps.Circle({ map: this.map, center: { lat: c[0], lng: c[1] }, radius: km * 1000, strokeColor: '#D93A25', strokeOpacity: 0.35, strokeWeight: 1, fillColor: '#F5B43C', fillOpacity: 0.12, clickable: false })); },
    line(path) {
      const pts = path.map(([lat, lng]) => ({ lat, lng }));
      this.items.push(new google.maps.Polyline({ map: this.map, path: pts, strokeColor: '#ffffff', strokeWeight: 8, strokeOpacity: 0.9, clickable: false }));
      this.items.push(new google.maps.Polyline({ map: this.map, path: pts, strokeColor: '#D93A25', strokeWeight: 4, strokeOpacity: 0.9, clickable: false }));
    },
    fit(points) {
      if (!points.length) return;
      if (points.length === 1) { this.map.setCenter({ lat: points[0][0], lng: points[0][1] }); this.map.setZoom(13); return; }
      const b = new google.maps.LatLngBounds();
      points.forEach(([lat, lng]) => b.extend({ lat, lng }));
      this.map.fitBounds(b, 36);
    },
    resize() {},
    async geocode(text) {
      const xy = asPoint(text);
      if (xy) return { p: xy, label: 'Your location' };
      try {
        const { results } = await this.geo.geocode({ address: text, region: 'in' });
        const r = results && results[0];
        return r ? { p: [r.geometry.location.lat(), r.geometry.location.lng()], label: r.formatted_address } : null;
      } catch { return null; }
    },
    async route(from, to) {
      let res;
      try {
        res = await this.dirs.route({ origin: from, destination: to, travelMode: google.maps.TravelMode.DRIVING, region: 'in' });
      } catch (e) {
        const code = String(e && (e.code || e.message) || '');
        return { error: /NOT_FOUND/.test(code) ? 'address' : 'route' };
      }
      const rt = res.routes[0], leg = rt.legs[0];
      return {
        path: rt.overview_path.map((x) => [x.lat(), x.lng()]),
        km: rt.legs.reduce((t, l) => t + l.distance.value, 0) / 1000,
        mins: rt.legs.reduce((t, l) => t + l.duration.value, 0) / 60,
        from: { p: [leg.start_location.lat(), leg.start_location.lng()], label: leg.start_address },
        to: { p: [leg.end_location.lat(), leg.end_location.lng()], label: leg.end_address },
      };
    },
    autocomplete(input) {
      if (!(google.maps.places && google.maps.places.Autocomplete)) return;
      new google.maps.places.Autocomplete(input, { componentRestrictions: { country: 'in' }, fields: ['formatted_address', 'geometry', 'name'] });
    },
  };
}

/* ---------- The page ---------- */
async function explore() {
  const $ = (id) => document.getElementById(id);
  const msg = $('ex-msg');
  const list = $('ex-list');
  const mapBox = $('ex-map');
  const say = (text, kind = 'info', extra = null) => { msg.hidden = !text; msg.className = `ex-msg ${kind}`; msg.replaceChildren(...(text ? [el('span', { text }), extra].filter(Boolean) : [])); };

  const framed = DEMO && window.top !== window;
  const key = (window.QLOCKIT_MAPS && String(window.QLOCKIT_MAPS.googleKey || '').trim()) || '';
  let maps = key ? googleProvider(key) : leafletProvider();

  // Restaurants: every Qlockit partner, once (no duplicates by id).
  const data = await loadStalls().catch(() => ({ stalls: [] }));
  const seen = new Set();
  const stalls = data.stalls.filter((s) => s && s.id && !seen.has(s.id) && seen.add(s.id));
  const placed = stalls.map((s) => ({ s, p: point(s) })).filter((x) => x.p);
  const unplaced = stalls.length - placed.length;
  $('ex-count').textContent = `${placed.length} of ${stalls.length} Qlockit partner restaurant${stalls.length === 1 ? '' : 's'} on the map`;
  const missing = $('ex-missing');
  missing.hidden = !unplaced;
  missing.textContent = unplaced ? `${unplaced} partner restaurant${unplaced === 1 ? ' hasn’t' : 's haven’t'} added a map location yet, so ${unplaced === 1 ? 'it' : 'they'} can’t appear here.` : '';
  if (unplaced) missing.append(' ', el('a', { href: ROOT + 'index.html#stalls', text: 'See all restaurants →' }));

  // Map
  let ready = false;
  if (framed) {
    mapBox.replaceChildren(el('div', { class: 'ex-map-off' }, el('b', { text: 'The map works on the website' }), el('small', { text: 'This preview viewer blocks maps, your location and address search. Open the website to use Explore.' })));
  } else {
    try {
      await maps.load();
      maps.init(mapBox);
      ready = true;
    } catch {
      if (maps.name === 'google') { // bad or blocked key: use OpenStreetMap instead
        try { maps = leafletProvider(); await maps.load(); maps.init(mapBox); ready = true; } catch {}
      }
      if (!ready) mapBox.replaceChildren(el('div', { class: 'ex-map-off' }, el('b', { text: 'The map could not load' }), el('small', { text: 'Check your connection and refresh. The list below still works.' })));
    }
  }
  if (ready && maps.autocomplete) { maps.autocomplete($('ex-from')); maps.autocomplete($('ex-to')); maps.autocomplete($('ex-area')); }

  // A restaurant card (whole card opens the menu) and its map popup.
  const photosOf = (s) => (s.gallery || []).map(safeUrl).filter(Boolean);
  const where = (s) => { const a = splitAddress(s.address, s.city); return [a.place, a.area, a.city].filter(Boolean).join(', '); };
  const popup = (s, sub) => () =>
    el('div', { class: 'ex-pop' },
      photosOf(s).length
        ? el('div', { class: 'ex-pop-imgs' }, ...photosOf(s).slice(0, 3).map((u) => el('img', { src: u, alt: '', loading: 'lazy' })))
        : el('div', { class: 'ex-pop-ph', text: 'No stall photos yet' }),
      el('b', { text: titleCase(s.name) }),
      sub ? el('small', { text: sub }) : null,
      el('small', { class: 'muted', text: where(s) }),
      el('a', { class: 'btn btn-ink btn-sm', href: stallUrl(s), text: 'View menu & pre-order →' }));
  const card = (x, line1, line2) => {
    const s = x.s;
    const ph = photosOf(s);
    return el('a', { class: 'ex-card', href: stallUrl(s), 'data-id': s.id },
      el('div', { class: 'ex-img' + (ph.length ? '' : ' none') },
        ph.length ? el('img', { src: ph[0], alt: `${titleCase(s.name)} stall`, loading: 'lazy', decoding: 'async' }) : el('span', { text: 'No photo yet' }),
        ph.length > 1 ? el('em', { text: `${ph.length} photos` }) : null),
      el('div', { class: 'ex-txt' },
        el('b', { text: titleCase(s.name) }),
        el('span', { class: 'ex-dist', text: line1 }),
        line2 ? el('small', { class: 'ex-sub', text: line2 }) : null,
        el('small', { class: 'ex-addr', text: where(s) }),
        el('span', { class: 'ex-go', text: 'View menu & pre-order →' })));
  };
  const show = (rows, lineOf, empty) => {
    list.replaceChildren(...(rows.length ? rows.map((x) => card(x, ...lineOf(x))) : [empty]));
  };
  const emptyBox = (title, text, action) => el('div', { class: 'ex-empty' }, el('b', { text: title }), el('p', { text }), action || null);

  /* ----- Tabs ----- */
  const tabs = [...document.querySelectorAll('.ex-tab')];
  const panes = { near: $('ex-near'), route: $('ex-route') };
  let mode = 'near';
  const setMode = (m) => {
    mode = m;
    tabs.forEach((t) => { const on = t.dataset.mode === m; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); });
    Object.entries(panes).forEach(([k, n]) => (n.hidden = k !== m));
    say('');
    list.replaceChildren();
    if (ready) maps.clear();
    if (m === 'near') drawNear(); else drawRoute();
    if (location.hash !== `#${m === 'near' ? 'near-me' : 'route'}`) history.replaceState(null, '', `#${m === 'near' ? 'near-me' : 'route'}`);
  };
  tabs.forEach((t) => t.addEventListener('click', () => setMode(t.dataset.mode)));

  /* ----- Near me ----- */
  let km = 5;
  let me = null; // { p, label, exact }
  const chipsBox = $('ex-km');
  const drawChips = () => {
    chipsBox.replaceChildren(...KM_CHOICES.map((k) => {
      const n = me ? placed.filter((x) => haversine(me.p, x.p) <= k).length : null;
      return el('button', { type: 'button', class: `chip${k === km ? ' active' : ''}`, 'aria-pressed': String(k === km), onclick: () => { km = k; drawChips(); drawNear(); } },
        `${k} km`, n != null ? el('small', { text: ` · ${n}` }) : null);
    }));
  };
  function drawNear() {
    if (mode !== 'near') return;
    if (ready) maps.clear();
    if (!me) {
      list.replaceChildren(emptyBox('Find partner restaurants near you', 'Tap “Use my location” to see Qlockit restaurants and stalls within 5, 10, 15 or 20 km.'));
      if (ready) { placed.forEach((x) => maps.mark(x.p, titleCase(x.s.name), 'stall', popup(x.s, ''))); maps.fit(placed.map((x) => x.p)); }
      return;
    }
    const rows = placed.map((x) => ({ ...x, d: haversine(me.p, x.p) })).filter((x) => x.d <= km).sort((a, b) => a.d - b.d);
    $('ex-near-sum').textContent = rows.length
      ? `${rows.length} partner restaurant${rows.length > 1 ? 's' : ''} within ${km} km of ${me.exact ? 'you' : me.label}`
      : '';
    const wider = KM_CHOICES.find((k) => k > km && placed.some((x) => haversine(me.p, x.p) <= k));
    show(rows, (x) => [`${kmText(x.d)} away`, null],
      emptyBox(`No partner restaurants within ${km} km`, wider ? `The nearest is within ${wider} km.` : placed.length ? 'None of our partner restaurants is within 20 km of this location yet.' : 'Our partner restaurants have not added their map locations yet.',
        wider ? el('button', { type: 'button', class: 'btn btn-ink btn-sm', text: `Show within ${wider} km`, onclick: () => { km = wider; drawChips(); drawNear(); } })
          : el('a', { class: 'btn btn-outline btn-sm', href: ROOT + 'index.html#stalls', text: 'See all partner restaurants' })));
    if (!ready) return;
    maps.circle(me.p, km);
    maps.mark(me.p, me.exact ? 'You' : 'Here', 'me', null);
    rows.forEach((x) => maps.mark(x.p, titleCase(x.s.name), 'stall', popup(x.s, `${kmText(x.d)} away`)));
    // Fit the whole circle.
    const dLat = km / 110.57, dLng = km / (111.32 * Math.cos(toRad(me.p[0])));
    maps.fit([[me.p[0] - dLat, me.p[1] - dLng], [me.p[0] + dLat, me.p[1] + dLng]]);
  }
  const locBtn = $('ex-locate');
  const areaRow = $('ex-area-row');
  locBtn.addEventListener('click', () => {
    if (!navigator.geolocation) { areaRow.hidden = false; return say('This browser can’t share your location. Type your area instead.', 'warn'); }
    locBtn.disabled = true; locBtn.textContent = 'Finding you…';
    say('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        locBtn.disabled = false; locBtn.textContent = '📍 Update my location';
        me = { p: [pos.coords.latitude, pos.coords.longitude], label: 'your location', exact: true };
        areaRow.hidden = true;
        drawChips(); drawNear();
      },
      (err) => {
        locBtn.disabled = false; locBtn.textContent = '📍 Use my location';
        areaRow.hidden = false;
        if (err.code === 1) say('Location permission is off. To see restaurants near you, allow location for this site in your browser settings and tap “Use my location” again, or type your area below.', 'warn');
        else say('We couldn’t get your location just now. Try again, or type your area below.', 'warn');
        drawNear();
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  });
  $('ex-area-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('ex-area').value.trim();
    if (text.length < 3) return say('Type an area, landmark or address.', 'warn');
    if (!ready) return say('The map needs to load before we can look up an address.', 'warn');
    say('Looking up that place…');
    const g = await maps.geocode(text).catch(() => null);
    if (!g) return say(`We couldn’t find “${text}”. Try adding the area and city.`, 'warn');
    say('');
    me = { p: g.p, label: text, exact: false };
    drawChips(); drawNear();
  });

  /* ----- Along my route ----- */
  let off = 2;
  let trip = null; // { path, km, mins, from, to }
  const offBox = $('ex-off');
  const drawOff = () => offBox.replaceChildren(...ROUTE_CHOICES.map((k) => el('button', { type: 'button', class: `chip${k === off ? ' active' : ''}`, 'aria-pressed': String(k === off), onclick: () => { off = k; drawOff(); drawRoute(); } }, `${k} km`)));
  function drawRoute() {
    if (mode !== 'route') return;
    if (ready) maps.clear();
    if (!trip) {
      $('ex-route-sum').textContent = '';
      list.replaceChildren(emptyBox('Plan a trip', 'Enter where you start and where you are going. We’ll show Qlockit partner restaurants on the way, so you can pre-order and pick up without waiting.'));
      return;
    }
    const rows = placed.map((x) => ({ ...x, ...nearRoute(x.p, trip.path) })).filter((x) => x.off <= off).sort((a, b) => a.along - b.along);
    $('ex-route-sum').textContent = `${kmText(trip.km)} · about ${trip.mins >= 60 ? `${Math.floor(trip.mins / 60)} h ${Math.round(trip.mins % 60)} min` : `${Math.max(1, Math.round(trip.mins))} min`} by car · ${rows.length} partner restaurant${rows.length === 1 ? '' : 's'} within ${off} km of the route`;
    const wider = ROUTE_CHOICES.find((k) => k > off && placed.some((x) => nearRoute(x.p, trip.path).off <= k));
    const intoTrip = (x) => (x.along < 0.15 ? 'Near your start' : x.total - x.along < 0.15 ? 'Near your destination' : `${kmText(x.along)} into your trip`);
    show(rows, (x) => [intoTrip(x), `${x.off < 0.05 ? 'On the route' : `${kmText(x.off)} off the route`}`],
      emptyBox(`No partner restaurants within ${off} km of this route`, wider ? `There is one within ${wider} km of the route.` : 'Try another route, or see all partner restaurants.',
        wider ? el('button', { type: 'button', class: 'btn btn-ink btn-sm', text: `Show within ${wider} km`, onclick: () => { off = wider; drawOff(); drawRoute(); } })
          : el('a', { class: 'btn btn-outline btn-sm', href: ROOT + 'index.html#stalls', text: 'See all partner restaurants' })));
    if (!ready) return;
    maps.line(trip.path);
    maps.mark(trip.from.p, 'Start', 'from', null);
    maps.mark(trip.to.p, 'End', 'to', null);
    rows.forEach((x) => maps.mark(x.p, titleCase(x.s.name), 'stall', popup(x.s, `${intoTrip(x)} · ${x.off < 0.05 ? 'on the route' : `${kmText(x.off)} off route`}`)));
    maps.fit([...trip.path.filter((_, i) => i % Math.max(1, Math.floor(trip.path.length / 60)) === 0), trip.to.p, ...rows.map((x) => x.p)]);
  }
  $('ex-route-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const from = $('ex-from').value.trim(), to = $('ex-to').value.trim();
    if (!from || !to) return say('Enter both a From and a To address.', 'warn');
    if (from.toLowerCase() === to.toLowerCase()) return say('From and To are the same place. Enter a different destination.', 'warn');
    if (!ready) return say('The map needs to load before we can plan a route.', 'warn');
    const go = $('ex-route-go');
    go.disabled = true; go.textContent = 'Finding route…';
    say('');
    let r = null;
    try { r = await maps.route(from, to); } catch { r = { error: 'net' }; }
    go.disabled = false; go.textContent = 'Find restaurants on my route';
    if (!r || r.error) {
      trip = null; drawRoute();
      return say(r && r.error === 'from' ? `We couldn’t find the From address “${from}”. Try adding the area and city.`
        : r && r.error === 'to' ? `We couldn’t find the To address “${to}”. Try adding the area and city.`
        : r && r.error === 'address' ? 'We couldn’t find one of those addresses. Try adding the area and city.'
        : r && r.error === 'route' ? 'There is no driving route between those places.'
        : 'We couldn’t plan the route just now. Check your connection and try again.', 'warn');
    }
    trip = r;
    drawRoute();
  });
  $('ex-swap').addEventListener('click', () => { const a = $('ex-from'), b = $('ex-to'); [a.value, b.value] = [b.value, a.value]; });
  $('ex-from-me').addEventListener('click', () => {
    if (!navigator.geolocation) return say('This browser can’t share your location.', 'warn');
    navigator.geolocation.getCurrentPosition(
      (pos) => { $('ex-from').value = `${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`; say(''); },
      (err) => say(err.code === 1 ? 'Location permission is off. Type your starting address instead.' : 'We couldn’t get your location. Type your starting address instead.', 'warn'),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  });

  drawChips();
  drawOff();
  setMode(location.hash === '#route' ? 'route' : 'near');
  addEventListener('resize', () => ready && maps.resize());
}
