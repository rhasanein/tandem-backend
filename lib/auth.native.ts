import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseApp } from 'firebase/app';
// @ts-expect-error Only exported by Firebase's React Native build, so it's
// missing from the types.
import { getReactNativePersistence, initializeAuth } from 'firebase/auth';

// Phones have no localStorage, so without this people would have to sign in
// again every time they open the app.
export const createAuth = (app: FirebaseApp) =>
  initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
