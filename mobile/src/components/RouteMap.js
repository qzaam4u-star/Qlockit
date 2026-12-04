import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { colors, font } from '../theme';

const EDGE = { top: 60, right: 40, bottom: 160, left: 40 };

// Phone map for Explore Qlockit Maps (PRD 4.3): FROM/TO markers, the route,
// alternative routes, and partner restaurants along the way.
export default function RouteMap({ from, to, routes, activeRoute, onSelectRoute, restaurants, selectedId, onSelect }) {
  const mapRef = useRef(null);
  const active = routes[activeRoute];

  // Fit the whole journey on screen whenever the route changes.
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => {
      mapRef.current?.fitToCoordinates(active.coordinates, { edgePadding: EDGE, animated: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [active]);

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={{
        latitude: (from.latitude + to.latitude) / 2,
        longitude: (from.longitude + to.longitude) / 2,
        latitudeDelta: Math.abs(from.latitude - to.latitude) * 1.6 + 0.05,
        longitudeDelta: Math.abs(from.longitude - to.longitude) * 1.6 + 0.05,
      }}
      onPress={() => onSelect(null)}
    >
      {/* Alternative routes first so the active one is drawn on top. */}
      {routes.map((r, i) =>
        i === activeRoute ? null : (
          <Polyline
            key={`alt-${i}`}
            coordinates={r.coordinates}
            strokeColor="#9AA5B8"
            strokeWidth={5}
            tappable
            onPress={() => onSelectRoute(i)}
          />
        )
      )}
      {active ? (
        <Polyline
          coordinates={active.coordinates}
          strokeColor={colors.primary}
          strokeWidth={6}
          lineDashPattern={active.approximate ? [10, 8] : undefined}
        />
      ) : null}

      <Marker coordinate={from} title={`From: ${from.name}`} pinColor="green" />
      <Marker coordinate={to} title={`To: ${to.name}`} pinColor="red" />

      {restaurants.map((r) => (
        <Marker
          key={r.restaurant_id}
          coordinate={{ latitude: r.latitude, longitude: r.longitude }}
          onPress={(e) => {
            e.stopPropagation?.();
            onSelect(r.restaurant_id);
          }}
          tracksViewChanges={selectedId === r.restaurant_id}
        >
          <View style={[styles.pin, selectedId === r.restaurant_id && styles.pinSelected]}>
            <Text style={styles.pinEmoji}>{r.emoji}</Text>
          </View>
        </Marker>
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  pin: { backgroundColor: '#fff', borderRadius: 18, padding: 5, borderWidth: 2, borderColor: colors.primary },
  pinSelected: { borderColor: colors.closed, transform: [{ scale: 1.2 }] },
  pinEmoji: { fontSize: 18, fontFamily: font.regular },
});
