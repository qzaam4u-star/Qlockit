import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { notify } from '../lib/alerts';
import { useApp } from '../state/AppStore';
import { colors, font } from '../theme';

const SHOWN_KEY = 'qlockit-cash-popups-v1';

// "Congratulations! ₹50 Qlockit Cash has been added to your account."
// Shown once for each new credit or coupon. The NEW badge stays until the customer
// opens My Qlockit Cash or My Coupons.
export default function CashPopup() {
  const router = useRouter();
  const { cash, hydrated } = useApp();
  const shown = useRef(null);
  const [notice, setNotice] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(SHOWN_KEY)
      .then((v) => {
        shown.current = new Set(v ? JSON.parse(v) : []);
      })
      .catch(() => {
        shown.current = new Set();
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !ready || notice) return;
    const next = cash.notifications.find((n) => !n.seenAt && (n.kind === 'cash' || n.kind === 'coupon') && !shown.current.has(n.id));
    if (!next) return;
    shown.current.add(next.id);
    AsyncStorage.setItem(SHOWN_KEY, JSON.stringify([...shown.current].slice(-200))).catch(() => {});
    setNotice(next);
    notify(next.kind === 'coupon' ? 'New coupon' : 'Qlockit Cash added', next.title, { url: '/qlockit-cash' });
  }, [cash.notifications, hydrated, ready, notice]);

  if (!notice) return null;
  const coupon = notice.kind === 'coupon';
  const close = () => setNotice(null);
  const view = () => {
    close();
    router.push(coupon ? '/my-coupons' : '/qlockit-cash');
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityRole="alert">
          <Text style={styles.emoji}>{coupon ? '🎟️' : '🎉'}</Text>
          <Text style={styles.title}>{notice.title}</Text>
          <Text style={styles.body}>{notice.body}</Text>
          <Pressable style={styles.btn} onPress={view}>
            <Text style={styles.btnText}>{coupon ? 'View My Coupons' : 'View Rewards'}</Text>
          </Pressable>
          <Pressable onPress={close} style={styles.later} hitSlop={8}>
            <Text style={styles.laterText}>Later</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(16,20,63,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#fff', borderRadius: 24, padding: 24, alignItems: 'center', width: '100%', maxWidth: 380 },
  emoji: { fontSize: 46 },
  title: { fontFamily: font.display, fontSize: 21, color: colors.text, textAlign: 'center', marginTop: 8 },
  body: { fontFamily: font.regular, fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 8 },
  btn: { backgroundColor: colors.ink, borderRadius: 14, paddingVertical: 14, alignSelf: 'stretch', alignItems: 'center', marginTop: 18 },
  btnText: { color: colors.onBrand, fontFamily: font.black, fontSize: 15 },
  later: { marginTop: 12 },
  laterText: { color: colors.muted, fontFamily: font.bold },
});
