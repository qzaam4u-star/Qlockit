import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import HeroCarousel from '../../components/HeroCarousel';
import RestaurantCard from '../../components/RestaurantCard';
import { isOpenNow, timingsText, visiblePartners } from '../../lib/geo';
import CashCard from '../../components/CashCard';
import { useApp } from '../../state/AppStore';
import { MAX_CONTENT_WIDTH, colors, font, rupees } from '../../theme';

const categories = [
  { key: 'All', emoji: '🍽️' },
  { key: 'Biryani', emoji: '🍚' },
  { key: 'South Indian', emoji: '🥞' },
  { key: 'North Indian', emoji: '🍛' },
  { key: 'Chinese', emoji: '🍜' },
  { key: 'Cafe', emoji: '☕' },
];

const quickFilters = [
  { key: 'open', label: 'Open now', icon: 'time-outline' },
  { key: 'rating', label: 'Rating 4.0+', icon: 'star-outline' },
  { key: 'offers', label: 'Offers', icon: 'pricetag-outline' },
  { key: 'fast', label: 'Ready in 10 min', icon: 'flash-outline' },
];

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 700;
  const { cashSummary, newRewards, profile, orders } = useApp();
  const [query, setQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [category, setCategory] = useState('All');
  const [active, setActive] = useState({});

  const all = useMemo(() => visiblePartners(), []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((r) => {
      if (vegOnly && !r.pureVeg) return false;
      if (category !== 'All' && r.cuisine !== category) return false;
      if (active.open && !isOpenNow(r)) return false;
      if (active.rating && r.rating < 4) return false;
      if (active.offers && !r.offer) return false;
      if (active.fast && r.prepMins > 10) return false;
      if (!q) return true;
      return (
        r.restaurant_name.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q) ||
        r.menu.some((m) => m.name.toLowerCase().includes(q))
      );
    });
  }, [all, query, vegOnly, category, active]);

  const recommended = useMemo(
    () => [...all].filter((r) => isOpenNow(r)).sort((a, b) => b.rating - a.rating).slice(0, 6),
    [all]
  );

  // Active order shortcut (most recent order still in progress).
  const live = orders.find((o) => ['placed', 'accepted', 'preparing', 'ready'].includes(o.status));

  const featured = recommended[0];
  const slides = [
    {
      id: 'brand',
      kicker: 'QLOCKIT · ZERO-WAIT PICKUP',
      title: 'Order ahead.\nSkip the wait.',
      sub: 'Pre-order from restaurants near you and collect on time.',
      cta: 'Find food near you',
      emoji: '⚡',
      bg: colors.navy,
      fg: '#FFFFFF',
      accent: colors.lime,
      onPress: () => router.push('/nearby'),
    },
    {
      id: 'offer',
      kicker: 'OFFER · USE CODE QLOCK50',
      title: '₹50 off your\npre-order',
      sub: 'On orders above ₹249. Apply at checkout.',
      cta: 'Order now',
      emoji: '🎟️',
      bg: colors.lime,
      fg: colors.navy,
      accent: colors.navy,
      artBg: 'rgba(16,20,63,0.08)',
      onPress: () => (featured ? router.push(`/restaurant/${featured.restaurant_id}`) : router.push('/nearby')),
    },
    ...(featured
      ? [
          {
            id: 'featured',
            kicker: `FEATURED · ★ ${featured.rating}`,
            title: featured.restaurant_name,
            sub: `${featured.cuisine} · ready in ${featured.prepMins}–${featured.prepMins + 5} min${featured.offer ? ` · ${featured.offer}` : ''}`,
            cta: 'View menu',
            emoji: featured.emoji,
            bg: colors.navy2,
            fg: '#FFFFFF',
            accent: colors.lime,
            onPress: () => router.push(`/restaurant/${featured.restaurant_id}`),
          },
        ]
      : []),
    {
      id: 'refer',
      kicker: 'REFER & EARN',
      title: 'Earn up to\n₹2,000',
      sub: 'Refer a restaurant. Get rewarded in Qlockit Cash.',
      cta: 'Refer a restaurant',
      emoji: '🤝',
      bg: '#FFFFFF',
      fg: colors.navy,
      accent: colors.navy,
      artBg: colors.tint,
      onPress: () => router.push('/refer'),
    },
    {
      id: 'route',
      kicker: 'NEW · EXPLORE QLOCKIT MAPS',
      title: 'Food stops\non your route',
      sub: 'Pre-order now, pick up on the way.',
      cta: 'Plan a route',
      emoji: '🗺️',
      bg: colors.navy,
      fg: '#FFFFFF',
      accent: colors.lime,
      onPress: () => router.push('/explore'),
    },
  ];

  const initial = (profile.name || 'Q').trim().charAt(0).toUpperCase();
  const firstName = profile.name ? profile.name.trim().split(' ')[0] : '';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.navy }} edges={['top']}>
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.hero}>
          <View style={styles.inner}>
            <View style={styles.topRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.brand}>QLOCKIT</Text>
                <Pressable onPress={() => router.push('/nearby')} style={styles.locRow} hitSlop={6}>
                  <Ionicons name="location" size={14} color={colors.onBrand} />
                  <Text style={styles.loc} numberOfLines={1}>Bengaluru</Text>
                  <Ionicons name="chevron-down" size={14} color="#C9CCF2" />
                </Pressable>
              </View>
              <Pressable style={styles.walletPill} onPress={() => router.push('/qlockit-cash')} accessibilityLabel="Qlockit Cash">
                <Ionicons name="gift" size={15} color={colors.navy} />
                <Text style={styles.walletText}>{rupees(cashSummary.available)}</Text>
                {newRewards > 0 ? <View style={styles.newDot} /> : null}
              </Pressable>
              <Pressable style={styles.avatar} onPress={() => router.push('/profile')} accessibilityLabel="Profile">
                <Text style={styles.avatarText}>{initial}</Text>
              </Pressable>
            </View>

            <Text style={styles.greet}>{firstName ? `Hi ${firstName}, hungry?` : 'Hungry? Order ahead.'}</Text>

            <View style={styles.searchRow}>
              <View style={styles.search}>
                <Ionicons name="search" size={18} color={colors.faint} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search dishes or restaurants"
                  placeholderTextColor={colors.faint}
                  style={styles.searchInput}
                  returnKeyType="search"
                />
                {query ? (
                  <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
                    <Ionicons name="close-circle" size={18} color={colors.faint} />
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.vegBox}>
                <Text style={styles.vegLabel}>VEG</Text>
                <Switch
                  value={vegOnly}
                  onValueChange={setVegOnly}
                  trackColor={{ false: '#3A3F7A', true: colors.veg }}
                  thumbColor="#fff"
                />
              </View>
            </View>
          </View>
        </View>

        <View style={styles.inner}>
          <CashCard />
          {/* Live order */}
          {live ? (
            <Pressable style={styles.live} onPress={() => router.push(`/order/${live.id}`)}>
              <View style={[styles.liveDot, live.status === 'ready' && { backgroundColor: colors.navy }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.liveTitle}>
                  {live.status === 'ready' ? 'Your order is ready!' : `Order ${live.token} · ${live.status === 'placed' ? 'waiting for restaurant' : live.status}`}
                </Text>
                <Text style={styles.liveSub} numberOfLines={1}>{live.restaurantName} · tap to track</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.navy} />
            </Pressable>
          ) : null}

          {/* Carousel */}
          {!query ? (
            <View style={{ marginTop: 16, marginHorizontal: -16 }}>
              <HeroCarousel slides={slides} />
            </View>
          ) : null}

          {/* Categories */}
          <Text style={styles.section}>What’s on your mind?</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cats} style={{ marginHorizontal: -16 }}>
            {categories.map((c) => {
              const on = category === c.key;
              return (
                <Pressable key={c.key} style={styles.cat} onPress={() => setCategory(c.key)}>
                  <View style={[styles.catCircle, on && styles.catCircleOn]}>
                    <Text style={{ fontSize: 28 }}>{c.emoji}</Text>
                  </View>
                  <Text style={[styles.catText, on && styles.catTextOn]} numberOfLines={1}>{c.key}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Maps (Qlockit's extra) */}
          <Text style={styles.section}>Discover on the map</Text>
          <View style={styles.mapRow}>
            <Pressable style={[styles.mapCard, { backgroundColor: colors.navy }]} onPress={() => router.push('/nearby')}>
              <View style={[styles.mapIcon, { backgroundColor: colors.lime }]}>
                <Ionicons name="location" size={18} color={colors.navy} />
              </View>
              <Text style={[styles.mapTitle, { color: '#fff' }]}>Nearby</Text>
              <Text style={[styles.mapText, { color: '#C9CCF2' }]}>Restaurants around you</Text>
            </Pressable>
            <Pressable style={[styles.mapCard, { backgroundColor: colors.lime }]} onPress={() => router.push('/explore')}>
              <View style={[styles.mapIcon, { backgroundColor: colors.navy }]}>
                <Ionicons name="navigate" size={18} color={colors.onBrand} />
              </View>
              <Text style={styles.mapTitle}>Explore Maps</Text>
              <Text style={styles.mapText}>Food stops on your route</Text>
            </Pressable>
          </View>

          {/* Recommended */}
          {!query && category === 'All' && recommended.length ? (
            <>
              <Text style={styles.section}>Open now · top rated</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
                {recommended.map((r) => (
                  <Pressable key={r.restaurant_id} style={styles.tile} onPress={() => router.push(`/restaurant/${r.restaurant_id}`)}>
                    <View style={[styles.tileImg, { backgroundColor: r.color }]}>
                      <Text style={{ fontSize: 46 }}>{r.emoji}</Text>
                      <View style={styles.tileRating}><Text style={styles.tileRatingText}>★ {r.rating}</Text></View>
                    </View>
                    <Text style={styles.tileName} numberOfLines={1}>{r.restaurant_name}</Text>
                    <Text style={styles.tileMeta}>⚡ {r.prepMins}–{r.prepMins + 5} min</Text>
                    <Text style={styles.tileTime} numberOfLines={1}>🕒 {timingsText(r)}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          ) : null}

          {/* Quick filters */}
          <Text style={styles.section}>
            {list.length} {list.length === 1 ? 'restaurant' : 'restaurants'} for pickup
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={styles.filters}>
            {quickFilters.map((f) => {
              const on = !!active[f.key];
              return (
                <Pressable key={f.key} onPress={() => setActive((a) => ({ ...a, [f.key]: !a[f.key] }))} style={[styles.filter, on && styles.filterOn]}>
                  <Ionicons name={f.icon} size={14} color={on ? colors.lime : colors.navy} />
                  <Text style={[styles.filterText, on && styles.filterTextOn]}>{f.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={[styles.list, wide && styles.listWide]}>
            {list.map((r) => (
              <RestaurantCard key={r.restaurant_id} restaurant={r} style={wide ? styles.cardWide : null} />
            ))}
          </View>
          {list.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={{ fontSize: 36 }}>🔍</Text>
              <Text style={styles.emptyTitle}>No restaurants match</Text>
              <Text style={styles.empty}>Try clearing the search or filters.</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: 16 },
  hero: { backgroundColor: colors.navy, paddingTop: 10, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brand: { color: colors.onBrand, fontSize: 22, fontFamily: font.display, letterSpacing: 1 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  loc: { color: '#fff', fontSize: 14, fontFamily: font.semibold },
  walletPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.lime, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  walletText: { fontFamily: font.black, color: colors.text, fontSize: 14 },
  newDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.closed },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.navy2, borderWidth: 1.5, borderColor: '#3A3F7A', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: font.display, fontSize: 16, color: '#fff' },
  greet: { marginTop: 18, color: '#fff', fontSize: 26, fontFamily: font.display },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 14, height: 50 },
  searchInput: { flex: 1, fontSize: 15, fontFamily: font.medium, color: colors.text },
  vegBox: { alignItems: 'center' },
  vegLabel: { color: '#fff', fontFamily: font.black, fontSize: 10, letterSpacing: 1 },
  live: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.lime, borderRadius: 18, padding: 14 },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.open },
  liveTitle: { fontSize: 15, fontFamily: font.black, color: colors.text, textTransform: 'none' },
  liveSub: { marginTop: 2, fontSize: 12, fontFamily: font.medium, color: colors.navy2 },
  section: { marginTop: 26, marginBottom: 12, fontSize: 19, fontFamily: font.display, color: colors.text },
  cats: { paddingHorizontal: 12, gap: 4 },
  cat: { alignItems: 'center', width: 82 },
  catCircle: { width: 66, height: 66, borderRadius: 33, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  catCircleOn: { backgroundColor: colors.lime, borderColor: colors.navy, borderWidth: 2 },
  catText: { marginTop: 6, fontSize: 12, fontFamily: font.semibold, color: colors.muted, textAlign: 'center' },
  catTextOn: { color: colors.text, fontFamily: font.black },
  mapRow: { flexDirection: 'row', gap: 12 },
  mapCard: { flex: 1, borderRadius: 20, padding: 16 },
  mapIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  mapTitle: { marginTop: 12, fontSize: 17, fontFamily: font.display, color: colors.text },
  mapText: { marginTop: 2, fontSize: 12, fontFamily: font.medium, color: colors.navy2 },
  filters: { paddingHorizontal: 16, gap: 8, paddingBottom: 4 },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  filterOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { fontFamily: font.bold, color: colors.text, fontSize: 13 },
  filterTextOn: { color: colors.onBrand },
  tile: { width: 148 },
  tileImg: { height: 132, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tileRating: { position: 'absolute', left: 8, bottom: 8, backgroundColor: colors.star, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  tileRatingText: { color: '#fff', fontFamily: font.black, fontSize: 12 },
  tileName: { marginTop: 8, fontSize: 15, fontFamily: font.displayBold, color: colors.text },
  tileMeta: { marginTop: 2, fontSize: 12, fontFamily: font.semibold, color: colors.muted },
  tileTime: { marginTop: 2, fontSize: 11, fontFamily: font.medium, color: colors.navy2 },
  list: { marginTop: 16 },
  listWide: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  cardWide: { width: '48.5%' },
  emptyBox: { alignItems: 'center', paddingVertical: 30 },
  emptyTitle: { marginTop: 8, fontSize: 17, fontFamily: font.display, color: colors.text },
  empty: { marginTop: 4, textAlign: 'center', fontFamily: font.regular, color: colors.muted },
});
