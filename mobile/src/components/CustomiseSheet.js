import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import VegMark from './VegMark';
import { colors, rupees, font } from '../theme';

// Bottom sheet to pick add-ons ("Accompaniments: select up to 3") before adding a dish.
export default function CustomiseSheet({ item, onClose, onConfirm }) {
  const [picked, setPicked] = useState({}); // groupId -> [optionIds]
  const [qty, setQty] = useState(1);

  if (!item) return null;

  const toggle = (group, option) => {
    setPicked((p) => {
      const cur = p[group.id] ?? [];
      if (cur.includes(option.id)) return { ...p, [group.id]: cur.filter((x) => x !== option.id) };
      if (group.max === 1) return { ...p, [group.id]: [option.id] };
      if (cur.length >= group.max) return p;
      return { ...p, [group.id]: [...cur, option.id] };
    });
  };

  const choices = item.custom.flatMap((g) => g.options.filter((o) => (picked[g.id] ?? []).includes(o.id)));
  const unit = item.price + choices.reduce((s, c) => s + c.price, 0);
  const unitMrp = item.mrp ? item.mrp + choices.reduce((s, c) => s + c.price, 0) : null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.header}>
          <View style={styles.thumb}><Text style={{ fontSize: 28, fontFamily: font.regular }}>{item.emoji}</Text></View>
          <Text style={styles.title} numberOfLines={2}>{item.name}</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>
        <ScrollView style={{ maxHeight: 420 }}>
          {item.custom.map((g) => (
            <View key={g.id} style={styles.group}>
              <Text style={styles.groupTitle}>{g.title}</Text>
              <Text style={styles.groupHint}>
                {g.max === 1 ? 'Select 1 option' : `Select up to ${g.max} options`}
              </Text>
              {g.options.map((o) => {
                const on = (picked[g.id] ?? []).includes(o.id);
                return (
                  <Pressable key={o.id} style={styles.option} onPress={() => toggle(g, o)}>
                    <VegMark veg={o.veg} />
                    <Text style={styles.optionName}>{o.name}</Text>
                    <Text style={styles.optionPrice}>{o.price ? `+${rupees(o.price)}` : 'Free'}</Text>
                    <View style={[styles.check, g.max === 1 && styles.radio, on && styles.checkOn]}>
                      {on ? <Text style={styles.tick}>✓</Text> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>
        <View style={styles.footer}>
          <View style={styles.stepper}>
            <Pressable onPress={() => setQty((q) => Math.max(1, q - 1))} hitSlop={8}><Text style={styles.step}>−</Text></Pressable>
            <Text style={styles.qty}>{qty}</Text>
            <Pressable onPress={() => setQty((q) => q + 1)} hitSlop={8}><Text style={styles.step}>+</Text></Pressable>
          </View>
          <Pressable style={styles.addBtn} onPress={() => onConfirm(choices, qty)}>
            <Text style={styles.addText}>
              Add item {unitMrp ? <Text style={styles.strike}>{rupees(unitMrp * qty)} </Text> : null}
              {rupees(unit * qty)}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingBottom: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  thumb: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 17, fontFamily: font.displayBold, color: colors.text },
  close: { fontSize: 18, fontFamily: font.regular, color: colors.muted },
  group: { margin: 12, marginBottom: 0, backgroundColor: colors.card, borderRadius: 16, padding: 14 },
  groupTitle: { fontSize: 16, fontFamily: font.bold, color: colors.text },
  groupHint: { marginTop: 2, fontSize: 13, fontFamily: font.regular, color: colors.muted, marginBottom: 6 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  optionName: { flex: 1, fontSize: 15, fontFamily: font.regular, color: colors.text },
  optionPrice: { fontSize: 14, fontFamily: font.regular, color: colors.text },
  check: { width: 22, height: 22, borderRadius: 5, borderWidth: 1.5, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  radio: { borderRadius: 11 },
  checkOn: { backgroundColor: colors.primary },
  tick: { color: '#fff', fontFamily: font.black, fontSize: 13 },
  footer: { flexDirection: 'row', gap: 12, paddingHorizontal: 12, paddingTop: 14 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1.5, borderColor: colors.primary, borderRadius: 12, paddingHorizontal: 14, backgroundColor: colors.card },
  step: { fontSize: 22, color: colors.primary, fontFamily: font.display },
  qty: { fontSize: 17, fontFamily: font.display, color: colors.text },
  addBtn: { flex: 1, backgroundColor: colors.ink, borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  addText: { color: colors.onBrand, fontSize: 16, fontFamily: font.black },
  strike: { textDecorationLine: 'line-through', color: '#BBB', fontFamily: font.semibold },
});
