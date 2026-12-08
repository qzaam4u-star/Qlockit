import { forwardRef, useImperativeHandle } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatKm } from '../lib/geo';
import { colors, font } from '../theme';

// react-native-maps does not run in a web browser. This stand-in is only for
// quick checks on the computer; the real map shows on phones via Expo Go.
const RestaurantMap = forwardRef(function RestaurantMap({ restaurants, selectedId, onSelect, padding }, ref) {
  // Same camera methods as the phone map; nothing to move in this list preview.
  useImperativeHandle(ref, () => ({ focus() {}, fit() {}, recenter() {} }));
  return (
    <View style={[styles.box, { paddingTop: (padding?.top ?? 0) + 16, paddingBottom: (padding?.bottom ?? 0) + 16 }]}>
      <Text style={styles.title}>🗺️ Map preview</Text>
      <Text style={styles.text}>
        The interactive map shows on your phone in Expo Go. Here {restaurants.length === 1 ? 'is the 1 pin' : `are the ${restaurants.length} pins`}:
      </Text>
      <ScrollView style={{ marginTop: 8 }}>
        {restaurants.map((r) => (
          <Pressable
            key={r.restaurant_id}
            onPress={() => onSelect(r.restaurant_id)}
            style={[styles.pin, selectedId === r.restaurant_id && styles.pinSelected]}
          >
            <Text>{r.emoji} {r.restaurant_name} · {formatKm(r.distance_km)}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
});

export default RestaurantMap;

const styles = StyleSheet.create({
  box: { ...StyleSheet.absoluteFillObject, backgroundColor: '#E8EEF8', padding: 16 },
  title: { fontSize: 18, fontFamily: font.displayBold, color: colors.text },
  text: { marginTop: 4, fontSize: 14, fontFamily: font.regular, color: colors.muted },
  pin: { backgroundColor: '#fff', borderRadius: 10, padding: 10, marginBottom: 6 },
  pinSelected: { borderWidth: 2, borderColor: colors.primary },
});
