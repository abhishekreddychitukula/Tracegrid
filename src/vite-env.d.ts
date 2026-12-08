/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly GOOGLE_MAPS_API_KEY?: string;
  readonly FIREBASE_API_KEY?: string;
  readonly FIREBASE_AUTH_DOMAIN?: string;
  readonly FIREBASE_PROJECT_ID?: string;
  readonly FIREBASE_STORAGE_BUCKET?: string;
  readonly FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly FIREBASE_APP_ID?: string;
  readonly FIREBASE_VAPID_KEY?: string;
  readonly API_BASE_URL?: string;
  readonly USE_EMULATORS?: string;
  readonly USE_INLINE_IMAGES?: string;
  readonly VITE_GOOGLE_MAPS_API_KEY?: string;
  readonly FIREBASE_API_KEY?: string;
  readonly FIREBASE_AUTH_DOMAIN?: string;
  readonly FIREBASE_PROJECT_ID?: string;
  readonly FIREBASE_STORAGE_BUCKET?: string;
  readonly FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly FIREBASE_APP_ID?: string;
  readonly FIREBASE_VAPID_KEY?: string;
  readonly API_BASE_URL?: string;
  readonly USE_EMULATORS?: string;
  readonly USE_INLINE_IMAGES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
