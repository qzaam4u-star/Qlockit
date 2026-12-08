import { useState } from 'react';
import { Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, Chips, Empty, ErrorText, Field, Loading, Panel, dbq, ui, useAction, useLoader } from './ui';
import { colors } from '../../theme';

// Coupons: discount codes for this store. Customers enter them at checkout.
const blank = { code: '', title: '', type: 'percent', value: '', max_discount: '', min_order: '', usage_limit: '', per_customer: '1', starts: '', ends: '' };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const toDate = (iso) => (iso ? iso.slice(0, 10) : '');
const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

function status(c, now) {
  if (!c.active) return ['Inactive', 'grey'];
  if (c.usage_limit && c.used_count >= c.usage_limit) return ['Used up', 'red'];
  if (c.ends_at && Date.parse(c.ends_at) < now) return ['Expired', 'red'];
  if (c.starts_at && Date.parse(c.starts_at) > now) return ['Scheduled', 'blue'];
  return ['Active', 'green'];
}

export function couponText(c) {
  const v = Number(c.value);
  const main = c.type === 'percent' ? `${v}% off` : `₹${v} off`;
  const cap = c.type === 'percent' && c.max_discount ? ` (up to ₹${Number(c.max_discount)})` : '';
  const min = Number(c.min_order) > 0 ? ` on orders above ₹${Number(c.min_order)}` : '';
  return main + cap + min;
}

export default function CouponsSection({ store }) {
  const id = store.restaurant_id;
  const list = useLoader(() => dbq(supabase.from('coupons').select('*').eq('restaurant_id', id).order('created_at', { ascending: false })), id);
  const [form, setForm] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [now] = useState(() => Date.now());
  const act = useAction();
  const coupons = list.data ?? [];

  const toggle = (c) =>
    act.run(async () => {
      await dbq(supabase.from('coupons').update({ active: !c.active }).eq('id', c.id));
      list.reload();
    });
  const remove = (c) =>
    act.run(async () => {
      await dbq(supabase.from('coupons').delete().eq('id', c.id));
      setConfirm(null);
      list.reload();
    });

  return (
    <Panel
      title="🏷️ Coupons"
      sub="Create discount codes for your store. Customers enter these codes at checkout and the discount comes off their food bill."
      right={!form ? <Btn label="New coupon" icon="add" onPress={() => setForm(blank)} /> : null}
    >
      {form ? (
        <CouponForm
          initial={form}
          storeId={id}
          onCancel={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            list.reload();
          }}
        />
      ) : null}
      <ErrorText>{list.error || act.error}</ErrorText>
      {list.loading ? <Loading /> : null}
      {!list.loading && !coupons.length ? <Empty icon="pricetag-outline" title="No coupons yet" text="Create a code like DOSA10 to bring customers back." /> : null}
      {coupons.map((c) => {
        const [label, tone] = status(c, now);
        return (
          <View key={c.id} style={ui.card}>
            <View style={ui.rowBetween}>
              <Text style={[ui.strong, { fontSize: 18, letterSpacing: 1 }]}>{c.code.toUpperCase()}</Text>
              <Badge label={label} tone={tone} />
            </View>
            {c.title ? <Text style={ui.strong}>{c.title}</Text> : null}
            <Text style={ui.muted}>{couponText(c)}</Text>
            <Text style={ui.muted}>
              Used: {c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ''} · Per customer: {c.per_customer ?? 'unlimited'}
            </Text>
            <Text style={ui.muted}>From {fmt(c.starts_at)} · Till {fmt(c.ends_at)}</Text>
            {confirm === c.id ? (
              <View style={[ui.row, { marginTop: 6 }]}>
                <Text style={[ui.muted, { flex: 1 }]}>Delete this coupon?</Text>
                <Btn label="Keep" kind="outline" onPress={() => setConfirm(null)} />
                <Btn label="Delete" kind="danger" busy={act.busy} onPress={() => remove(c)} />
              </View>
            ) : (
              <View style={[ui.row, { marginTop: 6, flexWrap: 'wrap' }]}>
                <Btn
                  label="Edit"
                  kind="outline"
                  icon="create-outline"
                  onPress={() =>
                    setForm({
                      id: c.id,
                      code: c.code,
                      title: c.title,
                      type: c.type,
                      value: String(Number(c.value)),
                      max_discount: c.max_discount ? String(Number(c.max_discount)) : '',
                      min_order: Number(c.min_order) ? String(Number(c.min_order)) : '',
                      usage_limit: c.usage_limit ? String(c.usage_limit) : '',
                      per_customer: c.per_customer ? String(c.per_customer) : '',
                      starts: toDate(c.starts_at),
                      ends: toDate(c.ends_at),
                    })
                  }
                />
                <Btn label={c.active ? 'Deactivate' : 'Activate'} kind="outline" onPress={() => toggle(c)} busy={act.busy} />
                <Btn label="Delete" kind="danger" icon="trash-outline" onPress={() => setConfirm(c.id)} />
              </View>
            )}
          </View>
        );
      })}
    </Panel>
  );
}

