import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";
import {
  getMessaging,
  isSupported as isMessagingSupported,
  type Messaging,
} from "firebase/messaging";
import {
  connectStorageEmulator,
  getStorage,
  type FirebaseStorage,
} from "firebase/storage";

const cleanEnv = (val: string | undefined): string =>
  (val || '').trim().replace(/^["']|["']$/g, '');

const firebaseConfig = {
  apiKey: cleanEnv(
    import.meta.env.FIREBASE_API_KEY || import.meta.env.VITE_FIREBASE_API_KEY,
  ),
  authDomain: cleanEnv(
    import.meta.env.FIREBASE_AUTH_DOMAIN ||
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  ),
  projectId: cleanEnv(
    import.meta.env.FIREBASE_PROJECT_ID ||
      import.meta.env.VITE_FIREBASE_PROJECT_ID,
  ),
  storageBucket: cleanEnv(
    import.meta.env.FIREBASE_STORAGE_BUCKET ||
      import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  ),
  messagingSenderId: cleanEnv(
    import.meta.env.FIREBASE_MESSAGING_SENDER_ID ||
      import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  ),
  appId: cleanEnv(
    import.meta.env.FIREBASE_APP_ID || import.meta.env.VITE_FIREBASE_APP_ID,
  ),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    !firebaseConfig.apiKey.startsWith('your-') &&
    !firebaseConfig.apiKey.includes('\n') &&
    !firebaseConfig.apiKey.includes('='),
);

export const googleMapsApiKey = cleanEnv(
  import.meta.env.GOOGLE_MAPS_API_KEY || import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
);
export const isGoogleMapsConfigured = Boolean(
  googleMapsApiKey && !googleMapsApiKey.startsWith('your-'),
);

export const fcmVapidKey = cleanEnv(
  import.meta.env.FIREBASE_VAPID_KEY || import.meta.env.VITE_FIREBASE_VAPID_KEY,
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);

  if (
    (import.meta.env.USE_EMULATORS || import.meta.env.VITE_USE_EMULATORS) ===
    'true'
  ) {
    try {
      connectAuthEmulator(auth, "http://127.0.0.1:9099", {
        disableWarnings: true,
      });
      connectFirestoreEmulator(db, "127.0.0.1", 8080);
      connectStorageEmulator(storage, "127.0.0.1", 9199);
    } catch {
      // Ignore if already connected during HMR
    }
  }
}

export async function getMessagingSafe(): Promise<Messaging | null> {
  if (!app) return null;
  try {
    const supported = await isMessagingSupported();
    return supported ? getMessaging(app) : null;
  } catch {
    return null;
  }
}

export { app, auth, db, storage };
