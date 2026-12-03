import { restaurants } from '../data/restaurants';

// Straight-line distance between two points in km (haversine formula).
export function distanceKm(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatKm(km) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

function hasValidCoordinates(r) {
  return (
    typeof r.latitude === 'number' &&
    typeof r.longitude === 'number' &&
    Math.abs(r.latitude) <= 90 &&
    Math.abs(r.longitude) <= 180
  );
}

// Only active, approved partners with valid coordinates (PRD NEAR-02, NEAR-10, 5.3).
export function visiblePartners(list = restaurants) {
  return list.filter((r) => r.is_active && r.is_approved && hasValidCoordinates(r));
}

// Restaurants an admin must fix: missing or invalid coordinates (PRD 3.4, 8).
export function restaurantsMissingCoordinates(list = restaurants) {
  return list.filter((r) => !hasValidCoordinates(r));
}

// Nearby search logic (PRD 6.3): filter by radius and sort by distance.
export function findNearby(origin, radiusKm, list = restaurants) {
  return visiblePartners(list)
    .map((r) => ({ ...r, distance_km: distanceKm(origin, r) }))
    .filter((r) => r.distance_km <= radiusKm)
    .sort((a, b) => a.distance_km - b.distance_km);
}

// Opening hours are in IST, whatever the phone's time zone is.
function nowInIstMinutes(date = new Date()) {
  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  return (utcMinutes + 330) % 1440;
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// Same opening and closing time (e.g. "00:00"-"00:00") means open 24 hours.
function isOpen24Hours(r) {
  return r.opens === r.closes;
}

export function isOpenNow(r, date = new Date()) {
  if (isOpen24Hours(r)) return true;
  const now = nowInIstMinutes(date);
  const open = toMinutes(r.opens);
  const close = toMinutes(r.closes);
  return close > open ? now >= open && now < close : now >= open || now < close;
}

function to12h(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

// Operating timings, e.g. "7:00 AM – 10:30 PM" or "Open 24 hours".
export function timingsText(r) {
  if (isOpen24Hours(r)) return 'Open 24 hours';
  return `${to12h(r.opens)} – ${to12h(r.closes)}`;
}

// "Open · closes 10:30 PM" or "Closed · opens 7:00 AM" (PRD section 8).
export function openStatusText(r, date = new Date()) {
  if (isOpen24Hours(r)) return 'Open 24 hours';
  return isOpenNow(r, date) ? `Open · closes ${to12h(r.closes)}` : `Closed · opens ${to12h(r.opens)}`;
}

// A map region that fits a center point and radius.
export function regionFor(center, radiusKm) {
  const latDelta = (radiusKm * 2.4) / 111;
  const lonDelta = latDelta / Math.cos((center.latitude * Math.PI) / 180);
  return { latitude: center.latitude, longitude: center.longitude, latitudeDelta: latDelta, longitudeDelta: lonDelta };
}
