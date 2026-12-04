import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { Platform } from 'react-native';
import { firebaseSettings } from '../config/firebase';

const settings = firebaseSettings({
  emulators: process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS,
  host: process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
}, Platform.OS);
export const firebaseConfig = settings.config;
export const usingEmulators = settings.emulators;
const alreadyInitialized = getApps().length > 0;
export const app = alreadyInitialized ? getApp() : initializeApp(firebaseConfig);
export const auth = (() => {
  // Keep web reloads independent of IndexedDB polling/locks. Role authorization
  // still comes exclusively from the server profile and Firestore Rules.
  try { return initializeAuth(app, { persistence: Platform.OS === 'web' ? browserLocalPersistence : getReactNativePersistence(AsyncStorage) }); }
  catch { return getAuth(app); }
})();
export const db = getFirestore(app);
if (usingEmulators && !alreadyInitialized) {
  connectAuthEmulator(auth, `http://${settings.host}:19099`, { disableWarnings: true });
  connectFirestoreEmulator(db, settings.host, 18088);
  connectFunctionsEmulator(getFunctions(app), settings.host, 15001);
}
