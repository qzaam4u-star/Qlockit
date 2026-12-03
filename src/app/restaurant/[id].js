import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { getRestaurant } from '../../data/restaurants';
import { isOpenNow, openStatusText, visiblePartners } from '../../lib/geo';
import { useCart } from '../../state/CartContext';
import { colors, shadow } from '../../theme';

export default function RestaurantScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { cart, itemCount, total, add, remove } = useCart();
  const [vegOnly, setVegOnly] = useState(false);

  // Only show partners customers are allowed to see (PRD NEAR-10).
  const r = useMemo(() => {
    const found = getRestaurant(id);
    return found && visiblePartners([found]).length ? found : null;
  }, [id]);

  if (!r) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Text style={styles.title}>Restaurant not available</Text>
      </View>
    );
  }

  const open = isOpenNow(r);
  const inThisCart = cart.restaurant?.restaurant_id === r.restaurant_id;
  const otherCart = cart.restaurant && !inThisCart;
  const items = vegOnly ? r.menu.filter((m) => m.veg) : r.menu;
  const sections = items.reduce((acc, m) => {
    (acc[m.category] ??= []).push(m);
    return acc;
  }, {});

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: r.restaurant_name }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
        <View style={[styles.hero, { backgroundColor: r.color }]}>
          <Text style={styles.heroEmoji}>{r.emoji}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.title}>{r.restaurant_name}</Text>
          <Text style={styles.meta}>{r.cuisine}{r.pureVeg ? ' · Pure veg' : ''} · ★ {r.rating}</Text>
          <Text style={styles.meta}>📍 {r.address}</Text>
          <Text style={[styles.status, { color: open ? colors.open : colors.closed }]}>{openStatusText(r)}</Text>
          {r.offer ? <Text style={styles.offer}>🏷️ {r.offer}</Text> : null}
        </View>

        <View style={styles.menuHeader}>
          <Text style={styles.menuTitle}>Menu</Text>
          <Pressable onPress={() => setVegOnly((v) => !v)} style={[styles.vegToggle, vegOnly && styles.vegToggleOn]}>
            <Text style={[styles.vegText, vegOnly && { color: '#fff' }]}>🟢 Veg only</Text>
          </Pressable>
        </View>

        {otherCart ? (
          <Text style={styles.notice}>
            Your cart has items from {cart.restaurant.restaurant_name}. Adding from here will start a new cart.
          </Text>
        ) : null}

        {Object.entries(sections).map(([category, list]) => (
          <View key={category} style={styles.section}>
            <Text style={styles.sectionTitle}>{category}</Text>
            {list.map((m) => {
              const qty = inThisCart ? cart.items[m.id]?.qty ?? 0 : 0;
              return (
                <View key={m.id} style={styles.item}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>
                      <Text style={{ color: m.veg ? colors.veg : colors.nonVeg }}>●</Text> {m.name}
                    </Text>
                    <Text style={styles.price}>₹{m.price}</Text>
                  </View>
                  {qty === 0 ? (
                    <Pressable style={styles.addBtn} onPress={() => add(r, m)}>
                      <Text style={styles.addText}>ADD</Text>
                    </Pressable>
                  ) : (
                    <View style={styles.stepper}>
                      <Pressable onPress={() => remove(m)} hitSlop={8}><Text style={styles.stepBtn}>−</Text></Pressable>
                      <Text style={styles.qty}>{qty}</Text>
                      <Pressable onPress={() => add(r, m)} hitSlop={8}><Text style={styles.stepBtn}>+</Text></Pressable>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>

      {inThisCart && itemCount > 0 ? (
        <Pressable style={styles.cartBar} onPress={() => router.push('/cart')}>
          <Text style={styles.cartText}>{itemCount} {itemCount === 1 ? 'item' : 'items'} · ₹{total}</Text>
          <Text style={styles.cartText}>View pre-order ›</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { height: 150, alignItems: 'center', justifyContent: 'center' },
  heroEmoji: { fontSize: 64 },
  info: { backgroundColor: colors.card, padding: 16, ...shadow },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  meta: { marginTop: 4, fontSize: 14, color: colors.muted },
  status: { marginTop: 6, fontSize: 14, fontWeight: '700' },
  offer: {
    marginTop: 8,
    alignSelf: 'flex-start',
    color: colors.offer,
    backgroundColor: colors.offerBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
    fontSize: 13,
  },
  menuHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, paddingBottom: 4 },
  menuTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  vegToggle: { borderWidth: 1, borderColor: colors.veg, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5 },
  vegToggleOn: { backgroundColor: colors.veg },
  vegText: { fontSize: 13, fontWeight: '600', color: colors.veg },
  notice: { marginHorizontal: 16, marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: colors.offerBg, color: colors.offer, fontSize: 13 },
  section: { paddingHorizontal: 16, marginTop: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.muted, marginBottom: 6 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    ...shadow,
  },
  itemName: { fontSize: 16, fontWeight: '600', color: colors.text },
  price: { marginTop: 2, fontSize: 14, color: colors.muted },
  addBtn: { borderWidth: 1.5, borderColor: colors.primary, borderRadius: 8, paddingHorizontal: 18, paddingVertical: 6 },
  addText: { color: colors.primary, fontWeight: '800' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  stepBtn: { color: '#fff', fontSize: 20, fontWeight: '800', paddingHorizontal: 6 },
  qty: { color: '#fff', fontSize: 16, fontWeight: '700', minWidth: 20, textAlign: 'center' },
  cartBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 16,
    backgroundColor: colors.primary,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    ...shadow,
  },
  cartText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
