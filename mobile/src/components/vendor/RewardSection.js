import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { supabase } from '../../lib/supabase';
import { colors } from '../../theme';
import { Badge, Btn, Chips, Empty, ErrorText, Field, Loading, Panel, day, dbq, ui, useAction, useLoader } from './ui';

// Reward Card: every completed order adds a visit to the customer's card.
// On the 5th visit they get your reward (sent as a push notification).
const TABS = [
  { id: 'active', label: 'Active' },
  { id: 'redeemed', label: 'Redeemed' },
  { id: 'expired', label: 'Expired' },
  { id: 'all', label: 'All' },
];

export default function RewardSection({ store, onChanged }) {
  const id = store.restaurant_id;
  const [reward, setReward] = useState(store.rewardText ?? '');
  const [days, setDays] = useState(String(store.rewardValidDays ?? 30));
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState('active');
  const [find, setFind] = useState('');
  const save = useAction();
  const redeem = useAction();
  const list = useLoader(async () => {
    const rows = await dbq(supabase.from('issued_rewards').select('*').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(300));
    const now = Date.now();
    return rows.map((r) => ({ ...r, state: r.status === 'redeemed' ? 'redeemed' : Date.parse(r.expires_at) < now ? 'expired' : 'active' }));
  }, id);

  const d = Number(days);
  const q = find.trim().toLowerCase();
  const rows = (list.data ?? []).filter(
    (r) => (tab === 'all' || r.state === tab) && (!q || r.customer_name.toLowerCase().includes(q) || r.customer_phone.includes(q))
  );

  const onSave = () =>
    save.run(async () => {
      await dbq(supabase.from('restaurants').update({ reward_text: reward.trim(), reward_valid_days: d }).eq('id', id));
      setSaved(true);
      onChanged();
    });

  const onRedeem = (r) =>
    redeem.run(async () => {
      await dbq(supabase.rpc('vendor_redeem_reward', { p_reward: r.id }));
      list.reload();
    });

  return (
    <>
      <Panel title="🎟️ Reward Card" sub="Every completed order adds a visit to the customer's card. On the 5th visit they get your reward.">
        <Field
          label="YOUR REWARD · WHAT CUSTOMERS GET"
          value={reward}
          onChangeText={(v) => { setReward(v); setSaved(false); }}
          maxLength={80}
          placeholder="e.g. Free filter coffee"
          hint={`If left empty, customers see “A special reward from ${store.restaurant_name}”.`}
        />
        <Field label="VALID FOR (DAYS)" value={days} onChangeText={(v) => { setDays(v.replace(/\D/g, '')); setSaved(false); }} keyboardType="number-pad" maxLength={3} />
        <ErrorText>{save.error}</ErrorText>
        {saved ? <Text style={ui.success}>✓ Reward saved.</Text> : null}
        <Btn label="Save reward" onPress={onSave} busy={save.busy} disabled={!(d >= 1 && d <= 365)} />
      </Panel>

      <Panel title="Issued Rewards">
        <Chips options={TABS} value={tab} onChange={setTab} />
        <View style={[ui.input, ui.row, { paddingVertical: 0 }]}>
          <Ionicons name="search" size={15} color={colors.faint} />
          <TextInput value={find} onChangeText={setFind} placeholder="Find by customer name or phone" placeholderTextColor={colors.faint} style={{ flex: 1, paddingVertical: 10, color: colors.navy }} />
        </View>
        <ErrorText>{list.error || redeem.error}</ErrorText>
        {list.loading ? <Loading /> : null}
        {!list.loading && !rows.length ? <Empty icon="gift-outline" title="No rewards here yet." /> : null}
        {rows.map((r) => (
          <View key={r.id} style={ui.card}>
            <View style={ui.rowBetween}>
              <Text style={ui.strong}>{r.customer_name}{r.customer_phone ? ` · ${r.customer_phone}` : ''}</Text>
              <Badge label={r.state.toUpperCase()} tone={r.state === 'active' ? 'green' : r.state === 'redeemed' ? 'blue' : 'grey'} />
            </View>
            <Text style={ui.muted}>🎁 {r.reward}</Text>
            <Text style={ui.muted}>Issued {day(r.created_at)} · {r.state === 'redeemed' ? `Redeemed ${day(r.redeemed_at)}` : `Valid till ${day(r.expires_at)}`}</Text>
            {r.state === 'active' ? <Btn label="Mark as redeemed" kind="outline" onPress={() => onRedeem(r)} busy={redeem.busy} style={{ alignSelf: 'flex-start', marginTop: 4 }} /> : null}
          </View>
        ))}
      </Panel>
    </>
  );
}
