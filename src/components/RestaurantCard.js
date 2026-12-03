import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, shadow } from '../theme';
import { formatKm, isOpenNow, openStatusText } from '../lib/geo';

// Restaurant card used on Home and Nearby (PRD 3.3: image, name, distance, cuisine, open/closed).
export default function RestaurantCard({ restaurant: r, compact = false, onClose }) {
  const router = useRouter();
  const open = isOpenNow(r);

  return (
    <Pressable
      onPress={() => router.push(`/restaurant/${r.restaurant_id}`)}
      style={({ pressed }) => [styles.card, compact && styles.compact, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.image, { backgroundColor: r.color }]}>
        <Text style={styles.emoji}>{r.emoji}</Text>
      </View>
      <View style={styles.body}>
        <View style={styles.row}>
          <Text style={styles.name} numberOfLines={1}>{r.restaurant_name}</Text>
          {onClose ? (
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={styles.close}>✕</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {r.cuisine}{r.pureVeg ? ' · Pure veg' : ''} · ★ {r.rating}
          {typeof r.distance_km === 'number' ? ` · ${formatKm(r.distance_km)}` : ''}
        </Text>
        <Text style={[styles.status, { color: open ? colors.open : colors.closed }]}>{openStatusText(r)}</Text>
        {r.offer ? <Text style={styles.offer} numberOfLines={1}>🏷️ {r.offer}</Text> : null}
        <Text style={styles.link}>View details & menu ›</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    ...shadow,
  },
  compact: { marginBottom: 0 },
  image: { width: 76, height: 76, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 34 },
  body: { flex: 1, marginLeft: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  close: { fontSize: 16, color: colors.muted, paddingLeft: 8 },
  meta: { marginTop: 2, fontSize: 13, color: colors.muted },
  status: { marginTop: 4, fontSize: 13, fontWeight: '600' },
  offer: {
    marginTop: 4,
    alignSelf: 'flex-start',
    fontSize: 12,
    color: colors.offer,
    backgroundColor: colors.offerBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  link: { marginTop: 6, fontSize: 13, fontWeight: '600', color: colors.primary },
});
