import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useCart } from '../../state/CartContext';
import { colors, shadow } from '../../theme';

export default function OrdersScreen() {
  const { orders } = useCart();

  if (orders.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyEmoji}>🧾</Text>
        <Text style={styles.emptyTitle}>No orders yet</Text>
        <Text style={styles.emptyText}>Your pre-orders will show here.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={orders}
      keyExtractor={(o) => o.id}
      contentContainerStyle={{ padding: 16 }}
      renderItem={({ item: o }) => {
        const pickupAt = new Date(new Date(o.placedAt).getTime() + o.pickupInMinutes * 60000);
        return (
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.name}>{o.restaurant.restaurant_name}</Text>
              <Text style={styles.status}>{o.status}</Text>
            </View>
            <Text style={styles.meta}>Order #{o.id}</Text>
            {o.lines.map((l) => (
              <Text key={l.item.id} style={styles.line}>{l.qty} × {l.item.name}</Text>
            ))}
            <Text style={styles.meta}>
              Pick up around {pickupAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ₹{o.total}
            </Text>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyEmoji: { fontSize: 44 },
  emptyTitle: { marginTop: 8, fontSize: 18, fontWeight: '700', color: colors.text },
  emptyText: { marginTop: 4, fontSize: 15, color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 12, ...shadow },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: colors.text, flex: 1 },
  status: { fontSize: 13, fontWeight: '700', color: colors.open },
  meta: { marginTop: 4, fontSize: 13, color: colors.muted },
  line: { marginTop: 4, fontSize: 14, color: colors.text },
});
