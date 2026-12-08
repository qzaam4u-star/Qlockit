import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import LocationMap from '../../components/LocationMap';
import StatusTimeline from '../../components/StatusTimeline';
import VegMark from '../../components/VegMark';
import { getRestaurant } from '../../data/restaurants';
import { ACCEPT_TIMEOUT_MS, STATUS_LABEL, useApp } from '../../state/AppStore';
import { platformFeeOf } from '../../lib/pricing';
import { colors, font, rupees, shadow } from '../../theme';

function mmss(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function OrderScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { orders, hydrated, cancelOrder, confirmCollected, payOrder, rateOrder, isBackend } = useApp();
  const [now, setNow] = useState(() => Date.now());
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Runs a backend action and shows its error on screen.
  const act = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const order = orders.find((o) => o.id === id);

  // Tick for the acceptance countdown.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!order) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{hydrated ? 'Order not found.' : 'Loading…'}</Text>
      </View>
    );
  }

  const r = getRestaurant(order.restaurantId);
  const s = order.status;
  const ended = ['cancelled', 'rejected', 'expired', 'unpaid'].includes(s);
  const unpaid = s === 'pending_payment';
  const canCancel = s === 'placed' || s === 'accepted' || unpaid;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {/* Token */}
      <View style={styles.token}>
        <Text style={styles.tokenLabel}>YOUR PICKUP TOKEN</Text>
        <Text style={styles.tokenCode}>{order.token}</Text>
        <Text style={styles.tokenRest}>{order.restaurantEmoji} {order.restaurantName}</Text>
        {order.slot?.label ? <Text style={styles.tokenSlot}>{order.slot.label}</Text> : null}
        <View style={[styles.statusPill, ended && { backgroundColor: '#FEE2E2' }, s === 'completed' && { backgroundColor: '#DCFCE7' }]}>
          <Text style={[styles.statusPillText, ended && { color: colors.closed }, s === 'completed' && { color: colors.open }]}>
            {STATUS_LABEL[s]}
          </Text>
        </View>
      </View>

      {unpaid ? (
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>💳 Complete your payment</Text>
          <Text style={styles.noticeText}>
            Pay {rupees(order.bill.payable)} to send this order to {order.restaurantName}. Unpaid orders are cancelled after 30 minutes.
          </Text>
          <Pressable style={[styles.limeBtn, { backgroundColor: colors.navy }, busy && { opacity: 0.5 }]} disabled={busy} onPress={() => act(() => payOrder(order.id))}>
            {busy ? <ActivityIndicator color={colors.onBrand} /> : <Text style={[styles.limeBtnText, { color: colors.onBrand }]}>Pay {rupees(order.bill.payable)} now</Text>}
          </Pressable>
          <Text style={[styles.muted, { marginTop: 8 }]}>Already paid? It can take a few seconds to show here.</Text>
        </View>
      ) : null}

      {s === 'placed' ? (
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>⏳ Waiting for {order.restaurantName} to accept</Text>
          <Text style={styles.noticeText}>
            If the restaurant does not accept within {mmss(order.placedAt + ACCEPT_TIMEOUT_MS - now)}, the order is cancelled and everything comes back to you.
          </Text>
        </View>
      ) : null}

      {s === 'ready' ? (
        <View style={[styles.notice, { backgroundColor: colors.ink }]}>
          <Text style={[styles.noticeTitle, { color: colors.onBrand, fontSize: 22 }]}>🎉 Your Order Is Ready!</Text>
          <Text style={[styles.noticeText, { color: '#DADDF7' }]}>
            Go to the counter and show token {order.token}. After collecting, tap Mark as Completed.
          </Text>
          <Pressable style={[styles.limeBtn, busy && { opacity: 0.5 }]} disabled={busy} onPress={() => act(() => confirmCollected(order.id))}>
            <Text style={styles.limeBtnText}>Mark as Completed</Text>
          </Pressable>
        </View>
      ) : null}

      {ended ? (
        <View style={[styles.notice, { backgroundColor: '#FEF2F2' }]}>
          <Text style={[styles.noticeTitle, { color: colors.closed }]}>{STATUS_LABEL[s]}</Text>
          {order.rejectReason ? <Text style={styles.noticeText}>Reason: {order.rejectReason}{order.rejectNote ? ` · ${order.rejectNote}` : ''}</Text> : null}
          {order.refund?.cash > 0 ? (
            <Text style={styles.noticeText}>{rupees(order.refund.cash)} Qlockit Cash is back in your account.</Text>
          ) : null}
          {order.refund?.wallet > 0 ? (
            <Text style={styles.noticeText}>{rupees(order.refund.wallet)} of your earlier balance has been returned.</Text>
          ) : null}
          {order.refund?.source > 0 ? (
            <Text style={styles.noticeText}>
              {rupees(order.refund.source)}{' '}
              {order.refund.sourceStatus === 'processed' ? 'has been refunded' : 'will be refunded'} to your original payment method (
              {order.payMethod.replace('Qlockit Cash + ', '')}). Banks usually take 5–7 working days.
            </Text>
          ) : null}
        </View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {isBackend && s === 'completed' ? <RateCard order={order} onRate={rateOrder} /> : null}

      {!ended && !unpaid ? (
        <View style={styles.card}>
          <StatusTimeline order={order} />
        </View>
      ) : null}

      {/* Directions to the counter */}
      {r && !ended && s !== 'completed' ? (
        <View style={{ marginBottom: 12 }}>
          <LocationMap restaurant={r} height={150} />
        </View>
      ) : null}

      {/* Items */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Order details</Text>
        {order.lines.map((l) => (
          <View key={l.key} style={styles.line}>
            <VegMark veg={l.veg} size={12} />
            <View style={{ flex: 1 }}>
              <Text style={styles.lineName}>{l.qty} × {l.name}</Text>
              {l.choices.length ? <Text style={styles.muted}>{l.choices.map((c) => c.name).join(', ')}</Text> : null}
            </View>
            <Text style={styles.lineName}>{rupees(l.unitPrice * l.qty)}</Text>
          </View>
        ))}
        {order.note ? <Text style={[styles.muted, { marginTop: 8 }]}>📝 {order.note}</Text> : null}
        <View style={styles.divider} />
        <Row label="Food subtotal" value={rupees(order.bill.itemTotal)} />
        {order.bill.discount > 0 ? <Row label={`Discount ${order.couponCode ?? ''}`} value={`− ${rupees(order.bill.discount)}`} /> : null}
        <Row label="Platform Fee" value={rupees(platformFeeOf(order.bill))} />
        {order.bill.cashUsed > 0 ? <Row label="Qlockit Cash" value={`− ${rupees(order.bill.cashUsed)}`} /> : null}
        {order.bill.walletUsed > 0 ? <Row label="Earlier balance used" value={`− ${rupees(order.bill.walletUsed)}`} /> : null}
        <Row label={unpaid ? 'To pay' : `Paid via ${order.payMethod}`} value={rupees(order.bill.payable)} bold />
      </View>

      {canCancel ? (
        <Pressable style={styles.cancelBtn} onPress={() => setConfirmCancel(true)}>
          <Text style={styles.cancelText}>Cancel order</Text>
        </Pressable>
      ) : null}
      {s === 'preparing' ? (
        <Text style={[styles.muted, { textAlign: 'center' }]}>Preparation has started, so this order can no longer be cancelled.</Text>
      ) : null}

      {!isBackend ? (
        <Pressable style={styles.demoLink} onPress={() => router.push('/partner')}>
          <Text style={styles.demoText}>🧪 Testing? Open the restaurant dashboard (demo) to accept and update this order ›</Text>
        </Pressable>
      ) : null}

      <Modal visible={confirmCancel} transparent animationType="fade" onRequestClose={() => setConfirmCancel(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Cancel this order?</Text>
            <Text style={styles.muted}>
              {unpaid
                ? 'This order has not been paid yet. Any Qlockit Cash used comes back straight away.'
                : `${order.bill.cashUsed > 0 ? 'The Qlockit Cash you used comes back straight away. ' : ''}${
                    order.bill.payable > 0 ? `${rupees(order.bill.payable)} paid online goes back to your original payment method (usually 5–7 working days).` : ''}`}
            </Text>
            <View style={styles.dialogBtns}>
              <Pressable style={[styles.dialogBtn, styles.ghost]} onPress={() => setConfirmCancel(false)}>
                <Text style={{ fontFamily: font.black, color: colors.text }}>Keep order</Text>
              </Pressable>
              <Pressable
                style={[styles.dialogBtn, { backgroundColor: colors.closed }]}
                onPress={() => { setConfirmCancel(false); act(() => cancelOrder(order.id)); }}
              >
                <Text style={{ fontFamily: font.black, color: '#fff' }}>Cancel order</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

// Live: rate the order once it is completed (shows up in the restaurant's Reviews).
function RateCard({ order, onRate }) {
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (order.rating) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Your rating</Text>
        <Text style={{ fontSize: 22, color: '#F59E0B' }}>{'★'.repeat(order.rating)}<Text style={{ color: colors.border }}>{'★'.repeat(5 - order.rating)}</Text></Text>
        {order.review ? <Text style={styles.muted}>“{order.review}”</Text> : null}
      </View>
    );
  }
  const send = async () => {
    setBusy(true);
    setError('');
    try {
      await onRate(order.id, stars, text.trim());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>How was your order?</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginVertical: 6 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)} hitSlop={6} accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}>
            <Text style={{ fontSize: 30, color: n <= stars ? '#F59E0B' : colors.border }}>★</Text>
          </Pressable>
        ))}
      </View>
      <TextInput value={text} onChangeText={setText} maxLength={300} placeholder="Tell the restaurant what you liked (optional)" placeholderTextColor={colors.faint} style={styles.input} multiline />
      {error ? <Text style={[styles.error, { marginTop: 8 }]}>{error}</Text> : null}
      <Pressable style={[styles.limeBtn, { backgroundColor: colors.navy }, (!stars || busy) && { opacity: 0.45 }]} disabled={!stars || busy} onPress={send}>
        <Text style={[styles.limeBtnText, { color: colors.onBrand }]}>Submit rating</Text>
      </Pressable>
    </View>
  );
}

