import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ACCEPT_TIMEOUT_MS, REFERRAL_LABEL, REFERRAL_STEPS, STATUS_LABEL, useApp } from '../state/AppStore';
import { enableNotifications, playAlert } from '../lib/alerts';
import { MAX_CONTENT_WIDTH, colors, font, rupees } from '../theme';

// Restaurant (vendor) dashboard. Deliberately simple: only TWO order actions.
//   1. ACCEPT ORDER  (or decline)  -> status becomes Preparing automatically
//   2. MARK AS READY               -> customer gets "Your Order Is Ready!"
// DEMO: runs on the same phone as the customer app until the vendor app + backend exist.

const RING_EVERY_MS = 10000;

function mmss(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function PartnerScreen() {
  const { orders, referrals, vendorAccept, vendorReject, vendorReady, advanceReferral } = useApp();
  const [now, setNow] = useState(() => Date.now());
  const [soundOn, setSoundOn] = useState(true);
  const [declining, setDeclining] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showTeam, setShowTeam] = useState(false);

  const fresh = orders.filter((o) => o.status === 'placed');
  const kitchen = orders.filter((o) => o.status === 'accepted' || o.status === 'preparing');
  const ready = orders.filter((o) => o.status === 'ready');
  const history = orders.filter((o) => ['completed', 'cancelled', 'rejected', 'expired'].includes(o.status));

  useEffect(() => {
    enableNotifications();
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Keep ringing while new orders are waiting (like a real restaurant tablet).
  const pending = fresh.length;
  useEffect(() => {
    if (!pending || !soundOn) return undefined;
    const t = setInterval(() => playAlert('newOrder'), RING_EVERY_MS);
    return () => clearInterval(t);
  }, [pending, soundOn]);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      {/* Summary */}
      <View style={styles.summary}>
        <Stat label="New" value={fresh.length} highlight={fresh.length > 0} />
        <Stat label="Preparing" value={kitchen.length} />
        <Stat label="Ready" value={ready.length} />
        <Pressable onPress={() => setSoundOn((v) => !v)} style={styles.sound} accessibilityLabel={soundOn ? 'Mute new-order sound' : 'Turn on new-order sound'}>
          <Ionicons name={soundOn ? 'volume-high' : 'volume-mute'} size={20} color={colors.lime} />
        </Pressable>
      </View>

      {orders.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={{ fontSize: 40 }}>🔔</Text>
          <Text style={styles.emptyTitle}>Waiting for orders</Text>
          <Text style={styles.muted}>New orders ring here. Place one from the customer app to try it.</Text>
        </View>
      ) : null}

      {/* 1. New orders -> ACCEPT */}
      {fresh.length ? <Text style={styles.section}>🔔 New orders</Text> : null}
      {fresh.map((o) => {
        const left = o.placedAt + ACCEPT_TIMEOUT_MS - now;
        return (
          <View key={o.id} style={[styles.card, styles.newCard]}>
            <OrderHead order={o} />
            <Items order={o} />
            <Text style={[styles.timer, left < 120000 && { color: colors.closed }]}>
              ⏱ Accept within {mmss(left)} · otherwise it auto-cancels and the customer is refunded
            </Text>
            <Pressable style={styles.primary} onPress={() => vendorAccept(o.id)} accessibilityRole="button">
              <Ionicons name="checkmark-circle" size={22} color={colors.navy} />
              <Text style={styles.primaryText}>ACCEPT ORDER</Text>
            </Pressable>
            <Pressable
              style={[styles.decline, declining === o.id && styles.declineConfirm]}
              onPress={() => {
                if (declining === o.id) {
                  vendorReject(o.id);
                  setDeclining(null);
                } else setDeclining(o.id);
              }}
            >
              <Text style={[styles.declineText, declining === o.id && { color: '#fff' }]}>
                {declining === o.id ? 'Tap again to decline (customer gets a full refund)' : 'Decline'}
              </Text>
            </Pressable>
          </View>
        );
      })}

      {/* 2. Preparing -> MARK AS READY */}
      {kitchen.length ? <Text style={styles.section}>👨‍🍳 Preparing</Text> : null}
      {kitchen.map((o) => {
        const starting = o.status === 'accepted';
        return (
          <View key={o.id} style={styles.card}>
            <OrderHead order={o} label={starting ? 'Accepted · starting…' : 'Preparing'} />
            <Items order={o} />
            <Pressable
              style={[styles.primary, styles.readyBtn, starting && { opacity: 0.45 }]}
              disabled={starting}
              onPress={() => vendorReady(o.id)}
              accessibilityRole="button"
            >
              <Ionicons name="bag-check" size={22} color={colors.lime} />
              <Text style={[styles.primaryText, { color: colors.lime }]}>MARK AS READY</Text>
            </Pressable>
          </View>
        );
      })}

      {/* Ready: no action needed, customer shows the token */}
      {ready.length ? <Text style={styles.section}>✅ Ready for pickup</Text> : null}
      {ready.map((o) => (
        <View key={o.id} style={[styles.card, styles.readyCard]}>
          <View style={styles.rowBetween}>
            <Text style={styles.bigToken}>{o.token}</Text>
            <Text style={styles.readyTag}>Customer notified</Text>
          </View>
          <Text style={styles.muted}>Hand over when the customer shows this token.</Text>
          <Items order={o} compact />
        </View>
      ))}

      {/* History */}
      {history.length ? (
        <Pressable style={styles.fold} onPress={() => setShowHistory((v) => !v)}>
          <Text style={styles.foldText}>Past orders ({history.length})</Text>
          <Ionicons name={showHistory ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
        </Pressable>
      ) : null}
      {showHistory
        ? history.map((o) => (
            <View key={o.id} style={styles.histRow}>
              <Text style={styles.histToken}>{o.token}</Text>
              <Text style={styles.muted}>{STATUS_LABEL[o.status]} · {rupees(o.bill.foodBill ?? o.bill.itemTotal - o.bill.discount)}</Text>
            </View>
          ))
        : null}

      {/* Qlockit onboarding team (demo only, kept out of the vendor's way) */}
      <Pressable style={[styles.fold, { marginTop: 28 }]} onPress={() => setShowTeam((v) => !v)}>
        <Text style={[styles.foldText, { color: colors.faint }]}>Qlockit team demo · referrals ({referrals.length})</Text>
        <Ionicons name={showTeam ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
      </Pressable>
      {showTeam ? (
        <>
          {referrals.length === 0 ? <Text style={styles.muted}>No referrals yet.</Text> : null}
          {referrals.map((r) => {
            const next = REFERRAL_STEPS[REFERRAL_STEPS.indexOf(r.status) + 1];
            return (
              <View key={r.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.itemName}>{r.restaurantName}</Text>
                  <Text style={styles.tag}>{REFERRAL_LABEL[r.status]}</Text>
                </View>
                <Text style={styles.muted}>{r.location} · referred by {r.yourName} ({r.yourPhone})</Text>
                {next ? (
                  <Pressable style={styles.small} onPress={() => advanceReferral(r.id)}>
                    <Text style={styles.smallText}>Move to: {REFERRAL_LABEL[next]}</Text>
                  </Pressable>
                ) : (
                  <Text style={styles.muted}>Reward paid: {rupees(r.reward)}</Text>
                )}
              </View>
            );
          })}
        </>
      ) : null}
    </ScrollView>
  );
}

function Stat({ label, value, highlight }) {
  return (
    <View style={[styles.stat, highlight && { backgroundColor: colors.lime }]}>
      <Text style={[styles.statValue, highlight && { color: colors.navy }]}>{value}</Text>
      <Text style={[styles.statLabel, highlight && { color: colors.navy }]}>{label}</Text>
    </View>
  );
}

function OrderHead({ order: o, label }) {
  return (
    <View style={styles.rowBetween}>
      <View style={{ flex: 1 }}>
        <Text style={styles.token}>{o.token}</Text>
        <Text style={styles.muted}>{o.slot.label}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.amount}>{rupees(o.bill.foodBill ?? o.bill.itemTotal - o.bill.discount)}</Text>
        <Text style={styles.tag}>{label ?? 'New'}</Text>
      </View>
    </View>
  );
}

function Items({ order: o, compact }) {
  return (
    <View style={[styles.items, compact && { marginTop: 8 }]}>
      {o.lines.map((l) => (
        <View key={l.key} style={styles.itemRow}>
          <Text style={styles.qty}>{l.qty}×</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemName}>{l.name}</Text>
            {l.choices.length ? <Text style={styles.muted}>{l.choices.map((c) => c.name).join(', ')}</Text> : null}
          </View>
        </View>
      ))}
      {o.note ? <Text style={styles.note}>📝 {o.note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  summary: { flexDirection: 'row', gap: 8, backgroundColor: colors.navy, borderRadius: 20, padding: 10 },
  stat: { flex: 1, borderRadius: 14, paddingVertical: 10, alignItems: 'center', backgroundColor: colors.navy2 },
  statValue: { fontSize: 24, fontFamily: font.display, color: '#fff' },
  statLabel: { fontSize: 11, fontFamily: font.bold, color: '#C9CCF2', letterSpacing: 0.5 },
  sound: { width: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navy2 },
  section: { marginTop: 22, marginBottom: 10, fontSize: 19, fontFamily: font.display, color: colors.navy },
  emptyBox: { alignItems: 'center', paddingVertical: 40, gap: 6 },
  emptyTitle: { fontSize: 19, fontFamily: font.display, color: colors.navy },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  newCard: { borderWidth: 2, borderColor: colors.navy },
  readyCard: { backgroundColor: colors.limeTint, borderColor: '#DDF58A' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  token: { fontSize: 22, fontFamily: font.display, color: colors.navy, letterSpacing: 0.5 },
  bigToken: { fontSize: 28, fontFamily: font.display, color: colors.navy, letterSpacing: 1 },
  amount: { fontSize: 17, fontFamily: font.displayBold, color: colors.navy },
  tag: { marginTop: 2, fontSize: 12, fontFamily: font.black, color: colors.navy2 },
  readyTag: { fontSize: 12, fontFamily: font.black, color: colors.open },
  muted: { marginTop: 2, fontSize: 13, fontFamily: font.regular, color: colors.muted },
  items: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border, gap: 8 },
  itemRow: { flexDirection: 'row', gap: 10 },
  qty: { fontSize: 16, fontFamily: font.display, color: colors.navy, minWidth: 28 },
  itemName: { fontSize: 16, fontFamily: font.bold, color: colors.text },
  note: { fontSize: 14, fontFamily: font.semibold, color: colors.warn, backgroundColor: colors.warnBg, borderRadius: 10, padding: 8 },
  timer: { marginTop: 12, fontSize: 13, fontFamily: font.semibold, color: colors.warn },
  primary: { marginTop: 14, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lime, borderRadius: 16, paddingVertical: 18 },
  primaryText: { fontSize: 18, fontFamily: font.display, color: colors.navy, letterSpacing: 0.5 },
  readyBtn: { backgroundColor: colors.navy },
  decline: { marginTop: 10, alignItems: 'center', paddingVertical: 10, borderRadius: 12 },
  declineConfirm: { backgroundColor: colors.closed },
  declineText: { fontSize: 14, fontFamily: font.bold, color: colors.closed },
  fold: { marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  foldText: { fontSize: 15, fontFamily: font.bold, color: colors.muted },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  histToken: { fontSize: 15, fontFamily: font.bold, color: colors.navy },
  small: { marginTop: 10, alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  smallText: { fontSize: 13, fontFamily: font.bold, color: colors.navy2 },
});
