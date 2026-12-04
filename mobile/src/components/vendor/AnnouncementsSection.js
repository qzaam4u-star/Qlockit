import { useState } from 'react';
import { Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, Chips, Empty, ErrorText, Field, Loading, Panel, day, dbq, ui, useAction, useLoader } from './ui';

// Store Announcements & Flash Offers. Each one waits in the Qlockit admin review
// queue; once approved it shows on the store page for customers.
const CATEGORIES = [
  'Special Offer / Discount',
  'Flash Deal (Limited Time)',
  'Exclusive Perk / Complimentary Gift',
  'Combo / Bundle',
  'Store Announcement / Operational Update',
];
const STATUS = { pending: ['Pending review', 'amber'], approved: ['Approved · live', 'green'], rejected: ['Not approved', 'red'] };

export default function AnnouncementsSection({ store }) {
  const id = store.restaurant_id;
  const list = useLoader(() => dbq(supabase.from('announcements').select('*').eq('restaurant_id', id).order('created_at', { ascending: false })), id);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [desc, setDesc] = useState('');
  const [sent, setSent] = useState(false);
  const act = useAction();
  const del = useAction();
  const items = list.data ?? [];
  const ok = title.trim().length >= 3 && desc.trim().length >= 5;

  const submit = () =>
    act.run(async () => {
      await dbq(supabase.from('announcements').insert({ restaurant_id: id, title: title.trim(), category, description: desc.trim() }));
      setTitle('');
      setDesc('');
      setSent(true);
      list.reload();
    });

  const remove = (a) =>
    del.run(async () => {
      await dbq(supabase.from('announcements').delete().eq('id', a.id));
      list.reload();
    });

  return (
    <>
      <Panel title="Store Announcements & Flash Offers" sub="Tell customers about offers, combos and store updates.">
        <View style={ui.info}>
          <Text style={ui.infoTitle}>🛡️ Requires Admin Approval</Text>
          <Text style={ui.infoText}>
            Every announcement goes to the Qlockit Admin Review Queue. Once approved, it is highlighted on your store page for customers.
          </Text>
        </View>
        <Field label="OFFER / ANNOUNCEMENT TITLE *" value={title} onChangeText={(v) => { setTitle(v); setSent(false); }} maxLength={80} placeholder="e.g. Weekend breakfast combo" />
        <View style={{ gap: 8 }}>
          <Text style={ui.label}>CATEGORY / DEAL TYPE</Text>
          <Chips options={CATEGORIES} value={category} onChange={setCategory} />
        </View>
        <Field label="DESCRIPTION & DETAILS *" value={desc} onChangeText={(v) => { setDesc(v); setSent(false); }} maxLength={500} multiline placeholder="What customers get, dates, any conditions" />
        <ErrorText>{act.error}</ErrorText>
        {sent ? <Text style={ui.success}>✓ Submitted. The Qlockit team will review it shortly.</Text> : null}
        <Btn label="Submit Announcement for Approval 📢" onPress={submit} busy={act.busy} disabled={!ok} />
      </Panel>

      <Panel title={`Your Submitted Announcements (${items.length})`}>
        <ErrorText>{list.error || del.error}</ErrorText>
        {list.loading ? <Loading /> : null}
        {!list.loading && !items.length ? <Empty icon="megaphone-outline" title="Nothing submitted yet" /> : null}
        {items.map((a) => (
          <View key={a.id} style={ui.card}>
            <View style={ui.rowBetween}>
              <Badge label={STATUS[a.status][0]} tone={STATUS[a.status][1]} />
              <Text style={ui.muted}>{day(a.created_at)}</Text>
            </View>
            <Text style={ui.strong}>{a.title}</Text>
            <Text style={ui.label}>{a.category.toUpperCase()}</Text>
            <Text style={ui.muted}>{a.description}</Text>
            <Btn label="Delete" kind="danger" icon="trash-outline" onPress={() => remove(a)} busy={del.busy} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
          </View>
        ))}
      </Panel>
    </>
  );
}
