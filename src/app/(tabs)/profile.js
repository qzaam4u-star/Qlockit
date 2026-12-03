import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '../../state/AppStore';
import { colors, rupees, shadow, font } from '../../theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, setProfile, wallet, orders, referrals } = useApp();
  const [editing, setEditing] = useState(!profile.name);
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);

  const save = () => {
    setProfile({ name: name.trim(), phone: phone.replace(/\D/g, '').slice(-10) });
    setEditing(false);
  };

  const links = [
    { emoji: '👛', title: 'Qlockit Wallet', text: `Balance ${rupees(wallet.balance)}`, go: '/wallet' },
    { emoji: '🍽️', title: 'Refer a Restaurant', text: `Earn up to ₹2,000 · ${referrals.length} referred`, go: '/refer' },
    { emoji: '🧾', title: 'My Orders', text: `${orders.length} orders`, go: '/orders' },
    { emoji: '🔥', title: 'Offers & Streaks', text: 'Monthly streak rewards · coming soon' },
    { emoji: '🏪', title: 'Restaurant dashboard (demo)', text: 'Accept orders and mark them ready, for testing', go: '/partner' },
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={styles.card}>
        {editing ? (
          <>
            <Text style={styles.label}>Your name</Text>
            <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Name" />
            <Text style={styles.label}>Mobile number</Text>
            <TextInput value={phone} onChangeText={setPhone} style={styles.input} placeholder="10-digit mobile" keyboardType="phone-pad" maxLength={14} />
            <Pressable style={styles.btn} onPress={save}><Text style={styles.btnText}>Save</Text></Pressable>
            <Text style={styles.note}>Sign-in with OTP will connect to the Qlockit backend.</Text>
          </>
        ) : (
          <View style={styles.row}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{(profile.name || 'Q').charAt(0).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{profile.name || 'Guest'}</Text>
              <Text style={styles.text}>{profile.phone || 'No phone added'}</Text>
            </View>
            <Pressable onPress={() => setEditing(true)}><Text style={styles.link}>Edit</Text></Pressable>
          </View>
        )}
      </View>

      {links.map((l) => (
        <Pressable key={l.title} style={styles.item} onPress={l.go ? () => router.push(l.go) : undefined} disabled={!l.go}>
          <Text style={styles.emoji}>{l.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle}>{l.title}</Text>
            <Text style={styles.text}>{l.text}</Text>
          </View>
          {l.go ? <Text style={styles.chev}>›</Text> : null}
        </Pressable>
      ))}

      <Text style={styles.section}>Customer support</Text>
      <View style={styles.card}>
        <Text style={styles.text}>7 days a week</Text>
        <Pressable onPress={() => Linking.openURL('tel:+916364399738')}><Text style={styles.link}>📞 +91 6364399738</Text></Pressable>
        <Pressable onPress={() => Linking.openURL('mailto:qlockitsupport@gmail.com')}><Text style={styles.link}>✉️ qlockitsupport@gmail.com</Text></Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, marginBottom: 14, gap: 6, ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 22, fontFamily: font.display, color: colors.ink },
  name: { fontSize: 20, fontFamily: font.display, color: colors.text },
  text: { fontSize: 13, fontFamily: font.regular, color: colors.muted },
  link: { color: colors.primary, fontFamily: font.bold, fontSize: 15, marginTop: 4 },
  label: { fontSize: 13, fontFamily: font.bold, color: colors.text, marginTop: 6 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 10, fontSize: 15, fontFamily: font.regular, color: colors.text },
  btn: { marginTop: 10, backgroundColor: colors.ink, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: colors.lime, fontFamily: font.black },
  note: { fontSize: 12, fontFamily: font.regular, color: colors.muted },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 16, padding: 14, marginBottom: 10, ...shadow },
  emoji: { fontSize: 26, fontFamily: font.regular, marginRight: 12 },
  itemTitle: { fontSize: 16, fontFamily: font.bold, color: colors.text },
  chev: { fontSize: 22, fontFamily: font.regular, color: colors.muted },
  section: { marginTop: 8, marginBottom: 8, fontSize: 16, fontFamily: font.black, color: colors.text },
});
