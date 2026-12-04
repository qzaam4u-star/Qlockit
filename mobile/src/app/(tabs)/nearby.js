import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import RestaurantCard from '../../components/RestaurantCard';
import RestaurantMap from '../../components/RestaurantMap';
import { bengaluruAreas, mapSettings, radiusOptions } from '../../config/mapSettings';
import { findNearby } from '../../lib/geo';
import { colors, shadow, font } from '../../theme';

const LOCATION_TIMEOUT_MS = 15000;

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

export default function NearbyScreen() {
  // status: 'locating' | 'ready' | 'denied' | 'unavailable'
  const [status, setStatus] = useState('locating');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [location, setLocation] = useState(null); // { latitude, longitude, label }
  const [radiusKm, setRadiusKm] = useState(mapSettings.nearby_default_radius_km);
  const [view, setView] = useState('map');
  const [selectedId, setSelectedId] = useState(null);
  const [pickingArea, setPickingArea] = useState(false);
  // Each new number starts a GPS lookup; 0 means "use a manually chosen area".
  const [gpsRequest, setGpsRequest] = useState(1);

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
        let pos;
        try {
          pos = await withTimeout(
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
            LOCATION_TIMEOUT_MS
          );
        } catch {
          pos = await Location.getLastKnownPositionAsync();
        }
        if (cancelled) return;
        if (!pos) {
          setStatus('unavailable');
          return;
        }
        setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, label: 'Your current location' });
        setStatus('ready');

        const sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 250 },
          (p) => setLocation({ latitude: p.coords.latitude, longitude: p.coords.longitude, label: 'Your current location' })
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

  const locateMe = () => {
    setStatus('locating');
    setPickingArea(false);
    setGpsRequest((n) => n + 1);
  };

  const stopWatching = () => setGpsRequest(0);

  const chooseArea = (area) => {
    stopWatching();
    setLocation({ latitude: area.latitude, longitude: area.longitude, label: area.name });
    setStatus('ready');
    setPickingArea(false);
    setSelectedId(null);
  };

  const results = useMemo(() => (location ? findNearby(location, radiusKm) : []), [location, radiusKm]);
  const selected = results.find((r) => r.restaurant_id === selectedId) ?? null;
  const options = radiusOptions();
  const biggerRadius = options.find((km) => km > radiusKm);

  // ---- Location not available yet: loading, denied, or GPS unavailable ----
  if (status === 'locating') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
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
      <ScrollView contentContainerStyle={styles.pickContent}>
        {!pickingArea ? (
          <>
            <Text style={styles.pickTitle}>{denied ? 'Location permission is off' : "Couldn't find your location"}</Text>
            <Text style={styles.pickText}>
              {denied
                ? 'Allow location to see partner restaurants near you, or pick an area below.'
                : 'GPS seems unavailable right now. Pick an area below, or try again.'}
            </Text>
            <Pressable
              style={styles.primaryBtn}
              onPress={denied && !canAskAgain ? () => Linking.openSettings() : locateMe}
            >
              <Text style={styles.primaryBtnText}>
                {denied && !canAskAgain ? 'Open settings to allow location' : 'Use my location'}
              </Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.pickTitle}>Choose a location</Text>
            <Pressable style={styles.primaryBtn} onPress={locateMe}>
              <Text style={styles.primaryBtnText}>📍 Use my current location</Text>
            </Pressable>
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

  // ---- Results: map or list ----
  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => setPickingArea(true)} style={styles.locRow}>
        <Text style={styles.locLabel} numberOfLines={1}>📍 {location.label}</Text>
        <Text style={styles.link}>Change</Text>
      </Pressable>

      {mapSettings.nearby_customer_radius_selection ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
          {options.map((km) => (
            <Pressable
              key={km}
              onPress={() => { setRadiusKm(km); setSelectedId(null); }}
              style={[styles.chip, radiusKm === km && styles.chipActive]}
            >
              <Text style={[styles.chipText, radiusKm === km && styles.chipTextActive]}>{km} km</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.toggleRow}>
        <Text style={styles.count}>
          {results.length} {results.length === 1 ? 'restaurant' : 'restaurants'} within {radiusKm} km
        </Text>
        <View style={styles.toggle}>
          {['map', 'list'].map((v) => (
            <Pressable key={v} onPress={() => setView(v)} style={[styles.toggleBtn, view === v && styles.toggleActive]}>
              <Text style={[styles.toggleText, view === v && styles.toggleTextActive]}>{v === 'map' ? 'Map' : 'List'}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );

  const empty = (
    <View style={styles.emptyBox}>
      <Text style={styles.pickTitle}>No partner restaurants within {radiusKm} km</Text>
      <Text style={styles.pickText}>
        Try a bigger radius. Testing outside Bengaluru? Tap “Change” above and pick an area.
      </Text>
      {biggerRadius ? (
        <Pressable style={styles.primaryBtn} onPress={() => setRadiusKm(biggerRadius)}>
          <Text style={styles.primaryBtnText}>Search {biggerRadius} km</Text>
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      {header}
      {view === 'map' ? (
        <View style={{ flex: 1 }}>
          <RestaurantMap
            center={location}
            radiusKm={radiusKm}
            restaurants={results}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
          {results.length === 0 ? <View style={styles.overlayEmpty}>{empty}</View> : null}
          {selected ? (
            <View style={styles.selectedCard}>
              <RestaurantCard restaurant={selected} compact onClose={() => setSelectedId(null)} />
            </View>
          ) : null}
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(r) => r.restaurant_id}
          renderItem={({ item }) => <RestaurantCard restaurant={item} />}
          contentContainerStyle={{ padding: 16 }}
          ListEmptyComponent={empty}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  centerText: { marginTop: 12, fontSize: 16, fontFamily: font.regular, color: colors.muted },
  pickContent: { padding: 16, paddingBottom: 32 },
  pickTitle: { fontSize: 18, fontFamily: font.displayBold, color: colors.text },
  pickText: { marginTop: 6, fontSize: 15, fontFamily: font.regular, color: colors.muted, lineHeight: 21 },
  primaryBtn: { marginTop: 14, backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontSize: 16, fontFamily: font.bold },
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
  linkBtn: { marginTop: 16, alignSelf: 'center' },
  link: { color: colors.primary, fontFamily: font.semibold, fontSize: 14 },
  header: { backgroundColor: colors.card, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  locRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  locLabel: { flex: 1, fontSize: 15, fontFamily: font.semibold, color: colors.text, marginRight: 8 },
  chips: { marginTop: 10, flexGrow: 0 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginRight: 8 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontFamily: font.semibold, color: colors.text },
  chipTextActive: { color: '#fff' },
  toggleRow: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontSize: 13, fontFamily: font.regular, color: colors.muted, flex: 1 },
  toggle: { flexDirection: 'row', backgroundColor: colors.background, borderRadius: 10, padding: 2 },
  toggleBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  toggleActive: { backgroundColor: colors.card, ...shadow },
  toggleText: { fontSize: 13, fontFamily: font.semibold, color: colors.muted },
  toggleTextActive: { color: colors.text },
  emptyBox: { backgroundColor: colors.card, borderRadius: 14, padding: 16, ...shadow },
  overlayEmpty: { position: 'absolute', left: 16, right: 16, top: 16 },
  selectedCard: { position: 'absolute', left: 12, right: 12, bottom: 12 },
});
