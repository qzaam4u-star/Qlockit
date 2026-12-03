import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { openDirections } from '../lib/directions';
import { colors, shadow } from '../theme';

// Restaurant location with a "Get directions" button that opens the phone's maps app.
export default function LocationMap({ restaurant: r, height = 170 }) {
  const region = { latitude: r.latitude, longitude: r.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 };
  return (
    <View style={[styles.wrap, shadow]}>
      <View style={{ height }}>
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={region}
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          liteMode
          onPress={() => openDirections(r)}
        >
          <Marker coordinate={{ latitude: r.latitude, longitude: r.longitude }} title={r.restaurant_name} />
        </MapView>
      </View>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Pickup counter</Text>
          <Text style={styles.address} numberOfLines={2}>📍 {r.address}</Text>
        </View>
        <Pressable style={styles.btn} onPress={() => openDirections(r)}>
          <Text style={styles.btnText}>Get directions</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.card, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  title: { fontSize: 13, fontWeight: '700', color: colors.muted },
  address: { marginTop: 2, fontSize: 14, color: colors.text },
  btn: { backgroundColor: colors.ink, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  btnText: { color: colors.lime, fontWeight: '800', fontSize: 14 },
});
