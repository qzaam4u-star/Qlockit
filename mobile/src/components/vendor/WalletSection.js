import { useState } from 'react';
import { Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { colors, font } from '../../theme';
import { Badge, Btn, Chips, Empty, ErrorText, Field, Loading, Panel, Stat, dbq, inr, ui, useAction, useLoader, when } from './ui';

// Merchant Settlement & Earnings: wallet balance, settlement account, settlement
// requests and the transaction ledger. Completed orders credit the food bill.
const TABS = [
  { id: 'all', label: 'All Records' },
  { id: 'credit', label: 'Credits' },
  { id: 'debit', label: 'Debits' },
  { id: 'payout', label: 'Payouts' },
];

const mask = (n) => (n ? `•••• ${n.slice(-4)}` : '');

export default function WalletSection({ store, orders, onChanged }) {
  const id = store.restaurant_id;
  const [tick, setTick] = useState(0);
  const data = useLoader(async () => {
    const [ledger, account] = await Promise.all([
      dbq(supabase.from('vendor_ledger').select('*').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(200)),
      dbq(supabase.from('payout_accounts').select('*').eq('restaurant_id', id).maybeSingle()),
    ]);
    return { ledger, account };
  }, `${id}-${tick}-${store.vendorWallet}`);
  const [tab, setTab] = useState('all');
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState('');
  const [done, setDone] = useState('');
  const act = useAction();

  const ledger = data.data?.ledger ?? [];
  const account = data.data?.account ?? null;
  const credits = ledger.filter((l) => l.kind === 'credit');
  const lifetime = credits.filter((l) => l.order_id).reduce((s, l) => s + Number(l.amount), 0);
  const bonus = credits.filter((l) => l.label.startsWith('Partner referral')).reduce((s, l) => s + Number(l.amount), 0);
  const fulfilled = orders.filter((o) => o.status === 'completed').length;
  const balance = store.vendorWallet;
  const rows = tab === 'all' ? ledger : ledger.filter((l) => l.kind === tab);
  const value = Number(amount);

  const refresh = () => {
    setTick((t) => t + 1);
    onChanged();
  };

  const withdraw = () =>
    act.run(async () => {
      const { error } = await supabase.rpc('vendor_request_payout', { p_restaurant: id, p_amount: value });
      if (error) throw new Error(error.message);
      setDone(`Settlement of ${inr(value)} requested. It reaches your account in the next daily cycle (T+1).`);
      setAmount('');
      refresh();
    });

  return (
    <>
      <View style={[ui.panel, { backgroundColor: colors.navy, borderColor: colors.navy, padding: 22, gap: 8 }]}>
        <Text style={[ui.label, { color: '#AEB3E8' }]}>MERCHANT SETTLEMENT & EARNINGS</Text>
        <Text style={[ui.label, { color: '#fff', marginTop: 6 }]}>AVAILABLE WALLET BALANCE</Text>
        <Text style={{ fontSize: 36, color: colors.onBrand, fontFamily: font.display }}>{inr(balance)}</Text>
        <Text style={{ color: '#C9CCF2', fontSize: 13 }}>Includes completed orders and referral rewards ready for settlement.</Text>
        <View style={[ui.stats, { marginTop: 8 }]}>
          <View style={[ui.stat, { backgroundColor: colors.navy2, borderColor: colors.navy2 }]}>
            <Text style={[ui.statLabel, { color: '#AEB3E8' }]}>LIFETIME PROCESSED</Text>
            <Text style={[ui.statValue, { color: '#fff' }]}>{inr(lifetime)}</Text>
          </View>
          <View style={[ui.stat, { backgroundColor: colors.navy2, borderColor: colors.navy2 }]}>
            <Text style={[ui.statLabel, { color: '#AEB3E8' }]}>FULFILLED ORDERS</Text>
            <Text style={[ui.statValue, { color: '#fff' }]}>{fulfilled}</Text>
          </View>
        </View>
      </View>

      <Panel title="Withdraw Funds" sub="Request settlement to your linked bank or UPI account (minimum ₹100).">
        <Field label="AMOUNT (₹)" value={amount} onChangeText={(v) => { setAmount(v.replace(/[^0-9.]/g, '')); setDone(''); }} keyboardType="decimal-pad" placeholder={`Up to ${inr(balance)}`} />
        <Btn label="Request Settlement" icon="arrow-up-circle-outline" onPress={withdraw} busy={act.busy} disabled={!account || !(value >= 100 && value <= balance)} />
        {!account ? <Text style={ui.muted}>Add your settlement account below first.</Text> : null}
        <ErrorText>{act.error}</ErrorText>
        {done ? <Text style={ui.success}>✓ {done}</Text> : null}
      </Panel>

      <Panel
        title="Settlement Account"
        right={account && !editing ? <Btn label="Edit" kind="outline" icon="create-outline" onPress={() => setEditing(true)} /> : null}
      >
        {editing || !account ? (
          editing ? (
            <AccountForm storeId={id} account={account} onDone={() => { setEditing(false); refresh(); }} onCancel={() => setEditing(false)} />
          ) : (
            <>
              <Text style={ui.muted}>No bank or UPI account linked yet.</Text>
              <Btn label="Add Bank Details" icon="add" onPress={() => setEditing(true)} style={{ alignSelf: 'flex-start' }} />
            </>
          )
        ) : (
          <View style={ui.card}>
            <Text style={ui.strong}>{account.holder_name || store.restaurant_name}</Text>
            {account.account_number ? <Text style={ui.muted}>Bank account {mask(account.account_number)} · IFSC {account.ifsc}</Text> : null}
            {account.upi_id ? <Text style={ui.muted}>UPI {account.upi_id}</Text> : null}
          </View>
        )}
        <Text style={ui.muted}>💡 Automated daily settlement cycle (T+1)</Text>
      </Panel>

      <View style={ui.stats}>
        <Stat label="TOTAL REVENUE" value={inr(lifetime)} />
        <Stat label="COMPLETED ORDERS" value={fulfilled} />
        <Stat label="REFERRAL BONUS" value={inr(bonus)} foot="₹500 per merchant" />
        <Stat label="SETTLEMENT RATE" value="100%" foot="of the food bill" />
      </View>

      <Panel title="Transaction Ledger & Settlement History">
        <Chips options={TABS} value={tab} onChange={setTab} />
        <ErrorText>{data.error}</ErrorText>
        {data.loading ? <Loading /> : null}
        {!data.loading && !rows.length ? <Empty icon="receipt-outline" title="No records yet" text="Completed orders appear here as credits." /> : null}
        {rows.map((l) => (
          <View key={l.id} style={[ui.rowBetween, { borderBottomWidth: 1, borderBottomColor: '#F4F4F5', paddingVertical: 10 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={ui.strong}>{l.label}</Text>
              <Text style={ui.muted}>{l.kind.toUpperCase()} · {when(l.created_at)}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={[ui.strong, { color: l.kind === 'credit' ? '#059669' : colors.navy }]}>
                {l.kind === 'credit' ? '+' : '−'}{inr(l.amount)}
              </Text>
              <Badge label={l.status.toUpperCase()} tone={l.status === 'completed' ? 'green' : l.status === 'pending' ? 'amber' : 'red'} />
            </View>
          </View>
        ))}
      </Panel>
    </>
  );
}

function AccountForm({ storeId, account, onDone, onCancel }) {
  const [f, setF] = useState({
    holder_name: account?.holder_name ?? '',
    account_number: account?.account_number ?? '',
    ifsc: account?.ifsc ?? '',
    upi_id: account?.upi_id ?? '',
  });
  const act = useAction();
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const bankOk = /^\d{9,18}$/.test(f.account_number) && /^[A-Z]{4}0[A-Z0-9]{6}$/.test(f.ifsc);
  const upiOk = /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(f.upi_id);
  const partialBank = (f.account_number || f.ifsc) && !bankOk;
  const ok = f.holder_name.trim() && (bankOk || upiOk) && !partialBank && (!f.upi_id || upiOk);

  const save = () =>
    act.run(async () => {
      const row = { ...f, holder_name: f.holder_name.trim(), updated_at: new Date().toISOString() };
      if (account) await dbq(supabase.from('payout_accounts').update(row).eq('restaurant_id', storeId));
      else await dbq(supabase.from('payout_accounts').insert({ restaurant_id: storeId, holder_name: row.holder_name, account_number: row.account_number, ifsc: row.ifsc, upi_id: row.upi_id }));
      onDone();
    });

  return (
    <View style={{ gap: 12 }}>
      <Field label="ACCOUNT HOLDER NAME" value={f.holder_name} onChangeText={set('holder_name')} maxLength={60} />
      <View style={ui.twoCol}>
        <Field style={ui.col} label="BANK ACCOUNT NUMBER" value={f.account_number} onChangeText={(v) => set('account_number')(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={18} />
        <Field style={ui.col} label="IFSC" value={f.ifsc} onChangeText={(v) => set('ifsc')(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))} autoCapitalize="characters" maxLength={11} placeholder="e.g. HDFC0001234" />
      </View>
      <Field label="OR UPI ID" value={f.upi_id} onChangeText={(v) => set('upi_id')(v.trim())} autoCapitalize="none" placeholder="e.g. yourshop@okhdfcbank" />
      <Text style={ui.hint}>Enter a bank account with IFSC, a UPI ID, or both.</Text>
      <ErrorText>{act.error}</ErrorText>
      <View style={ui.row}>
        <Btn label="Cancel" kind="outline" onPress={onCancel} style={{ flex: 1 }} />
        <Btn label="Save account" onPress={save} busy={act.busy} disabled={!ok} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
