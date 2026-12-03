// Map settings that the Qlockit admin panel will control (PRD sections 3.4, 5.1, 6.2).
// For now they live here; later they will be loaded from GET /admin/maps/settings.
export const mapSettings = {
  nearby_enabled: true,
  nearby_default_radius_km: 5,
  nearby_min_radius_km: 1,
  nearby_max_radius_km: 25,
  nearby_customer_radius_selection: true,

  route_maps_enabled: true,
  route_corridor_km: 1,
  route_max_results: 30,
  route_alternatives: 2,
};

// Radius choices shown to the customer, limited to the admin's min/max.
export function radiusOptions(settings = mapSettings) {
  const presets = [1, 2, 5, 10, 15, 25];
  const opts = presets.filter(
    (km) => km >= settings.nearby_min_radius_km && km <= settings.nearby_max_radius_km
  );
  if (!opts.includes(settings.nearby_default_radius_km)) {
    opts.push(settings.nearby_default_radius_km);
    opts.sort((a, b) => a - b);
  }
  return opts;
}

// Fallback locations when the customer denies location permission or GPS is unavailable (PRD section 8).
export const bengaluruAreas = [
  { name: 'Indiranagar', latitude: 12.9719, longitude: 77.6412 },
  { name: 'Koramangala', latitude: 12.9352, longitude: 77.6245 },
  { name: 'MG Road', latitude: 12.9756, longitude: 77.6066 },
  { name: 'Whitefield', latitude: 12.9698, longitude: 77.75 },
  { name: 'HSR Layout', latitude: 12.9116, longitude: 77.6474 },
  { name: 'Jayanagar', latitude: 12.925, longitude: 77.5938 },
  { name: 'Electronic City', latitude: 12.8452, longitude: 77.6602 },
];
