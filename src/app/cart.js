import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import VegMark from '../components/VegMark';
import { getRestaurant } from '../data/restaurants';
import { isOpenNow, openStatusText } from '../lib/geo';
import { computeBill, couponDiscount, coupons } from '../lib/pricing';
import { useApp } from '../state/AppStore';
import { colors, rupees, shadow } from '../theme';

const PAY_METHODS = ['UPI', 'Card'];

function pickupSlots(prepMins) {
  const now = new Date();
  const first = new Date(Math.ceil((now.getTime() + (prepMins + 15) * 60000) / (15 * 60000)) * 15 * 60000);
  return Array.from({ length: 6 }, (_, i) => new Date(first.getTime() + i * 15 * 60000));
}

const fmtTime = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export default function CartScreen() {
  const router = useRouter();
  const { cart, wallet, changeLineQty, setCartNote, placeOrder } = useApp();
  const [couponCode, setCouponCode] = useState(null);
  const [couponsOpen, setCouponsOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(!!cart.note);
  const [useWallet, setUseWallet] = useState(false);
  const [slot, setSlot] = useState('asap');
  const [payMethod, setPayMethod] = useState('UPI');

  const r = cart.restaurantId ? getRestaurant(cart.restaurantId) : null;
  const coupon = coupons.find((c) => c.code === couponCode) ?? null;
  const bill = useMemo(
    () => computeBill({ lines: cart.lines, coupon, walletBalance: wallet.balance, useWallet }),
    [cart.lines, coupon, wallet.balance, useWallet]
  );
  const slots = useMemo(() => (r ? pickupSlots(r.prepMins) : []), [r]);

  if (!r || cart.lines.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 44 }}>🛒</Text>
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

  const onPlace = () => {
    const chosen = slot === 'asap'
      ? { label: `ASAP · ready in ${r.prepMins}–${r.prepMins + 5} min`, at: null }
      : { label: `Scheduled for ${fmtTime(slots[slot])}`, at: slots[slot].getTime() };
    const order = placeOrder({
      restaurant: r,
      bill,
      couponCode: couponValid ? coupon.code : null,
      slot: chosen,
      payMethod: bill.payable === 0 ? 'Qlockit Wallet' : useWallet && bill.walletUsed > 0 ? `Wallet + ${payMethod}` : payMethod,
    });
    router.dismissAll();
    router.push(`/order/${order.id}`);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 130 }}>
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
              placeholderTextColor="#9A98A8"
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

        {/* Wallet */}
        <View style={[styles.card, { marginTop: 16 }]}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>👛 Use Qlockit Wallet</Text>
              <Text style={styles.sub}>Balance {rupees(wallet.balance)} · applied after coupons</Text>
            </View>
            <Switch
              value={useWallet}
              onValueChange={setUseWallet}
              disabled={wallet.balance <= 0}
              trackColor={{ false: '#CFCBE0', true: colors.primary }}
              thumbColor="#fff"
            />
          </View>
          {wallet.balance <= 0 ? (
            <Pressable onPress={() => router.push('/wallet')}>
              <Text style={styles.link}>Add money to wallet ›</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Bill */}
        <Text style={styles.section}>Bill details</Text>
        <View style={styles.card}>
          <BillRow label="Item total" value={rupees(bill.itemTotal)} />
          {bill.discount > 0 ? <BillRow label={`Coupon (${coupon.code})`} value={`− ${rupees(bill.discount)}`} green /> : null}
          <BillRow label="Payment gateway charges (2%)" value={rupees(bill.gatewayFee)} />
          <BillRow label="GST on gateway charges (18%)" value={rupees(bill.gst)} />
          {bill.walletUsed > 0 ? <BillRow label="Paid from Qlockit Wallet" value={`− ${rupees(bill.walletUsed)}`} green /> : null}
          <View style={styles.divider} />
          <BillRow label="To pay" value={rupees(bill.payable)} bold />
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
          <Text style={styles.promiseText}>✓ 10-minute protection: 100% refund to your wallet if the restaurant doesn’t accept in 10 minutes.</Text>
          <Text style={styles.promiseText}>✓ You can cancel until the restaurant starts preparing.</Text>
          <Text style={styles.promiseText}>🧪 Test mode: no real payment is taken.</Text>
        </View>
      </ScrollView>

      <View style={styles.bottom}>
        <Pressable style={[styles.payBtn, !open && styles.disabled]} disabled={!open} onPress={onPlace}>
          <Text style={styles.payText}>
            {open ? `Pay ${rupees(bill.payable)} & place order` : 'Restaurant is closed now'}
          </Text>
        </Pressable>
      </View>

      {/* Coupons list */}
      <Modal visible={couponsOpen} transparent animationType="slide" onRequestClose={() => setCouponsOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setCouponsOpen(false)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Coupons</Text>
          {coupons.map((c) => {
            const ok = bill.itemTotal >= c.minOrder;
            return (
              <View key={c.code} style={styles.couponRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.couponCode}>{c.code}</Text>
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
      <Text style={[styles.chipText, on && { color: colors.lime }]}>{label}</Text>
    </Pressable>
  );
}

function BillRow({ label, value, green, bold }) {
  return (
    <View style={styles.billRow}>
      <Text style={[styles.billLabel, bold && styles.billBold]}>{label}</Text>
      <Text style={[styles.billValue, green && { color: colors.open }, bold && styles.billBold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  saved: { backgroundColor: colors.ink, borderRadius: 14, padding: 14, marginBottom: 12 },
  savedText: { color: colors.lime, fontWeight: '800', fontSize: 15 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, marginBottom: 12, ...shadow },
  restName: { fontSize: 17, fontWeight: '800', color: colors.text },
  status: { marginTop: 2, fontSize: 13, fontWeight: '600' },
  line: { flexDirection: 'row', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  lineName: { fontSize: 15, fontWeight: '600', color: colors.text },
  choices: { marginTop: 2, fontSize: 12, color: colors.muted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: colors.primary, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 2 },
  step: { color: colors.primary, fontSize: 18, fontWeight: '800' },
  qty: { fontSize: 15, fontWeight: '800', color: colors.text },
  linePrice: { fontSize: 14, color: colors.text, fontWeight: '600' },
  strike: { textDecorationLine: 'line-through', color: colors.muted, fontWeight: '400' },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  ghostBtn: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  ghostText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  note: { marginTop: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 10, minHeight: 60, color: colors.text, textAlignVertical: 'top' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  applied: { fontWeight: '700', color: colors.text, flex: 1 },
  discount: { fontWeight: '800', color: colors.open },
  rowLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  chev: { fontSize: 22, color: colors.muted },
  sub: { marginTop: 2, fontSize: 12, color: colors.muted },
  link: { marginTop: 8, color: colors.primary, fontWeight: '700' },
  section: { marginTop: 8, marginBottom: 8, fontSize: 16, fontWeight: '800', color: colors.text },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontWeight: '700', color: colors.text },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  billLabel: { color: colors.muted, fontSize: 14, flex: 1 },
  billValue: { color: colors.text, fontSize: 14 },
  billBold: { color: colors.text, fontWeight: '800', fontSize: 16 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  promise: { marginTop: 16, gap: 6 },
  promiseText: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, paddingBottom: 20, backgroundColor: 'rgba(247,245,255,0.97)' },
  payBtn: { backgroundColor: colors.ink, borderRadius: 16, paddingVertical: 18, paddingHorizontal: 20, alignItems: 'center', alignSelf: 'stretch' },
  payText: { color: colors.lime, fontSize: 17, fontWeight: '800' },
  disabled: { backgroundColor: '#9AA5B8' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 30 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 8 },
  couponRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border, gap: 10 },
  couponCode: { fontSize: 15, fontWeight: '800', color: colors.text, letterSpacing: 1 },
  needMore: { marginTop: 2, fontSize: 12, color: colors.closed },
  applyBtn: { borderWidth: 1.5, borderColor: colors.primary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  applyText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
});
