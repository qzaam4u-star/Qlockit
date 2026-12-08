import { Linking, Platform } from 'react-native';

// Opens turn-by-turn directions to a restaurant in the phone's maps app
// (Google Maps on Android, Apple Maps on iPhone, Google Maps in a browser).
export async function openDirections(r) {
  const dest = `${r.latitude},${r.longitude}`;
  const google = `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`;
  const apple = `http://maps.apple.com/?daddr=${dest}&dirflg=d`;
  const url = Platform.OS === 'ios' ? apple : google;
  try {
    await Linking.openURL(url);
  } catch {
    await Linking.openURL(google);
  }
}

// Along my route: opens Google Maps with the restaurant as a stop on the way to TO.
// A FROM of "Current location" is left out so Google Maps starts from the phone's GPS.
export async function openNavigationVia(from, stop, to, mode = 'bike') {
  const p = (x) => `${x.latitude},${x.longitude}`;
  const travel = mode === 'walk' ? 'walking' : 'driving';
  const origin = from?.id === 'current' ? '' : `&origin=${p(from)}`;
  const url = `https://www.google.com/maps/dir/?api=1${origin}&destination=${p(to)}&waypoints=${p(stop)}&travelmode=${travel}`;
  await Linking.openURL(url);
}
