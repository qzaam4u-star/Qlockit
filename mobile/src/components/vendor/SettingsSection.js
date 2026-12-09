import { useState } from 'react';
import { Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { Btn, Chips, ErrorText, Field, Panel, ToggleRow, dbq, ui, useAction } from './ui';

// Store & Slot Settings: time slot booking, slot duration, capacity, hours and business details.
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function SettingsSection({ store, onChanged }) {
  const [f, setF] = useState({
    slotBooking: store.slotBooking,
    slotMinutes: store.slotMinutes,
    slotCapacity: String(store.slotCapacity),
    opens: store.opens,
    closes: store.closes,
    prepMins: String(store.prepMins),
    name: store.restaurant_name,
    phone: store.phone ?? '',
    address: store.address,
    isActive: store.is_active,
  });
  const [saved, setSaved] = useState(false);
  const act = useAction();
  const set = (k) => (v) => {
    setSaved(false);
    setF((x) => ({ ...x, [k]: v }));
  };

  const capacity = Number(f.slotCapacity);
  const prep = Number(f.prepMins);
  const problems = [
    !TIME.test(f.opens) && 'Opening time must look like 09:00',
    !TIME.test(f.closes) && 'Closing time must look like 22:30',
    !(capacity >= 1 && capacity <= 500) && 'Max capacity must be 1 to 500',
    !(prep >= 1 && prep <= 120) && 'Preparation time must be 1 to 120 minutes',
    !f.name.trim() && 'Enter the outlet name',
    f.phone && !/^[6-9]\d{9}$/.test(f.phone) && 'Enter a valid 10-digit mobile number',
  ].filter(Boolean);

  const save = () =>
    act.run(async () => {
      await dbq(
        supabase
          .from('restaurants')
          .update({
            slot_booking: f.slotBooking,
            slot_minutes: f.slotMinutes,
            slot_capacity: capacity,
            opens: f.opens,
            closes: f.closes,
            prep_mins: prep,
            name: f.name.trim(),
            phone: f.phone,
            address: f.address.trim(),
            is_active: f.isActive,
          })
          .eq('id', store.restaurant_id)
      );
      setSaved(true);
      onChanged();
    });

  return (
    <>
      <Panel title="Store & Slot Settings" sub="Control pickup slots, opening hours and what customers see.">
        <ToggleRow
          title="Accepting orders"
          text="Switch off to hide your store from customers (e.g. holiday)."
          value={f.isActive}
          onChange={set('isActive')}
        />
        <ToggleRow
          title="Time Slot Booking"
          text="Allow customers to schedule advance pickup or appointment slots"
          value={f.slotBooking}
          onChange={set('slotBooking')}
        />
        <View style={{ gap: 8 }}>
          <Text style={ui.label}>SLOT DURATION</Text>
          <Chips options={[15, 30, 45, 60].map((m) => ({ id: m, label: `${m} mins` }))} value={f.slotMinutes} onChange={set('slotMinutes')} />
        </View>
        <View style={ui.twoCol}>
          <Field style={ui.col} label="MAX CAPACITY / SLOT" value={f.slotCapacity} onChangeText={(v) => set('slotCapacity')(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={3} />
          <Field style={ui.col} label="USUAL PREPARATION TIME (MIN)" value={f.prepMins} onChangeText={(v) => set('prepMins')(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={3} />
        </View>
      </Panel>

      <Panel title="Shop Operating Hours" sub="24-hour time, e.g. 07:00 and 22:30. Use 00:00 for both to stay open 24 hours.">
        <View style={ui.twoCol}>
          <Field style={ui.col} label="OPENING TIME" value={f.opens} onChangeText={set('opens')} maxLength={5} placeholder="09:00" />
          <Field style={ui.col} label="CLOSING TIME" value={f.closes} onChangeText={set('closes')} maxLength={5} placeholder="22:00" />
        </View>
      </Panel>

      <Panel title="Business Details">
        <Field label="OUTLET NAME" value={f.name} onChangeText={set('name')} maxLength={60} />
        <Field label="CONTACT MOBILE" value={f.phone} onChangeText={(v) => set('phone')(v.replace(/\D/g, '').slice(-10))} keyboardType="phone-pad" maxLength={10} />
        <Field label="STORE ADDRESS" value={f.address} onChangeText={set('address')} maxLength={160} multiline />
        {problems.length ? <Text style={ui.muted}>• {problems.join('\n• ')}</Text> : null}
        <ErrorText>{act.error}</ErrorText>
        {saved ? <Text style={ui.success}>✓ Settings saved. Customers see the changes right away.</Text> : null}
        <Btn label="Save settings" onPress={save} busy={act.busy} disabled={problems.length > 0} />
      </Panel>
    </>
  );
}
