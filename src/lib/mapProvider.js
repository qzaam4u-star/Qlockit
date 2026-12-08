// Map provider integration (PRD 6.1). All place search and routing goes through this file.
//
// LIVE mode (Supabase keys set): Google Maps Platform through the `maps` Edge Function,
// so the Google server key never ships inside the app:
//   - Places API (New) autocomplete + place location
//   - Routes API (bike / car / walk routes, ETA, routes via a restaurant)
//   - Geocoding API (area name for the customer's location)
// DEMO mode, or if Google fails: free key-less services, fine for testing only:
//   - Photon (photon.komoot.io) for place search (OpenStreetMap data)
//   - OSRM demo server (router.project-osrm.org) for driving routes
import { isBackend, supabase } from './supabase';
import { decodePolyline } from './polyline';

const PHOTON_URL = 'https://photon.komoot.io/api/';
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving/';
const TIMEOUT_MS = 12000;

// Travel modes for Along my route. Google supports two-wheeler routes in India.
export const TRAVEL_MODES = [
  { key: 'bike', label: 'Bike', icon: 'bicycle' },
  { key: 'car', label: 'Car', icon: 'car' },
  { key: 'walk', label: 'Walk', icon: 'walk' },
];
export const DEFAULT_TRAVEL_MODE = 'bike';

// Bias search results toward the city when we don't know where the customer is.
const CITY_BIAS = { latitude: 12.9716, longitude: 77.5946 };

// After Google fails once (function not deployed, key missing), use the fallback for a while.
let googleDownUntil = 0;
const GOOGLE_RETRY_MS = 5 * 60 * 1000;

function googleAvailable() {
  return isBackend && Date.now() > googleDownUntil;
}

async function callGoogle(body) {
  const { data, error } = await supabase.functions.invoke('maps', { body });
  if (error || !data || data.error) {
    googleDownUntil = Date.now() + GOOGLE_RETRY_MS;
    throw new Error(data?.error ?? error?.message ?? 'Google Maps unavailable');
  }
  return data;
}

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

// A new token per search session keeps Google autocomplete billing low.
export function newSearchSession() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ----- Place search (PRD 4.3) -----

function photonLabel(p) {
  const parts = [p.name, p.street, p.district || p.locality || p.suburb, p.city || p.county];
  return [...new Set(parts.filter(Boolean))].slice(0, 3).join(', ');
}

async function photonSearch(query, near) {
  const bias = near ?? CITY_BIAS;
  const q = encodeURIComponent(query.trim());
  const data = await fetchJson(`${PHOTON_URL}?q=${q}&limit=6&lang=en&lat=${bias.latitude}&lon=${bias.longitude}`);
  return (data.features ?? []).map((f, i) => ({
    id: `${f.properties.osm_type ?? ''}${f.properties.osm_id ?? i}`,
    name: photonLabel(f.properties) || query,
    latitude: f.geometry.coordinates[1],
    longitude: f.geometry.coordinates[0],
  }));
}

// Suggestions for a typed address. Google results carry a placeId and get their
// coordinates from resolvePlace() when the customer picks one.
export async function searchPlaces(query, { near = null, session = null } = {}) {
  if (googleAvailable()) {
    try {
      const data = await callGoogle({ action: 'autocomplete', input: query.trim(), near: near ?? CITY_BIAS, session });
      return (data.suggestions ?? []).map((s) => ({
        id: s.placeId,
        placeId: s.placeId,
        name: s.main,
        secondary: s.secondary,
      }));
    } catch {
      // fall through to the free search
    }
  }
  return photonSearch(query, near);
}

// Adds latitude/longitude to a chosen suggestion.
export async function resolvePlace(place, { session = null } = {}) {
  if (place.latitude != null && place.longitude != null) return place;
  const data = await callGoogle({ action: 'place', placeId: place.placeId, session });
  return { ...place, latitude: data.latitude, longitude: data.longitude };
}

// Short area name for a point ("Ameenpur, Hyderabad"), or null.
export async function areaName(point) {
  if (!googleAvailable()) return null;
  try {
    const data = await callGoogle({ action: 'reverse', point: { latitude: point.latitude, longitude: point.longitude } });
    return data.label ?? null;
  } catch {
    return null;
  }
}

// ----- Routes (PRD 4.4) -----
// Every route: { coordinates: [{latitude, longitude}], distanceKm, durationMin, provider, approximateTime }

function lonLat(p) {
  return `${p.longitude.toFixed(6)},${p.latitude.toFixed(6)}`;
}

const pt = (p) => ({ latitude: p.latitude, longitude: p.longitude });

function fromGoogle(r) {
  return {
    coordinates: decodePolyline(r.polyline),
    distanceKm: r.distanceM / 1000,
    durationMin: r.durationS / 60,
    provider: 'google',
  };
}

// OSRM's demo server only knows car routes. For walking, keep the line but use walking speed.
function fromOsrm(r, mode) {
  const distanceKm = r.distance / 1000;
  return {
    coordinates: r.geometry ? r.geometry.coordinates.map(([lon, lat]) => ({ latitude: lat, longitude: lon })) : [],
    distanceKm,
    durationMin: mode === 'walk' ? (distanceKm / 4.8) * 60 : r.duration / 60,
    provider: 'osrm',
    approximateTime: mode !== 'car',
  };
}

// Route between FROM and TO, with up to `alternatives` extra routes.
export async function getRoutes(from, to, { mode = DEFAULT_TRAVEL_MODE, alternatives = 2 } = {}) {
  if (googleAvailable()) {
    try {
      const data = await callGoogle({ action: 'route', from: pt(from), to: pt(to), mode, alternatives: alternatives > 0 });
      if (data.routes?.length) return data.routes.slice(0, alternatives + 1).map(fromGoogle);
      throw new Error('NoRoute');
    } catch (e) {
      if (e.message === 'NoRoute') throw e;
    }
  }
  const alt = alternatives > 0 ? `&alternatives=${alternatives}` : '';
  const data = await fetchJson(`${OSRM_URL}${lonLat(from)};${lonLat(to)}?overview=full&geometries=geojson${alt}`);
  if (data.code !== 'Ok' || !data.routes?.length) throw new Error(data.code || 'NoRoute');
  return data.routes.slice(0, alternatives + 1).map((r) => fromOsrm(r, mode));
}

// FROM -> restaurant -> TO, used for the exact detour and to draw it on the map.
export async function getRouteVia(from, via, to, { mode = DEFAULT_TRAVEL_MODE } = {}) {
  if (googleAvailable()) {
    try {
      const data = await callGoogle({ action: 'route', from: pt(from), to: pt(to), via: pt(via), mode, alternatives: false });
      if (data.routes?.length) return fromGoogle(data.routes[0]);
    } catch {
      // fall through
    }
  }
  const data = await fetchJson(`${OSRM_URL}${lonLat(from)};${lonLat(via)};${lonLat(to)}?overview=full&geometries=geojson`);
  if (data.code !== 'Ok' || !data.routes?.length) throw new Error(data.code || 'NoRoute');
  return fromOsrm(data.routes[0], mode);
}
