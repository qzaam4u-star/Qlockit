import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { REASONS, WELCOME_PROMO, expiryText, history } from '../lib/cash';
import { useApp } from '../state/AppStore';
import { MAX_CONTENT_WIDTH, colors, font, rupees, shadow } from '../theme';

const TABS = [
  { id: 'history', label: 'History' },
  { id: 'rewards', label: 'Rewards' },
  { id: 'alerts', label: 'Notifications' },
];
const SIGN = { credit: '+', returned: '+', debit: '−', expired: '', cancelled: '' };
const STATUS = { active: 'Active', used: 'Used', expired: 'Expired', cancelled: 'Withdrawn' };
const when = (at) => (at ? new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

// My Qlockit Cash: balance, totals, every reward with its reason and expiry, and history.
export default function QlockitCashScreen() {
  const router = useRouter();
  const { cash, cashSummary: sum, markRewardsSeen, myCoupons, isBackend, user, orders } = useApp();
  const [tab, setTab] = useState('history');
  const rows = useMemo(() => history(cash), [cash]);
  const tokenOf = (id) => orders.find((o) => o.id === id)?.token;

  // Opening this page clears the NEW badge.
  useEffect(() => {
    markRewardsSeen().catch(() => {});
  }, [markRewardsSeen, cash.notifications.length]);

  if (isBackend && !user) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 44 }}>🎁</Text>
        <Text style={styles.title}>{WELCOME_PROMO}</Text>
        <Pressable style={styles.btn} onPress={() => router.push('/login?create=1&next=/qlockit-cash')}>
          <Text style={styles.btnText}>Create account</Text>
        </Pressable>
      </View>
    );
  }

  const couponsAvailable = myCoupons.filter((c) => c.status === 'available').length;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.balance}>
        <Text style={styles.label}>AVAILABLE QLOCKIT CASH</Text>
        <Text style={styles.amount}>{rupees(sum.available)}</Text>
        <Text style={styles.small}>
          {sum.nextExpiry ? `${rupees(sum.nextExpiryAmount)} expires on ${expiryText(sum.nextExpiry)}` : 'Use it at checkout, after coupons'}
        </Text>
        {sum.held > 0 ? <Text style={styles.small}>{rupees(sum.held)} is held for an order waiting for payment</Text> : null}
      </View>

      <View style={styles.stats}>
        <Stat label="Total received" value={sum.totalReceived} />
        <Stat label="Redeemed" value={sum.redeemed} />
        <Stat label="Expired" value={sum.expired} />
      </View>

      <Pressable style={styles.coupons} onPress={() => router.push('/my-coupons')}>
        <Text style={styles.couponsText}>🎟️ My Coupons · {couponsAvailable} available</Text>
        <Text style={styles.couponsText}>›</Text>
      </Pressable>

      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.id} onPress={() => setTab(t.id)} style={[styles.tab, tab === t.id && styles.tabOn]}>
            <Text style={[styles.tabText, tab === t.id && { color: colors.onBrand }]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'history' ? (
        rows.length === 0 ? (
          <Text style={styles.empty}>No Qlockit Cash yet.</Text>
        ) : (
          rows.map((r) => (
            <View key={r.id} style={styles.row}>
              <View style={[styles.icon, { backgroundColor: r.type === 'credit' || r.type === 'returned' ? '#DCFCE7' : r.type === 'debit' ? colors.tint : '#FEE2E2' }]}>
                <Text>{r.type === 'credit' ? '🎁' : r.type === 'returned' ? '↩︎' : r.type === 'debit' ? '🍽️' : '⌛'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{r.label}{r.orderId && tokenOf(r.orderId) ? ` · ${tokenOf(r.orderId)}` : ''}</Text>
                <Text style={styles.rowDate}>
                  {when(r.at)}
                  {r.type === 'credit' && r.expiresAt ? ` · expires ${expiryText(r.expiresAt)}` : ''}
                </Text>
                {r.note ? <Text style={styles.rowDate}>{r.note}</Text> : null}
              </View>
              <Text style={[styles.rowAmt, { color: r.type === 'credit' || r.type === 'returned' ? colors.open : r.type === 'debit' ? colors.text : colors.faint }]}>
                {SIGN[r.type]}{rupees(r.amount)}
              </Text>
            </View>
          ))
        )
      ) : null}

      {tab === 'rewards'
        ? cash.rewards.map((r) => (
            <View key={r.id} style={styles.reward}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{REASONS[r.reason] ?? REASONS.other} · {rupees(r.amount)}</Text>
                <Text style={styles.rowDate}>Received {when(r.createdAt)}</Text>
                <Text style={styles.rowDate}>
                  {r.status === 'active' ? `Use before ${expiryText(r.expiresAt)}` : STATUS[r.status]}
                  {r.redeemed > 0 ? ` · used ${rupees(r.redeemed)}` : ''}
                </Text>
              </View>
              <Text style={[styles.rowAmt, { color: r.status === 'active' ? colors.open : colors.faint }]}>{rupees(r.remaining)} left</Text>
            </View>
          ))
        : null}

      {tab === 'alerts'
        ? cash.notifications.map((n) => (
            <View key={n.id} style={styles.reward}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{n.title}</Text>
                <Text style={styles.rowDate}>{n.body}</Text>
                <Text style={styles.rowDate}>{when(n.at)}</Text>
              </View>
            </View>
          ))
        : null}

      <View style={styles.rules}>
        <Text style={styles.rulesTitle}>About Qlockit Cash</Text>
        <Text style={styles.rule}>• Qlockit Cash is a promotional reward from Qlockit. It is applied as a discount at checkout, after coupons.</Text>
        <Text style={styles.rule}>• It cannot be bought, topped up, withdrawn or sent to anyone else.</Text>
        <Text style={styles.rule}>• Each reward has an expiry date. Soonest-expiring rewards are used first.</Text>
        <Text style={styles.rule}>• If an order is cancelled, declined or not accepted, the Qlockit Cash you used comes back. Money paid online goes back to the way you paid.</Text>
        <Text style={styles.rule}>• Rewards are subject to eligibility. Some rewards can only be used at one restaurant.</Text>
      </View>
    </ScrollView>
  );
}

