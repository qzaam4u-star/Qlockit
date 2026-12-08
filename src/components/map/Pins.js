import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Marker } from 'react-native-maps';
import { pinLat, pinLon } from '../../lib/cluster';
import { font, mapColors } from '../../theme';

// Custom marker views are re-drawn only while they change (smooth panning on Android).
function useTracking(...deps) {
  const key = JSON.stringify(deps);
  const [state, setState] = useState({ key, tracks: true });
  if (state.key !== key) setState({ key, tracks: true });
  useEffect(() => {
    if (!state.tracks) return undefined;
    const t = setTimeout(() => setState((s) => ({ ...s, tracks: false })), 700);
    return () => clearTimeout(t);
  }, [state.key, state.tracks]);
  return state.key !== key || state.tracks;
}

// QLOCKIT restaurant pin: black with a lime dot (open), grey (closed),
// larger and lime with the outlet name (selected). `number` shows the stop order on a route.
export function PinView({ selected = false, closed = false, number = null, label = null }) {
  const size = selected ? 40 : 28;
  const fill = selected ? mapColors.lime : closed ? mapColors.closed : mapColors.ink;
  const tipColor = selected ? mapColors.ink : fill;
  const inner = selected ? mapColors.ink : closed ? '#FFFFFF' : mapColors.lime;
  return (
    <View style={styles.wrap}>
      {label ? (
        <View style={styles.label}>
          <Text style={styles.labelText} numberOfLines={1}>{label}</Text>
        </View>
      ) : null}
      <View
        style={[
          styles.head,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: fill },
          selected && { borderColor: mapColors.ink },
        ]}
      >
        {number != null ? (
          <Text style={[styles.num, { color: inner, fontSize: selected ? 15 : 12 }]}>{number}</Text>
        ) : (
          <View style={{ width: selected ? 12 : 9, height: selected ? 12 : 9, borderRadius: 6, backgroundColor: inner }} />
        )}
      </View>
      <View style={[styles.tip, { borderTopColor: tipColor }]} />
    </View>
  );
}

export function PinMarker({ restaurant: r, selected, closed, number, showLabel, onPress }) {
  const label = selected || showLabel ? r.restaurant_name : null;
  const tracks = useTracking(selected, closed, number, label);
  return (
    <Marker
      coordinate={{ latitude: pinLat(r), longitude: pinLon(r) }}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={tracks}
      zIndex={selected ? 30 : closed ? 1 : 10}
      accessibilityLabel={`${r.restaurant_name}${closed ? ', closed' : ''}`}
      onPress={(e) => {
        e.stopPropagation?.();
        onPress?.(r);
      }}
    >
      <PinView selected={selected} closed={closed} number={number} label={label} />
    </Marker>
  );
}

export function ClusterMarker({ cluster, onPress }) {
  const tracks = useTracking(cluster.count);
  return (
    <Marker
      coordinate={{ latitude: cluster.latitude, longitude: cluster.longitude }}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={tracks}
      zIndex={20}
      accessibilityLabel={`${cluster.count} restaurants here, tap to zoom in`}
      onPress={(e) => {
        e.stopPropagation?.();
        onPress?.(cluster);
      }}
    >
      <View style={styles.clusterHalo}>
        <View style={styles.cluster}>
          <Text style={styles.clusterText}>{cluster.count}</Text>
        </View>
      </View>
    </Marker>
  );
}

// Chosen area (when the customer picked an area instead of GPS).
export function AreaMarker({ point }) {
  const tracks = useTracking(point.latitude, point.longitude);
  return (
    <Marker coordinate={point} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={tracks} zIndex={5}>
      <View style={styles.areaOuter}>
        <View style={styles.areaInner} />
      </View>
    </Marker>
  );
}

// Route start dot and destination tag.
export function RouteEndMarker({ point, kind }) {
  const tracks = useTracking(point.latitude, point.longitude, point.name);
  return (
    <Marker coordinate={point} anchor={kind === 'to' ? { x: 0.5, y: 1 } : { x: 0.5, y: 0.5 }} tracksViewChanges={tracks} zIndex={25}>
      {kind === 'to' ? (
        <View style={styles.destWrap}>
          <View style={styles.dest}>
            <Text style={styles.destText} numberOfLines={1}>{point.name}</Text>
          </View>
          <View style={[styles.tip, { borderTopColor: '#EA4335' }]} />
        </View>
      ) : (
        <View style={styles.startOuter}>
          <View style={styles.startInner} />
        </View>
      )}
    </Marker>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  label: {
    backgroundColor: '#FFFFFF',
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginBottom: 3,
    maxWidth: 160,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  labelText: { fontSize: 11, fontFamily: font.bold, color: mapColors.ink },
  head: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  num: { fontFamily: font.black },
  tip: {
    width: 0,
    height: 0,
    marginTop: -1,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  clusterHalo: { padding: 5, borderRadius: 26, backgroundColor: 'rgba(0,0,0,0.14)' },
  cluster: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: mapColors.ink,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterText: { color: mapColors.lime, fontSize: 13, fontFamily: font.black },
  areaOuter: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.12)', alignItems: 'center', justifyContent: 'center' },
  areaInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: mapColors.ink, borderWidth: 2, borderColor: '#FFFFFF' },
  startOuter: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(26,115,232,0.22)', alignItems: 'center', justifyContent: 'center' },
  startInner: { width: 14, height: 14, borderRadius: 7, backgroundColor: mapColors.route, borderWidth: 3, borderColor: '#FFFFFF' },
  destWrap: { alignItems: 'center' },
  dest: { backgroundColor: '#EA4335', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 2, borderColor: '#FFFFFF', maxWidth: 170 },
  destText: { color: '#FFFFFF', fontSize: 11, fontFamily: font.bold },
});
