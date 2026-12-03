import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, rupees, shadow } from '../theme';
import { formatKm, isOpenNow, openStatusText } from '../lib/geo';

// Restaurant card. Large "feed" style by default (Home, Nearby list); `compact` for
// the pop-up over a map pin (PRD 3.3: image, name, distance, cuisine, open/closed).
export default function RestaurantCard({ restaurant: r, compact = false, onClose }) {
  const router = useRouter();
  const open = isOpenNow(r);
  const go = () => router.push(`/restaurant/${r.restaurant_id}`);
  const star = r.menu.find((m) => m.bestseller) ?? r.menu[0];
  const distance = typeof r.distance_km === 'number' ? formatKm(r.distance_km) : r.area;

  if (compact) {
    return (
      <Pressable onPress={go} style={({ pressed }) => [styles.compact, pressed && { opacity: 0.9 }]}>
        <View style={[styles.compactImg, { backgroundColor: r.color }]}>
          <Text style={{ fontSize: 34 }}>{r.emoji}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.name} numberOfLines={1}>{r.restaurant_name}</Text>
            {onClose ? (
              <Pressable onPress={onClose} hitSlop={10}><Text style={styles.close}>✕</Text></Pressable>
            ) : null}
          </View>
          <Text style={styles.meta} numberOfLines={1}>{r.cuisine} · ★ {r.rating} · {distance}</Text>
          <Text style={[styles.status, { color: open ? colors.open : colors.closed }]}>{openStatusText(r)}</Text>
          <Text style={styles.link}>View menu & pre-order ›</Text>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={go} style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}>
      <View style={[styles.banner, { backgroundColor: r.color }]}>
        <Text style={styles.bannerEmoji}>{star.emoji}</Text>
        <View style={styles.dishTag}>
          <Text style={styles.dishTagText} numberOfLines={1}>
            {star.veg ? '🟢' : '🔺'} {star.name} · {rupees(star.price)}
          </Text>
        </View>
        {!open ? (
          <View style={styles.closedBadge}><Text style={styles.closedText}>{openStatusText(r)}</Text></View>
        ) : null}
      </View>
      <View style={styles.body}>
        <View style={styles.rowBetween}>
          <Text style={styles.bigName} numberOfLines={1}>{r.restaurant_name}</Text>
          <View style={styles.rating}><Text style={styles.ratingText}>{r.rating} ★</Text></View>
        </View>
        <Text style={styles.meta}>
          ⏱ Ready in {r.prepMins}–{r.prepMins + 5} mins  |  {distance}  |  {r.cuisine}{r.pureVeg ? ' · Pure veg' : ''}
        </Text>
        {r.offer ? <Text style={styles.offer}>％ {r.offer}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 20, marginBottom: 18, overflow: 'hidden', ...shadow },
  banner: { height: 150, alignItems: 'center', justifyContent: 'center' },
  bannerEmoji: { fontSize: 76 },
  dishTag: { position: 'absolute', left: 12, top: 12, maxWidth: '80%', backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  dishTagText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  closedBadge: { position: 'absolute', right: 12, bottom: 12, backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  closedText: { color: colors.closed, fontSize: 12, fontWeight: '700' },
  body: { padding: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bigName: { flex: 1, fontSize: 20, fontWeight: '800', color: colors.text },
  rating: { backgroundColor: colors.star, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  ratingText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  meta: { marginTop: 4, fontSize: 13, color: colors.muted },
  offer: { marginTop: 8, fontSize: 13, fontWeight: '700', color: colors.primary },
  compact: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 16, padding: 12, ...shadow },
  compactImg: { width: 76, height: 76, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  close: { fontSize: 16, color: colors.muted, paddingLeft: 8 },
  status: { marginTop: 4, fontSize: 13, fontWeight: '600' },
  link: { marginTop: 6, fontSize: 13, fontWeight: '700', color: colors.primary },
});
