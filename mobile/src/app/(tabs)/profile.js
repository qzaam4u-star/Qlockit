import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../state/AppStore';
import { colors, rupees, shadow, font } from '../../theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, setProfile, cashSummary, newRewards, myCoupons, orders, referrals, isBackend, user, email, username, role, vendorStore, signOut, setUsername } = useApp();
  const [editing, setEditing] = useState(!isBackend && !profile.name);
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [rewards, setRewards] = useState([]);
  const [error, setError] = useState('');
  const [uname, setUname] = useState(username ?? '');
  const uid = user?.id;

  // Live: rewards earned on restaurant Reward Cards (every 5th completed order).
  useEffect(() => {
    if (!isBackend || !uid) return;
    supabase
      .from('issued_rewards')
      .select('id, reward, status, expires_at, restaurant_id')
      .eq('customer_id', uid)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        const now = Date.now();
        setRewards((data ?? []).map((w) => ({ ...w, expired: w.status === 'active' && Date.parse(w.expires_at) < now })));
      });
  }, [isBackend, uid, orders]);

  const startEdit = () => {
    setName(profile.name);
    setPhone(profile.phone);
    setUname(username ?? '');
    setEditing(true);
  };
  const save = async () => {
    setError('');
    try {
      await setProfile({ name: name.trim(), phone: phone.replace(/\D/g, '').slice(-10) });
      const u = uname.trim().toLowerCase();
      if (isBackend && u && u !== username) {
        if (!/^[a-z0-9_.]{3,20}$/.test(u)) throw new Error('Username: 3–20 letters, numbers, dots or underscores');
        await setUsername(u);
      }
      setEditing(false);
    } catch (e) {
      setError(e.message);
    }
  };

  if (isBackend && !user) {
    return (
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={[styles.card, { alignItems: 'center', paddingVertical: 28 }]}>
          <Text style={{ fontSize: 40 }}>👋</Text>
          <Text style={styles.name}>Welcome to Qlockit</Text>
          <Text style={[styles.text, { textAlign: 'center' }]}>Register Now & Get Up to ₹50 in Qlockit Cash! Sign in to order ahead and track your tokens.</Text>
          <Pressable style={[styles.btn, { alignSelf: 'stretch' }]} onPress={() => router.push('/login')}>
            <Text style={styles.btnText}>Sign in or create account</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }
  const partnerLink = !isBackend
    ? { emoji: '🏪', title: 'Restaurant dashboard (demo)', text: 'Accept orders and mark them ready, for testing', go: '/partner' }
    : vendorStore || role === 'admin'
      ? { emoji: '🏪', title: 'Restaurant partner dashboard', text: vendorStore ? vendorStore.restaurant_name : 'Qlockit team tools', go: '/partner' }
      : null;

  const links = [
    { emoji: '🎁', title: 'My Qlockit Cash', text: `${rupees(cashSummary.available)} available`, go: '/qlockit-cash', isNew: newRewards > 0 },
    { emoji: '🎟️', title: 'My Coupons', text: `${myCoupons.filter((c) => c.status === 'available').length} available`, go: '/my-coupons' },
    role === 'admin' ? { emoji: '🛠️', title: 'Qlockit Cash Management', text: isBackend ? 'Issue and manage rewards (Qlockit team)' : 'Demo of the admin tool', go: '/admin-cash' } : null,
    { emoji: '🍽️', title: 'Refer a Restaurant', text: `Earn up to ₹2,000 · ${referrals.length} referred`, go: '/refer' },
    { emoji: '🧾', title: 'My Orders', text: `${orders.length} orders`, go: '/orders' },
    { emoji: '🔥', title: 'Offers & Streaks', text: 'Monthly streak rewards · coming soon' },
    partnerLink,
  ].filter(Boolean);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={styles.card}>
        {editing ? (
          <>
            <Text style={styles.label}>Your name</Text>
            <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Name" />
            <Text style={styles.label}>Mobile number</Text>
            <TextInput value={phone} onChangeText={setPhone} style={styles.input} placeholder="10-digit mobile" keyboardType="phone-pad" maxLength={14} />
            {isBackend ? (
              <>
                <Text style={styles.label}>Username (to sign in with a password)</Text>
                <TextInput value={uname} onChangeText={setUname} style={styles.input} placeholder="e.g. riya_k" autoCapitalize="none" maxLength={20} />
              </>
            ) : null}
            {error ? <Text style={[styles.note, { color: colors.closed }]}>{error}</Text> : null}
            <Pressable style={styles.btn} onPress={save}><Text style={styles.btnText}>Save</Text></Pressable>
            {!isBackend ? <Text style={styles.note}>Demo mode: details stay on this phone.</Text> : null}
          </>
        ) : (
          <View style={styles.row}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{(profile.name || 'Q').charAt(0).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{profile.name || 'Guest'}</Text>
              <Text style={styles.text}>{profile.phone || 'No phone added'}</Text>
              {username ? <Text style={styles.text}>@{username}</Text> : null}
              {email && !email.endsWith('@users.qlockit.in') ? <Text style={styles.text}>{email}</Text> : null}
            </View>
            <Pressable onPress={startEdit}><Text style={styles.link}>Edit</Text></Pressable>
          </View>
        )}
      </View>

      {links.map((l) => (
        <Pressable key={l.title} style={styles.item} onPress={l.go ? () => router.push(l.go) : undefined} disabled={!l.go}>
          <Text style={styles.emoji}>{l.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle}>
              {l.title}
              {l.isNew ? <Text style={styles.newTag}>  NEW</Text> : null}
            </Text>
            <Text style={styles.text}>{l.text}</Text>
          </View>
          {l.go ? <Text style={styles.chev}>›</Text> : null}
        </Pressable>
      ))}

      {rewards.length ? (
        <>
          <Text style={styles.section}>Restaurant reward cards</Text>
          {rewards.map((w) => {
            return (
              <View key={w.id} style={styles.item}>
                <Text style={styles.emoji}>🎁</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{w.reward}</Text>
                  <Text style={styles.text}>
                    {w.status === 'redeemed' ? 'Redeemed' : w.expired ? 'Expired' : `Show at the counter · valid till ${new Date(w.expires_at).toLocaleDateString('en-IN')}`}
                  </Text>
                </View>
              </View>
            );
          })}
        </>
      ) : null}

      <Text style={styles.section}>Customer support</Text>
      <View style={styles.card}>
        <Text style={styles.text}>7 days a week</Text>
        <Pressable onPress={() => Linking.openURL('tel:+916364399738')}><Text style={styles.link}>📞 +91 6364399738</Text></Pressable>
        <Pressable onPress={() => Linking.openURL('mailto:qlockitsupport@gmail.com')}><Text style={styles.link}>✉️ qlockitsupport@gmail.com</Text></Pressable>
      </View>

      {isBackend ? (
        <Pressable style={styles.signOut} onPress={() => signOut()}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, marginBottom: 14, gap: 6, ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 22, fontFamily: font.display, color: colors.text },
  name: { fontSize: 20, fontFamily: font.display, color: colors.text },
  text: { fontSize: 13, fontFamily: font.regular, color: colors.muted },
  link: { color: colors.primary, fontFamily: font.bold, fontSize: 15, marginTop: 4 },
  label: { fontSize: 13, fontFamily: font.bold, color: colors.text, marginTop: 6 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 10, fontSize: 15, fontFamily: font.regular, color: colors.text },
  btn: { marginTop: 10, backgroundColor: colors.ink, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: colors.onBrand, fontFamily: font.black },
  note: { fontSize: 12, fontFamily: font.regular, color: colors.muted },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 16, padding: 14, marginBottom: 10, ...shadow },
  emoji: { fontSize: 26, fontFamily: font.regular, marginRight: 12 },
  itemTitle: { fontSize: 16, fontFamily: font.bold, color: colors.text },
  chev: { fontSize: 22, fontFamily: font.regular, color: colors.muted },
  signOut: { marginTop: 4, borderWidth: 1.5, borderColor: colors.closed, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  signOutText: { color: colors.closed, fontFamily: font.black, fontSize: 15 },
  section: { marginTop: 8, marginBottom: 8, fontSize: 16, fontFamily: font.black, color: colors.text },
  newTag: { fontSize: 11, fontFamily: font.black, color: colors.closed },
});
