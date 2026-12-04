import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, font } from '../theme';

// Razorpay sends the customer here after paying (callback_url).
// - In the phone app the in-app browser closes by itself on the "return" link.
// - On the website it simply opens the order (or wallet).
// The order itself is confirmed by Razorpay's webhook, not by this page.
const appLink = (v) => (typeof v === 'string' && /^(qlockit|exp|exps):\/\//.test(v) ? v : null);

export default function PaymentDone() {
  const router = useRouter();
  const { order, topup, return: back } = useLocalSearchParams();
  const inApp = appLink(back);
  const target = topup ? '/wallet' : typeof order === 'string' ? `/order/${order}` : '/';

  useEffect(() => {
    if (Platform.OS === 'web' && inApp) {
      window.location.replace(inApp); // back into the Qlockit app
    } else {
      router.replace(target);
    }
  }, [inApp, router, target]);

  return (
    <View style={styles.center}>
      <Text style={{ fontSize: 44 }}>✅</Text>
      <Text style={styles.title}>Payment received</Text>
      <Text style={styles.sub}>We are confirming it with the restaurant…</Text>
      {inApp ? (
        <Pressable style={styles.btn} onPress={() => window.location.replace(inApp)}>
          <Text style={styles.btnText}>Open Qlockit app</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8, backgroundColor: colors.background },
  title: { fontSize: 22, fontFamily: font.display, color: colors.navy },
  sub: { fontSize: 14, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  btn: { marginTop: 12, backgroundColor: colors.navy, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 13 },
  btnText: { color: colors.lime, fontSize: 15, fontFamily: font.black },
});
