import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, rupees, shadow } from '../theme';
import { formatKm, isOpenNow, openStatusText, timingsText } from '../lib/geo';

// Restaurant card. Large "feed" style by default (Home, Nearby list); `compact` for
// the pop-up over a map pin (PRD 3.3: image, name, distance, cuisine, open/closed).
export default function RestaurantCard({ restaurant: r, compact = false, onClose, style }) {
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
    <Pressable onPress={go} style={({ pressed }) => [styles.card, style, pressed && { opacity: 0.94 }]}>
      <View style={[styles.banner, { backgroundColor: r.color }, !open && { opacity: 0.5 }]}>
        <Text style={styles.bannerEmoji}>{star?.emoji ?? r.emoji}</Text>
        {star ? (
          <View style={styles.dishTag}>
            <Text style={styles.dishTagText} numberOfLines={1}>{star.name} · {rupees(star.price)}</Text>
          </View>
        ) : null}
        {open ? (
          <View style={styles.timeChip}>
            <Text style={styles.timeText}>⚡ {r.prepMins}–{r.prepMins + 5} min</Text>
          </View>
        ) : null}
      </View>
      {!open ? (
        <View style={styles.closedBadge}><Text style={styles.closedText}>{openStatusText(r)}</Text></View>
      ) : null}
      <View style={styles.body}>
        <View style={styles.rowBetween}>
          <Text style={styles.bigName} numberOfLines={1}>{r.restaurant_name}</Text>
          <View style={styles.rating}><Text style={styles.ratingText}>★ {r.rating}</Text></View>
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {r.cuisine}{r.pureVeg ? ' · Pure veg' : ''} · {distance}
        </Text>
        <View style={styles.timingRow}>
          <Ionicons name="time-outline" size={14} color={open ? colors.open : colors.closed} />
          <Text style={styles.timing} numberOfLines={1}>
            <Text style={{ color: open ? colors.open : colors.closed, fontFamily: font.bold }}>{open ? 'Open' : 'Closed'}</Text>
            {'  ·  '}{timingsText(r)}
          </Text>
        </View>
        {r.offer ? (
          <View style={styles.offerRow}>
            <Text style={styles.offer} numberOfLines={1}>％  {r.offer}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 22, marginBottom: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  banner: { height: 150, alignItems: 'center', justifyContent: 'center' },
  bannerEmoji: { fontSize: 76 },
  dishTag: { position: 'absolute', left: 12, bottom: 12, maxWidth: '75%', backgroundColor: 'rgba(16,20,63,0.82)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  dishTagText: { color: '#fff', fontSize: 12, fontFamily: font.semibold },
  timeChip: { position: 'absolute', right: 12, top: 12, backgroundColor: colors.lime, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  timeText: { color: colors.text, fontSize: 12, fontFamily: font.black },
  closedBadge: { position: 'absolute', right: 12, top: 12, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  closedText: { color: colors.closed, fontSize: 12, fontFamily: font.bold },
  body: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bigName: { flex: 1, fontSize: 20, fontFamily: font.display, color: colors.text },
  rating: { backgroundColor: colors.star, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  ratingText: { color: '#fff', fontFamily: font.black, fontSize: 13 },
  meta: { marginTop: 4, fontSize: 13, fontFamily: font.regular, color: colors.muted },
  timingRow: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 6 },
  timing: { flex: 1, fontSize: 13, fontFamily: font.medium, color: colors.navy2 },
  offerRow: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, borderStyle: 'dashed' },
  offer: { fontSize: 13, fontFamily: font.bold, color: colors.navy2 },
  compact: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 16, padding: 12, ...shadow },
  compactImg: { width: 76, height: 76, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontSize: 16, fontFamily: font.bold, color: colors.text },
  close: { fontSize: 16, fontFamily: font.regular, color: colors.muted, paddingLeft: 8 },
  status: { marginTop: 4, fontSize: 13, fontFamily: font.semibold },
  link: { marginTop: 6, fontSize: 13, fontFamily: font.bold, color: colors.primary },
});