function CouponForm({ initial, storeId, onCancel, onSaved }) {
  const [f, setF] = useState(initial);
  const act = useAction();
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const digits = (k) => (v) => set(k)(v.replace(/[^0-9]/g, ''));
  const value = Number(f.value);
  const problems = [
    !/^[A-Za-z0-9_-]{3,20}$/.test(f.code) && 'Code: 3–20 letters or numbers',
    !(value > 0) && 'Enter the discount',
    f.type === 'percent' && value > 100 && 'Percent off cannot be more than 100',
    f.starts && !DATE.test(f.starts) && 'Start date must look like 2026-12-31',
    f.ends && !DATE.test(f.ends) && 'End date must look like 2026-12-31',
  ].filter(Boolean);

  const save = () =>
    act.run(async () => {
      const row = {
        code: f.code.toUpperCase(),
        title: f.title.trim(),
        type: f.type,
        value,
        max_discount: f.type === 'percent' && f.max_discount ? Number(f.max_discount) : null,
        min_order: f.min_order ? Number(f.min_order) : 0,
        usage_limit: f.usage_limit ? Number(f.usage_limit) : null,
        per_customer: f.per_customer ? Number(f.per_customer) : null,
        starts_at: f.starts ? new Date(`${f.starts}T00:00:00+05:30`).toISOString() : null,
        ends_at: f.ends ? new Date(`${f.ends}T23:59:59+05:30`).toISOString() : null,
      };
      if (f.id) await dbq(supabase.from('coupons').update(row).eq('id', f.id));
      else await dbq(supabase.from('coupons').insert({ ...row, restaurant_id: storeId }));
      onSaved();
    });

  return (
    <View style={[ui.card, { gap: 12, borderColor: colors.navy }]}>
      <Text style={ui.strong}>{f.id ? 'Edit coupon' : 'New coupon'}</Text>
      <View style={ui.twoCol}>
        <Field style={ui.col} label="CODE *" value={f.code} onChangeText={(v) => set('code')(v.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))} autoCapitalize="characters" maxLength={20} placeholder="DOSA10" />
        <Field style={ui.col} label="TITLE" value={f.title} onChangeText={set('title')} maxLength={60} placeholder="10% off on breakfast" />
      </View>
      <Chips options={[{ id: 'percent', label: '% off' }, { id: 'flat', label: '₹ off' }]} value={f.type} onChange={set('type')} />
      <View style={ui.twoCol}>
        <Field style={ui.col} label={f.type === 'percent' ? 'PERCENT OFF *' : 'AMOUNT OFF (₹) *'} value={f.value} onChangeText={digits('value')} keyboardType="number-pad" maxLength={5} />
        {f.type === 'percent' ? (
          <Field style={ui.col} label="MAX DISCOUNT (₹)" value={f.max_discount} onChangeText={digits('max_discount')} keyboardType="number-pad" maxLength={5} placeholder="No limit" />
        ) : null}
        <Field style={ui.col} label="MIN ORDER (₹)" value={f.min_order} onChangeText={digits('min_order')} keyboardType="number-pad" maxLength={5} placeholder="0" />
      </View>
      <View style={ui.twoCol}>
        <Field style={ui.col} label="TOTAL USES" value={f.usage_limit} onChangeText={digits('usage_limit')} keyboardType="number-pad" maxLength={5} placeholder="Unlimited" />
        <Field style={ui.col} label="PER CUSTOMER" value={f.per_customer} onChangeText={digits('per_customer')} keyboardType="number-pad" maxLength={3} placeholder="Unlimited" />
      </View>
      <View style={ui.twoCol}>
        <Field style={ui.col} label="FROM (YYYY-MM-DD)" value={f.starts} onChangeText={set('starts')} maxLength={10} placeholder="Today" />
        <Field style={ui.col} label="TILL (YYYY-MM-DD)" value={f.ends} onChangeText={set('ends')} maxLength={10} placeholder="No end date" />
      </View>
      {problems.length ? <Text style={ui.muted}>• {problems.join('\n• ')}</Text> : null}
      <ErrorText>{act.error}</ErrorText>
      <View style={ui.row}>
        <Btn label="Cancel" kind="outline" onPress={onCancel} style={{ flex: 1 }} />
        <Btn label={f.id ? 'Save coupon' : 'Create coupon'} onPress={save} busy={act.busy} disabled={problems.length > 0} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
