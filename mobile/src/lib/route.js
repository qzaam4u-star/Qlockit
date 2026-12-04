import { restaurants } from '../data/restaurants';
import { distanceKm, visiblePartners } from './geo';

// Metres per degree near a given latitude (good enough inside one city).
function scale(lat) {
  return { kx: 111320 * Math.cos((lat * Math.PI) / 180), ky: 110540 };
}

// Shortest distance from a point to the route line, and how far along the route
// that closest spot is (PRD 4.4 steps 3-5).
export function pointToRoute(point, coords) {
  const { kx, ky } = scale(point.latitude);
  let best = { distKm: Infinity, alongKm: 0 };
  let travelled = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    // Segment endpoints in metres, relative to the point.
    const ax = (coords[i].longitude - point.longitude) * kx;
    const ay = (coords[i].latitude - point.latitude) * ky;
    const bx = (coords[i + 1].longitude - point.longitude) * kx;
    const by = (coords[i + 1].latitude - point.latitude) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const segLen2 = dx * dx + dy * dy;
    const segLen = Math.sqrt(segLen2);
    const t = segLen2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / segLen2));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const dist = Math.sqrt(cx * cx + cy * cy);
    if (dist < best.distKm * 1000) {
      best = { distKm: dist / 1000, alongKm: (travelled + t * segLen) / 1000 };
    }
    travelled += segLen;
  }
  return best;
}

// Explore Qlockit Maps search (PRD 6.3): partners inside the corridor around the
// route, in the order the customer will pass them.
export function findAlongRoute(route, { corridorKm, maxResults }, list = restaurants) {
  return visiblePartners(list)
    .map((r) => {
      const { distKm, alongKm } = pointToRoute(r, route.coordinates);
      return {
        ...r,
        distance_from_route_km: distKm,
        distance_from_start_km: alongKm,
        // Rough estimate (there and back). The exact detour is fetched when a restaurant is opened.
        detour_estimate_km: distKm * 2,
      };
    })
    .filter((r) => r.distance_from_route_km <= corridorKm)
    .sort((a, b) => a.distance_from_start_km - b.distance_from_start_km)
    .slice(0, maxResults);
}

// Used when the routing service is down (PRD section 8): a straight line between
// the two points, so the customer still gets a restaurant list.
export function straightLineRoute(from, to) {
  const steps = 20;
  const coordinates = Array.from({ length: steps + 1 }, (_, i) => ({
    latitude: from.latitude + ((to.latitude - from.latitude) * i) / steps,
    longitude: from.longitude + ((to.longitude - from.longitude) * i) / steps,
  }));
  return { coordinates, distanceKm: distanceKm(from, to), durationMin: null, approximate: true };
}
