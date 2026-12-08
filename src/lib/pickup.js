// Along my route: when will the customer reach a stop, and will the food be ready?
// Pure functions so they can be tested without a phone.

// Rough speed for the short hop between the route and an outlet (km/h, city traffic).
const HOP_SPEED_KMH = { bike: 22, car: 18, walk: 4.8 };

// Food is "a short wait" if it is ready at most this many minutes after the customer arrives.
export const SHORT_WAIT_MIN = 10;
// Food that would sit longer than this before the customer arrives is "early": suggest ordering later.
export const EARLY_MIN = 10;

// Minutes from the start of the trip until the customer reaches the outlet.
// `route` is { distanceKm, durationMin }, `stop` has distance_from_start_km and
// distance_from_route_km. `detourMin` is the exact extra time if known.
export function etaToStopMin(route, stop, mode = 'bike', detourMin = null) {
  if (!route || route.durationMin == null || !route.distanceKm) return null;
  const share = Math.min(1, Math.max(0, stop.distance_from_start_km / route.distanceKm));
  const alongMin = route.durationMin * share;
  // Half of the detour is spent getting to the outlet, half getting back to the route.
  const hopMin =
    detourMin != null
      ? detourMin / 2
      : ((stop.distance_from_route_km ?? 0) / (HOP_SPEED_KMH[mode] ?? HOP_SPEED_KMH.bike)) * 60;
  return alongMin + hopMin;
}

// Rough extra minutes for the detour (there and back) before the exact route is known.
export function estimatedDetourMin(stop, mode = 'bike') {
  const speed = HOP_SPEED_KMH[mode] ?? HOP_SPEED_KMH.bike;
  return ((stop.distance_from_route_km ?? 0) * 2 * 1.2 * 60) / speed;
}

// Compares prep time with travel time.
//   ready  – food is ready by the time the customer arrives (and not much earlier)
//   early  – it would wait more than EARLY_MIN minutes: order nearer the time for fresh food
//   wait   – ready up to SHORT_WAIT_MIN minutes after they arrive (waitMin says how long)
//   later  – much longer than the trip: suggest ordering for later
//   closed – the outlet is closed now
//   unknown – no travel time (route service down)
export function readiness({ prepMin, etaMin, open = true }) {
  if (!open) return { kind: 'closed' };
  if (etaMin == null || prepMin == null) return { kind: 'unknown' };
  const gap = prepMin - etaMin;
  if (gap <= 0) {
    const spareMin = Math.floor(-gap);
    return spareMin > EARLY_MIN ? { kind: 'early', spareMin } : { kind: 'ready', spareMin };
  }
  if (gap <= SHORT_WAIT_MIN) return { kind: 'wait', waitMin: Math.ceil(gap) };
  return { kind: 'later', waitMin: Math.ceil(gap) };
}

// Order now → food ready → customer arrives, as clock times. `bestOrderAt` is the latest
// time to order so the food is ready just as the customer arrives (never before now).
export function pickupPlan({ now = new Date(), prepMin, etaMin }) {
  const at = (min) => new Date(now.getTime() + Math.round(min) * 60000);
  const readyAt = at(prepMin ?? 0);
  const arriveAt = at(etaMin ?? 0);
  const bestOrderAt = at(Math.max(0, (etaMin ?? 0) - (prepMin ?? 0)));
  return { orderAt: now, readyAt, arriveAt, bestOrderAt, collectAt: readyAt > arriveAt ? readyAt : arriveAt };
}

// "6:41 PM" (phone's local time; Qlockit phones are on IST).
export function clockText(date) {
  const h = date.getHours();
  const m = date.getMinutes();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function minutesText(min) {
  if (min == null) return '';
  const m = Math.max(1, Math.round(min));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
