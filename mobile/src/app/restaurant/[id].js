import { useMemo, useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import CustomiseSheet from '../../components/CustomiseSheet';
import DishCard from '../../components/DishCard';
import LocationMap from '../../components/LocationMap';
import VegMark from '../../components/VegMark';
import { getRestaurant } from '../../data/restaurants';
import { isOpenNow, openStatusText, visiblePartners } from '../../lib/geo';
import { useApp } from '../../state/AppStore';
import { colors, rupees, shadow, font } from '../../theme';

export default function RestaurantScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { cart, itemCount, cartTotal, addToCart, removeOneOfItem, clearCart } = useApp();
  const [filter, setFilter] = useState(null); // 'veg' | 'nonveg' | 'best'
  const [query, setQuery] = useState('');
  const [customItem, setCustomItem] = useState(null);
  const [pendingAdd, setPendingAdd] = useState(null); // waiting for "replace cart?" answer
  const [menuOpen, setMenuOpen] = useState(false);
  const scrollRef = useRef(null);
  const sectionY = useRef({});
  const menuY = useRef(0);

  // Only partners customers are allowed to see (PRD NEAR-10).
  const r = useMemo(() => {
    const found = getRestaurant(id);
    return found && visiblePartners([found]).length ? found : null;
  }, [id]);

  if (!r) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: true, title: 'Not found' }} />
        <Text style={styles.name}>Restaurant not available</Text>
      </View>
    );
  }

  const open = isOpenNow(r);
  const inThisCart = cart.restaurantId === r.restaurant_id;
  const otherRestaurant = cart.restaurantId && !inThisCart ? getRestaurant(cart.restaurantId) : null;

  const q = query.trim().toLowerCase();
  const items = r.menu.filter((m) => {
    if (filter === 'veg' && !m.veg) return false;
    if (filter === 'nonveg' && m.veg) return false;
    if (filter === 'best' && !m.bestseller) return false;
    return !q || m.name.toLowerCase().includes(q);
  });
  const sections = items.reduce((acc, m) => {
    (acc[m.category] ??= []).push(m);
    return acc;
  }, {});

  const qtyOf = (itemId) =>
    inThisCart ? cart.lines.filter((l) => l.itemId === itemId).reduce((n, l) => n + l.qty, 0) : 0;

  const doAdd = (item) => {
    if (item.custom) setCustomItem(item);
    else addToCart(r, item);
  };

  const onAdd = (item) => {
    if (otherRestaurant) setPendingAdd(item);
    else doAdd(item);
  };

  const jumpTo = (category) => {
    setMenuOpen(false);
    const y = menuY.current + (sectionY.current[category] ?? 0);
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 10), animated: true });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Top bar with in-menu search */}
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={styles.search}>
          <Ionicons name="search" size={16} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={`Search in ${r.restaurant_name}`}
            placeholderTextColor="#9A98A8"
            style={styles.searchInput}
          />
        </View>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 140 }}>
        {/* Restaurant header */}
        <View style={styles.header}>
          <View style={styles.rowBetween}>
            <Text style={styles.name}>{r.restaurant_name}</Text>
            <View style={{ alignItems: 'center' }}>
              <View style={styles.rating}><Text style={styles.ratingText}>★ {r.rating}</Text></View>
              <Text style={styles.ratingCount}>By {r.ratingCount}+</Text>
            </View>
          </View>
          <Text style={styles.meta}>📍 {r.area} · {r.cuisine}{r.pureVeg ? ' · Pure veg' : ''}</Text>
          <Text style={styles.meta}>⏱ Ready in {r.prepMins}–{r.prepMins + 5} mins{r.slotBooking === false ? '' : ' · Schedule pickup at checkout'}</Text>
          <Text style={[styles.status, { color: open ? colors.open : colors.closed }]}>{openStatusText(r)}</Text>
          {r.offer ? (
            <View style={styles.offerRow}>
              <Text style={styles.offerText}>％ {r.offer}</Text>
              <Text style={styles.offerMore}>Use code QLOCK50 at checkout</Text>
            </View>
          ) : null}
        </View>

        {/* Restaurant news and offers (approved by the Qlockit team) */}
        {r.announcements?.length ? (
          <View style={{ paddingHorizontal: 16, marginTop: 14, gap: 8 }}>
            {r.announcements.map((a) => (
              <View key={a.id} style={styles.news}>
                <Text style={styles.newsKicker}>📢 {a.category.split(' (')[0].toUpperCase()}</Text>
                <Text style={styles.newsTitle}>{a.title}</Text>
                <Text style={styles.newsText}>{a.description}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Outlet photos */}
        {r.photos?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16, marginTop: 14 }}>
            {r.photos.map((uri) => (
              <Image key={uri} source={{ uri }} style={styles.photo} accessibilityLabel={"Photo of " + r.restaurant_name} />
            ))}
          </ScrollView>
        ) : null}

        {/* Directions to the stall (point 1) */}
        <View style={{ paddingHorizontal: 16, marginTop: 14 }}>
          <LocationMap restaurant={r} />
        </View>

        {!open ? (
          <Text style={styles.closedNote}>This restaurant is closed now. You can browse the menu; ordering opens at {openStatusText(r).split('opens ')[1]}.</Text>
        ) : null}

        {/* Menu filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip on={filter === 'veg'} onPress={() => setFilter((f) => (f === 'veg' ? null : 'veg'))}>
            <VegMark veg /><Text style={styles.chipText}> Veg</Text>
          </Chip>
          <Chip on={filter === 'nonveg'} onPress={() => setFilter((f) => (f === 'nonveg' ? null : 'nonveg'))}>
            <VegMark veg={false} /><Text style={styles.chipText}> Non-veg</Text>
          </Chip>
          <Chip on={filter === 'best'} onPress={() => setFilter((f) => (f === 'best' ? null : 'best'))}>
            <Text style={styles.chipText}>★ Bestseller</Text>
          </Chip>
        </ScrollView>

        {/* Menu */}
        <View style={styles.menu} onLayout={(e) => { menuY.current = e.nativeEvent.layout.y; }}>
          {Object.entries(sections).map(([category, list]) => (
            <View key={category} onLayout={(e) => { sectionY.current[category] = e.nativeEvent.layout.y; }}>
              <Text style={styles.sectionTitle}>{category} ({list.length})</Text>
              {list.map((m) => (
                <DishCard
                  key={m.id}
                  item={m}
                  qty={qtyOf(m.id)}
                  disabled={!open}
                  onAdd={() => onAdd(m)}
                  onRemove={() => removeOneOfItem(m.id)}
                />
              ))}
            </View>
          ))}
          {items.length === 0 ? <Text style={styles.empty}>No dishes match.</Text> : null}
        </View>
      </ScrollView>

      {/* Floating Menu button */}
      <Pressable style={[styles.menuFab, inThisCart && itemCount ? { bottom: 96 } : null]} onPress={() => setMenuOpen(true)}>
        <Ionicons name="restaurant" size={18} color={colors.onBrand} />
        <Text style={styles.menuFabText}>Menu</Text>
      </Pressable>

      {/* Cart bar */}
      {inThisCart && itemCount > 0 ? (
        <View style={styles.cartWrap}>
          <Pressable style={styles.cartBar} onPress={() => router.push('/cart')}>
            <Text style={styles.cartText}>{itemCount} {itemCount === 1 ? 'item' : 'items'} added · {rupees(cartTotal)}</Text>
            <Text style={styles.cartText}>Continue ›</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Jump-to-section menu */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)}>
          <View style={styles.menuSheet}>
            {Object.entries(sections).map(([category, list]) => (
              <Pressable key={category} style={styles.menuRow} onPress={() => jumpTo(category)}>
                <Text style={styles.menuRowText}>{category}</Text>
                <Text style={styles.menuRowText}>{list.length}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Replace cart? */}
      <Modal visible={!!pendingAdd} transparent animationType="fade" onRequestClose={() => setPendingAdd(null)}>
        <View style={styles.backdropCenter}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Replace cart items?</Text>
            <Text style={styles.dialogText}>
              Your cart has dishes from {otherRestaurant?.restaurant_name}. Start a new order from {r.restaurant_name}?
            </Text>
            <View style={styles.dialogBtns}>
              <Pressable style={[styles.dialogBtn, styles.dialogBtnGhost]} onPress={() => setPendingAdd(null)}>
                <Text style={[styles.dialogBtnText, { color: colors.text }]}>Keep cart</Text>
              </Pressable>
              <Pressable
                style={styles.dialogBtn}
                onPress={() => {
                  const item = pendingAdd;
                  setPendingAdd(null);
                  clearCart();
                  doAdd(item);
                }}
              >
                <Text style={styles.dialogBtnText}>Replace</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {customItem ? (
        <CustomiseSheet
          key={customItem.id}
          item={customItem}
          onClose={() => setCustomItem(null)}
          onConfirm={(choices, qty) => {
            addToCart(r, customItem, choices, qty);
            setCustomItem(null);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

function Chip({ on, onPress, children }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  news: { backgroundColor: colors.limeTint, borderRadius: 16, padding: 14, gap: 3 },
  newsKicker: { fontSize: 10, fontFamily: font.black, letterSpacing: 1, color: colors.navy2 },
  newsTitle: { fontSize: 15, fontFamily: font.displayBold, color: colors.text },
  newsText: { fontSize: 13, fontFamily: font.regular, color: colors.muted },
  photo: { width: 200, height: 130, borderRadius: 16, backgroundColor: colors.tint },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 22, paddingHorizontal: 14, height: 44, ...shadow },
  searchInput: { flex: 1, fontSize: 14, fontFamily: font.regular, color: colors.text },
  header: { paddingHorizontal: 16, paddingTop: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  name: { flex: 1, fontSize: 28, fontFamily: font.display, color: colors.text },
  rating: { backgroundColor: colors.star, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  ratingText: { color: '#fff', fontFamily: font.black, fontSize: 15 },
  ratingCount: { marginTop: 3, fontSize: 11, fontFamily: font.regular, color: colors.muted, textDecorationLine: 'underline' },
  meta: { marginTop: 6, fontSize: 14, fontFamily: font.regular, color: colors.muted },
  status: { marginTop: 6, fontSize: 14, fontFamily: font.bold },
  offerRow: { marginTop: 12, backgroundColor: colors.offerBg, borderRadius: 12, padding: 12 },
  offerText: { fontFamily: font.black, color: colors.primary },
  offerMore: { marginTop: 2, fontSize: 12, fontFamily: font.regular, color: colors.primary },
  closedNote: { marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: '#FEE2E2', color: colors.closed, fontSize: 13, fontFamily: font.regular },
  chips: { paddingHorizontal: 16, paddingTop: 18, gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.offerBg },
  chipText: { fontFamily: font.bold, color: colors.text, fontSize: 13 },
  menu: { marginTop: 8, marginHorizontal: 12, backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 14, paddingTop: 6, ...shadow },
  sectionTitle: { marginTop: 14, fontSize: 18, fontFamily: font.display, color: colors.text },
  empty: { padding: 20, textAlign: 'center', color: colors.muted },
  menuFab: { position: 'absolute', right: 16, bottom: 28, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.ink, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, ...shadow },
  menuFabText: { color: '#fff', fontFamily: font.black, fontSize: 15 },
  cartWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, paddingBottom: 20, backgroundColor: 'rgba(247,245,255,0.96)' },
  cartBar: { backgroundColor: colors.ink, borderRadius: 16, padding: 18, flexDirection: 'row', justifyContent: 'space-between' },
  cartText: { color: colors.onBrand, fontSize: 16, fontFamily: font.black },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end', alignItems: 'flex-end', padding: 16, paddingBottom: 90 },
  menuSheet: { backgroundColor: colors.ink, borderRadius: 18, paddingVertical: 8, minWidth: 220 },
  menuRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 12 },
  menuRowText: { color: '#fff', fontSize: 15, fontFamily: font.semibold },
  backdropCenter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: '#fff', borderRadius: 18, padding: 20 },
  dialogTitle: { fontSize: 18, fontFamily: font.display, color: colors.text },
  dialogText: { marginTop: 8, fontSize: 14, fontFamily: font.regular, color: colors.muted, lineHeight: 20 },
  dialogBtns: { flexDirection: 'row', gap: 10, marginTop: 18 },
  dialogBtn: { flex: 1, backgroundColor: colors.ink, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  dialogBtnGhost: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  dialogBtnText: { color: colors.onBrand, fontFamily: font.black },
});
