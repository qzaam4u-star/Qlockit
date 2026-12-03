import { Pressable, StyleSheet, Text, View } from 'react-native';
import VegMark from './VegMark';
import { colors, rupees, font } from '../theme';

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
        <View style={[styles.photo, { backgroundColor: colors.tint }]}>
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
  bestseller: { fontSize: 11, fontFamily: font.black, color: colors.warn, backgroundColor: colors.warnBg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  name: { marginTop: 6, fontSize: 17, fontFamily: font.displayBold, color: colors.text },
  priceRow: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 8 },
  mrp: { fontSize: 14, fontFamily: font.regular, color: colors.muted, textDecorationLine: 'line-through' },
  price: { fontSize: 15, fontFamily: font.bold, color: colors.text },
  offerPrice: { color: colors.primary },
  desc: { marginTop: 6, fontSize: 13, fontFamily: font.regular, color: colors.muted, lineHeight: 19 },
  side: { width: 128, alignItems: 'center' },
  photo: { width: 128, height: 118, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  photoEmoji: { fontSize: 54, fontFamily: font.regular },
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
  addText: { color: colors.primary, fontFamily: font.black, fontSize: 15 },
  plus: { position: 'absolute', right: 6, top: 1, color: colors.primary, fontFamily: font.black, fontSize: 13 },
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
  stepText: { color: '#fff', fontSize: 20, fontFamily: font.display, paddingHorizontal: 4 },
  qty: { color: '#fff', fontSize: 16, fontFamily: font.black },
  customisable: { marginTop: 4, fontSize: 11, fontFamily: font.regular, color: colors.muted },
});
