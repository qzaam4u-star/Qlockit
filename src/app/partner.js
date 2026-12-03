import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ACCEPT_TIMEOUT_MS, REFERRAL_LABEL, REFERRAL_STEPS, STATUS_LABEL, useApp } from '../state/AppStore';
import { colors, rupees, shadow } from '../theme';

// DEMO ONLY: lets you play the restaurant (and the Qlockit onboarding team) on the same
// phone, so the full order flow can be tested before the real vendor app and backend exist.

function mmss(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function PartnerScreen() {
  const { orders, referrals, vendorAccept, vendorReject, vendorReady, vendorHandOver, advanceReferral } = useApp();
  const [tab, setTab] = useState('orders');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const groups = [
    { title: 'New orders', statuses: ['placed'] },
    { title: 'In the kitchen', statuses: ['accepted', 'preparing'] },
    { title: 'Ready for pickup', statuses: ['ready'] },
    { title: 'History', statuses: ['completed', 'cancelled', 'rejected', 'expired'] },
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          🧪 Demo dashboard. In the live product this is the restaurant’s own app and the Qlockit admin portal.
        </Text>
      </View>

      <View style={styles.tabs}>
        {[['orders', 'Restaurant orders'], ['referrals', 'Referrals (Qlockit team)']].map(([k, label]) => (
          <Pressable key={k} style={[styles.tab, tab === k && styles.tabOn]} onPress={() => setTab(k)}>
            <Text style={[styles.tabText, tab === k && styles.tabTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'orders' ? (
        <>
          {orders.length === 0 ? <Text style={styles.empty}>No orders yet. Place one from the app first.</Text> : null}
          {groups.map((g) => {
            const list = orders.filter((o) => g.statuses.includes(o.status));
            if (!list.length) return null;
            return (
              <View key={g.title}>
                <Text style={styles.section}>{g.title} ({list.length})</Text>
                {list.map((o) => (
                  <View key={o.id} style={styles.card}>
                    <View style={styles.row}>
                      <Text style={styles.token}>{o.token}</Text>
                      <Text style={styles.status}>{STATUS_LABEL[o.status]}</Text>
                    </View>
                    <Text style={styles.meta}>{o.restaurantName} · {o.slot.label}</Text>
                    {o.lines.map((l) => (
                      <Text key={l.key} style={styles.item}>
                        {l.qty} × {l.name}{l.choices.length ? ` (${l.choices.map((c) => c.name).join(', ')})` : ''}
                      </Text>
                    ))}
                    {o.note ? <Text style={styles.meta}>📝 {o.note}</Text> : null}
                    <Text style={styles.meta}>Order value {rupees(o.bill.total)}</Text>

                    {o.status === 'placed' ? (
                      <>
                        <Text style={styles.timer}>Accept within {mmss(o.placedAt + ACCEPT_TIMEOUT_MS - now)} or it auto-cancels</Text>
                        <View style={styles.btns}>
                          <Btn ghost label="Decline" onPress={() => vendorReject(o.id)} />
                          <Btn label="Accept order" onPress={() => vendorAccept(o.id)} />
                        </View>
                      </>
                    ) : null}
                    {o.status === 'accepted' ? <Text style={styles.timer}>Starting preparation automatically…</Text> : null}
                    {o.status === 'preparing' ? <View style={styles.btns}><Btn label="Mark as Ready" onPress={() => vendorReady(o.id)} /></View> : null}
                    {o.status === 'ready' ? (
                      <>
                        <Text style={styles.meta}>
                          Customer: {o.customerCollected ? '✓ confirmed pickup' : 'not confirmed yet'} · Restaurant: {o.vendorHandedOver ? '✓ handed over' : 'not confirmed yet'}
                        </Text>
                        {!o.vendorHandedOver ? (
                          <View style={styles.btns}><Btn label={`Handed over (token ${o.token})`} onPress={() => vendorHandOver(o.id)} /></View>
                        ) : null}
                      </>
                    ) : null}
                  </View>
                ))}
              </View>
            );
          })}
        </>
      ) : (
        <>
          {referrals.length === 0 ? <Text style={styles.empty}>No referrals yet. Submit one from “Refer a Restaurant”.</Text> : null}
          {referrals.map((r) => {
            const next = REFERRAL_STEPS[REFERRAL_STEPS.indexOf(r.status) + 1];
            return (
              <View key={r.id} style={styles.card}>
                <View style={styles.row}>
                  <Text style={styles.token}>{r.restaurantName}</Text>
                  <Text style={styles.status}>{REFERRAL_LABEL[r.status]}</Text>
                </View>
                <Text style={styles.meta}>{r.location} · referred by {r.yourName} ({r.yourPhone})</Text>
                {next ? (
                  <View style={styles.btns}>
                    <Btn label={`Move to: ${REFERRAL_LABEL[next]}`} onPress={() => advanceReferral(r.id)} />
                  </View>
                ) : (
                  <Text style={styles.meta}>Reward paid: {rupees(r.reward)}</Text>
                )}
              </View>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

function Btn({ label, onPress, ghost }) {
  return (
    <Pressable style={[styles.btn, ghost && styles.btnGhost]} onPress={onPress}>
      <Text style={[styles.btnText, ghost && { color: colors.closed }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#FEF3C7', borderRadius: 14, padding: 12, marginBottom: 12 },
  bannerText: { color: '#92400E', fontSize: 13, lineHeight: 19 },
  tabs: { flexDirection: 'row', backgroundColor: '#ECE8F7', borderRadius: 12, padding: 3, marginBottom: 6 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  tabOn: { backgroundColor: colors.ink },
  tabText: { fontWeight: '700', color: colors.muted, fontSize: 13 },
  tabTextOn: { color: colors.lime },
  section: { marginTop: 14, marginBottom: 8, fontSize: 15, fontWeight: '800', color: colors.text },
  empty: { marginTop: 20, textAlign: 'center', color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 14, marginBottom: 10, ...shadow },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  token: { flex: 1, fontSize: 17, fontWeight: '900', color: colors.text },
  status: { fontSize: 12, fontWeight: '800', color: colors.primary },
  meta: { marginTop: 4, fontSize: 13, color: colors.muted },
  item: { marginTop: 4, fontSize: 14, color: colors.text },
  timer: { marginTop: 8, fontSize: 13, fontWeight: '700', color: '#B45309' },
  btns: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btn: { flex: 1, backgroundColor: colors.ink, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnGhost: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: colors.closed },
  btnText: { color: colors.lime, fontWeight: '800' },
});
