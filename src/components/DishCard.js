import { Pressable, StyleSheet, Text, View } from 'react-native';
import VegMark from './VegMark';
import { colors, rupees } from '../theme';

// One dish on the menu: details on the left, picture with ADD / stepper on the right.
export default function DishCard({ item, qty, disabled, onAdd, onRemove }) {
  return (
    <View style={styles.row}>
      <View style={styles.info}>
        <View style={styles.tags}>
          <VegMark veg={item.veg} />
          {item.bestseller ? <Text style={styles.bestseller}>★ Bestseller</Text> : null}
        </View>
        <Text style={styles.name}>{item.name}</Text>
        <View style={styles.priceRow}>
          {item.mrp ? <Text style={styles.mrp}>{rupees(item.mrp)}</Text> : null}
          <Text style={[styles.price, item.mrp && styles.offerPrice]}>
            {item.mrp ? `Get for ${rupees(item.price)}` : rupees(item.price)}
          </Text>
        </View>
        {item.desc ? <Text style={styles.desc} numberOfLines={2}>{item.desc}</Text> : null}
      </View>

      <View style={styles.side}>
        <View style={[styles.photo, { backgroundColor: '#F1ECFF' }]}>
          <Text style={styles.photoEmoji}>{item.emoji}</Text>
        </View>
        <View style={styles.btnWrap}>
          {qty > 0 ? (
            <View style={styles.stepper}>
              <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel={`Remove one ${item.name}`}>
                <Text style={styles.stepText}>−</Text>
              </Pressable>
              <Text style={styles.qty}>{qty}</Text>
              <Pressable onPress={onAdd} hitSlop={8} accessibilityLabel={`Add one ${item.name}`}>
                <Text style={styles.stepText}>+</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable style={[styles.add, disabled && { opacity: 0.5 }]} onPress={onAdd} disabled={disabled}>
              <Text style={styles.addText}>ADD</Text>
              {item.custom ? <Text style={styles.plus}>+</Text> : null}
            </Pressable>
          )}
        </View>
        {item.custom ? <Text style={styles.customisable}>customisable</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: colors.border, borderStyle: 'dashed' },
  info: { flex: 1, paddingRight: 14 },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bestseller: { fontSize: 11, fontWeight: '800', color: '#B45309', backgroundColor: '#FEF3C7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  name: { marginTop: 6, fontSize: 17, fontWeight: '700', color: colors.text },
  priceRow: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 8 },
  mrp: { fontSize: 14, color: colors.muted, textDecorationLine: 'line-through' },
  price: { fontSize: 15, fontWeight: '700', color: colors.text },
  offerPrice: { color: colors.primary },
  desc: { marginTop: 6, fontSize: 13, color: colors.muted, lineHeight: 19 },
  side: { width: 128, alignItems: 'center' },
  photo: { width: 128, height: 118, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  photoEmoji: { fontSize: 54 },
  btnWrap: { marginTop: -20 },
  add: {
    minWidth: 104,
    flexDirection: 'row',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  addText: { color: colors.primary, fontWeight: '800', fontSize: 15 },
  plus: { position: 'absolute', right: 6, top: 1, color: colors.primary, fontWeight: '800', fontSize: 13 },
  stepper: {
    minWidth: 104,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  stepText: { color: '#fff', fontSize: 20, fontWeight: '800', paddingHorizontal: 4 },
  qty: { color: '#fff', fontSize: 16, fontWeight: '800' },
  customisable: { marginTop: 4, fontSize: 11, color: colors.muted },
});
