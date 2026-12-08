# Google Services Integrations — TRACEGRID

TRACEGRID is built on a unified Google Cloud and Firebase architecture. Each integration below is implemented directly in source code with explicit server-side boundaries, graceful degradation, and verification steps.

---

## 1. Google Gemini API (`@google/genai`)

1. **Google service:** Google Gemini API (`gemini-3.5-flash-lite` default, configurable via `GEMINI_MODEL`).
2. **Why it is used:** Multimodal understanding of actual photographs, AI-generated reference images, and rough user sketches; structured JSON attribute extraction; tag suggestion; verification-question suggestion; and advisory consistency comparison during claim reviews.
3. **Which features depend on it:**
   - Intelligent Report Creation Wizard (`Analyse with Gemini` button)
   - AI Search (`Find with AI` multimodal probe)
   - Community Sighting AI evaluation
   - Ownership verification advisory summary
4. **How the integration works:**
   - Frontend converts uploaded/sketched images to compressed base64 (`src/services/storage.service.ts`) and calls the authenticated Cloud Functions endpoint (`POST /api/analyze-image` or `POST /api/ai-search`).
   - Server-side `functions/src/services/gemini.service.ts` attaches the image `inlineData` and a category-aware prompt with `responseMimeType: 'application/json'` and `responseSchema`, then validates the JSON via Zod (`imageAnalysisResponseSchema`).
   - `functions/src/services/imageAnalysis.service.ts` caches responses in Firestore (`imageAnalysisCache/{sha256}`) to eliminate duplicate API calls and strips private identifiers via `shared/tagSanitizer.ts`.
   - `GEMINI_API_KEY` stays strictly on the server (`functions/.env`).
5. **Relevant source files:**
   - `functions/src/services/gemini.service.ts`
   - `functions/src/services/imageAnalysis.service.ts`
   - `shared/reportValidation.schema.ts`
   - `src/pages/ReportWizardPage.tsx`
   - `src/pages/AiSearchPage.tsx`
6. **What happens when the service fails:**
   - Missing `GEMINI_API_KEY` or upstream API failure raises `GeminiUnavailableError` (HTTP 503/502).
   - The UI shows an honest error toast while allowing users to fill attributes and tags manually. Sighting submissions still succeed using deterministic attribute/location/time matching (`orchestrateSightingSubmission` catches Gemini failure gracefully).
7. **How the integration can be verified:**
   - `GET /api/health` returns `{ ok: true, geminiConfigured: true }` when `GEMINI_API_KEY` is configured.
   - Run `npm test` (`tests/reportValidation.test.ts` and `tests/imageAnalysisCache.test.ts`) to verify schema validation and SHA-256 cache behaviour.
   - Upload a photo or draw a sketch in `/report` or `/ai-search` and click **Analyse with Gemini**.

---

## 2. Firebase Authentication

1. **Google service:** Firebase Authentication (Email/Password and Google OAuth Sign-In).
2. **Why it is used:** Verifies user identity for report creation, sightings, claims, notification preferences, and ownership review.
3. **Which features depend on it:**
   - Report Creation Wizard (`/report`)
   - Sighting & Claim modals (`/reports/:id`)
   - My Reports & Claim Verification Review (`/my-reports`)
   - Notification Centre & Alert Subscriptions (`/notifications`)
   - Server-side Bearer token verification in Cloud Functions (`requireAuth` middleware)
4. **How the integration works:**
   - `src/context/AuthContext.tsx` subscribes to `onAuthStateChanged` and initializes `users/{uid}` profiles in Firestore.
   - `src/services/api.service.ts` attaches `Authorization: Bearer <idToken>` to authenticated API calls; `functions/src/middleware/auth.middleware.ts` verifies tokens via `firebase-admin/auth`.
5. **Relevant source files:**
   - `src/config/firebase.ts`
   - `src/context/AuthContext.tsx`
   - `src/pages/AuthPage.tsx`
   - `functions/src/middleware/auth.middleware.ts`
   - `functions/src/app.ts`
6. **What happens when the service fails:**
   - Public browsing (`/explore`, `/map`, `/reports/:id`, `/ai-search`) remains accessible.
   - Protected write actions prompt the user to sign in or show a configuration banner if `FIREBASE_*` client keys are missing.
7. **How the integration can be verified:**
   - Sign in on `/auth`, inspect `Authorization` header on `POST /api/reports`, and verify unauthenticated `POST /api/reports` returns HTTP `401`.

---

## 3. Cloud Firestore

1. **Google service:** Cloud Firestore.
2. **Why it is used:** Persistent NoSQL database for unified reports, sightings, matches, claims, notifications, community alerts, user alert preferences, image analysis cache, and immutable audit logs.
3. **Which features depend on it:**
   - Unified Explore pagination (`fetchReportsPage`)
   - Dashboard aggregations (`DashboardPage.tsx`)
   - Report detail timeline & match results (`ReportDetailPage.tsx`)
   - Private ownership verification subcollection (`reports/{id}/privateVerification/ownerQuestions`)
   - Immutable audit trail (`auditLogs`)
4. **How the integration works:**
   - Composite indexes in `firestore.indexes.json` power bounded queries (`limit`, `startAfter` cursor pagination) without full-database scans.
   - `firestore.rules` enforces ownership, valid category/reportType combinations, and blocks client reads of `privateVerification` by non-owners and client writes to `auditLogs` and `imageAnalysisCache`.
