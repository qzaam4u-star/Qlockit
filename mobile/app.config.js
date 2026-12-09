// Extends app.json. google-services.json (Firebase push for Android) is kept out of
// git, so only point Android at it when the file is present. Builds without it still
// work; they just can't receive push notifications on Android.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const file = config.android?.googleServicesFile;
  if (file && !fs.existsSync(path.resolve(__dirname, file))) {
    const { googleServicesFile, ...android } = config.android;
    return { ...config, android };
  }
  return config;
};
