import { forwardRef, useImperativeHandle } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatKm } from '../lib/geo';
import { colors, font } from '../theme';

// react-native-maps does not run in a web browser. This stand-in lists the journey
// in order for quick checks on the computer; the real map shows on phones.
const RouteMap = forwardRef(function RouteMap({ from, to, routes, activeRoute, restaurants, selectedId, onSelect, padding }, ref) {
  // Same camera methods as the phone map; nothing to move in this list preview.
  useImperativeHandle(ref, () => ({ focus() {}, fitRoute() {} }));
  const active = routes[activeRoute];
  return (
    <View style={[styles.box, { paddingTop: (padding?.top ?? 0) + 16, paddingBottom: (padding?.bottom ?? 0) + 16 }]}>
      <Text style={styles.title}>🗺️ Route preview</Text>
      <Text style={styles.text}>
        The interactive map shows on your phone in Expo Go. Route has {active?.coordinates.length ?? 0} points.
      </Text>
      <ScrollView style={{ marginTop: 8 }}>
        <Text style={styles.stop}>🟢 {from.name}</Text>
        {restaurants.map((r) => (
          <Pressable
            key={r.restaurant_id}
            onPress={() => onSelect(r.restaurant_id)}
            style={[styles.pin, selectedId === r.restaurant_id && styles.pinSelected]}
          >
            <Text>
              {r.stopNumber ? `${r.stopNumber}. ` : ''}{r.emoji} {r.restaurant_name} · at {formatKm(r.distance_from_start_km)} · {formatKm(r.distance_from_route_km)} off route
            </Text>
          </Pressable>
        ))}
        <Text style={styles.stop}>🔴 {to.name}</Text>
      </ScrollView>
    </View>
  );
});

export default RouteMap;

const styles = StyleSheet.create({
  box: { ...StyleSheet.absoluteFillObject, backgroundColor: '#E8EEF8', padding: 16 },
  title: { fontSize: 18, fontFamily: font.displayBold, color: colors.text },
  text: { marginTop: 4, fontSize: 14, fontFamily: font.regular, color: colors.muted },
  stop: { fontSize: 14, fontFamily: font.bold, color: colors.text, marginVertical: 6 },
  pin: { backgroundColor: '#fff', borderRadius: 10, padding: 10, marginBottom: 6 },
  pinSelected: { borderWidth: 2, borderColor: colors.primary },
});