5. **Relevant source files:**
   - `firestore.rules`
   - `firestore.indexes.json`
   - `src/services/firestore.service.ts`
   - `functions/src/services/ownershipVerification.service.ts`
6. **What happens when the service fails:**
   - Read queries catch errors and render clear empty/error states instead of crashing; write failures surface actionable toast errors.
7. **How the integration can be verified:**
   - Run `npm test` (`tests/ownershipVerification.test.ts` and `tests/uiComponents.test.tsx`) to verify rules and private-answer stripping.

---

## 4. Firebase Storage

1. **Google service:** Firebase Storage.
2. **Why it is used:** Securely stores uploaded photographs, AI-generated reference images, rough sketches, sighting evidence, and claim evidence.
3. **Which features depend on it:**
   - Report creation image attachments
   - Sighting photo uploads
   - Claim supporting evidence uploads
4. **How the integration works:**
   - `src/services/storage.service.ts` enforces client-side MIME type (`jpeg`, `png`, `webp`, `gif`) and size (`<= 8 MB`) validation, resizes images for Gemini efficiency, and uploads to `reports/{uid}/...`, `sightings/{uid}/...`, or `claims/{uid}/...`.
   - `storage.rules` enforces UID-scoped writes, image MIME matching, and 8 MB limit on the server side.
5. **Relevant source files:**
   - `storage.rules`
   - `src/services/storage.service.ts`
   - `src/components/ImageUploader.tsx`
6. **What happens when the service fails:**
   - Upload errors trigger a user-facing toast; text-only reports and sightings remain valid.
7. **How the integration can be verified:**
   - Upload an image in `/report` and confirm the returned Firebase Storage download URL renders in `ReportCard` and `ReportDetailPage`.

---

## 5. Google Maps Platform (`@vis.gl/react-google-maps`)

1. **Google service:** Google Maps JavaScript API via `@vis.gl/react-google-maps`.
2. **Why it is used:** Interactive location picking for reports/sightings/alert preferences, and unified geographic visualization of report and sighting pins.
3. **Which features depend on it:**
   - Location picker in `/report`, `/notifications`, `SightingModal`, and `ClaimModal`
   - Unified Recovery Map (`/map`)
   - Mini map on `/reports/:id`
4. **How the integration works:**
   - `src/components/GoogleMapsWidgets.tsx` renders `APIProvider`, `GoogleMap`, `Marker`, and `InfoWindow`.
   - `shared/geo.utils.ts` applies `approximateCoordinates()` (~275m grid rounding) on the server before persisting public coordinates so exact private street addresses are protected.
5. **Relevant source files:**
   - `src/components/GoogleMapsWidgets.tsx`
   - `src/pages/MapPage.tsx`
   - `shared/geo.utils.ts`
6. **What happens when the service fails:**
   - If `GOOGLE_MAPS_API_KEY` is unconfigured or fails to load, `MapLocationPicker` gracefully falls back to GPS + manual coordinate/area entry and `ReportsMapView` displays clickable report location cards.
7. **How the integration can be verified & key restrictions:**
   - Restrict `GOOGLE_MAPS_API_KEY` in Google Cloud Console by **HTTP referrers** (`http://localhost:5173/*`, `https://tracegrid-mu.vercel.app/*`) and limit **API restrictions** to `Maps JavaScript API`.
   - Configure `GOOGLE_MAPS_API_KEY` in `.env` (or Vercel Environment Variables), visit `/map`, click markers to inspect InfoWindows, and click on the map in `/report` to place coordinates.

---

## 6. Firebase Cloud Messaging (FCM)

1. **Google service:** Firebase Cloud Messaging (Web Push + Admin Messaging).
2. **Why it is used:** Delivers real-time targeted alerts for missing/stolen vehicles and missing pets, plus private match/claim notifications.
3. **Which features depend on it:**
   - Targeted Community Alert System (`functions/src/services/alert.service.ts`)
   - Private match, sighting, and claim notifications (`functions/src/services/notification.service.ts`)
   - Browser push opt-in & foreground listener (`src/services/messaging.service.ts`, `public/firebase-messaging-sw.js`)
4. **How the integration works:**
   - Users opt into browser push on `/notifications`, which registers `/firebase-messaging-sw.js` and saves the FCM registration token to `users/{uid}.alertPreferences.fcmToken`.
   - Backend `dispatchNotification()` writes an in-app record to `notifications` and sends an FCM push via `admin.messaging().send(...)` when `pushEnabled` and `fcmToken` are set. Stale tokens (`messaging/registration-token-not-registered`) are automatically cleared.
5. **Relevant source files:**
   - `public/firebase-messaging-sw.js`
   - `src/services/messaging.service.ts`
   - `functions/src/services/notification.service.ts`
   - `functions/src/services/alert.service.ts`
   - `src/pages/NotificationsPage.tsx`
6. **What happens when the service fails:**
   - If browser notification permission is denied, VAPID key is missing, or the browser does not support Web Push, the in-app Notification Centre (`/notifications`) continues working reliably without error.
7. **How the integration can be verified:**
   - Run `npm test` (`tests/alertTargeting.test.ts`) to verify geo-radius filtering, category subscriptions, deduplication, and daily rate limits.
   - Enable browser push on `/notifications` with a valid `FIREBASE_VAPID_KEY` and publish a stolen vehicle report within range from another account.
