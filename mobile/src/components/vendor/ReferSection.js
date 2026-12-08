import { useState } from 'react';
import { Linking, Platform, Share, Text, View } from 'react-native';
import { SITE_URL, supabase } from '../../lib/supabase';
import { colors, font } from '../../theme';
import { Btn, Empty, ErrorText, Field, Panel, Stat, day, dbq, inr, ui, useAction, useLoader } from './ui';

// Partner Merchant Growth Program: ₹500 cash reward per activated merchant.
// A referred store counts as activated when it completes 10 orders; the reward goes to the Vendor Wallet.
const STEPS = [
  ['1', 'Share your code', 'Send your merchant referral code to a restaurant or cafe owner.'],
  ['2', 'They join Qlockit', 'The Qlockit team onboards them with your code.'],
  ['3', 'Earn ₹500', 'When they fulfil 10 orders, ₹500 lands in your Vendor Wallet.'],
];

export default function ReferSection({ store }) {
  const id = store.restaurant_id;
  const code = store.referralCode ?? '';
  const data = useLoader(async () => {
    const [stats, recs] = await Promise.all([
      dbq(supabase.rpc('vendor_referral_stats', { p_restaurant: id })),
      dbq(supabase.from('merchant_recommendations').select('*').eq('restaurant_id', id).order('created_at', { ascending: false })),
    ]);
    return { stats: stats?.[0] ?? { active_referrals: 0, in_progress: 0, total_rewards: 0 }, recs };
  }, id);
  const [copied, setCopied] = useState('');
  const signUp = `${SITE_URL || 'https://qlockit.in'}/vendor/register?ref=${encodeURIComponent(code)}`;
  const message = `Join Qlockit as a restaurant partner and let customers order ahead! Use my merchant code ${code}: ${signUp}`;

  const copy = async (text, what) => {
    if (Platform.OS === 'web' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } else {
      await Share.share({ message: text });
    }
  };

  const s = data.data?.stats;
  return (
    <>
      <View style={[ui.panel, { backgroundColor: colors.navy, borderColor: colors.navy, padding: 22, gap: 8 }]}>
        <Text style={[ui.label, { color: colors.onBrand }]}>PARTNER MERCHANT GROWTH PROGRAM</Text>
        <Text style={{ fontSize: 24, fontFamily: font.display, color: '#fff' }}>₹500 CASH REWARD PER ACTIVATED MERCHANT</Text>
        <Text style={{ color: '#C9CCF2', fontSize: 13, lineHeight: 19 }}>
          Refer another restaurant to Qlockit. When they reach 10 fulfilled orders, ₹500 is added to your Vendor Wallet.
        </Text>
      </View>

      <View style={ui.stats}>
        <Stat label="TOTAL REWARDS" value={inr(s?.total_rewards)} tone="#059669" />
        <Stat label="ACTIVE REFERRALS" value={s?.active_referrals ?? 0} />
        <Stat label="IN PROGRESS" value={s?.in_progress ?? 0} />
      </View>

      <Panel title="Your Merchant Referral Code">
        <View style={[ui.card, { alignItems: 'center', paddingVertical: 18 }]}>
          <Text selectable style={{ fontSize: 26, letterSpacing: 2, fontFamily: font.display, color: colors.text }}>{code}</Text>
        </View>
        <View style={ui.twoCol}>
          <Btn style={ui.col} label={copied === 'code' ? 'Copied ✓' : 'Copy'} icon="copy-outline" kind="outline" onPress={() => copy(code, 'code')} />
          <Btn style={ui.col} label="Share on WhatsApp" icon="logo-whatsapp" kind="green" onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`)} />
          <Btn style={ui.col} label={copied === 'link' ? 'Link copied ✓' : 'Copy Merchant Sign-Up Link'} icon="link-outline" kind="outline" onPress={() => copy(signUp, 'link')} />
        </View>
      </Panel>

      <Panel title="How Partner Referral Works">
        {STEPS.map(([n, t, d]) => (
          <View key={n} style={[ui.row, { alignItems: 'flex-start' }]}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: font.black, color: colors.text }}>{n}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={ui.strong}>{t}</Text>
              <Text style={ui.muted}>{d}</Text>
            </View>
          </View>
        ))}
      </Panel>

      <Recommend storeId={id} recs={data.data?.recs ?? []} onSent={data.reload} error={data.error} />
    </>
  );
}

function Recommend({ storeId, recs, onSent, error }) {
  const empty = { merchant_name: '', owner_name: '', phone: '', area: '' };
  const [f, setF] = useState(empty);
  const [sent, setSent] = useState(false);
  const act = useAction();
  const set = (k) => (v) => {
    setSent(false);
    setF((x) => ({ ...x, [k]: v }));
  };
  const ok = f.merchant_name.trim() && /^[6-9]\d{9}$/.test(f.phone);

  const submit = () =>
    act.run(async () => {
      await dbq(supabase.from('merchant_recommendations').insert({ restaurant_id: storeId, ...f, merchant_name: f.merchant_name.trim(), owner_name: f.owner_name.trim(), area: f.area.trim() }));
      setF(empty);
      setSent(true);
      onSent();
    });

  return (
    <Panel title="Recommend a Merchant Directly" sub="Share their details and the Qlockit team will reach out.">
      <View style={ui.twoCol}>
        <Field style={ui.col} label="RESTAURANT / STORE NAME *" value={f.merchant_name} onChangeText={set('merchant_name')} maxLength={60} />
        <Field style={ui.col} label="OWNER NAME" value={f.owner_name} onChangeText={set('owner_name')} maxLength={60} />
      </View>
      <View style={ui.twoCol}>
        <Field style={ui.col} label="OWNER MOBILE *" value={f.phone} onChangeText={(v) => set('phone')(v.replace(/\D/g, '').slice(-10))} keyboardType="phone-pad" maxLength={10} />
        <Field style={ui.col} label="AREA / CITY" value={f.area} onChangeText={set('area')} maxLength={60} />
      </View>
      <ErrorText>{act.error || error}</ErrorText>
      {sent ? <Text style={ui.success}>✓ Thanks! The Qlockit team will contact them.</Text> : null}
      <Btn label="Recommend merchant" onPress={submit} busy={act.busy} disabled={!ok} />
      {recs.length ? <Text style={[ui.label, { marginTop: 6 }]}>YOUR RECOMMENDATIONS ({recs.length})</Text> : <Empty icon="people-outline" title="No recommendations yet" />}
      {recs.map((r) => (
        <View key={r.id} style={ui.card}>
          <Text style={ui.strong}>{r.merchant_name}</Text>
          <Text style={ui.muted}>{[r.owner_name, r.area, day(r.created_at)].filter(Boolean).join(' · ')}</Text>
        </View>
      ))}
    </Panel>
  );
}