function Stat({ label, value }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{rupees(value)}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontFamily: font.display, fontSize: 20, color: colors.text, textAlign: 'center' },
  btn: { backgroundColor: colors.ink, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 28, alignItems: 'center' },
  btnText: { color: colors.onBrand, fontFamily: font.black, fontSize: 15 },
  balance: { backgroundColor: colors.ink, borderRadius: 22, padding: 22 },
  label: { color: '#AEB3E8', fontSize: 12, fontFamily: font.black, letterSpacing: 1.2 },
  amount: { color: colors.onBrand, fontSize: 42, fontFamily: font.display, marginTop: 6 },
  small: { color: '#C9CCF2', fontSize: 13, fontFamily: font.regular, marginTop: 4 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 12 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: 16, padding: 12, ...shadow },
  statValue: { fontFamily: font.display, fontSize: 18, color: colors.text },
  statLabel: { fontFamily: font.semibold, fontSize: 12, color: colors.muted, marginTop: 2 },
  coupons: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.limeTint, borderRadius: 14, padding: 14, marginTop: 12 },
  couponsText: { fontFamily: font.black, color: colors.text },
  tabs: { flexDirection: 'row', gap: 8, marginTop: 16, marginBottom: 10 },
  tab: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff' },
  tabOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tabText: { fontFamily: font.bold, color: colors.text },
  empty: { color: colors.muted, fontFamily: font.regular, marginVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 14, padding: 12, marginBottom: 8 },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 14, padding: 12, marginBottom: 8 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 14, fontFamily: font.semibold, color: colors.text },
  rowDate: { fontSize: 12, fontFamily: font.regular, color: colors.muted, marginTop: 2 },
  rowAmt: { fontSize: 15, fontFamily: font.black },
  rules: { backgroundColor: colors.tint, borderRadius: 16, padding: 14, marginTop: 16 },
  rulesTitle: { fontFamily: font.black, color: colors.text, marginBottom: 6 },
  rule: { fontFamily: font.regular, color: colors.text, fontSize: 13, marginTop: 4, lineHeight: 19 },
});
