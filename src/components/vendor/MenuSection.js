import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { menuItemFromRow } from '../../lib/backend';
import { supabase } from '../../lib/supabase';
import { colors, font } from '../../theme';
import { Btn, Chips, Empty, ErrorText, Field, Loading, Panel, ToggleRow, dbq, inr, ui, useAction, useLoader } from './ui';

// Menu & Items: "Food Menu & Dishes · Manage dishes, stock status, categories, and stall pricing".
const blank = { name: '', price: '', mrp: '', category: '', emoji: '🍽️', veg: true, bestseller: false, desc: '' };

export default function MenuSection({ store, onChanged }) {
  const id = store.restaurant_id;
  const list = useLoader(
    async () => (await dbq(supabase.from('menu_items').select('*').eq('restaurant_id', id).order('sort').order('created_at'))).map(menuItemFromRow),
    id
  );
  const [form, setForm] = useState(null); // null | { ...item, id? }
  const [filter, setFilter] = useState('all');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const act = useAction();

  const items = list.data ?? [];
  const categories = [...new Set(items.map((m) => m.category))];
  const shown = filter === 'all' ? items : items.filter((m) => m.category === filter);

  const changed = () => {
    list.reload();
    onChanged();
  };

  const toggle = (m) =>
    act.run(async () => {
      await dbq(supabase.from('menu_items').update({ available: !m.available }).eq('id', m.id));
      changed();
    });

  const remove = (m) =>
    act.run(async () => {
      await dbq(supabase.from('menu_items').delete().eq('id', m.id));
      setConfirmDelete(null);
      changed();
    });

  return (
    <Panel
      title="Food Menu & Dishes"
      sub="Manage dishes, stock status, categories, and stall pricing"
      right={!form ? <Btn label="Add Menu Item" icon="add" onPress={() => setForm({ ...blank, category: categories[0] ?? '' })} /> : null}
    >
      {form ? (
        <ItemForm
          initial={form}
          storeId={id}
          nextSort={items.length}
          categories={categories}
          onCancel={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            changed();
          }}
        />
      ) : null}

      <ErrorText>{list.error || act.error}</ErrorText>
      {categories.length > 1 ? <Chips options={[{ id: 'all', label: `All (${items.length})` }, ...categories]} value={filter} onChange={setFilter} /> : null}
      {list.loading ? <Loading /> : null}
      {!list.loading && !items.length ? <Empty icon="restaurant-outline" title="No dishes yet" text="Add your first menu item so customers can order it." /> : null}

      {shown.map((m) => (
        <View key={m.id} style={[ui.card, !m.available && { backgroundColor: '#FAFAFA' }]}>
          <View style={ui.rowBetween}>
            <Text style={ui.label}>{m.category.toUpperCase()}</Text>
            <Pressable onPress={() => toggle(m)} disabled={act.busy} hitSlop={6} accessibilityLabel={m.available ? 'Mark sold out' : 'Mark available'}>
              <Text style={{ fontSize: 11, fontFamily: font.black, color: m.available ? '#059669' : '#DC2626' }}>
                ● {m.available ? 'AVAILABLE' : 'SOLD OUT'}
              </Text>
            </Pressable>
          </View>
          <View style={ui.rowBetween}>
            <Text style={[ui.strong, { flex: 1 }]}>
              <Text style={{ color: m.veg ? colors.veg : colors.nonVeg }}>● </Text>
              {m.emoji} {m.name}{m.bestseller ? '  ★' : ''}
            </Text>
            <Text style={ui.strong}>
              {m.mrp ? <Text style={{ textDecorationLine: 'line-through', color: colors.faint, fontFamily: font.regular }}>{inr(m.mrp)} </Text> : null}
              {inr(m.price)}
            </Text>
          </View>
          {m.desc ? <Text style={ui.muted} numberOfLines={2}>{m.desc}</Text> : null}
          {m.custom ? <Text style={ui.hint}>Has add-ons: {m.custom.map((g) => g.title).join(', ')}</Text> : null}
          {confirmDelete === m.id ? (
            <View style={[ui.row, { marginTop: 6 }]}>
              <Text style={[ui.muted, { flex: 1 }]}>Delete this dish?</Text>
              <Btn label="Keep" kind="outline" onPress={() => setConfirmDelete(null)} />
              <Btn label="Delete" kind="danger" busy={act.busy} onPress={() => remove(m)} />
            </View>
          ) : (
            <View style={[ui.row, { marginTop: 6 }]}>
              <Btn label="Edit" kind="outline" icon="create-outline" onPress={() => setForm({ ...blank, ...m, price: String(m.price), mrp: m.mrp ? String(m.mrp) : '' })} />
              <Btn label="Delete" kind="danger" icon="trash-outline" onPress={() => setConfirmDelete(m.id)} />
            </View>
          )}
        </View>
      ))}
    </Panel>
  );
}

function ItemForm({ initial, storeId, nextSort, categories, onCancel, onSaved }) {
  const [f, setF] = useState(initial);
  const act = useAction();
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const price = Number(f.price);
  const mrp = f.mrp ? Number(f.mrp) : null;
  const ok = f.name.trim() && f.category.trim() && Number.isFinite(price) && price >= 0 && (mrp === null || (Number.isFinite(mrp) && mrp >= price));

  const save = () =>
    act.run(async () => {
      const row = {
        name: f.name.trim(),
        price,
        mrp,
        category: f.category.trim(),
        emoji: f.emoji.trim() || '🍽️',
        veg: f.veg,
        bestseller: f.bestseller,
        description: f.desc.trim(),
      };
      if (f.id) await dbq(supabase.from('menu_items').update(row).eq('id', f.id));
      else await dbq(supabase.from('menu_items').insert({ ...row, restaurant_id: storeId, sort: nextSort }));
      onSaved();
    });

  return (
    <View style={[ui.card, { borderColor: colors.navy, gap: 12 }]}>
      <Text style={ui.strong}>{f.id ? 'Edit menu item' : 'New menu item'}</Text>
      <Field label="DISH NAME *" value={f.name} onChangeText={set('name')} maxLength={80} placeholder="e.g. Masala Dosa" />
      <View style={ui.twoCol}>
        <Field style={ui.col} label="PRICE (₹) *" value={f.price} onChangeText={(v) => set('price')(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="90" />
        <Field style={ui.col} label="MRP (₹, optional)" value={f.mrp} onChangeText={(v) => set('mrp')(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="Shown struck through" hint="Must be more than the price." />
      </View>
      <View style={ui.twoCol}>
        <Field style={ui.col} label="CATEGORY *" value={f.category} onChangeText={set('category')} maxLength={30} placeholder="e.g. Breakfast" />
        <Field style={ui.col} label="EMOJI" value={f.emoji} onChangeText={set('emoji')} maxLength={4} />
      </View>
      {categories.length ? <Chips options={categories} value={f.category} onChange={set('category')} /> : null}
      <Field label="DESCRIPTION" value={f.desc} onChangeText={set('desc')} maxLength={200} multiline placeholder="What's in it, portion size…" />
      <ToggleRow title="Vegetarian" value={f.veg} onChange={set('veg')} />
      <ToggleRow title="Bestseller" text="Shows a ★ badge on the menu" value={f.bestseller} onChange={set('bestseller')} />
      <ErrorText>{act.error}</ErrorText>
      <View style={ui.row}>
        <Btn label="Cancel" kind="outline" onPress={onCancel} style={{ flex: 1 }} />
        <Btn label={f.id ? 'Save changes' : 'Add item'} onPress={save} busy={act.busy} disabled={!ok} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
