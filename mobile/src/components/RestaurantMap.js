import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { regionFor } from '../lib/geo';
import { colors, font } from '../theme';

// Phone map (Android: Google Maps, iOS: Apple Maps in Expo Go). PRD 3.3 / NEAR-04, NEAR-06.
export default function RestaurantMap({ center, radiusKm, restaurants, selectedId, onSelect }) {
  const mapRef = useRef(null);
  const region = regionFor(center, radiusKm);

  // Move the map when the location or radius changes.
  useEffect(() => {
    mapRef.current?.animateToRegion(region, 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.latitude, center.longitude, radiusKm]);

  return (
    <MapView ref={mapRef} style={StyleSheet.absoluteFill} initialRegion={region} onPress={() => onSelect(null)}>
      <Circle
        center={center}
        radius={radiusKm * 1000}
        strokeColor="rgba(47,111,237,0.6)"
        fillColor="rgba(47,111,237,0.08)"
      />
      <Marker coordinate={center} title="You are here" anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
        <View style={styles.youOuter}>
          <View style={styles.youInner} />
        </View>
      </Marker>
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
  youOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(47,111,237,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  youInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary, borderWidth: 2, borderColor: '#fff' },
  pin: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 5,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  pinSelected: { borderColor: colors.closed, transform: [{ scale: 1.2 }] },
  pinEmoji: { fontSize: 18, fontFamily: font.regular },
});
