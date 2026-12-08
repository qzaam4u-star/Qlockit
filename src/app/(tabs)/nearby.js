import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import CardCarousel from '../../components/map/CardCarousel';
import { NearCard } from '../../components/map/MapCards';
import { Chip, ChipRow, MapButton, MapModeSwitch, PrimaryButton } from '../../components/map/MapControls';
import RestaurantCard from '../../components/RestaurantCard';
import RestaurantMap from '../../components/RestaurantMap';
import { bengaluruAreas, mapSettings, radiusOptions } from '../../config/mapSettings';
import { distanceKm, findNearby, isOpenNow } from '../../lib/geo';
import { areaName } from '../../lib/mapProvider';
import { colors, font, mapColors, shadow } from '../../theme';

const LOCATION_TIMEOUT_MS = 15000;
// How many of the nearest outlets the first view tries to show.
const FIT_NEAREST = 8;

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

export default function NearbyScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef(null);

  // status: 'locating' | 'ready' | 'denied' | 'unavailable'
  const [status, setStatus] = useState('locating');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [location, setLocation] = useState(null); // { latitude, longitude, label, gps }
  const [radiusKm, setRadiusKm] = useState(mapSettings.nearby_default_radius_km);
  const [filters, setFilters] = useState({ openNow: true, offers: false, veg: false });
  const [view, setView] = useState('map');
  const [selectedId, setSelectedId] = useState(null);
  const [pickingArea, setPickingArea] = useState(false);
  // Each new number starts a GPS lookup; 0 means "use a manually chosen area".
  const [gpsRequest, setGpsRequest] = useState(1);
  // The map is fitted to the results only when this changes (never on GPS updates).
  const [fitNonce, setFitNonce] = useState(0);
  const [mapCenter, setMapCenter] = useState(null);
  const [userPanned, setUserPanned] = useState(false);
  const [headerH, setHeaderH] = useState(150);
  const [bottomH, setBottomH] = useState(170);

  // NEAR-01 / NEAR-09: ask for location only when the customer opens Nearby.
  // NEAR-08: then keep watching so results refresh when the customer moves.
  useEffect(() => {
    if (!gpsRequest) return undefined;
    let cancelled = false;
    let watch = null;

    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        setCanAskAgain(perm.canAskAgain !== false);
        if (perm.status !== 'granted') {
          setStatus('denied');
          return;
        }
        // Last known position first, so the map opens at once; then the accurate fix.
        const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 }).catch(() => null);
        if (cancelled) return;
        if (last) {
          setLocation({ latitude: last.coords.latitude, longitude: last.coords.longitude, label: 'Your current location', gps: true });
          setStatus('ready');
          setFitNonce((n) => n + 1);
        }
        let pos = null;
        try {
          pos = await withTimeout(
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
            LOCATION_TIMEOUT_MS
          );
        } catch {
          pos = last;
        }
        if (cancelled) return;
        if (!pos) {
          setStatus('unavailable');
          return;
        }
        setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, label: 'Your current location', gps: true });
        setStatus('ready');
        if (!last || distanceKm(last.coords, pos.coords) > 0.3) setFitNonce((n) => n + 1);

        const sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 250 },
          (p) => setLocation((l) => ({ latitude: p.coords.latitude, longitude: p.coords.longitude, label: l?.label ?? 'Your current location', gps: true }))
        );
        if (cancelled) sub.remove();
        else watch = sub;
      } catch {
        if (!cancelled) setStatus('unavailable');
      }
    })();

    return () => {
      cancelled = true;
      watch?.remove();
    };
  }, [gpsRequest]);

  // Area name for the header ("Ameenpur, Hyderabad"), looked up again only after a real move.
  const namedAt = useRef(null);
  useEffect(() => {
    if (!location?.gps) return;
    if (namedAt.current && distanceKm(namedAt.current, location) < 1) return;
    namedAt.current = { latitude: location.latitude, longitude: location.longitude };
    let cancelled = false;
    areaName(location).then((label) => {
      if (!cancelled && label) setLocation((l) => (l?.gps ? { ...l, label } : l));
    });
    return () => {
      cancelled = true;
    };
  }, [location]);

  const locateMe = () => {
    setStatus('locating');
    setPickingArea(false);
    setSelectedId(null);
    namedAt.current = null;
    setGpsRequest((n) => n + 1);
  };

  const stopWatching = () => setGpsRequest(0);

  const chooseArea = (area) => {
    stopWatching();
    setLocation({ latitude: area.latitude, longitude: area.longitude, label: area.name, gps: false });
    setStatus('ready');
    setPickingArea(false);
    setSelectedId(null);
    setFitNonce((n) => n + 1);
  };

  const nearby = useMemo(() => (location ? findNearby(location, radiusKm) : []), [location, radiusKm]);
  const results = useMemo(() => {
    let list = nearby;
    if (filters.openNow) list = list.filter((r) => isOpenNow(r));
    if (filters.offers) list = list.filter((r) => r.offer);
    if (filters.veg) list = list.filter((r) => r.pureVeg);
    return list;
  }, [nearby, filters]);
  const hiddenClosed = filters.openNow ? nearby.filter((r) => !isOpenNow(r)).length : 0;

  const selectedIndex = results.findIndex((r) => r.restaurant_id === selectedId);
  const options = radiusOptions();
  const biggerRadius = options.find((km) => km > radiusKm);

  // Fit the customer plus the nearest outlets (street level, not the whole radius).
  useEffect(() => {
    if (!fitNonce || !location || view !== 'map') return;
    const t = setTimeout(() => {
      const points = [
        { latitude: location.latitude, longitude: location.longitude },
        ...results.slice(0, FIT_NEAREST).map((r) => ({ latitude: r.latitude, longitude: r.longitude })),
      ];
      mapRef.current?.fit(points);
      setUserPanned(false);
    }, 250);
    return () => clearTimeout(t);
    // Only on purpose (new place, radius or filters), never on GPS drift.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitNonce, view]);

  const selectId = useCallback(
    (id) => {
      setSelectedId(id);
      const r = id ? results.find((x) => x.restaurant_id === id) : null;
      if (r) mapRef.current?.focus(r);
    },
    [results]
  );

  const changeRadius = (km) => {
    setRadiusKm(km);
    setSelectedId(null);
    setFitNonce((n) => n + 1);
  };

  const toggleFilter = (key) => {
    setFilters((f) => ({ ...f, [key]: !f[key] }));
    setSelectedId(null);
    setFitNonce((n) => n + 1);
  };

  // "Search this area" after the customer moves the map away from the searched spot.
  const showSearchArea =
    view === 'map' &&
    userPanned &&
    mapCenter &&
    location &&
    distanceKm(mapCenter, location) > Math.max(0.6, radiusKm * 0.35);

  const searchThisArea = () => {
    stopWatching();
    setLocation({ latitude: mapCenter.latitude, longitude: mapCenter.longitude, label: 'Map area', gps: false });
    setSelectedId(null);
    setUserPanned(false);
    namedAt.current = null;
    areaName(mapCenter).then((label) => label && setLocation((l) => (l && !l.gps ? { ...l, label } : l)));
  };

  // ---- Location not available yet: loading, denied, or GPS unavailable ----
  if (status === 'locating') {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={mapColors.ink} />
        <Text style={styles.centerText}>Finding your location…</Text>
        <Pressable onPress={() => { stopWatching(); setStatus('denied'); }} style={styles.linkBtn}>
          <Text style={styles.link}>Choose an area instead</Text>
        </Pressable>
      </View>
    );
  }

  if (status !== 'ready' || pickingArea) {
    const denied = status === 'denied';
    return (
      <ScrollView contentContainerStyle={[styles.pickContent, { paddingTop: insets.top + 12 }]}>
        <MapModeSwitch active="near" />
        <View style={{ height: 16 }} />
        {!pickingArea ? (
          <>
            <Text style={styles.pickTitle}>{denied ? 'Location permission is off' : "Couldn't find your location"}</Text>
            <Text style={styles.pickText}>
              {denied
                ? 'Allow location to see partner restaurants near you, or pick an area below.'
                : 'GPS seems unavailable right now. Pick an area below, or try again.'}
            </Text>
            <PrimaryButton
              style={{ marginTop: 14 }}
              onPress={denied && !canAskAgain ? () => Linking.openSettings() : locateMe}
              label={denied && !canAskAgain ? 'Open settings to allow location' : 'Use my location'}
            />
          </>
        ) : (
          <>
            <Text style={styles.pickTitle}>Choose a location</Text>
            <PrimaryButton style={{ marginTop: 14 }} onPress={locateMe} label="Use my current location" />
          </>
        )}
        <Text style={styles.section}>Areas in Bengaluru</Text>
        {bengaluruAreas.map((a) => (
          <Pressable key={a.name} style={styles.areaRow} onPress={() => chooseArea(a)}>
            <Text style={styles.areaText}>{a.name}</Text>
            <Text style={styles.link}>Select ›</Text>
          </Pressable>
        ))}
        {pickingArea ? (
          <Pressable onPress={() => setPickingArea(false)} style={styles.linkBtn}>
            <Text style={styles.link}>Cancel</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    );
  }

  // ---- Results ----
  const header = (
    <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none" onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}>
      <View style={styles.headCard}>
        <Pressable onPress={() => setPickingArea(true)} style={styles.locRow} accessibilityRole="button" accessibilityLabel={`Pickup near ${location.label}. Change location`}>
          <View style={{ flex: 1 }}>
            <Text style={styles.locSmall}>Pickup near</Text>
            <Text style={styles.locLabel} numberOfLines={1}>{location.label} ▾</Text>
          </View>
          <Text style={styles.link}>Change</Text>
        </Pressable>
        <MapModeSwitch active="near" />
      </View>
      <ChipRow style={{ marginTop: 8 }}>
        <Chip label="Open now" on={filters.openNow} onPress={() => toggleFilter('openNow')} />
        <Chip label="Offers" on={filters.offers} onPress={() => toggleFilter('offers')} />
        <Chip label="Pure veg" on={filters.veg} onPress={() => toggleFilter('veg')} />
        {mapSettings.nearby_customer_radius_selection
          ? options.map((km) => <Chip key={km} label={`${km} km`} on={radiusKm === km} onPress={() => changeRadius(km)} />)
          : null}
      </ChipRow>
      {showSearchArea ? (
        <View style={{ alignItems: 'center', marginTop: 10 }}>
          <Pressable onPress={searchThisArea} style={styles.searchArea} accessibilityRole="button">
            <Text style={styles.searchAreaText}>Search this area</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const countText = `${results.length} ${filters.openNow ? 'open ' : ''}within ${radiusKm} km`;

  const empty = (
    <View style={styles.emptyBox}>
      <Text style={styles.pickTitle}>
        {filters.openNow && hiddenClosed ? `No open outlets within ${radiusKm} km` : `No partner restaurants within ${radiusKm} km`}
      </Text>
      <Text style={styles.pickText}>
        {filters.openNow && hiddenClosed
          ? `${hiddenClosed} closed ${hiddenClosed === 1 ? 'outlet is' : 'outlets are'} nearby. You can still see them and order for later.`
          : 'Try a bigger radius, or tap “Change” above to pick another area.'}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        {filters.openNow && hiddenClosed ? (
          <PrimaryButton small style={{ flex: 1 }} label="Show closed" onPress={() => toggleFilter('openNow')} />
        ) : null}
        {biggerRadius ? (
          <PrimaryButton small style={{ flex: 1 }} label={`Search ${biggerRadius} km`} onPress={() => changeRadius(biggerRadius)} />
        ) : null}
      </View>
    </View>
  );

  if (view === 'list') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <FlatList
          data={results}
          keyExtractor={(r) => r.restaurant_id}
          renderItem={({ item }) => <RestaurantCard restaurant={item} />}
          contentContainerStyle={{ padding: 16, paddingTop: headerH + 8, paddingBottom: 96 }}
          ListHeaderComponent={<Text style={styles.listCount}>{countText} · nearest first</Text>}
          ListEmptyComponent={empty}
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
      <RestaurantMap
        ref={mapRef}
        center={location}
        showsUser={!!location.gps}
        restaurants={results}
        selectedId={selectedId}
        onSelect={selectId}
        onUserPan={() => setUserPanned(true)}
        onRegionChangeComplete={(r) => setMapCenter({ latitude: r.latitude, longitude: r.longitude })}
        padding={{ top: headerH, bottom: bottomH }}
      />
      {header}

      <View style={styles.bottom} pointerEvents="box-none" onLayout={(e) => setBottomH(e.nativeEvent.layout.height)}>
        <View style={styles.fabs} pointerEvents="box-none">
          <MapButton icon="list" label="Show as list" onPress={() => setView('list')} />
          <MapButton icon="locate" label={location.gps ? 'Back to my location' : 'Use my location'} onPress={location.gps ? () => mapRef.current?.recenter() : locateMe} />
        </View>
        {results.length ? (
          <>
            <View style={styles.countPill}>
              <Text style={styles.countText}>{countText}</Text>
            </View>
            <CardCarousel
              items={results}
              keyOf={(r) => r.restaurant_id}
              selectedIndex={selectedIndex}
              onIndexChange={(i) => selectId(results[i].restaurant_id)}
              renderCard={(r, selected) => <NearCard restaurant={r} selected={selected} />}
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  centerText: { marginTop: 12, fontSize: 16, fontFamily: font.regular, color: colors.muted },
  pickContent: { padding: 16, paddingBottom: 32 },
  pickTitle: { fontSize: 17, fontFamily: font.displayBold, color: mapColors.ink },
  pickText: { marginTop: 6, fontSize: 14.5, fontFamily: font.regular, color: '#5F6368', lineHeight: 20 },
  section: { marginTop: 24, marginBottom: 8, fontSize: 16, fontFamily: font.bold, color: colors.text },
  areaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    ...shadow,
  },
  areaText: { fontSize: 15, color: colors.text, fontFamily: font.semibold },
  linkBtn: { marginTop: 16, alignSelf: 'center', padding: 8 },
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
  locRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2 },
  locSmall: { fontSize: 11.5, fontFamily: font.regular, color: '#5F6368' },
  locLabel: { fontSize: 15, fontFamily: font.bold, color: mapColors.ink },
  searchArea: { backgroundColor: mapColors.ink, borderRadius: 20, paddingHorizontal: 16, minHeight: 38, justifyContent: 'center', elevation: 4 },
  searchAreaText: { color: mapColors.lime, fontFamily: font.bold, fontSize: 13.5 },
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
  listCount: { fontSize: 13, fontFamily: font.semibold, color: '#5F6368', marginBottom: 10 },
  listToggle: { position: 'absolute', left: 0, right: 0, bottom: 16, alignItems: 'center' },
});
