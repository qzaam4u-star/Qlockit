import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { WELCOME_PROMO, expiryText } from '../lib/cash';
import { useApp } from '../state/AppStore';
import { colors, font, rupees } from '../theme';

// Home screen: Qlockit Cash balance, NEW badge and "View Rewards".
// Signed-out visitors see the welcome promotion instead.
export default function CashCard() {
  const router = useRouter();
  const { cashSummary, newRewards, isBackend, user } = useApp();

  if (isBackend && !user) {
    return (
      <Pressable style={[styles.card, styles.promo]} onPress={() => router.push('/login?create=1')} accessibilityRole="button">
        <Text style={styles.gift}>🎁</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.promoTitle}>{WELCOME_PROMO}</Text>
          <Text style={styles.promoSub}>Create your account to get it</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.navy} />
      </Pressable>
    );
  }

  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <View style={styles.row}>
          <Text style={styles.label}>QLOCKIT CASH</Text>
          {newRewards > 0 ? (
            <View style={styles.badge} accessibilityLabel={`${newRewards} new rewards`}>
              <Text style={styles.badgeText}>NEW</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.amount}>{rupees(cashSummary.available)}</Text>
        <Text style={styles.sub} numberOfLines={1}>
          {cashSummary.nextExpiry
            ? `${rupees(cashSummary.nextExpiryAmount)} expires ${expiryText(cashSummary.nextExpiry)}`
            : 'Rewards from Qlockit appear here'}
        </Text>
      </View>
      <Pressable style={styles.btn} onPress={() => router.push('/qlockit-cash')} accessibilityRole="button">
        <Text style={styles.btnText}>View Rewards</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.navy2, borderRadius: 20,
    padding: 16, marginTop: 14,
  },
  promo: { backgroundColor: colors.lime },
  gift: { fontSize: 30 },
  promoTitle: { fontFamily: font.display, fontSize: 17, color: colors.text },
  promoSub: { fontFamily: font.semibold, fontSize: 13, color: colors.text, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { color: '#C9CCF2', fontFamily: font.black, fontSize: 12, letterSpacing: 1.2 },
  badge: { backgroundColor: colors.lime, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText: { color: colors.text, fontFamily: font.black, fontSize: 10 },
  amount: { color: colors.onBrand, fontFamily: font.display, fontSize: 32, marginTop: 2 },
  sub: { color: '#C9CCF2', fontFamily: font.regular, fontSize: 12 },
  btn: { backgroundColor: colors.lime, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 },
  btnText: { color: colors.text, fontFamily: font.black, fontSize: 14 },
});
