import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions } from 'react-native';
import MapView, { PROVIDER_GOOGLE } from 'react-native-maps';
import { clusterPins, pinLat, pinLon, spreadDuplicates } from '../lib/cluster';
import { regionFor, isOpenNow } from '../lib/geo';
import { qlockitMapStyle } from '../lib/mapStyle';
import { AreaMarker, ClusterMarker, PinMarker } from './map/Pins';

async function safeCamera(map) {
  try {
    return (await map?.getCamera?.()) ?? null;
  } catch {
    return null;
  }
}

// Near me map (Android: Google Maps SDK). PRD 3.3 / NEAR-04, NEAR-06.
// The screen controls the camera through the ref: focus(r), fit(points), recenter().
const RestaurantMap = forwardRef(function RestaurantMap(
  { center, showsUser, restaurants, selectedId, onSelect, onUserPan, onRegionChangeComplete, padding },
  ref
) {
  const mapRef = useRef(null);
  const { width, height } = useWindowDimensions();
  const [region, setRegion] = useState(null);
  // mapPadding already keeps fitted points clear of the floating header and cards.
  const edge = { top: 40, bottom: 40, left: 40, right: 40 };

  useImperativeHandle(ref, () => ({
    async focus(r) {
      const cam = await safeCamera(mapRef.current);
      mapRef.current?.animateCamera(
        { center: { latitude: pinLat(r), longitude: pinLon(r) }, zoom: Math.max(cam?.zoom ?? 15, 15) },
        { duration: 350 }
      );
    },
    fit(points) {
      if (!points.length) return;
      if (points.length === 1) {
        mapRef.current?.animateCamera({ center: points[0], zoom: 15 }, { duration: 400 });
        return;
      }
      mapRef.current?.fitToCoordinates(points, { edgePadding: edge, animated: true });
    },
    recenter() {
      mapRef.current?.animateCamera({ center: { latitude: center.latitude, longitude: center.longitude }, zoom: 15 }, { duration: 400 });
    },
  }));

  const pins = useMemo(() => spreadDuplicates(restaurants), [restaurants]);
  const groups = useMemo(
    () => clusterPins(pins, region, { widthPx: width, heightPx: height, keepId: selectedId }),
    [pins, region, width, height, selectedId]
  );
  const zoomedIn = region ? region.longitudeDelta < 0.008 : false;

  const zoomInto = (cluster) => {
    mapRef.current?.fitToCoordinates(
      cluster.items.map((r) => ({ latitude: pinLat(r), longitude: pinLon(r) })),
      { edgePadding: { ...edge, left: 80, right: 80 }, animated: true }
    );
  };

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
      customMapStyle={qlockitMapStyle}
      initialRegion={regionFor(center, 1.5)}
      mapPadding={{ top: padding?.top ?? 0, bottom: padding?.bottom ?? 0, left: 0, right: 0 }}
      showsUserLocation={showsUser}
      showsMyLocationButton={false}
      showsCompass
      toolbarEnabled={false}
      moveOnMarkerPress={false}
      pitchEnabled={false}
      onPanDrag={onUserPan}
      onRegionChangeComplete={(r) => {
        setRegion(r);
        onRegionChangeComplete?.(r);
      }}
      onPress={() => onSelect(null)}
    >
      {!showsUser ? <AreaMarker point={{ latitude: center.latitude, longitude: center.longitude }} /> : null}
      {groups.map((g) =>
        g.type === 'cluster' ? (
          <ClusterMarker key={g.key} cluster={g} onPress={zoomInto} />
        ) : (
          <PinMarker
            key={g.key}
            restaurant={g.item}
            selected={g.item.restaurant_id === selectedId}
            closed={!isOpenNow(g.item)}
            showLabel={zoomedIn}
            onPress={(r) => onSelect(r.restaurant_id)}
          />
        )
      )}
    </MapView>
  );
});

export default RestaurantMap;
