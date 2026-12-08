import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { openDirections } from '../../lib/directions';
import { formatKm, isOpenNow, openStatusText } from '../../lib/geo';
import { clockText, minutesText } from '../../lib/pickup';
import { colors, font, mapColors } from '../../theme';
import { PrimaryButton, SecondaryButton } from './MapControls';

function Thumb({ r, size = 72 }) {
  const photo = r.photos?.[0];
  return (
    <View style={[styles.thumb, { width: size, height: size + 8, backgroundColor: r.color ?? '#E5E7EB' }]}>
      {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Text style={{ fontSize: 30 }}>{r.emoji}</Text>}
    </View>
  );
}

function Rating({ r }) {
  const count = Number(r.ratingCount ?? 0);
  if (!r.rating || count === 0) {
    return (
      <View style={[styles.rating, { backgroundColor: mapColors.chip }]}>
        <Text style={[styles.ratingText, { color: mapColors.ink }]}>New</Text>
      </View>
    );
  }
  return (
    <View style={styles.rating}>
      <Text style={styles.ratingText}>{Number(r.rating).toFixed(1)} ★</Text>
    </View>
  );
}

// Card under the Near me map.
export function NearCard({ restaurant: r, selected }) {
  const router = useRouter();
  const open = isOpenNow(r);
  return (
    <Pressable
      onPress={() => router.push(`/restaurant/${r.restaurant_id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${r.restaurant_name}, ${formatKm(r.distance_km)}, ${open ? 'open' : 'closed'}. Opens the menu.`}
      style={({ pressed }) => [styles.card, selected && styles.cardOn, pressed && { opacity: 0.92 }]}
    >
      <Thumb r={r} />
      <View style={styles.body}>
        <View style={styles.row}>
          <Text style={styles.name} numberOfLines={1}>{r.restaurant_name}</Text>
          <Rating r={r} />
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {r.cuisine}{r.pureVeg ? ' · Pure veg' : ''} · {formatKm(r.distance_km)}
        </Text>
        <Text style={[styles.status, { color: open ? mapColors.ready : colors.closed }]} numberOfLines={1}>
          {open ? (r.prepMins ? `Open · ready in ~${r.prepMins} min` : openStatusText(r)) : openStatusText(r)}
        </Text>
        <View style={styles.row}>
          {r.offer ? <Text style={styles.offer} numberOfLines={1}>{r.offer}</Text> : <View style={{ flex: 1 }} />}
          <Pressable
            onPress={() => openDirections(r)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Directions to ${r.restaurant_name}`}
            style={styles.dirBtn}
          >
            <Ionicons name="navigate" size={15} color={mapColors.ink} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const BADGE = {
  ready: (s) => ({ text: s.spareMin >= 1 ? `Ready ${s.spareMin} min before you arrive` : 'Ready when you arrive', fg: mapColors.ready, bg: mapColors.readyBg, icon: 'checkmark-circle' }),
  early: (s) => ({ text: `Ready ${s.spareMin} min early: order nearer the time`, fg: mapColors.later, bg: mapColors.laterBg, icon: 'time-outline' }),
  wait: (s) => ({ text: `Short wait: about ${s.waitMin} min`, fg: mapColors.wait, bg: mapColors.waitBg, icon: 'time' }),
  later: (s) => ({ text: `Food takes ~${s.waitMin} min longer than your trip`, fg: mapColors.later, bg: mapColors.laterBg, icon: 'calendar' }),
  closed: () => ({ text: 'Closed now', fg: colors.closed, bg: '#FDECEC', icon: 'close-circle' }),
  unknown: () => ({ text: 'Arrival time unavailable', fg: mapColors.later, bg: mapColors.laterBg, icon: 'help-circle' }),
};

export function ReadinessBadge({ state }) {
  const b = BADGE[state.kind](state);
  return (
    <View style={[styles.badge, { backgroundColor: b.bg }]}>
      <Ionicons name={b.icon} size={13} color={b.fg} style={{ marginRight: 4 }} />
      <Text style={[styles.badgeText, { color: b.fg }]} numberOfLines={1}>{b.text}</Text>
    </View>
  );
}

// Card for one stop along the route.
// stop: restaurant + { stopNumber, etaMin, detour: { min, km, exact, loading }, ready, plan }
export function RouteStopCard({ stop: r, selected, onSelect, onNavigate }) {
  const router = useRouter();
  const open = isOpenNow(r);
  const d = r.detour;
  let detourText = d.loading ? 'Working out detour…' : d.min < 1 ? 'On your way, no detour' : `${d.exact ? '+' : '≈ +'}${minutesText(d.min)} detour`;
  if (!d.loading && d.km != null && d.min >= 1) detourText += ` (${formatKm(d.km)})`;
  return (
    <Pressable
      onPress={() => onSelect?.(r)}
      accessibilityRole="button"
      accessibilityLabel={`Stop ${r.stopNumber}, ${r.restaurant_name}`}
      style={[styles.card, styles.stopCard, selected && styles.cardOn]}
    >
      <View style={{ flexDirection: 'row' }}>
        <Thumb r={r} size={60} />
        <View style={styles.body}>
          <View style={styles.row}>
            <Text style={styles.name} numberOfLines={1}>{r.stopNumber} · {r.restaurant_name}</Text>
            <Rating r={r} />
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {r.etaMin != null ? `You reach it in ${minutesText(r.etaMin)}` : `${formatKm(r.distance_from_start_km)} from start`}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>{detourText}</Text>
          <ReadinessBadge state={r.ready} />
        </View>
      </View>

      {selected ? (
        <>
          {open && r.etaMin != null ? (
            <View style={styles.timeline}>
              <TimeRow label="Order now" time={clockText(r.plan.orderAt)} />
              <TimeRow label={`Food ready (prep ~${r.prepMins ?? '?'} min)`} time={clockText(r.plan.readyAt)} />
              <TimeRow label="You arrive" time={clockText(r.plan.arriveAt)} bold />
              {r.ready.kind === 'early' ? (
                <TimeRow label="Order by this time for fresh food" time={clockText(r.plan.bestOrderAt)} bold />
              ) : null}
            </View>
          ) : null}
          <View style={styles.actions}>
            <PrimaryButton
              small
              style={{ flex: 1 }}
              disabled={!open}
              label={open ? (r.etaMin != null ? `Pre-order · arrive ${clockText(r.plan.arriveAt)}` : 'Pre-order') : 'Closed now'}
              onPress={() => router.push(`/restaurant/${r.restaurant_id}`)}
            />
            <SecondaryButton small icon="navigate" label="Navigate" onPress={() => onNavigate?.(r)} />
          </View>
        </>
      ) : null}
    </Pressable>
  );
}

function TimeRow({ label, time, bold }) {
  return (
    <View style={styles.timeRow}>
      <Text style={[styles.timeLabel, bold && { fontFamily: font.bold, color: mapColors.ink }]} numberOfLines={1}>{label}</Text>
      <Text style={styles.time}>{time}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 8,
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  stopCard: { flexDirection: 'column' },
  cardOn: { borderColor: mapColors.ink },
  thumb: { borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, marginLeft: 10, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flex: 1, fontSize: 15, fontFamily: font.bold, color: mapColors.ink },
  rating: { backgroundColor: colors.open, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  ratingText: { color: '#FFFFFF', fontSize: 11, fontFamily: font.bold },
  meta: { marginTop: 2, fontSize: 12.5, fontFamily: font.regular, color: '#5F6368' },
  status: { marginTop: 3, fontSize: 12.5, fontFamily: font.semibold },
  offer: {
    flex: 1,
    marginTop: 4,
    fontSize: 12,
    fontFamily: font.bold,
    color: mapColors.ink,
  },
  dirBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: mapColors.chip, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  badge: { marginTop: 5, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, maxWidth: '100%' },
  badgeText: { fontSize: 12, fontFamily: font.bold, flexShrink: 1 },
  timeline: { marginTop: 10, backgroundColor: '#F6F7F8', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2, gap: 8 },
  timeLabel: { flex: 1, fontSize: 12.5, fontFamily: font.regular, color: '#5F6368' },
  time: { fontSize: 12.5, fontFamily: font.bold, color: mapColors.ink },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
});
