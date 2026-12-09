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
