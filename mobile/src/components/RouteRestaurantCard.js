import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatKm, isOpenNow, openStatusText } from '../lib/geo';
import { colors, shadow, font } from '../theme';

// Restaurant information card for Explore Qlockit Maps (PRD 4.5).
// `detour` is { status: 'loading' | 'done' | 'error', km } once the exact detour is requested.
export default function RouteRestaurantCard({ restaurant: r, detour, onClose, floating = false }) {
  const router = useRouter();
  const open = isOpenNow(r);
  const openRestaurant = () => router.push(`/restaurant/${r.restaurant_id}`);

  let extra = `≈ ${formatKm(r.detour_estimate_km)} extra (estimate)`;
  if (detour?.status === 'loading') extra = 'Working out extra travel…';
  if (detour?.status === 'done') {
    extra = detour.km < 0.1 ? 'On your way, no detour' : `${formatKm(detour.km)} extra driving`;
  }

  return (
    <View style={[styles.card, floating && styles.floating]}>
      <View style={styles.top}>
        <View style={[styles.image, { backgroundColor: r.color }]}>
          <Text style={styles.emoji}>{r.emoji}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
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
          </Text>
          <Text style={[styles.status, { color: open ? colors.open : colors.closed }]}>{openStatusText(r)}</Text>
        </View>
      </View>

      {/* Distance from the route vs. the real extra travel are shown separately (PRD 4.5). */}
      <View style={styles.stats}>
        <Stat label="From route" value={formatKm(r.distance_from_route_km)} />
        <Stat label="From start" value={formatKm(r.distance_from_start_km)} />
        <Stat label="Extra travel" value={extra} wide />
      </View>

      {r.offer ? <Text style={styles.offer} numberOfLines={1}>🏷️ {r.offer}</Text> : null}

      <View style={styles.buttons}>
        <Pressable style={[styles.btn, styles.btnOutline]} onPress={openRestaurant}>
          <Text style={[styles.btnText, { color: colors.primary }]}>View menu</Text>
        </Pressable>
        <Pressable style={[styles.btn, !open && styles.btnDisabled]} onPress={openRestaurant}>
          <Text style={styles.btnText}>{open ? 'Pre-order' : 'Closed now'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Stat({ label, value, wide }) {
  return (
    <View style={[styles.stat, wide && { flex: 1.6 }]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 12, marginBottom: 12, ...shadow },
  floating: { marginBottom: 0 },
  top: { flexDirection: 'row' },
  image: { width: 64, height: 64, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 30, fontFamily: font.regular },
  row: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, fontSize: 16, fontFamily: font.bold, color: colors.text },
  close: { fontSize: 16, fontFamily: font.regular, color: colors.muted, paddingLeft: 8 },
  meta: { marginTop: 2, fontSize: 13, fontFamily: font.regular, color: colors.muted },
  status: { marginTop: 4, fontSize: 13, fontFamily: font.semibold },
  stats: { flexDirection: 'row', marginTop: 10, gap: 8 },
  stat: { flex: 1, backgroundColor: colors.background, borderRadius: 10, padding: 8 },
  statLabel: { fontSize: 11, fontFamily: font.bold, color: colors.muted },
  statValue: { marginTop: 2, fontSize: 13, fontFamily: font.semibold, color: colors.text },
  offer: {
    marginTop: 8,
    alignSelf: 'flex-start',
    fontSize: 12,
    color: colors.offer,
    backgroundColor: colors.offerBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btn: { flex: 1, backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  btnOutline: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.primary },
  btnDisabled: { backgroundColor: '#9AA5B8' },
  btnText: { color: '#fff', fontSize: 14, fontFamily: font.bold },
});