function Row({ label, value, bold }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.muted, bold && styles.bold]}>{label}</Text>
      <Text style={[styles.lineName, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  error: { fontSize: 13, fontFamily: font.medium, color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 12, padding: 10, marginBottom: 12 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, minHeight: 60, fontSize: 14, fontFamily: font.regular, color: colors.text, textAlignVertical: 'top' },
  token: { backgroundColor: colors.ink, borderRadius: 22, padding: 20, alignItems: 'center', marginBottom: 12 },
  tokenLabel: { color: '#AEB3E8', fontSize: 12, fontFamily: font.black, letterSpacing: 1.5 },
  tokenCode: { color: colors.onBrand, fontSize: 44, fontFamily: font.display, letterSpacing: 3, marginTop: 4 },
  tokenRest: { color: '#fff', fontSize: 16, fontFamily: font.bold, marginTop: 6 },
  tokenSlot: { color: '#C9CCF2', fontSize: 13, fontFamily: font.regular, marginTop: 2 },
  statusPill: { marginTop: 12, backgroundColor: colors.offerBg, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
  statusPillText: { color: colors.primary, fontFamily: font.black },
  notice: { backgroundColor: colors.offerBg, borderRadius: 18, padding: 16, marginBottom: 12 },
  noticeTitle: { fontSize: 16, fontFamily: font.black, color: colors.text },
  noticeText: { marginTop: 6, fontSize: 14, fontFamily: font.regular, color: colors.text, lineHeight: 20 },
  limeBtn: { marginTop: 14, backgroundColor: colors.lime, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  limeBtnText: { color: colors.text, fontFamily: font.black, fontSize: 16 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, marginBottom: 12, ...shadow },
  cardTitle: { fontSize: 16, fontFamily: font.black, color: colors.text, marginBottom: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  lineName: { fontSize: 14, color: colors.text, fontFamily: font.semibold },
  muted: { fontSize: 13, fontFamily: font.regular, color: colors.muted, lineHeight: 19 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  bold: { fontFamily: font.black, color: colors.text, fontSize: 15 },
  cancelBtn: { borderWidth: 1.5, borderColor: colors.closed, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginBottom: 12 },
  cancelText: { color: colors.closed, fontFamily: font.black, fontSize: 15 },
  demoLink: { marginTop: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary },
  demoText: { color: colors.primary, fontFamily: font.bold, fontSize: 13 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 8 },
  dialogTitle: { fontSize: 18, fontFamily: font.display, color: colors.text },
  dialogBtns: { flexDirection: 'row', gap: 10, marginTop: 10 },
  dialogBtn: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  ghost: { borderWidth: 1, borderColor: colors.border },
});
