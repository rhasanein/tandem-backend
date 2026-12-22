import { Platform } from 'react-native';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { createAuth } from './auth';

// With no config, use the local emulators. `demo-` projects can't reach real
// Firebase, so running the app without setting anything up is always safe.
const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
const useEmulators = !apiKey;

const app = initializeApp(
  useEmulators
    ? {
        apiKey: 'demo',
        projectId: 'demo-tandem',
        storageBucket: 'demo-tandem.appspot.com',
      }
    : {
        apiKey,
        authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
        storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
        appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
      }
);

export const auth = createAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app);
export const storage = getStorage(app);

if (useEmulators) {
  // The Android emulator reaches the computer it runs on at 10.0.2.2.
  const host =
    process.env.EXPO_PUBLIC_EMULATOR_HOST ??
    (Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1');
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(functions, host, 5001);
  connectStorageEmulator(storage, host, 9199);
}
