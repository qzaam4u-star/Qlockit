import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { USERNAME_RE, cleanUsername, signInWithUsername, signUpWithUsername, usernameAvailable } from '../lib/backend';
import { WELCOME_PROMO } from '../lib/cash';
import { errorText, isBackend, supabase } from '../lib/supabase';
import { MAX_CONTENT_WIDTH, colors, font } from '../theme';

// Sign in to Qlockit (customers and restaurant partners use the same login).
// Three ways: username + password, email + password, or a 6-digit code sent by email.
const MODES = [
  { id: 'username', label: 'Username' },
  { id: 'password', label: 'Email' },
  { id: 'code', label: 'Email code' },
];

export default function LoginScreen() {
  const router = useRouter();
  const { next, create } = useLocalSearchParams();
  const [mode, setMode] = useState('username');
  const [creating, setCreating] = useState(create === '1');
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const target = typeof next === 'string' && next.startsWith('/') ? next : '/';
  const done = () => (router.canGoBack() ? router.back() : router.replace(target));
  const cleanEmail = email.trim().toLowerCase();
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);

  const run = async (fn) => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const withPassword = () =>
    run(async () => {
      if (creating) {
        const { data, error: e } = await supabase.auth.signUp({ email: cleanEmail, password, options: { data: { name: name.trim() } } });
        if (e) throw e;
        if (!data.session) {
          setInfo('Account created. Check your email to confirm it, then sign in.');
          setCreating(false);
          return;
        }
      } else {
        const { error: e } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (e) throw e;
      }
      done();
    });

  const uname = cleanUsername(username);
  const usernameOk = USERNAME_RE.test(uname);
  const withUsername = () =>
    run(async () => {
      if (creating) {
        if (!(await usernameAvailable(uname))) throw new Error('This username is taken. Try another one.');
        if (emailOk) {
          // An email was given too: normal sign-up, with the username saved on the profile.
          const { data, error: e } = await supabase.auth.signUp({
            email: cleanEmail, password, options: { data: { name: name.trim(), username: uname } },
          });
          if (e) throw e;
          if (!data.session) {
            setInfo('Account created. Check your email to confirm it, then sign in with your username.');
            setCreating(false);
            return;
          }
        } else {
          await signUpWithUsername({ username: uname, password, name: name.trim() });
        }
      } else {
        await signInWithUsername(uname, password);
      }
      done();
    });

  const sendCode = () =>
    run(async () => {
      const { error: e } = await supabase.auth.signInWithOtp({ email: cleanEmail });
      if (e) throw e;
      setCodeSent(true);
      setInfo(`We sent a 6-digit code to ${cleanEmail}.`);
    });

  const verifyCode = () =>
    run(async () => {
      const { error: e } = await supabase.auth.verifyOtp({ email: cleanEmail, token: code.trim(), type: 'email' });
      if (e) throw e;
      done();
    });

  if (!isBackend) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Demo mode</Text>
        <Text style={styles.sub}>Sign-in works once the app is connected to the Qlockit backend (see BACKEND_SETUP.md).</Text>
        <Text style={[styles.sub, { textAlign: 'center' }]}>In demo mode you already have the welcome Qlockit Cash. Open Profile › My Qlockit Cash.</Text>
      </View>
    );
  }

  const canPassword = emailOk && password.length >= 6 && (!creating || name.trim());
  const canUsername = usernameOk && password.length >= 6 && (!creating || name.trim()) && (!email.trim() || emailOk);
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={styles.brand}>QLOCKIT</Text>
          <Text style={styles.tag}>ORDER AHEAD. SKIP THE WAIT.</Text>
        </View>

        {creating ? (
          <View style={styles.promo}>
            <Text style={styles.promoText}>🎁 {WELCOME_PROMO}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.title}>{creating ? 'Create your account' : 'Sign in'}</Text>
          <Text style={styles.sub}>Customers and restaurant partners use the same login.</Text>

          <View style={styles.modes}>
            {MODES.map((m) => (
              <Pressable key={m.id} onPress={() => { setMode(m.id); setError(''); setInfo(''); }} style={[styles.mode, mode === m.id && styles.modeOn]}>
                <Text style={[styles.modeText, mode === m.id && { color: colors.onBrand }]}>{m.label}</Text>
              </Pressable>
            ))}
          </View>

          {mode !== 'code' && creating ? (
            <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" />
          ) : null}
          {mode === 'username' ? (
            <>
              <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} autoComplete="username" />
              {creating ? <Text style={styles.hint}>3–20 letters, numbers, dots or underscores.</Text> : null}
              {creating ? (
                <Field label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
              ) : null}
              <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={creating ? 'new-password' : 'current-password'} />
              {creating ? <Text style={styles.hint}>At least 6 characters.</Text> : null}
              <Button label={creating ? 'Create account' : 'Sign in'} onPress={withUsername} disabled={!canUsername || busy} busy={busy} />
              <Pressable onPress={() => { setCreating((v) => !v); setError(''); setInfo(''); }} style={styles.link}>
                <Text style={styles.linkText}>{creating ? 'I already have an account' : 'New to Qlockit? Create an account'}</Text>
              </Pressable>
            </>
          ) : (
            <Field label="Email" value={email} onChangeText={(v) => { setEmail(v); setCodeSent(false); }} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          )}

          {mode === 'username' ? null : mode === 'password' ? (
            <>
              <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={creating ? 'new-password' : 'current-password'} />
              {creating ? <Text style={styles.hint}>At least 6 characters.</Text> : null}
              <Button label={creating ? 'Create account' : 'Sign in'} onPress={withPassword} disabled={!canPassword || busy} busy={busy} />
              <Pressable onPress={() => { setCreating((v) => !v); setError(''); setInfo(''); }} style={styles.link}>
                <Text style={styles.linkText}>{creating ? 'I already have an account' : 'New to Qlockit? Create an account'}</Text>
              </Pressable>
            </>
          ) : codeSent ? (
            <>
              <Field label="6-digit code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" />
              <Button label="Verify & sign in" onPress={verifyCode} disabled={code.length !== 6 || busy} busy={busy} />
              <Pressable onPress={sendCode} style={styles.link} disabled={busy}>
                <Text style={styles.linkText}>Send a new code</Text>
              </Pressable>
            </>
          ) : (
            <Button label="Email me a code" onPress={sendCode} disabled={!emailOk || busy} busy={busy} />
          )}

          {info ? <Text style={styles.info}>{info}</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, ...props }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput {...props} style={styles.input} placeholderTextColor={colors.faint} />
    </View>
  );
}

