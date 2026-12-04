// Saves a snapshot of Qlockit's live partner stalls to website/data/partners.json.
//
// The website always tries the live list first (https://qlockit.in/api/vendors).
// This snapshot is only shown when the live list can't be reached, for example
// when the site is opened from a different domain or offline. Run it whenever
// stalls are added or changed:
//
//   node website/scripts/update-partners.mjs
//
// Needs Node.js 18 or newer.

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://qlockit.in/api/vendors';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'partners.json');
const PER_CATEGORY = 3; // menu items kept from each category, enough for "popular dishes"

// A few available dishes from every category, so the website shows a varied mix.
function sampleMenu(menu) {
  const perCategory = new Map();
  return menu.filter((m) => {
    if (m.isAvailable === false) return false;
    const key = (m.category || '').trim();
    const n = perCategory.get(key) || 0;
    perCategory.set(key, n + 1);
    return n < PER_CATEGORY;
  });
}

const res = await fetch(API, { headers: { Accept: 'application/json' } });
if (!res.ok) throw new Error(`${API} answered HTTP ${res.status}`);
const body = await res.json();
if (!body.success || !Array.isArray(body.data)) throw new Error('Unexpected response from ' + API);

const stalls = body.data.map((v) => ({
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
  menu: sampleMenu(v.menu || []).map((m) => ({
    id: m.id,
    name: (m.name || '').trim(),
    category: (m.category || '').trim(),
    price: m.price,
    originalPrice: m.originalPrice ?? null,
    imageUrl: m.imageUrl || '',
    prepTime: m.prepTime ?? null,
  })),
}));

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({ savedAt: new Date().toISOString(), source: API, data: stalls }, null, 2) + '\n');
console.log(`Saved ${stalls.length} stall(s) to ${OUT}`);
