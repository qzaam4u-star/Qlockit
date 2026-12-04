import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '../state/AppStore';
import { colors, rupees, shadow, font } from '../theme';

const AMOUNTS = [100, 200, 500, 1000];
const MAX_TOPUP = 10000;

// Qlockit Digital Wallet (qlockit.in Customer Hub): top up for 1-click payments,
// instant refunds when a vendor can't fulfil, and referral rewards.
export default function WalletScreen() {
  const router = useRouter();
  const { wallet, topUp, isBackend, user } = useApp();
  const [amount, setAmount] = useState('200');
  const [method, setMethod] = useState('UPI');
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const value = Number(amount);
  const valid = Number.isFinite(value) && value >= 10 && value <= MAX_TOPUP;

  const onTopUp = async () => {
    if (isBackend && !user) {
      router.push('/login?next=/wallet');
      return;
    }
    setError('');
    if (!isBackend) {
      topUp(Math.round(value), method);
      setDone(Math.round(value));
      return;
    }
    // Live: pay on Razorpay; the balance updates once Razorpay confirms the payment.
    setBusy(true);
    try {
      await topUp(Math.round(value));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={styles.balanceCard}>
        <Text style={styles.label}>QLOCKIT WALLET BALANCE</Text>
        <Text style={styles.balance}>{rupees(wallet.balance)}</Text>
        <Text style={styles.small}>Use it at checkout after applying coupons</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Add money</Text>
        <View style={styles.chips}>
          {AMOUNTS.map((a) => (
            <Pressable key={a} style={[styles.chip, Number(amount) === a && styles.chipOn]} onPress={() => { setAmount(String(a)); setDone(null); }}>
              <Text style={[styles.chipText, Number(amount) === a && { color: colors.lime }]}>₹{a}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.inputRow}>
          <Text style={styles.rupee}>₹</Text>
          <TextInput
            value={amount}
            onChangeText={(t) => { setAmount(t.replace(/[^0-9]/g, '')); setDone(null); }}
            keyboardType="number-pad"
            style={styles.input}
            maxLength={5}
            placeholder="Enter amount"
          />
        </View>
        {!valid && amount ? <Text style={styles.error}>Enter an amount between ₹10 and ₹{MAX_TOPUP.toLocaleString('en-IN')}.</Text> : null}
        <View style={[styles.chips, isBackend && { display: 'none' }]}>
          {['UPI', 'Card'].map((m) => (
            <Pressable key={m} style={[styles.chip, method === m && styles.chipOn]} onPress={() => setMethod(m)}>
              <Text style={[styles.chipText, method === m && { color: colors.lime }]}>{m === 'UPI' ? '📱 UPI' : '💳 Card'}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={[styles.btn, (!valid || busy) && { opacity: 0.4 }]} disabled={!valid || busy} onPress={onTopUp}>
          <Text style={styles.btnText}>
            {busy ? 'Opening payment…' : `Add ${valid ? rupees(Math.round(value)) : ''}${isBackend ? '' : ' (test)'}`}
          </Text>
        </Pressable>
        {done ? <Text style={styles.success}>✓ {rupees(done)} added to your wallet.</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.note}>
          {isBackend
            ? '🔒 Paid securely with Razorpay (UPI, cards, netbanking). The balance updates as soon as the payment is confirmed.'
            : '🧪 Test mode: no real payment. Live top-ups use Razorpay / UPI.'}
        </Text>
      </View>

      <Pressable style={styles.referCard} onPress={() => router.push('/refer')}>
        <Text style={styles.referTitle}>🍽️ Refer a restaurant, earn up to ₹2,000</Text>
        <Text style={styles.referText}>Rewards are credited straight to this wallet ›</Text>
      </Pressable>

      <Text style={styles.section}>Transactions</Text>
      {wallet.txns.length === 0 ? <Text style={styles.empty}>No transactions yet.</Text> : null}
      {wallet.txns.map((t) => (
        <View key={t.id} style={styles.txn}>
          <View style={[styles.txnIcon, { backgroundColor: t.type === 'credit' ? '#DCFCE7' : '#FEE2E2' }]}>
            <Text>{t.type === 'credit' ? '↓' : '↑'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.txnLabel}>{t.label}</Text>
            <Text style={styles.txnDate}>{new Date(t.at).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</Text>
          </View>
          <Text style={[styles.txnAmt, { color: t.type === 'credit' ? colors.open : colors.text }]}>
            {t.type === 'credit' ? '+' : '−'}{rupees(t.amount)}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  balanceCard: { backgroundColor: colors.ink, borderRadius: 22, padding: 22, marginBottom: 14 },
  label: { color: '#AEB3E8', fontSize: 12, fontFamily: font.black, letterSpacing: 1.2 },
  balance: { color: colors.lime, fontSize: 42, fontFamily: font.display, marginTop: 6 },
  small: { color: '#C9CCF2', fontSize: 13, fontFamily: font.regular, marginTop: 4 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, marginBottom: 14, ...shadow },
  title: { fontSize: 17, fontFamily: font.display, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: '#fff' },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: font.bold, color: colors.text },
  inputRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12 },
  rupee: { fontSize: 20, fontFamily: font.display, color: colors.text },
  input: { flex: 1, fontSize: 20, fontFamily: font.displayBold, paddingVertical: 10, paddingHorizontal: 6, color: colors.text },
  error: { marginTop: 6, color: colors.closed, fontSize: 13, fontFamily: font.regular },
  btn: { marginTop: 14, backgroundColor: colors.ink, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnText: { color: colors.lime, fontSize: 16, fontFamily: font.black },
  success: { marginTop: 10, color: colors.open, fontFamily: font.bold },
  note: { marginTop: 10, fontSize: 12, fontFamily: font.regular, color: colors.muted },
  referCard: { backgroundColor: colors.navy2, borderRadius: 18, padding: 16, marginBottom: 6 },
  referTitle: { color: '#fff', fontFamily: font.black, fontSize: 15 },
  referText: { color: '#DADDF7', marginTop: 4, fontSize: 13, fontFamily: font.regular },
  section: { marginTop: 16, marginBottom: 8, fontSize: 16, fontFamily: font.black, color: colors.text },
  empty: { color: colors.muted },
  txn: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 14, padding: 12, marginBottom: 8 },
  txnIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  txnLabel: { fontSize: 14, fontFamily: font.semibold, color: colors.text },
  txnDate: { fontSize: 12, fontFamily: font.regular, color: colors.muted, marginTop: 2 },
  txnAmt: { fontSize: 15, fontFamily: font.black },
});
