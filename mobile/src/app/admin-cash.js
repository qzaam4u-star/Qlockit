import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { ADMIN_REASONS, REASONS, expiryText } from '../lib/cash';
import { useApp } from '../state/AppStore';
import { MAX_CONTENT_WIDTH, colors, font, rupees, shadow } from '../theme';

const AMOUNTS = [10, 20, 50, 100];
const VALIDITY = [7, 30, 90, 180];
const DAY = 24 * 60 * 60 * 1000;
const STATUS = { active: 'Active', used: 'Used', expired: 'Expired', cancelled: 'Cancelled' };

// Qlockit Cash Management (Qlockit team only). The server checks the admin role on
// every action; this screen only collects the details.
export default function AdminCashScreen() {
  const app = useApp();
  const { role, isBackend, cashMultiRestaurant } = app;
  const [summary, setSummary] = useState(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState({}); // id -> customer
  const [all, setAll] = useState(false);
  const [amount, setAmount] = useState('50');
  const [reason, setReason] = useState('festival');
  const [days, setDays] = useState(30);
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(null); // which action is waiting for a second tap
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: '', error: '' });
  const [viewing, setViewing] = useState(null); // { customer, cash }
  const [issues, setIssues] = useState([]);
  const [couponCode, setCouponCode] = useState('');
  const [openedAt] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    try {
      const [s, list] = await Promise.all([app.adminCashSummary(), app.adminRecentIssues()]);
      setSummary(s);
      setIssues(list);
    } catch (e) {
      setMsg({ ok: '', error: e.message });
    }
  }, [app]);

  // Load once when the screen opens; actions below refresh again.
  useEffect(() => {
    if (role !== 'admin') return undefined;
    let alive = true;
    Promise.all([app.adminCashSummary(), app.adminRecentIssues()])
      .then(([s, list]) => {
        if (!alive) return;
        setSummary(s);
        setIssues(list);
      })
      .catch((e) => alive && setMsg({ ok: '', error: e.message }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  const search = useCallback(async (q) => {
    try {
      setResults(await app.adminSearchCustomers(q));
    } catch (e) {
      setMsg({ ok: '', error: e.message });
    }
  }, [app]);

  useEffect(() => {
    if (role !== 'admin') return undefined;
    const t = setTimeout(() => search(query), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, role]);

  if (role !== 'admin') {
    return (
      <View style={styles.center}>
        <Text style={styles.h2}>Only the Qlockit team can open Qlockit Cash Management.</Text>
      </View>
    );
  }

  const value = Number(amount);
  const amountOk = Number.isFinite(value) && value >= 1 && value <= 10000;
  const ids = Object.keys(selected);
  const who = all ? 'every customer' : ids.length === 1 ? selected[ids[0]].name : `${ids.length} customers`;
  const canIssue = amountOk && (all || ids.length > 0) && !busy;

  const run = async (key, fn) => {
    if (confirm !== key) {
      setConfirm(key);
      return;
    }
    setConfirm(null);
    setBusy(true);
    setMsg({ ok: '', error: '' });
    try {
      const ok = await fn();
      setMsg({ ok, error: '' });
      await refresh();
      search(query);
    } catch (e) {
      setMsg({ ok: '', error: e.message });
    } finally {
      setBusy(false);
    }
  };

  const issue = () =>
    run('issue', async () => {
      const out = await app.adminIssueCash({
        userIds: ids, all, amount: value, reason, note: note.trim(), expiresAt: Date.now() + days * DAY,
      });
      setNote('');
      return `${rupees(value)} Qlockit Cash issued to ${out.recipients} customer${out.recipients === 1 ? '' : 's'}. They get a notification now.`;
    });

  const giveCoupon = () =>
    run('coupon', async () => {
      const n = await app.adminIssueCoupon({ code: couponCode.trim(), userIds: ids, all });
      return `${couponCode.trim().toUpperCase()} added to My Coupons for ${n} customer${n === 1 ? '' : 's'}.`;
    });

  const open = async (c) => {
    try {
      setViewing({ customer: c, cash: await app.adminCustomerCash(c.id) });
    } catch (e) {
      setMsg({ ok: '', error: e.message });
    }
  };

  const cancel = (r) =>
    run(`cancel-${r.id}`, async () => {
      await app.adminCancelReward(r.id, 'Cancelled by Qlockit team');
      if (viewing) setViewing({ ...viewing, cash: await app.adminCustomerCash(viewing.customer.id) });
      return `Cancelled the unused ${rupees(r.remaining)} of this reward.`;
    });

  const setMulti = (on) =>
    run(on ? 'rbi-on' : 'rbi-off', async () => {
      await app.adminSetSetting('qlockit_cash_multi_restaurant', on);
      return on ? 'Qlockit Cash can now be used at any restaurant.' : 'Each Qlockit-wide reward is limited to one restaurant again.';
    });

  const sendRefunds = () =>
    run('refunds', async () => {
      const out = await app.adminSendRefunds();
      return `Refunds sent: ${out.processed}. Failed (will retry): ${out.failed}.`;
    });

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {/* Totals */}
      <View style={styles.grid}>
        {[
          ['Issued', summary?.issued],
          ['Redeemed', summary?.redeemed],
          ['Available', summary?.available],
          ['Expired', summary?.expired],
          ['Cancelled', summary?.cancelled],
          ['Held (unpaid orders)', summary?.held],
        ].map(([label, v]) => (
          <View key={label} style={styles.tile}>
            <Text style={styles.tileValue}>{v == null ? '…' : rupees(v)}</Text>
            <Text style={styles.tileLabel}>{label}</Text>
          </View>
        ))}
      </View>

      {msg.ok ? <Text style={styles.ok}>✓ {msg.ok}</Text> : null}
      {msg.error ? <Text style={styles.error}>{msg.error}</Text> : null}

      {/* Customers */}
      <View style={styles.card}>
        <Text style={styles.h2}>1. Choose customers</Text>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>All eligible customers</Text>
          <Switch value={all} onValueChange={setAll} trackColor={{ false: '#CDD0E6', true: colors.primary }} thumbColor="#fff" />
        </View>
        {!all ? (
          <>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search name, phone, email or username"
              placeholderTextColor={colors.faint}
              style={styles.input}
              autoCapitalize="none"
            />
            {results.map((c) => {
              const on = !!selected[c.id];
              return (
                <View key={c.id} style={styles.customer}>
                  <Pressable
                    style={[styles.check, on && styles.checkOn]}
                    onPress={() => setSelected((s) => {
                      const next = { ...s };
                      if (on) delete next[c.id];
                      else next[c.id] = c;
                      return next;
                    })}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                  >
                    {on ? <Text style={styles.checkMark}>✓</Text> : null}
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{c.name}{c.username ? ` · @${c.username}` : ''}</Text>
                    <Text style={styles.meta}>{[c.phone, c.email].filter(Boolean).join(' · ') || '—'} · {rupees(c.cash)} available</Text>
                  </View>
                  <Pressable onPress={() => open(c)} hitSlop={6}>
                    <Text style={styles.link}>History</Text>
                  </Pressable>
                </View>
              );
            })}
            {ids.length ? <Text style={styles.meta}>{ids.length} selected</Text> : null}
          </>
        ) : null}
      </View>

      {/* Issue */}
      <View style={styles.card}>
        <Text style={styles.h2}>2. Issue Qlockit Cash</Text>
        <Text style={styles.label}>Amount</Text>
        <View style={styles.chips}>
          {AMOUNTS.map((a) => (
            <Chip key={a} on={Number(amount) === a} onPress={() => setAmount(String(a))} label={`₹${a}`} />
          ))}
        </View>
        <TextInput
          value={amount}
          onChangeText={(t) => setAmount(t.replace(/[^0-9]/g, '').slice(0, 5))}
          keyboardType="number-pad"
          style={styles.input}
          placeholder="Custom amount"
          placeholderTextColor={colors.faint}
        />
        {!amountOk && amount ? <Text style={styles.error}>Enter ₹1 to ₹10,000.</Text> : null}
        <Text style={styles.label}>Reason</Text>
        <View style={styles.chips}>
          {ADMIN_REASONS.map((r) => (
            <Chip key={r} on={reason === r} onPress={() => setReason(r)} label={REASONS[r]} />
          ))}
        </View>
        <Text style={styles.label}>Expires in</Text>
        <View style={styles.chips}>
          {VALIDITY.map((d) => (
            <Chip key={d} on={days === d} onPress={() => setDays(d)} label={`${d} days`} />
          ))}
        </View>
        <Text style={styles.meta}>Expiry date: {expiryText(openedAt + days * DAY)}</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Note shown to the customer (optional)"
          placeholderTextColor={colors.faint}
          style={styles.input}
          maxLength={200}
        />
        <Pressable style={[styles.btn, !canIssue && { opacity: 0.4 }]} disabled={!canIssue} onPress={issue}>
          {busy ? (
            <ActivityIndicator color={colors.onBrand} />
          ) : (
            <Text style={styles.btnText}>
              {confirm === 'issue' ? `Tap again to give ${amountOk ? rupees(value) : ''} to ${who}` : `Issue ${amountOk ? rupees(value) : ''} Qlockit Cash`}
            </Text>
          )}
        </Pressable>
      </View>

      {/* Coupons */}
      <View style={styles.card}>
        <Text style={styles.h2}>Give a coupon (My Coupons)</Text>
        <Text style={styles.meta}>Goes to the customers chosen above.</Text>
        <TextInput
          value={couponCode}
          onChangeText={(t) => setCouponCode(t.toUpperCase())}
          placeholder="Coupon code, e.g. QLOCK50"
          placeholderTextColor={colors.faint}
          style={styles.input}
          autoCapitalize="characters"
        />
        <Pressable
          style={[styles.btnGhost, (!couponCode.trim() || (!all && !ids.length) || busy) && { opacity: 0.4 }]}
          disabled={!couponCode.trim() || (!all && !ids.length) || busy}
          onPress={giveCoupon}
        >
          <Text style={styles.btnGhostText}>{confirm === 'coupon' ? `Tap again to send to ${who}` : 'Send coupon'}</Text>
        </Pressable>
      </View>

      {/* One customer's rewards */}
      {viewing ? (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.h2}>{viewing.customer.name}</Text>
            <Pressable onPress={() => setViewing(null)} hitSlop={8}>
              <Text style={styles.link}>Close</Text>
            </Pressable>
          </View>
          {viewing.cash.rewards.length === 0 ? <Text style={styles.meta}>No Qlockit Cash yet.</Text> : null}
          {viewing.cash.rewards.map((r) => (
            <View key={r.id} style={styles.customer}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{REASONS[r.reason] ?? REASONS.other} · {rupees(r.amount)}</Text>
                <Text style={styles.meta}>
                  {STATUS[r.status]} · left {rupees(r.remaining)} · used {rupees(r.redeemed)}
                  {r.held ? ` · held ${rupees(r.held)}` : ''} · expires {expiryText(r.expiresAt)}
                </Text>
              </View>
              {r.remaining > 0 ? (
                <Pressable onPress={() => cancel(r)} hitSlop={6}>
                  <Text style={[styles.link, { color: colors.closed }]}>{confirm === `cancel-${r.id}` ? 'Confirm' : 'Cancel'}</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
          {viewing.cash.redemptions.map((x) => (
            <Text key={x.id} style={styles.meta}>
              {new Date(x.at).toLocaleDateString('en-IN')} · {rupees(x.amount)} on an order · {x.status}
            </Text>
          ))}
        </View>
      ) : null}

      {/* Recent issues */}
      <View style={styles.card}>
        <Text style={styles.h2}>Recent issues</Text>
        {issues.length === 0 ? <Text style={styles.meta}>Nothing issued yet.</Text> : null}
        {issues.map((i) => (
          <Text key={i.id} style={styles.meta}>
            {new Date(i.at).toLocaleDateString('en-IN')} · {rupees(i.amount)} · {REASONS[i.reason] ?? REASONS.other} ·{' '}
            {i.audience === 'all' ? 'all customers' : i.audience === 'system' ? 'automatic' : `${i.recipients} customer${i.recipients === 1 ? '' : 's'}`} · expires {expiryText(i.expiresAt)}
          </Text>
        ))}
      </View>

      {/* RBI switch */}
      <View style={[styles.card, { backgroundColor: colors.warnBg }]}>
        <Text style={styles.h2}>Use across restaurants</Text>
        <Text style={styles.meta}>
          Off (default): a Qlockit-wide reward can be used at one restaurant only. Turn on only after the owner has confirmed
          the RBI position on prepaid instruments.
        </Text>
        <View style={[styles.rowBetween, { marginTop: 8 }]}>
          <Text style={styles.label}>{cashMultiRestaurant ? 'On: any restaurant' : 'Off: one restaurant per reward'}</Text>
          <Pressable style={styles.btnGhost} onPress={() => setMulti(!cashMultiRestaurant)} disabled={busy}>
            <Text style={styles.btnGhostText}>
              {confirm === (cashMultiRestaurant ? 'rbi-off' : 'rbi-on') ? 'Tap again to confirm' : cashMultiRestaurant ? 'Turn off' : 'Turn on'}
            </Text>
          </Pressable>
        </View>
      </View>

      {isBackend ? (
        <View style={styles.card}>
          <Text style={styles.h2}>Refunds to original payment method</Text>
          <Text style={styles.meta}>They are sent automatically every minute. Use this if you need them sent now.</Text>
          <Pressable style={styles.btnGhost} onPress={sendRefunds} disabled={busy}>
            <Text style={styles.btnGhostText}>{confirm === 'refunds' ? 'Tap again to send' : 'Send pending refunds now'}</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.meta}>Demo mode: this phone is the only customer.</Text>
      )}
    </ScrollView>
  );
}

function Chip({ on, onPress, label }) {
  return (
    <Pressable style={[styles.chip, on && styles.chipOn]} onPress={onPress}>
      <Text style={[styles.chipText, on && { color: colors.onBrand }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: '30%', backgroundColor: colors.ink, borderRadius: 14, padding: 12 },
  tileValue: { color: colors.onBrand, fontFamily: font.display, fontSize: 18 },
  tileLabel: { color: '#C9CCF2', fontFamily: font.semibold, fontSize: 11, marginTop: 2 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, marginTop: 12, ...shadow },
  h2: { fontFamily: font.display, fontSize: 17, color: colors.text, marginBottom: 6 },
  label: { fontFamily: font.bold, color: colors.text, marginTop: 8 },
  meta: { fontFamily: font.regular, color: colors.muted, fontSize: 12, marginTop: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginTop: 8,
    fontFamily: font.medium, color: colors.text,
  },
  customer: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  check: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.navy },
  checkMark: { color: colors.onBrand, fontFamily: font.black },
  name: { fontFamily: font.bold, color: colors.text },
  link: { fontFamily: font.bold, color: colors.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#fff' },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: font.bold, color: colors.text, fontSize: 13 },
  btn: { marginTop: 14, backgroundColor: colors.ink, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnText: { color: colors.onBrand, fontSize: 15, fontFamily: font.black },
  btnGhost: { marginTop: 10, borderWidth: 1.5, borderColor: colors.navy, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  btnGhostText: { color: colors.text, fontFamily: font.black },
  ok: { marginTop: 12, color: colors.open, fontFamily: font.bold },
  error: { marginTop: 8, color: colors.closed, fontFamily: font.semibold },
});
