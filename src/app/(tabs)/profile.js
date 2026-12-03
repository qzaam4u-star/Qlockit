import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '../../theme';

const items = [
  { emoji: '👛', title: 'Wallet', text: 'Points and rewards' },
  { emoji: '🔥', title: 'Offers & Streaks', text: 'Promotions and loyalty rewards' },
  { emoji: '⚙️', title: 'Preferences', text: 'Veg/non-veg, favourite cuisines' },
];

export default function ProfileScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <View style={styles.card}>
        <Text style={styles.title}>Guest</Text>
        <Text style={styles.text}>Sign-in will be connected to the Qlockit backend.</Text>
      </View>
      {items.map((i) => (
        <View key={i.title} style={styles.row}>
          <Text style={styles.emoji}>{i.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{i.title}</Text>
            <Text style={styles.text}>{i.text} · coming soon</Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, marginBottom: 16, ...shadow },
  title: { fontSize: 20, fontWeight: '700', color: colors.text },
  text: { marginTop: 2, fontSize: 14, color: colors.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    ...shadow,
  },
  emoji: { fontSize: 26, marginRight: 12 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
});
