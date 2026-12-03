import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { isOpenNow, openStatusText } from '../lib/geo';
import { useCart } from '../state/CartContext';
import { colors, shadow } from '../theme';

const pickupChoices = [15, 30, 45, 60];

export default function CartScreen() {
  const router = useRouter();
  const { cart, lines, total, add, remove, placeOrder } = useCart();
  const [pickupIn, setPickupIn] = useState(30);

  if (!cart.restaurant || lines.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emoji}>🛒</Text>
        <Text style={styles.title}>Your cart is empty</Text>
        <Pressable style={styles.primaryBtn} onPress={() => router.replace('/')}>
          <Text style={styles.primaryText}>Find restaurants</Text>
        </Pressable>
      </View>
    );
  }

  const r = cart.restaurant;
  const open = isOpenNow(r);

  const onPlace = () => {
    placeOrder(pickupIn);
    router.dismissAll();
    router.replace('/orders');
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <View style={styles.card}>
        <Text style={styles.title}>{r.restaurant_name}</Text>
        <Text style={[styles.status, { color: open ? colors.open : colors.closed }]}>{openStatusText(r)}</Text>
        {lines.map(({ item, qty }) => (
          <View key={item.id} style={styles.line}>
            <Text style={styles.lineName}>{item.name}</Text>
            <View style={styles.stepper}>
              <Pressable onPress={() => remove(item)} hitSlop={8}><Text style={styles.stepBtn}>−</Text></Pressable>
              <Text style={styles.qty}>{qty}</Text>
              <Pressable onPress={() => add(r, item)} hitSlop={8}><Text style={styles.stepBtn}>+</Text></Pressable>
            </View>
            <Text style={styles.linePrice}>₹{qty * item.price}</Text>
          </View>
        ))}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalLabel}>₹{total}</Text>
        </View>
      </View>

      <Text style={styles.section}>When will you arrive?</Text>
      <View style={styles.chips}>
        {pickupChoices.map((m) => (
          <Pressable key={m} onPress={() => setPickupIn(m)} style={[styles.chip, pickupIn === m && styles.chipActive]}>
            <Text style={[styles.chipText, pickupIn === m && { color: '#fff' }]}>{m} min</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.note}>
        Test mode: no payment is taken. Advance payment will connect to Qlockit’s existing payment module.
      </Text>

      <Pressable
        style={[styles.primaryBtn, !open && styles.disabled]}
        disabled={!open}
        onPress={onPlace}
      >
        <Text style={styles.primaryText}>{open ? `Place pre-order · ₹${total}` : 'Restaurant is closed now'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emoji: { fontSize: 44 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, ...shadow },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  status: { marginTop: 4, fontSize: 13, fontWeight: '600', marginBottom: 8 },
  line: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  lineName: { flex: 1, fontSize: 15, color: colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.primary, borderRadius: 8, paddingHorizontal: 6 },
  stepBtn: { color: colors.primary, fontSize: 18, fontWeight: '800', paddingHorizontal: 6 },
  qty: { fontSize: 15, fontWeight: '700', color: colors.text, minWidth: 18, textAlign: 'center' },
  linePrice: { width: 70, textAlign: 'right', fontSize: 15, color: colors.text },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  totalLabel: { fontSize: 17, fontWeight: '800', color: colors.text },
  section: { marginTop: 20, marginBottom: 8, fontSize: 16, fontWeight: '700', color: colors.text },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontWeight: '600', color: colors.text },
  note: { marginTop: 20, fontSize: 13, color: colors.muted, lineHeight: 19 },
  primaryBtn: { marginTop: 16, backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 16, alignItems: 'center', alignSelf: 'stretch' },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  disabled: { backgroundColor: '#9AA5B8' },
});
