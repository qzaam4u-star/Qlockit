import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import LocationInput from '../../components/LocationInput';
import CardCarousel from '../../components/map/CardCarousel';
import { RouteStopCard } from '../../components/map/MapCards';
import { Chip, ChipRow, MapButton, MapModeSwitch, PrimaryButton } from '../../components/map/MapControls';
import RouteMap from '../../components/RouteMap';
import { bengaluruAreas, mapSettings } from '../../config/mapSettings';
import { openNavigationVia } from '../../lib/directions';
import { distanceKm, formatKm, isOpenNow } from '../../lib/geo';
import { DEFAULT_TRAVEL_MODE, getRouteVia, getRoutes, TRAVEL_MODES } from '../../lib/mapProvider';
import { estimatedDetourMin, etaToStopMin, minutesText, pickupPlan, readiness } from '../../lib/pickup';
import { findAlongRoute, straightLineRoute } from '../../lib/route';
import { colors, font, mapColors, shadow } from '../../theme';

const MAX_CORRIDOR_KM = 5;
const cuisines = ['South Indian', 'North Indian', 'Biryani', 'Chinese', 'Cafe'];
const area = (name) => {
  const a = bengaluruAreas.find((x) => x.name === name);
  return { id: a.name, ...a };
};
const modeLabel = (m) => TRAVEL_MODES.find((x) => x.key === m)?.label.toLowerCase() ?? '';

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef(null);
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [mode, setMode] = useState(DEFAULT_TRAVEL_MODE);
  const [locatingFrom, setLocatingFrom] = useState(false);
  const [phase, setPhase] = useState('input'); // 'input' | 'loading' | 'results'
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [routeMode, setRouteMode] = useState(DEFAULT_TRAVEL_MODE);
  const [activeRoute, setActiveRoute] = useState(0);
  const [corridorKm, setCorridorKm] = useState(mapSettings.route_corridor_km);
  const [filters, setFilters] = useState({ openNow: false, veg: false, offers: false, cuisine: null });
  const [sort, setSort] = useState('journey'); // 'journey' | 'closest'
  const [view, setView] = useState('map');
  const [selectedId, setSelectedId] = useState(null);
  const [detours, setDetours] = useState({});
  const [now, setNow] = useState(() => new Date());
  const [headerH, setHeaderH] = useState(170);
  const [bottomH, setBottomH] = useState(190);
  const searchRef = useRef(0);

  // Clock times on the cards stay current while the results are open.
  useEffect(() => {
    if (phase !== 'results') return undefined;
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, [phase]);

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
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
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

  // PRD 4.4 / 6.3: get the route(s), then find partners along them.
  const findRestaurants = async (start = from, end = to, travel = mode) => {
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
      const found = await getRoutes(start, end, { mode: travel, alternatives: mapSettings.route_alternatives });
      if (search !== searchRef.current) return;
      setRoutes(found);
      setRouteMode(travel);
      setNow(new Date());
      if (found[0]?.approximateTime) {
        setNotice(`Times are estimates: exact ${modeLabel(travel)} routes need Google Maps.`);
      }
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
      setRouteMode(travel);
      setNotice('Route service is unavailable, so results are based on a straight line between your places.');
      setPhase('results');
    }
  };

  const changeMode = (m) => {
    setMode(m);
    if (phase === 'results') findRestaurants(from, to, m);
  };

  const tryExample = () => {
    const a = area('Whitefield');
    const b = area('Electronic City');
    setFrom(a);
    setTo(b);
    findRestaurants(a, b);
  };

  const route = routes[activeRoute];
  const detourKey = (id) => `${activeRoute}:${routeMode}:${id}`;

  const stops = useMemo(() => {
    if (!route) return [];
    let list = findAlongRoute(route, { corridorKm, maxResults: mapSettings.route_max_results });
    if (filters.openNow) list = list.filter((r) => isOpenNow(r));
    if (filters.veg) list = list.filter((r) => r.pureVeg);
    if (filters.offers) list = list.filter((r) => r.offer);
    if (filters.cuisine) list = list.filter((r) => r.cuisine === filters.cuisine);
    list = list.map((r, i) => {
      const det = detours[`${activeRoute}:${routeMode}:${r.restaurant_id}`];
      const exact = det?.status === 'done';
      const etaMin = route.durationMin == null ? null : etaToStopMin(route, r, routeMode, exact ? det.min : null);
      return {
        ...r,
        stopNumber: i + 1,
        etaMin,
        detour: {
          min: exact ? det.min : estimatedDetourMin(r, routeMode),
          km: exact ? det.km : null,
          exact,
          loading: det?.status === 'loading',
        },
        ready: readiness({ prepMin: r.prepMins, etaMin, open: isOpenNow(r, now) }),
        plan: pickupPlan({ now, prepMin: r.prepMins, etaMin }),
      };
    });
    if (sort === 'closest') list = [...list].sort((a, b) => a.distance_from_route_km - b.distance_from_route_km);
    return list;
  }, [route, corridorKm, filters, sort, detours, activeRoute, routeMode, now]);

  const selected = stops.find((r) => r.restaurant_id === selectedId) ?? null;
  const selectedIndex = stops.findIndex((r) => r.restaurant_id === selectedId);
  const viaRoute = selected ? detours[detourKey(selected.restaurant_id)] : null;

  // Exact detour (time, distance and the path) for the stop the customer is looking at (PRD 4.4 step 6).
  const selectStop = useCallback(
    async (id) => {
      setSelectedId(id);
      if (!id || !route) return;
      const r = stops.find((x) => x.restaurant_id === id);
      if (!r) return;
      mapRef.current?.focus(r);
      if (route.approximate) return;
      const key = `${activeRoute}:${routeMode}:${id}`;
      if (detours[key]) return;
      setDetours((d) => ({ ...d, [key]: { status: 'loading' } }));
      try {
        const via = await getRouteVia(from, r, to, { mode: routeMode });
        setDetours((d) => ({
          ...d,
          [key]: {
            status: 'done',
            min: Math.max(0, via.durationMin - route.durationMin),
            km: Math.max(0, via.distanceKm - route.distanceKm),
            coordinates: via.coordinates,
          },
        }));
      } catch {
        setDetours((d) => ({ ...d, [key]: { status: 'error' } }));
      }
    },
    [route, stops, activeRoute, routeMode, detours, from, to]
  );

  const toggle = (key) => {
    setFilters((f) => ({ ...f, [key]: !f[key] }));
    setSelectedId(null);
  };

  // ---------- Input: FROM / TO ----------
  if (phase !== 'results') {
    return (
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]} keyboardShouldPersistTaps="handled">
        <MapModeSwitch active="route" />
        <Text style={styles.title}>Where are you heading?</Text>
        <Text style={styles.subtitle}>We’ll find Qlockit partners on your way, and tell you if your food will be ready when you get there.</Text>
        <View style={styles.card}>
          <LocationInput
            label="FROM"
            dotColor={mapColors.route}
            value={from}
            onChange={(p) => { setFrom(p); if (p) setError(null); }}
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
          <LocationInput
            label="TO"
            dotColor="#EA4335"
            value={to}
            near={from}
            onChange={(p) => { setTo(p); if (p) setError(null); }}
          />

          <View style={styles.modes}>
            {TRAVEL_MODES.map((m) => (
              <Pressable
                key={m.key}
                onPress={() => setMode(m.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: mode === m.key }}
                style={[styles.mode, mode === m.key && styles.modeOn]}
              >
                <Ionicons name={m.icon} size={16} color={mode === m.key ? mapColors.lime : mapColors.ink} />
                <Text style={[styles.modeText, mode === m.key && styles.modeTextOn]}>{m.label}</Text>
              </Pressable>
            ))}
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {phase === 'loading' ? (
            <View style={styles.loadingBtn}>
              <ActivityIndicator color={mapColors.lime} />
            </View>
          ) : (
            <PrimaryButton style={{ marginTop: 14 }} label="Find stops on my way" onPress={() => findRestaurants()} />
          )}
        </View>

        <View style={[styles.card, { marginTop: 16 }]}>
          <Text style={styles.infoTitle}>Pick up on the way</Text>
          <Text style={styles.infoText}>
            We show partner restaurants within {mapSettings.route_corridor_km} km of your route, in the order you pass them,
            with the extra time each stop adds. Order ahead and your food is ready when you arrive.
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
  const anyFilter = filters.openNow || filters.veg || filters.offers || filters.cuisine;

  const header = (
    <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none" onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}>
      <View style={styles.headCard}>
        <View style={styles.summaryRow}>
          <Pressable onPress={() => setPhase('input')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Edit trip" style={styles.back}>
            <Ionicons name="arrow-back" size={20} color={mapColors.ink} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.summarySmall} numberOfLines={1}>{from.name} → {to.name}</Text>
            <Text style={styles.summary} numberOfLines={1}>
              {route.durationMin != null ? `${minutesText(route.durationMin)} · ` : ''}
              {formatKm(route.distanceKm)} {route.approximate ? '(straight line)' : `by ${modeLabel(routeMode)}`}
            </Text>
          </View>
          <Pressable onPress={() => setPhase('input')} hitSlop={8}>
            <Text style={styles.link}>Edit</Text>
          </Pressable>
        </View>
        <MapModeSwitch active="route" />
      </View>

      {routes.length > 1 ? (
        <ChipRow style={{ marginTop: 8 }}>
          {routes.map((r, i) => (
            <Chip
              key={i}
              label={`${i === 0 ? 'Fastest' : `Route ${i + 1}`} · ${minutesText(r.durationMin)}`}
              on={activeRoute === i}
              onPress={() => { setActiveRoute(i); setSelectedId(null); }}
            />
          ))}
        </ChipRow>
      ) : null}

      <ChipRow style={{ marginTop: 8 }}>
        {TRAVEL_MODES.map((m) => (
          <Chip key={m.key} icon={m.icon} label={m.label} on={routeMode === m.key} onPress={() => changeMode(m.key)} />
        ))}
        <Chip label="Open now" on={filters.openNow} onPress={() => toggle('openNow')} />
        <Chip label="Veg" on={filters.veg} onPress={() => toggle('veg')} />
        <Chip label="Offers" on={filters.offers} onPress={() => toggle('offers')} />
        <Chip label={sort === 'journey' ? 'In travel order' : 'Closest to route'} icon="swap-vertical" onPress={() => setSort((s) => (s === 'journey' ? 'closest' : 'journey'))} />
        {cuisines.map((c) => (
          <Chip key={c} label={c} on={filters.cuisine === c} onPress={() => { setFilters((f) => ({ ...f, cuisine: f.cuisine === c ? null : c })); setSelectedId(null); }} />
        ))}
      </ChipRow>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </View>
  );

  const empty = (
    <View style={styles.emptyBox}>
      <Text style={styles.infoTitle}>No partner restaurants along this route</Text>
      <Text style={styles.infoText}>
        {anyFilter ? 'Try removing some filters, or search a little further from the route.' : 'Try searching a little further from the route.'}
      </Text>
      {nextCorridor ? (
        <PrimaryButton small style={{ marginTop: 12 }} label={`Search within ${nextCorridor} km of route`} onPress={() => setCorridorKm(nextCorridor)} />
      ) : null}
    </View>
  );

  const navigate = (r) => openNavigationVia(from, r, to, routeMode);
  const countText = `${stops.length} ${stops.length === 1 ? 'stop' : 'stops'} on your way · within ${corridorKm} km`;

  if (view === 'list') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <FlatList
          data={stops}
          keyExtractor={(r) => r.restaurant_id}
          contentContainerStyle={{ padding: 16, paddingTop: headerH + 8, paddingBottom: 96, gap: 10 }}
          ListHeaderComponent={<Text style={styles.listCount}>{countText}</Text>}
          ListEmptyComponent={empty}
          renderItem={({ item }) => (
            <RouteStopCard stop={item} selected={item.restaurant_id === selectedId} onSelect={(r) => selectStop(r.restaurant_id)} onNavigate={navigate} />
          )}
        />
        {header}
        <View style={styles.listToggle} pointerEvents="box-none">
          <PrimaryButton label="Show map" onPress={() => setView('map')} style={{ paddingHorizontal: 22 }} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <RouteMap
        ref={mapRef}
        from={from}
        to={to}
        routes={routes}
        activeRoute={activeRoute}
        onSelectRoute={(i) => { setActiveRoute(i); setSelectedId(null); }}
        restaurants={stops}
        selectedId={selectedId}
        onSelect={selectStop}
        viaRoute={viaRoute?.status === 'done' ? viaRoute : null}
        padding={{ top: headerH, bottom: bottomH }}
      />
      {header}

      <View style={styles.bottom} pointerEvents="box-none" onLayout={(e) => setBottomH(e.nativeEvent.layout.height)}>
        <View style={styles.fabs} pointerEvents="box-none">
          <MapButton icon="list" label="Show as list" onPress={() => setView('list')} />
          <MapButton icon="scan" label="Show whole route" onPress={() => mapRef.current?.fitRoute()} />
        </View>
        {stops.length ? (
          <>
            <View style={styles.countPill}>
              <Text style={styles.countText}>{countText}</Text>
            </View>
            <CardCarousel
              items={stops}
              keyOf={(r) => r.restaurant_id}
              selectedIndex={selectedIndex}
              onIndexChange={(i) => selectStop(stops[i].restaurant_id)}
              renderCard={(r, isSel) => (
                <RouteStopCard stop={r} selected={isSel} onSelect={(x) => selectStop(x.restaurant_id)} onNavigate={navigate} />
              )}
            />
          </>
        ) : (
          <View style={{ paddingHorizontal: 16 }}>{empty}</View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, backgroundColor: colors.background, flexGrow: 1 },
  title: { marginTop: 18, fontSize: 22, fontFamily: font.display, color: mapColors.ink },
  subtitle: { marginTop: 4, marginBottom: 12, fontSize: 14, fontFamily: font.regular, color: '#5F6368', lineHeight: 20 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 14, ...shadow },
  swapRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 6 },
  swapLine: { flex: 1, height: 1, backgroundColor: colors.border },
  swapBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginHorizontal: 8 },
  swapText: { fontSize: 13, fontFamily: font.bold, color: mapColors.ink },
  modes: { flexDirection: 'row', gap: 8, marginTop: 12 },
  mode: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeOn: { backgroundColor: mapColors.ink, borderColor: mapColors.ink },
  modeText: { fontSize: 14, fontFamily: font.bold, color: mapColors.ink },
  modeTextOn: { color: mapColors.lime },
  error: { marginTop: 10, fontSize: 14, fontFamily: font.regular, color: colors.closed },
  loadingBtn: { marginTop: 14, minHeight: 46, borderRadius: 12, backgroundColor: mapColors.ink, alignItems: 'center', justifyContent: 'center' },
  infoTitle: { fontSize: 16, fontFamily: font.bold, color: mapColors.ink },
  infoText: { marginTop: 6, fontSize: 14, fontFamily: font.regular, color: '#5F6368', lineHeight: 20 },
  exampleBtn: { marginTop: 12 },
  link: { color: mapColors.ink, fontFamily: font.bold, fontSize: 14, textDecorationLine: 'underline' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 12 },
  headCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 10,
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { width: 36, height: 36, borderRadius: 10, backgroundColor: mapColors.chip, alignItems: 'center', justifyContent: 'center' },
  summarySmall: { fontSize: 11.5, fontFamily: font.regular, color: '#5F6368' },
  summary: { fontSize: 15, fontFamily: font.bold, color: mapColors.ink },
  notice: {
    marginTop: 8,
    padding: 8,
    borderRadius: 10,
    backgroundColor: mapColors.waitBg,
    color: mapColors.wait,
    fontSize: 12.5,
    fontFamily: font.semibold,
    overflow: 'hidden',
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 12 },
  fabs: { alignSelf: 'flex-end', marginRight: 12, marginBottom: 10, gap: 10 },
  countPill: {
    alignSelf: 'flex-start',
    marginLeft: 16,
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  countText: { fontSize: 12.5, fontFamily: font.bold, color: mapColors.ink },
  emptyBox: { backgroundColor: colors.card, borderRadius: 16, padding: 16, ...shadow, elevation: 5 },
  listCount: { fontSize: 13, fontFamily: font.semibold, color: '#5F6368', marginBottom: 4 },
  listToggle: { position: 'absolute', left: 0, right: 0, bottom: 16, alignItems: 'center' },
});
