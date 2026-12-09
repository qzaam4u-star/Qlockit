// Map provider integration (PRD 6.1). All place search and routing goes through
// this one file, so switching to Google Maps Platform later only changes this file.
//
// For local testing we use free, key-less services:
//   - Photon (photon.komoot.io) for place search / autocomplete (OpenStreetMap data)
//   - OSRM demo server (router.project-osrm.org) for driving routes
// These are fair-use demo services and are NOT meant for production traffic.

const PHOTON_URL = 'https://photon.komoot.io/api/';
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving/';
const TIMEOUT_MS = 12000;

// Bias search results toward Bengaluru.
const CITY_BIAS = { latitude: 12.9716, longitude: 77.5946 };
const CITY_BBOX = '77.30,12.70,77.90,13.25'; // minLon,minLat,maxLon,maxLat

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function placeLabel(p) {
  const parts = [p.name, p.street, p.district || p.locality || p.suburb, p.city || p.county];
  return [...new Set(parts.filter(Boolean))].slice(0, 3).join(', ');
}

// Location autocomplete and address search (PRD 4.3).
export async function searchPlaces(query) {
  const q = encodeURIComponent(query.trim());
  const url = `${PHOTON_URL}?q=${q}&limit=6&lang=en&lat=${CITY_BIAS.latitude}&lon=${CITY_BIAS.longitude}&bbox=${CITY_BBOX}`;
  const data = await fetchJson(url);
  return (data.features ?? []).map((f, i) => ({
    id: `${f.properties.osm_type ?? ''}${f.properties.osm_id ?? i}`,
    name: placeLabel(f.properties) || query,
    latitude: f.geometry.coordinates[1],
    longitude: f.geometry.coordinates[0],
  }));
}

function lonLat(p) {
  return `${p.longitude.toFixed(6)},${p.latitude.toFixed(6)}`;
}

// Route between FROM and TO, with up to `alternatives` extra routes (PRD 4.4).
// Returns [{ coordinates: [{latitude, longitude}], distanceKm, durationMin }].
export async function getRoutes(from, to, alternatives = 2) {
  const alt = alternatives > 0 ? `&alternatives=${alternatives}` : '';
  const url = `${OSRM_URL}${lonLat(from)};${lonLat(to)}?overview=full&geometries=geojson${alt}`;
  const data = await fetchJson(url);
  if (data.code !== 'Ok' || !data.routes?.length) throw new Error(data.code || 'NoRoute');
  return data.routes.slice(0, alternatives + 1).map((r) => ({
    coordinates: r.geometry.coordinates.map(([lon, lat]) => ({ latitude: lat, longitude: lon })),
    distanceKm: r.distance / 1000,
    durationMin: r.duration / 60,
  }));
}

// Driving distance of FROM -> restaurant -> TO, used to work out the real detour.
export async function getDistanceVia(from, via, to) {
  const url = `${OSRM_URL}${lonLat(from)};${lonLat(via)};${lonLat(to)}?overview=false`;
  const data = await fetchJson(url);
  if (data.code !== 'Ok' || !data.routes?.length) throw new Error(data.code || 'NoRoute');
  return data.routes[0].distance / 1000;
}
