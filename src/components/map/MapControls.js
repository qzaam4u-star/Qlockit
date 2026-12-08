import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { mapSettings } from '../../config/mapSettings';
import { font, mapColors } from '../../theme';

// Near me / Along my route switch shown on both map tabs.
export function MapModeSwitch({ active }) {
  const router = useRouter();
  const both = mapSettings.nearby_enabled && mapSettings.route_maps_enabled;
  if (!both) return null;
  const items = [
    { key: 'near', label: 'Near me', path: '/nearby' },
    { key: 'route', label: 'Along my route', path: '/explore' },
  ];
  return (
    <View style={styles.seg} accessibilityRole="tablist">
      {items.map((it) => {
        const on = it.key === active;
        return (
          <Pressable
            key={it.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => !on && router.navigate(it.path)}
            style={[styles.segBtn, on && styles.segOn]}
          >
            <Text style={[styles.segText, on && styles.segTextOn]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, on, onPress, icon }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      style={[styles.chip, on && styles.chipOn]}
    >
      {icon ? <Ionicons name={icon} size={13} color={on ? mapColors.lime : mapColors.ink} style={{ marginRight: 4 }} /> : null}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children, style }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[{ flexGrow: 0 }, style]}
      contentContainerStyle={styles.chipRow}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

// Round floating button on the map (recenter, list/map toggle, fit route).
export function MapButton({ icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}>
      <Ionicons name={icon} size={20} color={mapColors.ink} />
    </Pressable>
  );
}

// Black pill with lime text: the main action on a map screen.
export function PrimaryButton({ label, onPress, disabled, style, small }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.primary, small && styles.primarySmall, disabled && { opacity: 0.5 }, pressed && { opacity: 0.85 }, style]}
    >
      <Text style={[styles.primaryText, small && { fontSize: 13 }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, style, small, icon }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.secondary, small && styles.primarySmall, pressed && { opacity: 0.85 }, style]}
    >
      {icon ? <Ionicons name={icon} size={15} color={mapColors.ink} style={{ marginRight: 5 }} /> : null}
      <Text style={[styles.secondaryText, small && { fontSize: 13 }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: mapColors.chip, borderRadius: 12, padding: 3 },
  segBtn: { flex: 1, minHeight: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: mapColors.ink },
  segText: { fontSize: 13, fontFamily: font.bold, color: '#5F6368' },
  segTextOn: { color: mapColors.lime },
  chipRow: { paddingRight: 8, gap: 6, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  chipOn: { backgroundColor: mapColors.ink, borderColor: mapColors.ink },
  chipText: { fontSize: 13, fontFamily: font.semibold, color: mapColors.ink },
  chipTextOn: { color: mapColors.lime },
  fab: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  primary: { minHeight: 46, borderRadius: 12, backgroundColor: mapColors.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  primarySmall: { minHeight: 40 },
  primaryText: { color: mapColors.lime, fontSize: 15, fontFamily: font.bold },
  secondary: {
    flexDirection: 'row',
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: mapColors.chip,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  secondaryText: { color: mapColors.ink, fontSize: 15, fontFamily: font.bold },
});
