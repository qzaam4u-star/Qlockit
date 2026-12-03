import { Pressable, StyleSheet, Text, View } from 'react-native';
import { openDirections } from '../lib/directions';
import { colors, shadow } from '../theme';

// Browser stand-in: the real map shows on phones. Directions still open Google Maps.
export default function LocationMap({ restaurant: r, height = 170 }) {
  return (
    <View style={[styles.wrap, shadow]}>
      <View style={[styles.map, { height }]}>
        <Text style={styles.pin}>📍</Text>
        <Text style={styles.mapText}>Map shows on your phone</Text>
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
  map: { backgroundColor: '#E8EEF8', alignItems: 'center', justifyContent: 'center' },
  pin: { fontSize: 32 },
  mapText: { marginTop: 4, color: colors.muted, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  title: { fontSize: 13, fontWeight: '700', color: colors.muted },
  address: { marginTop: 2, fontSize: 14, color: colors.text },
  btn: { backgroundColor: colors.ink, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  btnText: { color: colors.lime, fontWeight: '800', fontSize: 14 },
});
