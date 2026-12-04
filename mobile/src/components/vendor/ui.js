import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { errorText } from '../../lib/supabase';
import { colors, font } from '../../theme';

// Small building blocks shared by the vendor dashboard sections
// (same look as the qlockit.in Vendor Portal: white panels, zinc borders, navy buttons).

// Runs a Supabase query and returns its rows, or throws a readable error.
export async function dbq(promise) {
  const { data, error } = await promise;
  if (error) throw new Error(errorText(error));
  return data;
}

// Loads data once (and again whenever `key` changes or reload() is called).
export function useLoader(load, key) {
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    load()
      .then((data) => alive && setState({ loading: false, data, error: '' }))
      .catch((e) => alive && setState((s) => ({ ...s, loading: false, error: e.message })));
    return () => {
      alive = false;
    };
    // `load` is recreated on every render; `key` says when the data really changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

// Wraps an async action with busy + error state for a button.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

export function Panel({ title, sub, right, children, style }) {
  return (
    <View style={[ui.panel, style]}>
      {title ? (
        <View style={ui.panelHead}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={ui.panelTitle}>{title}</Text>
            {sub ? <Text style={ui.panelSub}>{sub}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      <View style={ui.panelBody}>{children}</View>
    </View>
  );
}

export function Field({ label, hint, style, ...props }) {
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <Text style={ui.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.faint} {...props} style={[ui.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }]} />
      {hint ? <Text style={ui.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Btn({ label, onPress, kind = 'dark', busy, disabled, icon, style }) {
  const k = BTN[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={[ui.btn, { backgroundColor: k.bg, borderColor: k.border }, (disabled || busy) && { opacity: 0.45 }, style]}
    >
      {busy ? (
        <ActivityIndicator color={k.fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {icon ? <Ionicons name={icon} size={15} color={k.fg} /> : null}
          <Text style={[ui.btnText, { color: k.fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}
const BTN = {
  dark: { bg: colors.navy, border: colors.navy, fg: '#fff' },
  lime: { bg: colors.lime, border: colors.lime, fg: colors.navy },
  outline: { bg: '#fff', border: '#E4E4E7', fg: colors.navy },
  danger: { bg: '#fff', border: '#FECACA', fg: '#DC2626' },
  green: { bg: '#059669', border: '#059669', fg: '#fff' },
};

export function Chips({ options, value, onChange }) {
  return (
    <View style={ui.chips}>
      {options.map((o) => {
        const id = typeof o === 'object' ? o.id : o;
        const label = typeof o === 'object' ? o.label : String(o);
        const on = value === id;
        return (
          <Pressable key={String(id)} onPress={() => onChange(id)} style={[ui.chip, on && ui.chipOn]}>
            <Text style={[ui.chipText, on && { color: '#fff' }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleRow({ title, text, value, onChange }) {
  return (
    <View style={ui.toggleRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={ui.toggleTitle}>{title}</Text>
        {text ? <Text style={ui.muted}>{text}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: '#D4D4D8', true: colors.navy }} thumbColor="#fff" />
    </View>
  );
}

export function Stat({ label, value, foot, tone }) {
  return (
    <View style={ui.stat}>
      <Text style={ui.statLabel}>{label}</Text>
      <Text style={[ui.statValue, tone && { color: tone }]}>{value}</Text>
      {foot ? <Text style={ui.muted}>{foot}</Text> : null}
    </View>
  );
}

export function Empty({ icon = 'file-tray-outline', title, text }) {
  return (
    <View style={ui.empty}>
      <View style={ui.emptyIcon}><Ionicons name={icon} size={24} color={colors.faint} /></View>
      <Text style={ui.emptyTitle}>{title}</Text>
      {text ? <Text style={[ui.muted, { textAlign: 'center' }]}>{text}</Text> : null}
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ padding: 32, alignItems: 'center' }}>
      <ActivityIndicator color={colors.navy} />
    </View>
  );
}

export function ErrorText({ children }) {
  return children ? <Text style={ui.error}>{children}</Text> : null;
}

export function Badge({ label, tone = 'grey' }) {
  const t = TONES[tone];
  return (
    <View style={[ui.badge, { backgroundColor: t.bg, borderColor: t.border }]}>
      <Text style={[ui.badgeText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}
const TONES = {
  green: { bg: '#ECFDF5', fg: '#047857', border: '#A7F3D0' },
  amber: { bg: '#FFFBEB', fg: '#B45309', border: '#FDE68A' },
  red: { bg: '#FEF2F2', fg: '#B91C1C', border: '#FECACA' },
  blue: { bg: colors.tint, fg: colors.navy2, border: '#C9CCF2' },
  grey: { bg: '#F4F4F5', fg: '#52525B', border: '#E4E4E7' },
};

export const when = (t) =>
  new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
export const day = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const ui = StyleSheet.create({
  panel: { backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: '#E4E4E7', overflow: 'hidden' },
  panelHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 20, paddingBottom: 4 },
  panelTitle: { fontSize: 20, fontFamily: font.display, color: colors.navy },
  panelSub: { fontSize: 13, fontFamily: font.regular, color: '#71717A' },
  panelBody: { padding: 20, gap: 14 },
  label: { fontSize: 11, fontFamily: font.black, letterSpacing: 0.8, color: '#71717A' },
  hint: { fontSize: 12, fontFamily: font.regular, color: colors.faint },
  input: { borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: font.regular, color: colors.navy, backgroundColor: '#fff' },
  btn: { borderWidth: 1, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 14, fontFamily: font.black },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: '#fff' },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { fontSize: 12, fontFamily: font.bold, color: '#3F3F46' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 16, padding: 14 },
  toggleTitle: { fontSize: 15, fontFamily: font.bold, color: colors.navy },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stat: { flexGrow: 1, flexBasis: 150, backgroundColor: '#FAFAFA', borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 18, padding: 14, gap: 4 },
  statLabel: { fontSize: 11, fontFamily: font.black, letterSpacing: 0.8, color: '#71717A' },
  statValue: { fontSize: 22, fontFamily: font.display, color: colors.navy },
  empty: { alignItems: 'center', paddingVertical: 28, gap: 6 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#F4F4F5', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 16, fontFamily: font.displayBold, color: colors.navy },
  muted: { fontSize: 13, fontFamily: font.regular, color: '#71717A' },
  strong: { fontSize: 15, fontFamily: font.bold, color: colors.navy },
  error: { fontSize: 13, fontFamily: font.medium, color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 12, padding: 10 },
  success: { fontSize: 13, fontFamily: font.medium, color: '#047857', backgroundColor: '#ECFDF5', borderRadius: 12, padding: 10 },
  card: { borderWidth: 1, borderColor: '#E4E4E7', borderRadius: 18, padding: 14, gap: 6, backgroundColor: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  badge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontFamily: font.bold },
  info: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 16, padding: 14, gap: 4 },
  infoTitle: { fontSize: 14, fontFamily: font.black, color: '#451A03' },
  infoText: { fontSize: 13, lineHeight: 19, fontFamily: font.regular, color: '#92400E' },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  col: { flexGrow: 1, flexBasis: 220 },
});
