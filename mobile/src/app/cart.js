import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import VegMark from '../components/VegMark';
import { getRestaurant } from '../data/restaurants';
import { isOpenNow, openStatusText } from '../lib/geo';
import Ionicons from '@expo/vector-icons/Ionicons';
import { enableNotifications } from '../lib/alerts';
import { availableCoupons } from '../lib/backend';
import { computeBill, couponDiscount, coupons as demoCoupons } from '../lib/pricing';
import { useApp } from '../state/AppStore';
import { MAX_CONTENT_WIDTH, colors, font, rupees } from '../theme';

const PAY_METHODS = ['UPI', 'Card'];

function pickupSlots(prepMins) {
  const now = new Date();
  const first = new Date(Math.ceil((now.getTime() + (prepMins + 15) * 60000) / (15 * 60000)) * 15 * 60000);
  return Array.from({ length: 6 }, (_, i) => new Date(first.getTime() + i * 15 * 60000));
}

const fmtTime = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export default function CartScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { cart, usableCash, myCoupons, changeLineQty, setCartNote, placeOrder, payOrder, isBackend, user } = useApp();
  const [couponCode, setCouponCode] = useState(typeof params.coupon === 'string' ? params.coupon.toUpperCase() : null);
  const [couponsOpen, setCouponsOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(!!cart.note);
  const [useCash, setUseCash] = useState(true);
  const [cashText, setCashText] = useState(''); // empty = use as much as possible
  const [slot, setSlot] = useState('asap');
  const [payMethod, setPayMethod] = useState('UPI');
  const [feeInfo, setFeeInfo] = useState(false);
  const [liveCoupons, setLiveCoupons] = useState(null);
  const [busy, setBusy] = useState(false);
  const [placeError, setPlaceError] = useState('');

  const r = cart.restaurantId ? getRestaurant(cart.restaurantId) : null;
  const restaurantId = r?.restaurant_id;
  // Live: Qlockit coupons + this restaurant's own coupons from the backend.
  useEffect(() => {
    if (!isBackend || !restaurantId) return;
    availableCoupons(restaurantId).then(setLiveCoupons).catch(() => setLiveCoupons([]));
  }, [isBackend, restaurantId]);
  // My Coupons first (given to this customer), then coupons anyone can use.
  const coupons = useMemo(() => {
    const mine = myCoupons
      .filter((c) => c.status === 'available' && (!c.restaurantId || c.restaurantId === restaurantId))
      .map((c) => ({ ...c, mine: true }));
    const open = (isBackend ? liveCoupons ?? [] : demoCoupons).filter((c) => !mine.some((m) => m.code === c.code));
    return [...mine, ...open];
  }, [myCoupons, isBackend, liveCoupons, restaurantId]);
  const coupon = coupons.find((c) => c.code === couponCode) ?? null;
  // Qlockit Cash usable at this restaurant (the server checks again when the order is placed).
  const cashAvailable = restaurantId ? usableCash(restaurantId) : 0;
  const cashAmount = cashText ? Number(cashText) : null;
  const bill = useMemo(
    () => computeBill({ lines: cart.lines, coupon, cashAvailable, useCash: useCash && cashAvailable > 0, cashAmount }),
    [cart.lines, coupon, cashAvailable, useCash, cashAmount]
  );
  // Scheduled pickup slots, unless the restaurant switched slot booking off (Store & Slot Settings).
  const slots = useMemo(() => (r && r.slotBooking !== false ? pickupSlots(r.prepMins) : []), [r]);

  if (!r || cart.lines.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 44, fontFamily: font.regular }}>🛒</Text>
        <Text style={styles.title}>Your cart is empty</Text>
        <Pressable style={styles.payBtn} onPress={() => router.replace('/')}>
          <Text style={styles.payText}>Find restaurants</Text>
        </Pressable>
      </View>
    );
  }

  const open = isOpenNow(r);
  const couponValid = coupon && couponDiscount(coupon, bill.itemTotal) > 0;
  const totalSaved = bill.savedOnMenu + bill.discount;

  const onPlace = async () => {
    if (isBackend && !user) {
      router.push('/login?next=/cart');
      return;
    }
    const chosen = slot === 'asap'
      ? { label: `ASAP · ready in ${r.prepMins}–${r.prepMins + 5} min`, at: null }
      : { label: `Scheduled for ${fmtTime(slots[slot])}`, at: slots[slot].getTime() };
    setBusy(true);
    setPlaceError('');
    try {
      // Live: the backend works out the bill again from its own prices and returns the order.
      const order = await placeOrder({
        restaurant: r,
        bill,
        couponCode: couponValid ? coupon.code : null,
        useCash: bill.cashUsed > 0,
        cashAmount: bill.cashUsed > 0 ? bill.cashUsed : null,
        slot: chosen,
        payMethod: isBackend ? payMethod : bill.payable === 0 ? 'Qlockit Cash' : bill.cashUsed > 0 ? `Qlockit Cash + ${payMethod}` : payMethod,
      });
      enableNotifications(); // ask once, so "Your Order Is Ready!" can reach the phone
      if (router.canDismiss()) router.dismissAll();
      router.push(`/order/${order.id}`);
      // Live: open Razorpay for the amount left after Qlockit Cash. The cash is only spent once this is paid.
      if (order.status === 'pending_payment') payOrder(order.id).catch(() => {});
    } catch (e) {
      setPlaceError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 130, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' }}>
        {totalSaved > 0 ? (
          <View style={styles.saved}>
            <Text style={styles.savedText}>🎉 You saved {rupees(totalSaved)} on this order</Text>
          </View>
        ) : null}

        {/* Items */}
        <View style={styles.card}>
          <Text style={styles.restName}>{r.emoji} {r.restaurant_name}</Text>
          <Text style={[styles.status, { color: open ? colors.open : colors.closed }]}>{openStatusText(r)}</Text>
          {cart.lines.map((l) => (
            <View key={l.key} style={styles.line}>
              <VegMark veg={l.veg} />
              <View style={{ flex: 1 }}>
                <Text style={styles.lineName}>{l.name}</Text>
                {l.choices.length ? (
                  <Text style={styles.choices} numberOfLines={2}>{l.choices.map((c) => c.name).join(', ')}</Text>
                ) : null}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <View style={styles.stepper}>
                  <Pressable onPress={() => changeLineQty(l.key, -1)} hitSlop={8}><Text style={styles.step}>−</Text></Pressable>
                  <Text style={styles.qty}>{l.qty}</Text>
                  <Pressable onPress={() => changeLineQty(l.key, 1)} hitSlop={8}><Text style={styles.step}>+</Text></Pressable>
                </View>
                <Text style={styles.linePrice}>
                  {l.mrp ? <Text style={styles.strike}>{rupees(l.mrp * l.qty)} </Text> : null}
                  {rupees(l.unitPrice * l.qty)}
                </Text>
              </View>
            </View>
          ))}
          <View style={styles.actionsRow}>
            <Pressable style={styles.ghostBtn} onPress={() => router.back()}>
              <Text style={styles.ghostText}>＋ Add more items</Text>
            </Pressable>
            <Pressable style={styles.ghostBtn} onPress={() => setNoteOpen((v) => !v)}>
              <Text style={styles.ghostText}>📝 Note for restaurant</Text>
            </Pressable>
          </View>
          {noteOpen ? (
            <TextInput
              value={cart.note}
              onChangeText={setCartNote}
              placeholder="E.g. less spicy, no onions"
              placeholderTextColor={colors.faint}
              style={styles.note}
              multiline
            />
          ) : null}
        </View>

        {/* Coupons */}
        <View style={styles.card}>
          {coupon ? (
            <View style={styles.rowBetween}>
              <Text style={styles.applied}>
                {couponValid ? '✅' : '⚠️'} {coupon.code} {couponValid ? 'applied' : `needs ₹${coupon.minOrder}+ items`}
              </Text>
              <Text style={styles.discount}>{couponValid ? `− ${rupees(bill.discount)}` : ''}</Text>
            </View>
          ) : null}
          <Pressable style={[styles.rowBetween, coupon && { marginTop: 12 }]} onPress={() => setCouponsOpen(true)}>
            <Text style={styles.rowLabel}>％ View all coupons</Text>
            <Text style={styles.chev}>›</Text>
          </Pressable>
        </View>

        {/* Pickup time */}
        <Text style={styles.section}>Pickup time</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <SlotChip on={slot === 'asap'} onPress={() => setSlot('asap')} label={`ASAP · ${r.prepMins}–${r.prepMins + 5} min`} />
          {slots.map((d, i) => (
            <SlotChip key={i} on={slot === i} onPress={() => setSlot(i)} label={fmtTime(d)} />
          ))}
        </ScrollView>

        {/* Qlockit Cash */}
        <View style={[styles.card, { marginTop: 16 }]}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>🎁 Use Qlockit Cash</Text>
              <Text style={styles.sub}>
                {cashAvailable > 0 ? `${rupees(cashAvailable)} available here · applied after coupons` : 'No Qlockit Cash to use at this restaurant'}
              </Text>
            </View>
            <Switch
              value={useCash && cashAvailable > 0}
              onValueChange={setUseCash}
              disabled={cashAvailable <= 0}
              trackColor={{ false: '#CDD0E6', true: colors.primary }}
              thumbColor="#fff"
              accessibilityLabel="Use Qlockit Cash"
            />
          </View>
          {useCash && cashAvailable > 0 ? (
            <View style={styles.cashRow}>
              <Text style={styles.sub}>Amount to use</Text>
              <View style={styles.cashInput}>
                <Text style={styles.rowLabel}>₹</Text>
                <TextInput
                  value={cashText}
                  onChangeText={(t) => setCashText(t.replace(/[^0-9.]/g, '').slice(0, 7))}
                  placeholder={String(Math.min(cashAvailable, bill.total))}
                  placeholderTextColor={colors.faint}
                  keyboardType="decimal-pad"
                  style={styles.cashField}
                  accessibilityLabel="Qlockit Cash amount"
                />
              </View>
            </View>
          ) : null}
          <Pressable onPress={() => router.push('/qlockit-cash')}>
            <Text style={styles.link}>View my rewards ›</Text>
          </Pressable>
        </View>

        {/* Bill */}
        <Text style={styles.section}>Bill details</Text>
        <View style={styles.card}>
          <Text style={styles.billGroup}>RESTAURANT BILL</Text>
          <BillRow label="Food subtotal" value={rupees(bill.itemTotal)} />
          {bill.discount > 0 ? <BillRow label={`Discount (${coupon.code})`} value={`− ${rupees(bill.discount)}`} green /> : null}
          <BillRow label="Food bill" value={rupees(bill.foodBill)} strong />

          <View style={styles.feeRow}>
            <Pressable onPress={() => setFeeInfo((v) => !v)} hitSlop={8} style={styles.infoBtn}>
              <Text style={styles.billLabel}>Platform Fee</Text>
              <Ionicons name="information-circle-outline" size={15} color={colors.faint} />
            </Pressable>
            <Text style={styles.billValue}>{rupees(bill.platformFee)}</Text>
          </View>
          {feeInfo ? (
            <Text style={styles.feeInfo}>Covers secure online payments and refund protection. Applicable taxes included.</Text>
          ) : null}

          <View style={styles.divider} />
          <BillRow label="Order total" value={rupees(bill.total)} strong />
          {bill.cashUsed > 0 ? <BillRow label="Qlockit Cash" value={`− ${rupees(bill.cashUsed)}`} green /> : null}
          <View style={styles.payRow}>
            <Text style={styles.payLabel}>To pay</Text>
            <Text style={styles.payValue}>{rupees(bill.payable)}</Text>
          </View>
          {bill.discount > 0 ? <Text style={styles.savedLine}>You save {rupees(bill.discount)} with {coupon.code}</Text> : null}
        </View>

        {/* Payment */}
        {bill.payable > 0 ? (
          <>
            <Text style={styles.section}>Pay with</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {PAY_METHODS.map((m) => (
                <SlotChip key={m} on={payMethod === m} onPress={() => setPayMethod(m)} label={m === 'UPI' ? '📱 UPI' : '💳 Card'} />
              ))}
            </View>
          </>
        ) : null}

        <View style={styles.promise}>
          <Text style={styles.promiseText}>✓ No packaging fees · No delivery fees · No hidden charges.</Text>
          <Text style={styles.promiseText}>✓ You can cancel until the restaurant starts preparing. Qlockit Cash comes back to your account; money paid online goes back to the way you paid.</Text>
          {isBackend ? (
            <Text style={styles.promiseText}>🔒 Secure payment by Razorpay (UPI, cards, netbanking).</Text>
          ) : (
            <Text style={styles.promiseText}>🧪 Test mode: no real payment is taken.</Text>
          )}
        </View>
      </ScrollView>

      <View style={styles.bottom}>
        {placeError ? <Text style={styles.placeError}>{placeError}</Text> : null}
        <Pressable style={[styles.payBtn, { maxWidth: MAX_CONTENT_WIDTH, width: '100%' }, (!open || busy) && styles.disabled]} disabled={!open || busy} onPress={onPlace}>
          {busy ? (
            <ActivityIndicator color={colors.onBrand} />
          ) : (
            <Text style={styles.payText}>
              {!open ? 'Restaurant is closed now' : isBackend && !user ? 'Sign in to place order' : `Pay ${rupees(bill.payable)} & place order`}
            </Text>
          )}
        </Pressable>
      </View>

      {/* Coupons list */}
      <Modal visible={couponsOpen} transparent animationType="slide" onRequestClose={() => setCouponsOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setCouponsOpen(false)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Coupons</Text>
          {coupons.length === 0 ? <Text style={styles.sub}>No coupons available right now.</Text> : null}
          {coupons.map((c) => {
            const ok = bill.itemTotal >= c.minOrder;
            return (
              <View key={c.code} style={styles.couponRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.couponCode}>{c.code}{c.mine ? <Text style={styles.mineTag}>  MY COUPONS</Text> : null}</Text>
                  <Text style={styles.sub}>{c.title}</Text>
                  {!ok ? <Text style={styles.needMore}>Add {rupees(c.minOrder - bill.itemTotal)} more to use</Text> : null}
                </View>
                <Pressable
                  disabled={!ok}
                  onPress={() => { setCouponCode(couponCode === c.code ? null : c.code); setCouponsOpen(false); }}
                  style={[styles.applyBtn, !ok && { opacity: 0.4 }]}
                >
                  <Text style={styles.applyText}>{couponCode === c.code ? 'REMOVE' : 'APPLY'}</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      </Modal>
    </View>
  );
}

function SlotChip({ on, onPress, label }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: colors.onBrand }]}>{label}</Text>
    </Pressable>
  );
}

function BillRow({ label, value, green, strong }) {
  return (
    <View style={styles.billRow}>
      <Text style={[styles.billLabel, strong && styles.billStrong]}>{label}</Text>
      <Text style={[styles.billValue, green && { color: colors.open }, strong && styles.billStrong]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  placeError: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, marginBottom: 8, fontSize: 13, fontFamily: font.medium, color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 12, padding: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  title: { fontSize: 18, fontFamily: font.display, color: colors.text },
  saved: { backgroundColor: colors.ink, borderRadius: 14, padding: 14, marginBottom: 12 },
  savedText: { color: colors.onBrand, fontFamily: font.black, fontSize: 15 },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  restName: { fontSize: 17, fontFamily: font.display, color: colors.text },
  status: { marginTop: 2, fontSize: 13, fontFamily: font.semibold },
  line: { flexDirection: 'row', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  lineName: { fontSize: 15, fontFamily: font.semibold, color: colors.text },
  choices: { marginTop: 2, fontSize: 12, fontFamily: font.regular, color: colors.muted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: colors.primary, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 2 },
  step: { color: colors.primary, fontSize: 18, fontFamily: font.display },
  qty: { fontSize: 15, fontFamily: font.black, color: colors.text },
  linePrice: { fontSize: 14, color: colors.text, fontFamily: font.semibold },
  strike: { textDecorationLine: 'line-through', color: colors.muted, fontFamily: font.regular },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  ghostBtn: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  ghostText: { fontSize: 13, fontFamily: font.bold, color: colors.primary },
  note: { marginTop: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 10, minHeight: 60, color: colors.text, textAlignVertical: 'top' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  applied: { fontFamily: font.bold, color: colors.text, flex: 1 },
  discount: { fontFamily: font.black, color: colors.open },
  rowLabel: { fontSize: 15, fontFamily: font.bold, color: colors.text },
  chev: { fontSize: 22, fontFamily: font.regular, color: colors.muted },
  sub: { marginTop: 2, fontSize: 12, fontFamily: font.regular, color: colors.muted },
  link: { marginTop: 8, color: colors.primary, fontFamily: font.bold },
  section: { marginTop: 8, marginBottom: 8, fontSize: 16, fontFamily: font.black, color: colors.text },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: font.bold, color: colors.text },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  billLabel: { color: colors.muted, fontSize: 14, fontFamily: font.regular, flex: 1 },
  billValue: { color: colors.text, fontSize: 14, fontFamily: font.regular },
  billStrong: { color: colors.text, fontFamily: font.bold },
  billGroup: { fontSize: 11, fontFamily: font.black, letterSpacing: 1.2, color: colors.faint, marginBottom: 4 },
  feeRow: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 5 },
  infoBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  feeInfo: { backgroundColor: colors.tint, borderRadius: 12, padding: 10, marginVertical: 6, fontSize: 12, lineHeight: 18, fontFamily: font.regular, color: colors.navy2 },
  payRow: { marginTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.navy, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  payLabel: { color: '#fff', fontSize: 15, fontFamily: font.bold },
  payValue: { color: colors.onBrand, fontSize: 20, fontFamily: font.display },
  savedLine: { marginTop: 8, textAlign: 'center', fontSize: 12, fontFamily: font.bold, color: colors.open },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  promise: { marginTop: 16, gap: 6 },
  promiseText: { fontSize: 12, fontFamily: font.regular, color: colors.muted, lineHeight: 18 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, paddingBottom: 20, alignItems: 'center', backgroundColor: 'rgba(244,245,255,0.97)', borderTopWidth: 1, borderTopColor: colors.border },
  payBtn: { backgroundColor: colors.ink, borderRadius: 16, paddingVertical: 18, paddingHorizontal: 20, alignItems: 'center', alignSelf: 'stretch' },
  payText: { color: colors.onBrand, fontSize: 17, fontFamily: font.display },
  disabled: { backgroundColor: '#9AA5B8' },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,20,63,0.45)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 30 },
  sheetTitle: { fontSize: 18, fontFamily: font.display, color: colors.text, marginBottom: 8 },
  couponRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border, gap: 10 },
  couponCode: { fontSize: 15, fontFamily: font.black, color: colors.text, letterSpacing: 1 },
  needMore: { marginTop: 2, fontSize: 12, fontFamily: font.regular, color: colors.closed },
  applyBtn: { borderWidth: 1.5, borderColor: colors.primary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  applyText: { color: colors.primary, fontFamily: font.black, fontSize: 13 },
  cashRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  cashInput: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 10, minWidth: 110 },
  cashField: { flex: 1, paddingVertical: 8, paddingHorizontal: 4, fontFamily: font.bold, fontSize: 15, color: colors.text },
  mineTag: { fontSize: 10, fontFamily: font.black, color: colors.open },
});
