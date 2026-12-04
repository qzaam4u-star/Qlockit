import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { REFERRAL_LABEL, REFERRAL_STEPS, useApp } from '../state/AppStore';
import { colors, rupees, shadow, font } from '../theme';

// Refer a Restaurant & Earn up to ₹2,000 (same steps and fields as qlockit.in/refer-restaurant).
const STEPS = [
  ['STEP 01', 'Refer Restaurant', 'Submit restaurant details & contact info'],
  ['STEP 02', 'Team Contacts Them', 'Qlockit onboarding team connects with the owner'],
  ['STEP 03', 'Status Updates Live', 'Track progress as the restaurant gets onboarded'],
  ['STEP 04', 'Get up to ₹2,000', 'Reward credited directly to your Qlockit Wallet'],
];

const phoneOk = (p) => /^[6-9]\d{9}$/.test(p.replace(/\D/g, '').slice(-10)) && p.replace(/\D/g, '').length >= 10;

export default function ReferScreen() {
  const router = useRouter();
  const { profile, referrals, submitReferral, isBackend, user } = useApp();
  const [sendError, setSendError] = useState('');
  const empty = { yourName: profile.name, yourPhone: profile.phone, restaurantName: '', ownerName: '', restaurantPhone: '', location: '', notes: '' };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);
  const [track, setTrack] = useState('');

  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setSent(false); };

  const submit = async () => {
    if (isBackend && !user) {
      router.push('/login?next=/refer');
      return;
    }
    const e = {};
    if (!form.yourName.trim()) e.yourName = 'Enter your name';
    if (!phoneOk(form.yourPhone)) e.yourPhone = 'Enter a valid 10-digit mobile number';
    if (!form.restaurantName.trim()) e.restaurantName = 'Enter the restaurant name';
    if (!phoneOk(form.restaurantPhone)) e.restaurantPhone = 'Enter a valid 10-digit number';
    if (!form.location.trim()) e.location = 'Enter the location / area / city';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSendError('');
    try {
      await submitReferral({
      ...form,
      yourName: form.yourName.trim(),
      yourPhone: form.yourPhone.replace(/\D/g, '').slice(-10),
      restaurantName: form.restaurantName.trim(),
      restaurantPhone: form.restaurantPhone.replace(/\D/g, '').slice(-10),
      location: form.location.trim(),
      });
    } catch (err) {
      setSendError(err.message);
      return;
    }
    setForm({ ...empty, yourName: form.yourName, yourPhone: form.yourPhone });
    setSent(true);
  };

  const digits = track.replace(/\D/g, '');
  const mine = digits.length >= 10 ? referrals.filter((r) => r.yourPhone === digits.slice(-10)) : referrals;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <Text style={styles.kicker}>🍽️ QLOCKIT RESTAURANT REFERRAL PROGRAM</Text>
        <Text style={styles.heroTitle}>Refer a Restaurant & Earn up to <Text style={{ color: colors.lime }}>₹2,000</Text></Text>
        <Text style={styles.heroText}>
          Recommend your favourite local restaurant, cafe, or cloud kitchen. When our team onboards them, you get rewarded directly into your Qlockit Wallet.
        </Text>
        <View style={styles.steps}>
          {STEPS.map(([n, t, d]) => (
            <View key={n} style={styles.step}>
              <Text style={styles.stepNum}>{n}</Text>
              <Text style={styles.stepTitle}>{t}</Text>
              <Text style={styles.stepText}>{d}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Refer a Restaurant</Text>
        <Text style={styles.sub}>All referrals are tracked under your phone number.</Text>
        <Text style={styles.group}>YOUR DETAILS (FOR REWARD CREDIT)</Text>
        <Field label="Your Name *" value={form.yourName} onChange={set('yourName')} error={errors.yourName} />
        <Field label="Your Phone Number *" value={form.yourPhone} onChange={set('yourPhone')} error={errors.yourPhone} phone />
        <Text style={styles.group}>RESTAURANT DETAILS</Text>
        <Field label="Restaurant Name *" value={form.restaurantName} onChange={set('restaurantName')} error={errors.restaurantName} />
        <Field label="Owner / Manager Name" value={form.ownerName} onChange={set('ownerName')} />
        <Field label="Restaurant Phone *" value={form.restaurantPhone} onChange={set('restaurantPhone')} error={errors.restaurantPhone} phone />
        <Field label="Location / Area / City *" value={form.location} onChange={set('location')} error={errors.location} />
        <Field label="Notes / Why you love this place (Optional)" value={form.notes} onChange={set('notes')} multiline />
        <Pressable style={styles.btn} onPress={submit}>
          <Text style={styles.btnText}>Submit Restaurant Referral →</Text>
        </Pressable>
        {sent ? <Text style={styles.success}>✓ Referral submitted! Track its status below.</Text> : null}
        {sendError ? <Text style={[styles.success, { color: colors.closed }]}>{sendError}</Text> : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Your Referred Restaurants</Text>
        <Text style={styles.sub}>Track onboarding status and rewards (up to ₹2,000 per onboarded restaurant)</Text>
        <TextInput
          value={track}
          onChangeText={setTrack}
          placeholder="Enter your phone to track"
          placeholderTextColor="#9A98A8"
          keyboardType="phone-pad"
          style={styles.input}
        />
        {mine.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={{ fontSize: 30, fontFamily: font.regular }}>🏪</Text>
            <Text style={styles.emptyTitle}>No restaurant referrals yet</Text>
            <Text style={styles.sub}>Submit a restaurant above. Once our team contacts and onboards them, your status and reward update here.</Text>
          </View>
        ) : null}
        {mine.map((r) => {
          const idx = REFERRAL_STEPS.indexOf(r.status);
          return (
            <View key={r.id} style={styles.ref}>
              <View style={styles.row}>
                <Text style={styles.refName}>{r.restaurantName}</Text>
                <Text style={styles.reward}>{r.reward ? `+${rupees(r.reward)}` : ''}</Text>
              </View>
              <Text style={styles.sub}>{r.location}</Text>
              <View style={styles.progress}>
                {REFERRAL_STEPS.map((s, i) => (
                  <View key={s} style={[styles.bar, i <= idx && styles.barOn]} />
                ))}
              </View>
              <Text style={styles.refStatus}>{REFERRAL_LABEL[r.status]}</Text>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

function Field({ label, value, onChange, error, phone, multiline }) {
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={phone ? 'phone-pad' : 'default'}
        multiline={multiline}
        style={[styles.input, multiline && { minHeight: 70, textAlignVertical: 'top' }, error && { borderColor: colors.closed }]}
        maxLength={phone ? 14 : 120}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.navy, borderRadius: 22, padding: 18, marginBottom: 14 },
  kicker: { color: '#AEB3E8', fontSize: 11, fontFamily: font.black, letterSpacing: 0.8 },
  heroTitle: { color: '#fff', fontSize: 28, fontFamily: font.display, marginTop: 8 },
  heroText: { color: '#C9CCF2', fontSize: 14, fontFamily: font.regular, lineHeight: 20, marginTop: 8 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  step: { width: '48%', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 10 },
  stepNum: { color: colors.lime, fontSize: 11, fontFamily: font.black },
  stepTitle: { color: '#fff', fontFamily: font.black, marginTop: 4 },
  stepText: { color: '#AEB3E8', fontSize: 12, fontFamily: font.regular, marginTop: 2 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, marginBottom: 14, ...shadow },
  title: { fontSize: 18, fontFamily: font.display, color: colors.text },
  sub: { marginTop: 4, fontSize: 13, fontFamily: font.regular, color: colors.muted, lineHeight: 19 },
  group: { marginTop: 16, fontSize: 12, fontFamily: font.black, color: colors.primary, letterSpacing: 0.8 },
  fieldLabel: { fontSize: 13, fontFamily: font.bold, color: colors.text, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, fontFamily: font.regular, color: colors.text, backgroundColor: '#FAFAFF', marginTop: 6 },
  error: { marginTop: 4, color: colors.closed, fontSize: 12, fontFamily: font.regular },
  btn: { marginTop: 16, backgroundColor: colors.ink, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnText: { color: colors.lime, fontSize: 16, fontFamily: font.black },
  success: { marginTop: 10, color: colors.open, fontFamily: font.bold },
  emptyBox: { alignItems: 'center', paddingVertical: 20 },
  emptyTitle: { marginTop: 6, fontSize: 15, fontFamily: font.black, color: colors.text },
  ref: { marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: colors.background },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  refName: { fontSize: 15, fontFamily: font.black, color: colors.text },
  reward: { fontFamily: font.black, color: colors.open },
  progress: { flexDirection: 'row', gap: 4, marginTop: 10 },
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.border },
  barOn: { backgroundColor: colors.primary },
  refStatus: { marginTop: 6, fontSize: 13, fontFamily: font.bold, color: colors.primary },
});
