// Adds the Google Maps key to Android builds. Without it, react-native-maps cannot load
// Google map tiles in a built APK (Expo Go has its own key, so it works there).
//
// The key is read from the build environment, never committed:
//   EAS: add GOOGLE_MAPS_ANDROID_API_KEY as an environment variable (preview + production)
//   Local: GOOGLE_MAPS_ANDROID_API_KEY=... npx expo run:android
// Restrict the key in Google Cloud to "Maps SDK for Android", package in.qlockit.app and the
// SHA-1 of both the upload key and the Play App Signing key.
const fs = require('fs');
const path = require('path');

// Firebase file for Android push (BACKEND_SETUP.md Part 3). It is kept out of git, so on EAS
// upload it as a "file" environment variable named GOOGLE_SERVICES_JSON. Without it the app
// still builds; only push notifications are off.
function googleServicesFile(current) {
  if (process.env.GOOGLE_SERVICES_JSON) return process.env.GOOGLE_SERVICES_JSON;
  if (current && fs.existsSync(path.resolve(__dirname, current))) return current;
  if (process.env.EAS_BUILD_PLATFORM === 'android') {
    console.warn('google-services.json not found: push notifications are off in this Android build.');
  }
  return undefined;
}

module.exports = ({ config }) => {
  const androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  if (!androidGoogleMapsApiKey && process.env.EAS_BUILD_PLATFORM === 'android') {
    console.warn('GOOGLE_MAPS_ANDROID_API_KEY is not set: maps will be blank in this Android build.');
  }
  return {
    ...config,
    android: { ...config.android, googleServicesFile: googleServicesFile(config.android?.googleServicesFile) },
    plugins: [...(config.plugins ?? []), ['react-native-maps', { androidGoogleMapsApiKey }]],
  };
};
