import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import RestaurantCard from '../../components/RestaurantCard';
import { visiblePartners } from '../../lib/geo';
import { colors, shadow } from '../../theme';

const categories = ['All', 'South Indian', 'North Indian', 'Biryani', 'Chinese', 'Cafe'];

export default function HomeScreen() {
  const router = useRouter();
  const [category, setCategory] = useState('All');

  const featured = useMemo(() => {
    const list = visiblePartners();
    return category === 'All' ? list : list.filter((r) => r.cuisine === category);
  }, [category]);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.hello}>Skip the queue 👋</Text>
      <Text style={styles.sub}>Pre-order your food and pick it up without waiting.</Text>

      <View style={styles.discoverRow}>
        <Pressable style={[styles.discover, { backgroundColor: colors.primary }]} onPress={() => router.push('/nearby')}>
          <Ionicons name="location" size={26} color="#fff" />
          <Text style={styles.discoverTitle}>Nearby</Text>
          <Text style={styles.discoverText}>Restaurants around you</Text>
        </Pressable>
        <Pressable style={[styles.discover, { backgroundColor: '#0F766E' }]} onPress={() => router.push('/explore')}>
          <Ionicons name="map" size={26} color="#fff" />
          <Text style={styles.discoverTitle}>Explore Maps</Text>
          <Text style={styles.discoverText}>Food along your route</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>Categories</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
        {categories.map((c) => (
          <Pressable
            key={c}
            onPress={() => setCategory(c)}
            style={[styles.chip, category === c && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={styles.section}>Featured partner restaurants</Text>
      {featured.map((r) => (
        <RestaurantCard key={r.restaurant_id} restaurant={r} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  hello: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { marginTop: 4, fontSize: 15, color: colors.muted },
  discoverRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  discover: { flex: 1, borderRadius: 16, padding: 16, ...shadow },
  discoverTitle: { marginTop: 8, fontSize: 17, fontWeight: '700', color: '#fff' },
  discoverText: { marginTop: 2, fontSize: 13, color: '#E8EEFF' },
  section: { marginTop: 24, marginBottom: 10, fontSize: 18, fontWeight: '700', color: colors.text },
  chips: { flexGrow: 0 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
});
