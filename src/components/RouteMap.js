import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView, { Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { pinLat, pinLon, spreadDuplicates } from '../lib/cluster';
import { isOpenNow } from '../lib/geo';
import { qlockitMapStyle } from '../lib/mapStyle';
import { mapColors } from '../theme';
import { PinMarker, RouteEndMarker } from './map/Pins';

// Along my route map (PRD 4.3): the route (Google blue), alternative routes (grey, tap to
// switch), numbered partner stops in travel order, and the detour through the chosen stop.
// The screen controls the camera through the ref: focus(r), fitRoute().
async function safeCamera(map) {
  try {
    return (await map?.getCamera?.()) ?? null;
  } catch {
    return null;
  }
}

const RouteMap = forwardRef(function RouteMap(
  { from, to, routes, activeRoute, onSelectRoute, restaurants, selectedId, onSelect, viaRoute, padding },
  ref
) {
  const mapRef = useRef(null);
  const active = routes[activeRoute];
  // mapPadding already keeps fitted points clear of the floating header and cards.
  const edge = { top: 40, bottom: 40, left: 40, right: 40 };

  useImperativeHandle(ref, () => ({
    async focus(r) {
      const cam = await safeCamera(mapRef.current);
      mapRef.current?.animateCamera(
        { center: { latitude: pinLat(r), longitude: pinLon(r) }, zoom: Math.max(cam?.zoom ?? 14, 14) },
        { duration: 350 }
      );
    },
    fitRoute() {
      if (active?.coordinates?.length) {
        mapRef.current?.fitToCoordinates(active.coordinates, { edgePadding: edge, animated: true });
      }
    },
  }));

  const pins = useMemo(() => spreadDuplicates(restaurants), [restaurants]);

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
      customMapStyle={qlockitMapStyle}
      initialRegion={{
        latitude: (from.latitude + to.latitude) / 2,
        longitude: (from.longitude + to.longitude) / 2,
        latitudeDelta: Math.abs(from.latitude - to.latitude) * 1.6 + 0.05,
        longitudeDelta: Math.abs(from.longitude - to.longitude) * 1.6 + 0.05,
      }}
      mapPadding={{ top: padding?.top ?? 0, bottom: padding?.bottom ?? 0, left: 0, right: 0 }}
      onMapReady={() => {
        if (active?.coordinates?.length) {
          setTimeout(() => mapRef.current?.fitToCoordinates(active.coordinates, { edgePadding: edge, animated: false }), 50);
        }
      }}
      showsUserLocation={from.id === 'current'}
      showsMyLocationButton={false}
      showsCompass
      toolbarEnabled={false}
      moveOnMarkerPress={false}
      pitchEnabled={false}
      onPress={() => onSelect(null)}
    >
      {/* Alternative routes first so the active one is drawn on top. */}
      {routes.map((r, i) =>
        i === activeRoute ? null : (
          <Polyline
            key={`alt-${i}`}
            coordinates={r.coordinates}
            strokeColor={mapColors.routeAlt}
            strokeWidth={6}
            tappable
            zIndex={1}
            onPress={() => onSelectRoute(i)}
          />
        )
      )}

      {/* Route through the chosen stop, under the main route: only the detour shows, in lime. */}
      {viaRoute?.coordinates?.length ? (
        <Polyline key="via-casing" coordinates={viaRoute.coordinates} strokeColor={mapColors.ink} strokeWidth={9} zIndex={2} />
      ) : null}
      {viaRoute?.coordinates?.length ? (
        <Polyline key="via" coordinates={viaRoute.coordinates} strokeColor={mapColors.lime} strokeWidth={5} zIndex={3} />
      ) : null}

      {active ? (
        <Polyline
          key={`casing-${activeRoute}`}
          coordinates={active.coordinates}
          strokeColor={mapColors.routeCasing}
          strokeWidth={9}
          zIndex={4}
          lineDashPattern={active.approximate ? [12, 10] : undefined}
        />
      ) : null}
      {active ? (
        <Polyline
          key={`route-${activeRoute}`}
          coordinates={active.coordinates}
          strokeColor={mapColors.route}
          strokeWidth={6}
          zIndex={5}
          lineDashPattern={active.approximate ? [12, 10] : undefined}
        />
      ) : null}

      {from.id !== 'current' ? <RouteEndMarker point={from} kind="from" /> : null}
      <RouteEndMarker point={to} kind="to" />

      {pins.map((r) => (
        <PinMarker
          key={r.restaurant_id}
          restaurant={r}
          number={r.stopNumber}
          selected={r.restaurant_id === selectedId}
          closed={!isOpenNow(r)}
          onPress={(x) => onSelect(x.restaurant_id)}
        />
      ))}
    </MapView>
  );
});

export default RouteMap;
