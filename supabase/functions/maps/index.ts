// POST { action, ... } -> Google Maps Platform results for the Qlockit app.
// Keeps the Google server key on the server. Actions:
//   autocomplete { input, near?, session? }        -> { suggestions: [{ placeId, main, secondary }] }
//   place        { placeId, session? }             -> { latitude, longitude, address }
//   route        { from, to, via?, mode, alternatives? } -> { routes: [{ polyline, distanceM, durationS }] }
//   reverse      { point }                         -> { label }
// Secret: GOOGLE_MAPS_SERVER_KEY (restricted to Places API (New), Routes API, Geocoding API).
import { cors, json } from '../_shared/common.ts';

type Point = { latitude: number; longitude: number };

const MODES: Record<string, string> = { bike: 'TWO_WHEELER', car: 'DRIVE', walk: 'WALK' };

function point(v: unknown): Point | null {
  const p = v as Point;
  if (!p || typeof p.latitude !== 'number' || typeof p.longitude !== 'number') return null;
  if (Math.abs(p.latitude) > 90 || Math.abs(p.longitude) > 180) return null;
  return { latitude: p.latitude, longitude: p.longitude };
}

const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null);

async function google(url: string, key: string, init: RequestInit & { fieldMask?: string } = {}) {
  const headers: Record<string, string> = { 'X-Goog-Api-Key': key, 'Content-Type': 'application/json' };
  if (init.fieldMask) headers['X-Goog-FieldMask'] = init.fieldMask;
  const res = await fetch(url, { ...init, headers, signal: AbortSignal.timeout(10000) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message ?? `Google error ${res.status}`);
  return body;
}

async function autocomplete(key: string, b: Record<string, unknown>) {
  const input = text(b.input, 120);
  if (!input) return { suggestions: [] };
  const near = point(b.near);
  const req: Record<string, unknown> = { input, includedRegionCodes: ['in'], languageCode: 'en' };
  if (near) req.locationBias = { circle: { center: near, radius: 30000 } };
  const session = text(b.session, 64);
  if (session) req.sessionToken = session;
  const data = await google('https://places.googleapis.com/v1/places:autocomplete', key, {
    method: 'POST',
    body: JSON.stringify(req),
  });
  const suggestions = (data.suggestions ?? [])
    .map((s: any) => s.placePrediction)
    .filter(Boolean)
    .slice(0, 6)
    .map((p: any) => ({
      placeId: p.placeId,
      main: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
      secondary: p.structuredFormat?.secondaryText?.text ?? '',
    }));
  return { suggestions };
}

async function place(key: string, b: Record<string, unknown>) {
  const placeId = text(b.placeId, 300);
  if (!placeId || !/^[A-Za-z0-9_-]+$/.test(placeId)) throw new Error('Invalid place');
  const session = text(b.session, 64);
  const q = session ? `?sessionToken=${encodeURIComponent(session)}` : '';
  const data = await google(`https://places.googleapis.com/v1/places/${placeId}${q}`, key, {
    method: 'GET',
    fieldMask: 'location,formattedAddress',
  });
  if (!data.location) throw new Error('Place has no location');
  return { latitude: data.location.latitude, longitude: data.location.longitude, address: data.formattedAddress ?? '' };
}

async function route(key: string, b: Record<string, unknown>) {
  const from = point(b.from);
  const to = point(b.to);
  const via = b.via ? point(b.via) : null;
  if (!from || !to || (b.via && !via)) throw new Error('Invalid route points');
  const mode = MODES[String(b.mode)] ?? MODES.bike;
  const wp = (p: Point) => ({ location: { latLng: p } });
  const req: Record<string, unknown> = {
    origin: wp(from),
    destination: wp(to),
    travelMode: mode,
    // Alternatives are not allowed together with a stop in between.
    computeAlternativeRoutes: !via && b.alternatives === true,
    languageCode: 'en-IN',
    regionCode: 'IN',
    units: 'METRIC',
  };
  if (mode !== 'WALK') req.routingPreference = 'TRAFFIC_AWARE';
  if (via) req.intermediates = [wp(via)];
  const data = await google('https://routes.googleapis.com/directions/v2:computeRoutes', key, {
    method: 'POST',
    body: JSON.stringify(req),
    fieldMask: 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline',
  });
  const routes = (data.routes ?? []).map((r: any) => ({
    polyline: r.polyline?.encodedPolyline ?? '',
    distanceM: r.distanceMeters ?? 0,
    durationS: Number(String(r.duration ?? '0s').replace('s', '')),
  }));
  return { routes };
}

async function reverse(key: string, b: Record<string, unknown>) {
  const p = point(b.point);
  if (!p) throw new Error('Invalid point');
  const url =
    `https://maps.googleapis.com/maps/api/geocode/json?latlng=${p.latitude},${p.longitude}` +
    `&result_type=sublocality|locality|neighborhood&language=en&key=${encodeURIComponent(key)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const data = await res.json();
  const parts = data.results?.[0]?.address_components ?? [];
  const pick = (type: string) => parts.find((c: any) => c.types?.includes(type))?.long_name;
  const area = pick('sublocality_level_1') ?? pick('sublocality') ?? pick('neighborhood');
  const city = pick('locality');
  const label = [area, city].filter(Boolean).join(', ') || null;
  return { label };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  const key = Deno.env.get('GOOGLE_MAPS_SERVER_KEY');
  if (!key) return json({ error: 'Google Maps is not set up (GOOGLE_MAPS_SERVER_KEY missing).' }, 503);
  try {
    const b = await req.json();
    switch (b?.action) {
      case 'autocomplete':
        return json(await autocomplete(key, b));
      case 'place':
        return json(await place(key, b));
      case 'route':
        return json(await route(key, b));
      case 'reverse':
        return json(await reverse(key, b));
      default:
        return json({ error: 'Unknown action' }, 400);
    }
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
});
