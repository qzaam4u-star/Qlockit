// Saves a snapshot of Qlockit's live partner stalls to data/partners.json.
//
// The website always tries the live list first (https://qlockit.in/api/vendors).
// This snapshot is only shown when the live list can't be reached, for example
// when the site is opened from a different domain or offline. Run it whenever
// stalls are added or changed:
//
//   node scripts/update-partners.mjs
//
// Needs Node.js 18 or newer.

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://qlockit.in/api/vendors';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'partners.json');
// Every available dish: the ordering preview shows each stall's full menu.
const fullMenu = (menu) => menu.filter((m) => m.isAvailable !== false);

// Opening hours, prep time, order types and map position come from each stall's own page.
// Contact details (mobile, email) are not saved.
async function details(id) {
  try {
    const r = await fetch(`${API}/${encodeURIComponent(id)}`, { headers: { Accept: 'application/json' } });
    if (!r.ok) return {};
    const v = (await r.json()).data || {};
    return {
      openingTime: v.openingTime || null,
      closingTime: v.closingTime || null,
      averagePrepTime: v.averagePrepTime ?? null,
      offersDineIn: v.offersDineIn !== false,
      offersTakeaway: v.offersTakeaway !== false,
      latitude: v.latitude ?? null,
      longitude: v.longitude ?? null,
    };
  } catch {
    return {};
  }
}

const res = await fetch(API, { headers: { Accept: 'application/json' } });
if (!res.ok) throw new Error(`${API} answered HTTP ${res.status}`);
const body = await res.json();
if (!body.success || !Array.isArray(body.data)) throw new Error('Unexpected response from ' + API);

const stalls = await Promise.all(body.data.map(async (v) => ({
  id: v.id,
  name: (v.outletName || v.name || '').trim(),
  vendorType: v.vendorType,
  address: v.address || '',
  city: v.city || '',
  description: v.storeDescription || '',
  image: v.coverImage || v.image || v.profileImage || '',
  profileImage: v.profileImage || '',
  gallery: Array.isArray(v.gallery) ? v.gallery : [],
  startingPrice: v.startingPrice ?? null,
  rating: Number(v.averageRating ?? v.rating ?? 0),
  reviews: Number(v.totalReviews ?? v.reviewsCount ?? 0),
  openStatus: v.openStatus || '',
  directionsUrl: v.directionsUrl || '',
  locationUrl: v.locationUrl || '',
  menuCount: Array.isArray(v.menu) ? v.menu.length : 0,
  categories: [...new Set((v.menu || []).map((m) => (m.category || '').trim()).filter(Boolean))],
  ...(await details(v.id)),
  menu: fullMenu(v.menu || []).map((m) => ({
    id: m.id,
    name: (m.name || '').trim(),
    category: (m.category || '').trim(),
    description: (m.description || '').trim(),
    price: m.price,
    originalPrice: m.originalPrice ?? null,
    imageUrl: m.imageUrl || '',
    prepTime: m.prepTime ?? null,
  })),
})));

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({ savedAt: new Date().toISOString(), source: API, data: stalls }, null, 2) + '\n');
console.log(`Saved ${stalls.length} stall(s) to ${OUT}`);
