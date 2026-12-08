import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { expiryText } from '../lib/cash';
import { useApp } from '../state/AppStore';
import { MAX_CONTENT_WIDTH, colors, font, rupees, shadow } from '../theme';

const TABS = [
  { id: 'available', label: 'Available' },
  { id: 'used', label: 'Used' },
  { id: 'expired', label: 'Expired' },
];

// My Coupons: coupons Qlockit gave this customer. Separate from Qlockit Cash.
export default function MyCouponsScreen() {
  const router = useRouter();
  const { myCoupons, cart, markRewardsSeen, isBackend, user } = useApp();
  const [tab, setTab] = useState('available');

  useEffect(() => {
    markRewardsSeen().catch(() => {});
  }, [markRewardsSeen, myCoupons.length]);

  const list = myCoupons.filter((c) => (tab === 'expired' ? c.status === 'expired' || c.status === 'cancelled' : c.status === tab));
  const use = (code) => (cart.lines.length ? router.push(`/cart?coupon=${encodeURIComponent(code)}`) : router.push('/'));

  if (isBackend && !user) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>Sign in to see your coupons.</Text>
        <Pressable style={styles.btn} onPress={() => router.push('/login?next=/my-coupons')}>
          <Text style={styles.btnText}>Sign in</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.id} onPress={() => setTab(t.id)} style={[styles.tab, tab === t.id && styles.tabOn]}>
            <Text style={[styles.tabText, tab === t.id && { color: colors.onBrand }]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      {list.length === 0 ? <Text style={styles.empty}>No {tab} coupons.</Text> : null}
      {list.map((c) => (
        <View key={c.id} style={[styles.card, tab !== 'available' && { opacity: 0.6 }]}>
          <View style={styles.left}>
            <Text style={styles.off}>{c.type === 'flat' ? rupees(c.value) : `${c.value}%`}</Text>
            <Text style={styles.offLabel}>OFF</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.codeRow}>
              <Text style={styles.code}>{c.code}</Text>
              {!c.seen && c.status === 'available' ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>NEW</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.title}>{c.title}</Text>
            <Text style={styles.meta}>
              {c.minOrder > 0 ? `Min. order ${rupees(c.minOrder)}` : 'No minimum order'}
              {c.maxDiscount ? ` · up to ${rupees(c.maxDiscount)}` : ''}
            </Text>
            <Text style={styles.meta}>
              {c.status === 'used' ? `Used ${c.usedAt ? expiryText(c.usedAt) : ''}` : c.endsAt ? `Valid till ${expiryText(c.endsAt)}` : 'No expiry date'}
            </Text>
          </View>
          {c.status === 'available' ? (
            <Pressable style={styles.apply} onPress={() => use(c.code)}>
              <Text style={styles.applyText}>{cart.lines.length ? 'APPLY' : 'ORDER'}</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      <Text style={styles.note}>Apply a coupon at checkout. Coupons are separate from Qlockit Cash, and both can be used on the same order.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  btn: { backgroundColor: colors.ink, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 28 },
  btnText: { color: colors.onBrand, fontFamily: font.black, fontSize: 15 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff' },
  tabOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tabText: { fontFamily: font.bold, color: colors.text },
  empty: { color: colors.muted, fontFamily: font.regular, marginVertical: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, padding: 12, marginBottom: 10, ...shadow },
  left: { width: 64, height: 64, borderRadius: 14, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  off: { fontFamily: font.display, fontSize: 17, color: colors.text },
  offLabel: { fontFamily: font.black, fontSize: 10, color: colors.text },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  code: { fontFamily: font.black, fontSize: 15, color: colors.text, letterSpacing: 1 },
  badge: { backgroundColor: colors.closed, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  badgeText: { color: '#fff', fontFamily: font.black, fontSize: 9 },
  title: { fontFamily: font.semibold, color: colors.text, marginTop: 2 },
  meta: { fontFamily: font.regular, color: colors.muted, fontSize: 12, marginTop: 2 },
  apply: { borderWidth: 1.5, borderColor: colors.navy, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  applyText: { fontFamily: font.black, color: colors.text, fontSize: 12 },
  note: { fontFamily: font.regular, color: colors.muted, fontSize: 12, marginTop: 8 },
});
