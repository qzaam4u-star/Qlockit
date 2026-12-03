import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import LocationInput from '../../components/LocationInput';
import RouteMap from '../../components/RouteMap';
import RouteRestaurantCard from '../../components/RouteRestaurantCard';
import { bengaluruAreas, mapSettings } from '../../config/mapSettings';
import { distanceKm, formatKm, isOpenNow } from '../../lib/geo';
import { getDistanceVia, getRoutes } from '../../lib/mapProvider';
import { findAlongRoute, straightLineRoute } from '../../lib/route';
import { colors, shadow, font } from '../../theme';

const MAX_CORRIDOR_KM = 5;
const cuisines = ['South Indian', 'North Indian', 'Biryani', 'Chinese', 'Cafe'];
const area = (name) => {
  const a = bengaluruAreas.find((x) => x.name === name);
  return { id: a.name, ...a };
};

function formatDuration(min) {
  if (min == null) return '';
  const m = Math.round(min);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export default function ExploreScreen() {
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [locatingFrom, setLocatingFrom] = useState(false);
  const [phase, setPhase] = useState('input'); // 'input' | 'loading' | 'results'
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [activeRoute, setActiveRoute] = useState(0);
  const [corridorKm, setCorridorKm] = useState(mapSettings.route_corridor_km);
  const [filters, setFilters] = useState({ openNow: false, veg: false, offers: false, cuisine: null });
  const [sort, setSort] = useState('journey'); // 'journey' | 'closest'
  const [view, setView] = useState('map');
  const [selectedId, setSelectedId] = useState(null);
  const [detours, setDetours] = useState({});
  const searchRef = useRef(0);

  // "Use my current location" as the starting point (PRD 4.3).
  const pickCurrentLocationForFrom = async () => {
    setLocatingFrom(true);
    setError(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setError('Location permission is off. Type your starting point instead.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setFrom({ id: 'current', name: 'Current location', latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    } catch {
      setError("Couldn't get your location. Type your starting point instead.");
    } finally {
      setLocatingFrom(false);
    }
  };

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const chooseFrom = (place) => {
    setFrom(place);
    if (place) setError(null);
  };

  const chooseTo = (place) => {
    setTo(place);
    if (place) setError(null);
  };

  // PRD 4.4 / 6.3: get the route(s), then find partners along them.
  const findRestaurants = async (start = from, end = to) => {
    if (!start || !end) {
      setError('Choose both a FROM and a TO location from the suggestions.');
      return;
    }
    if (distanceKm(start, end) < 0.3) {
      setError('FROM and TO are the same place. Please choose two different locations.');
      return;
    }
    const search = ++searchRef.current;
    setError(null);
    setNotice(null);
    setPhase('loading');
    setSelectedId(null);
    setDetours({});
    setActiveRoute(0);
    setCorridorKm(mapSettings.route_corridor_km);
    try {
      const found = await getRoutes(start, end, mapSettings.route_alternatives);
      if (search !== searchRef.current) return;
      setRoutes(found);
      setPhase('results');
    } catch (e) {
      if (search !== searchRef.current) return;
      if (e.message === 'NoRoute' || e.message === 'NoSegment') {
        setError("We couldn't find a road route between these places. Please choose valid FROM and TO locations.");
        setPhase('input');
        return;
      }
      // Routing service is down: fall back to a straight line so the customer still gets a list (PRD 8).
      setRoutes([straightLineRoute(start, end)]);
      setNotice('Route service is unavailable, so results are based on a straight line between your places.');
      setPhase('results');
    }
  };

  const tryExample = () => {
    const a = area('Whitefield');
    const b = area('Electronic City');
    setFrom(a);
    setTo(b);
    findRestaurants(a, b);
  };

  const route = routes[activeRoute];

  const results = useMemo(() => {
    if (!route) return [];
    let list = findAlongRoute(route, { corridorKm, maxResults: mapSettings.route_max_results });
    if (filters.openNow) list = list.filter((r) => isOpenNow(r));
    if (filters.veg) list = list.filter((r) => r.pureVeg);
    if (filters.offers) list = list.filter((r) => r.offer);
    if (filters.cuisine) list = list.filter((r) => r.cuisine === filters.cuisine);
    if (sort === 'closest') list = [...list].sort((a, b) => a.distance_from_route_km - b.distance_from_route_km);
    return list;
  }, [route, corridorKm, filters, sort]);

  const selected = results.find((r) => r.restaurant_id === selectedId) ?? null;

  // Exact extra driving distance for the restaurant the customer is looking at (PRD 4.4 step 6).
  const selectRestaurant = async (id) => {
    setSelectedId(id);
    if (!id || !route || route.approximate) return;
    const key = `${activeRoute}:${id}`;
    if (detours[key]) return;
    const r = results.find((x) => x.restaurant_id === id);
    if (!r) return;
    setDetours((d) => ({ ...d, [key]: { status: 'loading' } }));
    try {
      const via = await getDistanceVia(from, r, to);
      setDetours((d) => ({ ...d, [key]: { status: 'done', km: Math.max(0, via - route.distanceKm) } }));
    } catch {
      setDetours((d) => ({ ...d, [key]: { status: 'error' } }));
    }
  };

  const toggle = (key) => setFilters((f) => ({ ...f, [key]: !f[key] }));

  // ---------- Input: FROM / TO ----------
  if (phase !== 'results') {
    return (
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <LocationInput
            label="FROM"
            dotColor={colors.open}
            value={from}
            onChange={chooseFrom}
            onUseCurrentLocation={pickCurrentLocationForFrom}
            locating={locatingFrom}
          />
          <View style={styles.swapRow}>
            <View style={styles.swapLine} />
            <Pressable style={styles.swapBtn} onPress={swap} accessibilityLabel="Swap FROM and TO">
              <Text style={styles.swapText}>⇅ Swap</Text>
            </Pressable>
            <View style={styles.swapLine} />
          </View>
          <LocationInput label="TO" dotColor={colors.closed} value={to} onChange={chooseTo} />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={[styles.findBtn, phase === 'loading' && { opacity: 0.7 }]}
            onPress={() => findRestaurants()}
            disabled={phase === 'loading'}
          >
            {phase === 'loading' ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.findText}>Find Restaurants Along Route</Text>
            )}
          </Pressable>
        </View>

        <View style={[styles.card, { marginTop: 16 }]}>
          <Text style={styles.infoTitle}>🍱 Food stop along your journey</Text>
          <Text style={styles.infoText}>
            Tell us where you start and where you’re going. We’ll show Qlockit partner restaurants within{' '}
            {mapSettings.route_corridor_km} km of your route, so you can pre-order and pick up on the way without waiting.
          </Text>
          <Pressable onPress={tryExample} style={styles.exampleBtn} disabled={phase === 'loading'}>
            <Text style={styles.link}>Try: Whitefield → Electronic City ›</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  // ---------- Results ----------
  const nextCorridor = corridorKm < MAX_CORRIDOR_KM ? corridorKm + 1 : null;

  const header = (
    <View style={styles.header}>
      <View style={styles.summaryRow}>
        <Text style={styles.summary} numberOfLines={1}>
          🟢 {from.name}  →  🔴 {to.name}
        </Text>
        <Pressable onPress={() => setPhase('input')} hitSlop={8}>
          <Text style={styles.link}>Edit</Text>
        </Pressable>
      </View>

      {routes.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
          {routes.map((r, i) => (
            <Pressable
              key={i}
              onPress={() => { setActiveRoute(i); setSelectedId(null); }}
              style={[styles.chip, activeRoute === i && styles.chipActive]}
            >
              <Text style={[styles.chipText, activeRoute === i && styles.chipTextActive]}>
                {i === 0 ? 'Fastest' : `Route ${i + 1}`} · {formatKm(r.distanceKm)} · {formatDuration(r.durationMin)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Text style={styles.routeInfo}>
          {route.approximate ? 'Straight line' : 'Route'} · {formatKm(route.distanceKm)}
          {route.durationMin != null ? ` · ${formatDuration(route.durationMin)}` : ''}
        </Text>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
        <Pressable
          onPress={() => setSort((s) => (s === 'journey' ? 'closest' : 'journey'))}
          style={[styles.chip, styles.sortChip]}
        >
          <Text style={styles.chipText}>⇅ {sort === 'journey' ? 'In journey order' : 'Closest to route'}</Text>
        </Pressable>
        <FilterChip label="Open now" on={filters.openNow} onPress={() => toggle('openNow')} />
        <FilterChip label="Veg" on={filters.veg} onPress={() => toggle('veg')} />
        <FilterChip label="Offers" on={filters.offers} onPress={() => toggle('offers')} />
        {cuisines.map((c) => (
          <FilterChip
            key={c}
            label={c}
            on={filters.cuisine === c}
            onPress={() => setFilters((f) => ({ ...f, cuisine: f.cuisine === c ? null : c }))}
          />
        ))}
      </ScrollView>

      <View style={styles.toggleRow}>
        <Text style={styles.count}>
          {results.length} {results.length === 1 ? 'restaurant' : 'restaurants'} within {corridorKm} km of route
        </Text>
        <View style={styles.toggle}>
          {['map', 'list'].map((v) => (
            <Pressable key={v} onPress={() => setView(v)} style={[styles.toggleBtn, view === v && styles.toggleActive]}>
              <Text style={[styles.toggleText, view === v && styles.toggleTextActive]}>{v === 'map' ? 'Map' : 'List'}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </View>
  );

  const empty = (
    <View style={styles.emptyBox}>
      <Text style={styles.infoTitle}>No partner restaurants along this route</Text>
      <Text style={styles.infoText}>
        {filters.openNow || filters.veg || filters.offers || filters.cuisine
          ? 'Try removing some filters, or search a little further from the route.'
          : 'Try searching a little further from the route.'}
      </Text>
      {nextCorridor ? (
        <Pressable style={styles.findBtn} onPress={() => setCorridorKm(nextCorridor)}>
          <Text style={styles.findText}>Search within {nextCorridor} km of route</Text>
        </Pressable>
      ) : null}
    </View>
  );

  const detourFor = (r) => detours[`${activeRoute}:${r.restaurant_id}`];

  return (
    <View style={{ flex: 1 }}>
      {header}
      {view === 'map' ? (
        <View style={{ flex: 1 }}>
          <RouteMap
            from={from}
            to={to}
            routes={routes}
            activeRoute={activeRoute}
            onSelectRoute={(i) => { setActiveRoute(i); setSelectedId(null); }}
            restaurants={results}
            selectedId={selectedId}
            onSelect={selectRestaurant}
          />
          {results.length === 0 ? <View style={styles.overlayTop}>{empty}</View> : null}
          {selected ? (
            <View style={styles.overlayBottom}>
              <RouteRestaurantCard
                restaurant={selected}
                detour={detourFor(selected)}
                onClose={() => setSelectedId(null)}
                floating
              />
            </View>
          ) : null}
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(r) => r.restaurant_id}
          contentContainerStyle={{ padding: 16 }}
          ListEmptyComponent={empty}
          renderItem={({ item }) => <RouteRestaurantCard restaurant={item} detour={detourFor(item)} />}
        />
      )}
    </View>
  );
}

function FilterChip({ label, on, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipActive]}>
      <Text style={[styles.chipText, on && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 14, ...shadow },
  swapRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 6 },
  swapLine: { flex: 1, height: 1, backgroundColor: colors.border },
  swapBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginHorizontal: 8 },
  swapText: { fontSize: 13, fontFamily: font.bold, color: colors.primary },
  error: { marginTop: 10, fontSize: 14, fontFamily: font.regular, color: colors.closed },
  findBtn: { marginTop: 14, backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  findText: { color: '#fff', fontSize: 16, fontFamily: font.bold },
  infoTitle: { fontSize: 16, fontFamily: font.bold, color: colors.text },
  infoText: { marginTop: 6, fontSize: 14, fontFamily: font.regular, color: colors.muted, lineHeight: 20 },
  exampleBtn: { marginTop: 12 },
  link: { color: colors.primary, fontFamily: font.semibold, fontSize: 14 },
  header: { backgroundColor: colors.card, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summary: { flex: 1, fontSize: 14, fontFamily: font.semibold, color: colors.text, marginRight: 8 },
  routeInfo: { marginTop: 6, fontSize: 13, fontFamily: font.regular, color: colors.muted },
  chips: { marginTop: 8, flexGrow: 0 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginRight: 8, backgroundColor: colors.card },
  sortChip: { borderColor: colors.primary },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontFamily: font.semibold, color: colors.text },
  chipTextActive: { color: '#fff' },
  toggleRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontSize: 13, fontFamily: font.regular, color: colors.muted, flex: 1 },
  toggle: { flexDirection: 'row', backgroundColor: colors.background, borderRadius: 10, padding: 2 },
  toggleBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  toggleActive: { backgroundColor: colors.card, ...shadow },
  toggleText: { fontSize: 13, fontFamily: font.semibold, color: colors.muted },
  toggleTextActive: { color: colors.text },
  notice: { marginTop: 8, padding: 8, borderRadius: 8, backgroundColor: colors.offerBg, color: colors.offer, fontSize: 13, fontFamily: font.regular },
  emptyBox: { backgroundColor: colors.card, borderRadius: 14, padding: 16, ...shadow },
  overlayTop: { position: 'absolute', left: 16, right: 16, top: 16 },
  overlayBottom: { position: 'absolute', left: 12, right: 12, bottom: 12 },
});
