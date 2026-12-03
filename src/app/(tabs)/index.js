import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import RestaurantCard from '../../components/RestaurantCard';
import { isOpenNow, visiblePartners } from '../../lib/geo';
import { useApp } from '../../state/AppStore';
import { colors, rupees, shadow } from '../../theme';

const categories = [
  { key: 'All', emoji: '🍽️' },
  { key: 'Biryani', emoji: '🍚' },
  { key: 'South Indian', emoji: '🥞' },
  { key: 'North Indian', emoji: '🍛' },
  { key: 'Chinese', emoji: '🍜' },
  { key: 'Cafe', emoji: '☕' },
];

const quickFilters = [
  { key: 'open', label: 'Open now' },
  { key: 'rating', label: 'Rating 4.0+' },
  { key: 'offers', label: 'Offers' },
  { key: 'fast', label: 'Ready in 10 min' },
];

export default function HomeScreen() {
  const router = useRouter();
  const { wallet, profile } = useApp();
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

  const initial = (profile.name || 'Q').trim().charAt(0).toUpperCase();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.primaryDark }} edges={['top']}>
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Header: location, wallet, profile */}
        <View style={styles.hero}>
          <View style={styles.topRow}>
            <Pressable style={{ flex: 1 }} onPress={() => router.push('/nearby')}>
              <Text style={styles.loc} numberOfLines={1}>📍 Bengaluru  ▾</Text>
              <Text style={styles.locSub} numberOfLines={1}>Order ahead · skip the queue</Text>
            </Pressable>
            <Pressable style={styles.walletPill} onPress={() => router.push('/wallet')}>
              <Ionicons name="wallet" size={16} color={colors.ink} />
              <Text style={styles.walletText}>{rupees(wallet.balance)}</Text>
            </Pressable>
            <Pressable style={styles.avatar} onPress={() => router.push('/profile')}>
              <Text style={styles.avatarText}>{initial}</Text>
            </Pressable>
          </View>

          <View style={styles.searchRow}>
            <View style={styles.search}>
              <Ionicons name="search" size={18} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder='Search "biryani", "dosa", restaurants…'
                placeholderTextColor="#9A98A8"
                style={styles.searchInput}
                returnKeyType="search"
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} hitSlop={8}><Text style={{ color: colors.muted }}>✕</Text></Pressable>
              ) : null}
            </View>
            <View style={styles.vegBox}>
              <Text style={styles.vegLabel}>VEG</Text>
              <Switch
                value={vegOnly}
                onValueChange={setVegOnly}
                trackColor={{ false: '#CFCBE0', true: colors.veg }}
                thumbColor="#fff"
              />
            </View>
          </View>

          {/* Promo banners */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
            <Pressable style={[styles.banner, { backgroundColor: colors.ink }]} onPress={() => router.push('/nearby')}>
              <Text style={styles.bannerKicker}>⚡ ZERO-WAIT PICKUP</Text>
              <Text style={[styles.bannerTitle, { color: colors.lime }]}>Order ahead.{'\n'}Skip the queue.</Text>
              <Text style={styles.bannerCta}>Find food near you ›</Text>
            </Pressable>
            <Pressable style={[styles.banner, { backgroundColor: '#7C3AED' }]} onPress={() => router.push('/refer')}>
              <Text style={styles.bannerKicker}>🍽️ REFER A RESTAURANT</Text>
              <Text style={styles.bannerTitle}>Earn up to{'\n'}₹2,000</Text>
              <Text style={styles.bannerCta}>Credited to your Qlockit Wallet ›</Text>
            </Pressable>
            <Pressable style={[styles.banner, { backgroundColor: '#0F766E' }]} onPress={() => router.push('/explore')}>
              <Text style={styles.bannerKicker}>🗺️ ON YOUR WAY</Text>
              <Text style={styles.bannerTitle}>Food stops{'\n'}on your route</Text>
              <Text style={styles.bannerCta}>Use code QLOCK50 · ₹50 off ›</Text>
            </Pressable>
          </ScrollView>
        </View>

        {/* Categories */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cats}>
          {categories.map((c) => (
            <Pressable key={c.key} style={styles.cat} onPress={() => setCategory(c.key)}>
              <View style={[styles.catCircle, category === c.key && styles.catCircleOn]}>
                <Text style={{ fontSize: 30 }}>{c.emoji}</Text>
              </View>
              <Text style={[styles.catText, category === c.key && styles.catTextOn]}>{c.key}</Text>
              {category === c.key ? <View style={styles.catBar} /> : null}
            </Pressable>
          ))}
        </ScrollView>

        {/* Maps section (Qlockit's extra) */}
        <Text style={styles.section}>DISCOVER ON THE MAP</Text>
        <View style={styles.mapRow}>
          <Pressable style={[styles.mapCard, { backgroundColor: '#EDE7FE' }]} onPress={() => router.push('/nearby')}>
            <Ionicons name="location" size={26} color={colors.primary} />
            <Text style={styles.mapTitle}>Nearby</Text>
            <Text style={styles.mapText}>Partner restaurants around you</Text>
          </Pressable>
          <Pressable style={[styles.mapCard, { backgroundColor: '#E6F7F4' }]} onPress={() => router.push('/explore')}>
            <Ionicons name="map" size={26} color="#0F766E" />
            <Text style={styles.mapTitle}>Explore Maps</Text>
            <Text style={styles.mapText}>Restaurants along your route</Text>
          </Pressable>
        </View>

        {/* Quick filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {quickFilters.map((f) => (
            <Pressable
              key={f.key}
              onPress={() => setActive((a) => ({ ...a, [f.key]: !a[f.key] }))}
              style={[styles.filter, active[f.key] && styles.filterOn]}
            >
              <Text style={[styles.filterText, active[f.key] && styles.filterTextOn]}>{f.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Recommended */}
        {!query && category === 'All' && recommended.length ? (
          <>
            <Text style={styles.section}>RECOMMENDED FOR YOU</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
              {recommended.map((r) => (
                <Pressable key={r.restaurant_id} style={styles.tile} onPress={() => router.push(`/restaurant/${r.restaurant_id}`)}>
                  <View style={[styles.tileImg, { backgroundColor: r.color }]}>
                    <Text style={{ fontSize: 46 }}>{r.emoji}</Text>
                    {r.offer ? <Text style={styles.tileOffer} numberOfLines={2}>{r.offer}</Text> : null}
                    <View style={styles.tileRating}><Text style={styles.tileRatingText}>★ {r.rating}</Text></View>
                  </View>
                  <Text style={styles.tileName} numberOfLines={1}>{r.restaurant_name}</Text>
                  <Text style={styles.tileMeta}>⏱ {r.prepMins}–{r.prepMins + 5} min</Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

        <Text style={styles.section}>
          {list.length} {list.length === 1 ? 'RESTAURANT' : 'RESTAURANTS'} FOR PICKUP
        </Text>
        <View style={{ paddingHorizontal: 16 }}>
          {list.map((r) => <RestaurantCard key={r.restaurant_id} restaurant={r} />)}
          {list.length === 0 ? (
            <Text style={styles.empty}>No restaurants match. Try clearing the search or filters.</Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primaryDark, paddingTop: 8, paddingBottom: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  topRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 },
  loc: { color: '#fff', fontSize: 20, fontWeight: '800' },
  locSub: { color: '#D8CCFF', fontSize: 13, marginTop: 2 },
  walletPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.lime, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  walletText: { fontWeight: '800', color: colors.ink },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FDE68A', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '800', fontSize: 17, color: colors.ink },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, marginTop: 14 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 12, height: 50 },
  searchInput: { flex: 1, fontSize: 15, color: colors.text },
  vegBox: { alignItems: 'center' },
  vegLabel: { color: '#fff', fontWeight: '800', fontSize: 11 },
  banner: { width: 290, borderRadius: 20, padding: 18, minHeight: 150, justifyContent: 'space-between' },
  bannerKicker: { color: '#E9E3FF', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  bannerTitle: { color: '#fff', fontSize: 26, fontWeight: '900', marginVertical: 8 },
  bannerCta: { color: '#fff', fontSize: 13, fontWeight: '700' },
  cats: { paddingHorizontal: 12, paddingTop: 18, gap: 6 },
  cat: { alignItems: 'center', width: 84 },
  catCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow },
  catCircleOn: { borderWidth: 2, borderColor: colors.primary },
  catText: { marginTop: 6, fontSize: 13, fontWeight: '600', color: colors.muted, textAlign: 'center' },
  catTextOn: { color: colors.text, fontWeight: '800' },
  catBar: { marginTop: 4, width: 40, height: 3, borderRadius: 2, backgroundColor: colors.primary },
  section: { marginTop: 22, marginBottom: 10, paddingHorizontal: 16, fontSize: 13, fontWeight: '800', letterSpacing: 1.2, color: colors.muted },
  mapRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 16 },
  mapCard: { flex: 1, borderRadius: 18, padding: 14 },
  mapTitle: { marginTop: 8, fontSize: 16, fontWeight: '800', color: colors.text },
  mapText: { marginTop: 2, fontSize: 12, color: colors.muted },
  filters: { paddingHorizontal: 16, paddingTop: 16, gap: 8 },
  filter: { borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 9 },
  filterOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  filterText: { fontWeight: '700', color: colors.text, fontSize: 13 },
  filterTextOn: { color: colors.lime },
  tile: { width: 150 },
  tileImg: { height: 140, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tileOffer: { position: 'absolute', top: 8, left: 8, right: 8, color: '#fff', fontSize: 11, fontWeight: '700', backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 6, padding: 4, overflow: 'hidden' },
  tileRating: { position: 'absolute', left: 8, bottom: 8, backgroundColor: colors.star, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  tileRatingText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  tileName: { marginTop: 6, fontSize: 15, fontWeight: '800', color: colors.text },
  tileMeta: { fontSize: 12, color: colors.muted },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 20 },
});
