const fs = require('node:fs');
const path = require('node:path');

module.exports = ({ config }) => {
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  const services = process.env.PRAKTI_GOOGLE_SERVICES_FILE;
  if (services) {
    const nativeProject = JSON.parse(fs.readFileSync(path.resolve(__dirname, services), 'utf8')).project_info?.project_id;
    if (!nativeProject || nativeProject === 'prakti-f938a' || nativeProject !== process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID) {
      throw new Error('google-services pribadi harus cocok dengan Firebase project ID aplikasi; project tim ditolak.');
    }
  }
  return {
    ...config,
    ...(process.env.EXPO_OWNER ? { owner: process.env.EXPO_OWNER } : {}),
    android: { ...config.android, ...(services ? { googleServicesFile: services } : {}) },
    plugins: [...(config.plugins || []), ...(mapsKey ? [['react-native-maps', { androidGoogleMapsApiKey: mapsKey }]] : [])],
    extra: {
      ...config.extra,
      mapsConfigured: !!mapsKey,
      ...(process.env.EAS_PROJECT_ID ? { eas: { projectId: process.env.EAS_PROJECT_ID } } : {}),
    },
  };
};
