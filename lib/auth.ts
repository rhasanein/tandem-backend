import type { FirebaseApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

// Web version. auth.native.ts is used on iOS and Android.
export const createAuth = (app: FirebaseApp) => getAuth(app);
