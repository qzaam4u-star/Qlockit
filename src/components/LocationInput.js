import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { bengaluruAreas } from '../config/mapSettings';
import { newSearchSession, resolvePlace, searchPlaces } from '../lib/mapProvider';
import { colors, font } from '../theme';

const MIN_CHARS = 3;
const DEBOUNCE_MS = 400;

// A FROM or TO field with address search suggestions (PRD 4.3).
// `value` is a chosen place { name, latitude, longitude } or null.
// `near` biases suggestions toward the customer's area.
export default function LocationInput({ label, dotColor, value, onChange, onUseCurrentLocation, locating, near = null }) {
  const [text, setText] = useState(value?.name ?? '');
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState(null);
  const requestRef = useRef(0);
  // One Google autocomplete session per place the customer picks.
  const sessionRef = useRef(newSearchSession());

  // Keep the text in sync when the place is set from outside (swap, current location).
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    setText(value?.name ?? '');
  }

  // Search a moment after the customer stops typing.
  useEffect(() => {
    const query = text.trim();
    if (!focused || query.length < MIN_CHARS || query === value?.name) return undefined;
    const request = ++requestRef.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      setError(null);
      try {
        const results = await searchPlaces(query, { near, session: sessionRef.current });
        if (request === requestRef.current) setSuggestions(results);
      } catch {
        if (request === requestRef.current) {
          setSuggestions([]);
          setError('Address search is unavailable. Pick a popular place below.');
        }
      } finally {
        if (request === requestRef.current) setSearching(false);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, focused, value?.name]);

  const onChangeText = (t) => {
    setText(t);
    if (value) onChange(null);
    if (t.trim().length < MIN_CHARS) {
      requestRef.current += 1;
      setSuggestions([]);
      setSearching(false);
      setError(null);
    }
  };

  const choose = async (place) => {
    requestRef.current += 1;
    setSuggestions([]);
    setFocused(false);
    if (place.latitude != null && place.longitude != null) {
      setSearching(false);
      onChange(place);
      return;
    }
    // Google suggestions get their coordinates only when picked.
    setSearching(true);
    setText(place.name);
    try {
      const full = await resolvePlace(place, { session: sessionRef.current });
      onChange(full);
    } catch {
      setError("Couldn't load that place. Please pick another suggestion.");
      setFocused(true);
    } finally {
      setSearching(false);
      sessionRef.current = newSearchSession();
    }
  };

  const showPanel = focused && !value;
  const typedEnough = text.trim().length >= MIN_CHARS;

  return (
    <View>
      <View style={[styles.field, focused && styles.fieldFocused]}>
        <View style={[styles.dot, { backgroundColor: dotColor }]} />
        <Text style={styles.label}>{label}</Text>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 200)}
          placeholder="Search area, landmark or address"
          placeholderTextColor="#9AA3B2"
          autoCorrect={false}
          returnKeyType="search"
        />
        {searching ? <ActivityIndicator size="small" color={colors.primary} /> : null}
        {text ? (
          <Pressable onPress={() => onChangeText('')} hitSlop={10}>
            <Text style={styles.clear}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {showPanel ? (
        <View style={styles.panel}>
          {onUseCurrentLocation ? (
            <Pressable style={styles.row} onPress={onUseCurrentLocation}>
              <Text style={styles.rowText}>📍 {locating ? 'Finding your location…' : 'Use my current location'}</Text>
            </Pressable>
          ) : null}
          {suggestions.map((s) => (
            <Pressable key={s.id} style={styles.row} onPress={() => choose(s)}>
              <Text style={styles.rowText} numberOfLines={1}>{s.name}</Text>
              {s.secondary ? <Text style={styles.rowSub} numberOfLines={1}>{s.secondary}</Text> : null}
            </Pressable>
          ))}
          {typedEnough && !searching && !error && suggestions.length === 0 ? (
            <Text style={styles.hint}>No matches yet. Try a nearby landmark.</Text>
          ) : null}
          {error ? <Text style={styles.hint}>{error}</Text> : null}
          {!typedEnough || error ? (
            <>
              <Text style={styles.popular}>Popular places</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {bengaluruAreas.map((a) => (
                  <Pressable key={a.name} style={styles.chip} onPress={() => choose({ id: a.name, ...a })}>
                    <Text style={styles.chipText}>{a.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  fieldFocused: { borderColor: colors.primary },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  label: { width: 44, fontSize: 12, fontFamily: font.black, color: colors.muted },
  input: { flex: 1, fontSize: 15, fontFamily: font.regular, color: colors.text, paddingVertical: 10 },
  clear: { fontSize: 15, fontFamily: font.regular, color: colors.muted, paddingLeft: 8 },
  panel: {
    marginTop: 6,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 4,
  },
  row: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowText: { fontSize: 15, fontFamily: font.regular, color: colors.text },
  rowSub: { marginTop: 2, fontSize: 12.5, fontFamily: font.regular, color: colors.muted },
  hint: { paddingHorizontal: 14, paddingVertical: 10, fontSize: 13, fontFamily: font.regular, color: colors.muted },
  popular: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6, fontSize: 12, fontFamily: font.bold, color: colors.muted },
  chip: {
    marginLeft: 10,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { fontSize: 13, fontFamily: font.semibold, color: colors.text },
});
