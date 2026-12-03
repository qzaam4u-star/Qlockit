import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { STATUS_LABEL, useApp } from '../../state/AppStore';
import { colors, rupees, shadow, font } from '../../theme';

const ACTIVE = ['placed', 'accepted', 'preparing', 'ready'];

export default function OrdersScreen() {
  const router = useRouter();
  const { orders } = useApp();

  if (orders.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={{ fontSize: 44, fontFamily: font.regular }}>🧾</Text>
        <Text style={styles.emptyTitle}>No orders yet</Text>
        <Text style={styles.emptyText}>Your pre-orders and pickup tokens will show here.</Text>
      </View>
    );
  }

  const sorted = [...orders].sort((a, b) => {
    const aa = ACTIVE.includes(a.status) ? 0 : 1;
    const bb = ACTIVE.includes(b.status) ? 0 : 1;
    return aa - bb || b.placedAt - a.placedAt;
  });

  return (
    <FlatList
      data={sorted}
      keyExtractor={(o) => o.id}
      contentContainerStyle={{ padding: 16 }}
      renderItem={({ item: o }) => {
        const active = ACTIVE.includes(o.status);
        const bad = ['cancelled', 'rejected', 'expired'].includes(o.status);
        return (
          <Pressable style={styles.card} onPress={() => router.push(`/order/${o.id}`)}>
            <View style={styles.row}>
              <Text style={styles.name} numberOfLines={1}>{o.restaurantEmoji} {o.restaurantName}</Text>
              <View style={[styles.pill, active && styles.pillActive, bad && styles.pillBad, o.status === 'completed' && styles.pillDone]}>
                <Text style={[styles.pillText, active && { color: colors.primary }, bad && { color: colors.closed }, o.status === 'completed' && { color: colors.open }]}>
                  {STATUS_LABEL[o.status]}
                </Text>
              </View>
            </View>
            <Text style={styles.meta}>
              Token {o.token} · {new Date(o.placedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
            </Text>
            <Text style={styles.items} numberOfLines={1}>{o.lines.map((l) => `${l.qty} × ${l.name}`).join(', ')}</Text>
            <View style={styles.row}>
              <Text style={styles.total}>{rupees(o.bill.total)}</Text>
              <Text style={styles.link}>{active ? 'Track order ›' : 'View details ›'}</Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { marginTop: 8, fontSize: 18, fontFamily: font.display, color: colors.text },
  emptyText: { marginTop: 4, fontSize: 15, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, marginBottom: 12, ...shadow },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 16, fontFamily: font.black, color: colors.text },
  pill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: '#F4F4F5' },
  pillActive: { backgroundColor: colors.offerBg },
  pillBad: { backgroundColor: '#FEE2E2' },
  pillDone: { backgroundColor: '#DCFCE7' },
  pillText: { fontSize: 12, fontFamily: font.black, color: colors.muted },
  meta: { marginTop: 4, fontSize: 13, fontFamily: font.regular, color: colors.muted },
  items: { marginTop: 6, fontSize: 14, fontFamily: font.regular, color: colors.text },
  total: { marginTop: 8, fontSize: 16, fontFamily: font.black, color: colors.text },
  link: { marginTop: 8, fontSize: 14, fontFamily: font.bold, color: colors.primary },
});
