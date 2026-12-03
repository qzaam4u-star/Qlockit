import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, shadow } from '../../theme';
import { mapSettings } from '../../config/mapSettings';

// Phase 2 of the PRD (section 4). This screen is a placeholder until Nearby (Phase 1) is signed off.
export default function ExploreScreen() {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Ionicons name="map" size={40} color={colors.primary} />
        <Text style={styles.title}>Coming in Phase 2</Text>
        <Text style={styles.text}>
          Enter where you start (FROM) and where you’re going (TO), and Qlockit will show partner restaurants along
          your route, so you can pre-order and pick up on the way.
        </Text>
        <Text style={styles.example}>Example: Whitefield → Electronic City</Text>
        <Text style={styles.small}>
          Planned settings: {mapSettings.route_corridor_km} km on each side of the route, up to{' '}
          {mapSettings.route_max_results} restaurants, {mapSettings.route_alternatives} alternative routes.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 20, alignItems: 'center', ...shadow },
  title: { marginTop: 12, fontSize: 20, fontWeight: '700', color: colors.text },
  text: { marginTop: 8, fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22 },
  example: { marginTop: 12, fontSize: 15, fontWeight: '600', color: colors.text },
  small: { marginTop: 12, fontSize: 13, color: colors.muted, textAlign: 'center' },
});
