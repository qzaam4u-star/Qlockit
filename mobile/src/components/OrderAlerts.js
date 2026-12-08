import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/AppStore';
import { notify, playAlert } from '../lib/alerts';
import { colors, font, shadow } from '../theme';

const snapshot = (mine, shop) => ({
  mine,
  shop,
  status: Object.fromEntries([...mine.map((o) => ['c' + o.id, o.status]), ...shop.map((o) => ['v' + o.id, o.status])]),
});

// Watches orders and raises an alert banner (+ sound, + phone notification) when:
//  - a new order arrives  -> restaurant side (the vendor's orders): "New order"
//  - an order turns ready -> customer side (my own orders): "Your Order Is Ready!"
export default function OrderAlerts() {
  const { orders, vendorOrders, hydrated } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [seen, setSeen] = useState(null);
  const [banner, setBanner] = useState(null);

  // Compare with the previous orders during render (no extra effect pass).
  if (hydrated && seen === null) {
    setSeen(snapshot(orders, vendorOrders));
  } else if (seen && (seen.mine !== orders || seen.shop !== vendorOrders)) {
    let event = null;
    for (const o of vendorOrders) {
      // New, or just paid online (pending payment -> placed).
      if (o.status === 'placed' && seen.status['v' + o.id] !== 'placed') {
        event = { kind: 'newOrder', orderId: o.id, title: `New order ${o.token}`, body: `${o.restaurantName} · tap to accept or decline` };
      }
    }
    for (const o of orders) {
      const before = seen.status['c' + o.id];
      if (before && before !== 'ready' && o.status === 'ready') {
        event = { kind: 'ready', orderId: o.id, title: 'Your Order Is Ready!', body: `Show token ${o.token} at ${o.restaurantName}` };
      }
    }
    setSeen(snapshot(orders, vendorOrders));
    if (event) setBanner({ ...event, n: (banner?.n ?? 0) + 1 });
  }

  useEffect(() => {
    if (!banner) return undefined;
    playAlert(banner.kind);
    notify(banner.title, banner.body, { orderId: banner.orderId });
    const t = setTimeout(() => setBanner(null), 7000);
    return () => clearTimeout(t);
  }, [banner]);

  if (!banner) return null;

  const open = () => {
    setBanner(null);
    router.push(banner.kind === 'newOrder' ? '/partner' : `/order/${banner.orderId}`);
  };

  const ready = banner.kind === 'ready';
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 8 }]}>
      <Pressable onPress={open} style={[styles.card, ready ? styles.ready : styles.newOrder]} accessibilityRole="alert">
        <Text style={styles.icon}>{ready ? '🎉' : '🔔'}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, ready && { color: colors.text }]}>{banner.title}</Text>
          <Text style={[styles.body, ready && { color: colors.navy2 }]} numberOfLines={2}>{banner.body}</Text>
        </View>
        <Pressable onPress={() => setBanner(null)} hitSlop={10} accessibilityLabel="Dismiss">
          <Text style={[styles.close, ready && { color: colors.text }]}>✕</Text>
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 1000 },
  card: { width: '100%', maxWidth: 520, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, ...shadow, shadowOpacity: 0.25, elevation: 8 },
  newOrder: { backgroundColor: colors.navy },
  ready: { backgroundColor: colors.lime },
  icon: { fontSize: 26 },
  title: { fontSize: 17, fontFamily: font.display, color: colors.onBrand },
  body: { marginTop: 2, fontSize: 13, fontFamily: font.medium, color: '#DADDF7' },
  close: { fontSize: 16, fontFamily: font.bold, color: '#DADDF7' },
});
