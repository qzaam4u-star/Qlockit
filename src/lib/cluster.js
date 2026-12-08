// Groups restaurant pins that would overlap on screen into one count bubble.
// Grid clustering: fast enough for a few hundred partners on a phone.

// Below this span (about 1.3 km across) every outlet gets its own pin.
const NO_CLUSTER_LON_DELTA = 0.012;

// Where a pin is drawn (spreadDuplicates may nudge it a few metres).
export const pinLat = (r) => r.pin_latitude ?? r.latitude;
export const pinLon = (r) => r.pin_longitude ?? r.longitude;

export function clusterPins(items, region, { widthPx, heightPx, cellPx = 64, keepId = null } = {}) {
  if (!region || !widthPx || !heightPx || region.longitudeDelta <= NO_CLUSTER_LON_DELTA || items.length < 2) {
    return items.map((item) => ({ type: 'pin', key: item.restaurant_id, item }));
  }
  const cellLon = (region.longitudeDelta * cellPx) / widthPx;
  const cellLat = (region.latitudeDelta * cellPx) / heightPx;
  const cells = new Map();
  const out = [];

  for (const item of items) {
    // The selected outlet always keeps its own pin.
    if (item.restaurant_id === keepId) {
      out.push({ type: 'pin', key: item.restaurant_id, item });
      continue;
    }
    const k = `${Math.floor(pinLon(item) / cellLon)}:${Math.floor(pinLat(item) / cellLat)}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(item);
  }

  for (const [k, group] of cells) {
    if (group.length === 1) {
      out.push({ type: 'pin', key: group[0].restaurant_id, item: group[0] });
    } else {
      out.push({
        type: 'cluster',
        key: `c:${k}:${group.length}`,
        count: group.length,
        latitude: group.reduce((s, r) => s + pinLat(r), 0) / group.length,
        longitude: group.reduce((s, r) => s + pinLon(r), 0) / group.length,
        items: group,
      });
    }
  }
  return out;
}

// Outlets saved with exactly the same coordinates would hide each other at any zoom.
// Spread them on a small circle (about 12 m) so each pin can be tapped.
export function spreadDuplicates(items) {
  const seen = new Map();
  for (const r of items) {
    const k = `${r.latitude.toFixed(5)},${r.longitude.toFixed(5)}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  const used = new Map();
  return items.map((r) => {
    const k = `${r.latitude.toFixed(5)},${r.longitude.toFixed(5)}`;
    const total = seen.get(k);
    if (total < 2) return r;
    const i = used.get(k) ?? 0;
    used.set(k, i + 1);
    const angle = (2 * Math.PI * i) / total;
    const d = 0.00011;
    return {
      ...r,
      pin_latitude: r.latitude + d * Math.sin(angle),
      pin_longitude: r.longitude + (d * Math.cos(angle)) / Math.cos((r.latitude * Math.PI) / 180),
    };
  });
}