function Button({ label, onPress, disabled, busy }) {
  return (
    <Pressable style={[styles.btn, disabled && { opacity: 0.45 }]} onPress={onPress} disabled={disabled}>
      {busy ? <ActivityIndicator color={colors.onBrand} /> : <Text style={styles.btnText}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, gap: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8, maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  hero: { backgroundColor: colors.navy, borderRadius: 24, padding: 22, alignItems: 'center', gap: 4 },
  brand: { fontSize: 30, fontFamily: font.display, color: '#fff', letterSpacing: 1 },
  tag: { fontSize: 11, fontFamily: font.black, color: colors.onBrand, letterSpacing: 1.5 },
  card: { backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 20, gap: 14 },
  title: { fontSize: 22, fontFamily: font.display, color: colors.text },
  sub: { fontSize: 13, fontFamily: font.regular, color: colors.muted, textAlign: 'left' },
  modes: { flexDirection: 'row', backgroundColor: colors.tint, borderRadius: 999, padding: 4 },
  mode: { flex: 1, borderRadius: 999, paddingVertical: 9, alignItems: 'center' },
  modeOn: { backgroundColor: colors.navy },
  modeText: { fontSize: 13, fontFamily: font.bold, color: colors.navy2 },
  label: { fontSize: 11, fontFamily: font.black, letterSpacing: 0.8, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontFamily: font.regular, color: colors.text, backgroundColor: '#fff' },
  hint: { marginTop: -8, fontSize: 12, fontFamily: font.regular, color: colors.faint },
  btn: { backgroundColor: colors.navy, borderRadius: 999, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: colors.onBrand, fontSize: 15, fontFamily: font.black },
  link: { alignItems: 'center', paddingVertical: 4 },
  linkText: { fontSize: 13, fontFamily: font.bold, color: colors.navy2 },
  info: { fontSize: 13, fontFamily: font.medium, color: '#047857', backgroundColor: '#ECFDF5', borderRadius: 12, padding: 10 },
  promo: { backgroundColor: colors.lime, borderRadius: 18, padding: 14 },
  promoText: { fontFamily: font.display, fontSize: 16, color: colors.text, textAlign: 'center' },
  error: { fontSize: 13, fontFamily: font.medium, color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 12, padding: 10 },
});
