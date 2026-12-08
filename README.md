# TRACEGRID — Unified Community Recovery Intelligence Network

**One shared AI-powered recovery platform for Personal Belongings, Vehicles, and Pets — built with Google Gemini, Firebase, and Google Maps Platform.**

TRACEGRID unifies multimodal report intake (actual photographs, AI-generated reference images, and rough sketches), explainable attribute matching, geo-targeted urgent community alerts, and owner-controlled private ownership verification inside a single coherent architecture.

---

## 1. Product Name & Tagline

**TRACEGRID** — _Find faster together. Verify ownership safely._

## 2. Problem Statement

Lost items, stolen or missing vehicles, and missing pets are typically fragmented across disconnected groups, unsearchable social feeds, and generic classifieds. Reporters struggle to match vague descriptions or rough sketches against found reports, community members lack structured sighting workflows, and finders have no trustworthy way to verify ownership without exposing sensitive personal details.

## 3. Problem Analysis

Effective recovery requires solving four interconnected problems simultaneously:

1. **Multimodal Intake Friction:** People often only have a rough sketch, an old photo, or an AI-generated reference image of what was lost.
2. **Alert Fatigue vs. Urgency:** Broadcasting every lost wallet to thousands of users causes alert fatigue, whereas a stolen motorcycle or missing pet requires immediate, geographically targeted community eyes.
3. **Opaque Matching:** Unexplained similarity scores mislead users; people need to see _why_ two reports match and _where_ attributes conflict.
4. **Trust & Privacy:** Publishing full license plates, exact home addresses, or hidden item contents compromises safety and enables fraudulent claims.

## 4. Solution Overview

TRACEGRID solves all four problems in **one unified platform**:

- **Shared Ingestion & Intelligence Engine:** One dynamic wizard (`ReportWizardPage`) adapts form fields, validation rules, and notification policies by category.
- **Two Equal Discovery Modes:** Option 1 (**AI Search** with Gemini multimodal extraction) and Option 2 (**Manual Explore** with unified cards, dynamic filters, and cursor pagination).
- **Targeted Community Alerts:** Automatic geo-fenced sighting alerts for missing/stolen vehicles and missing pets, with deduplication, daily rate limiting, expiry, and FCM push support.
- **Owner-Defined Private Verification:** Secret Q&A stored in a locked Firestore subcollection so claimants prove ownership without ever seeing expected answers.

## 5. Three Recovery Categories

| Category                | Valid Report Types             | Notification Strategy                     | Key Extracted Attributes                                                      |
| ----------------------- | ------------------------------ | ----------------------------------------- | ----------------------------------------------------------------------------- |
| **Personal Belongings** | `lost`, `found`                | Private AI matching (no mass alerts)      | `objectType`, `colour`, `brand`, `shape`, `distinctiveFeatures`               |
| **Vehicles**            | `missing`, `stolen`, `sighted` | Targeted geo-alerts (`stolen` = Critical) | `vehicleType`, `make`, `model`, `colour`, `visibleIdentifyingCharacteristics` |
| **Pets**                | `missing`, `sighted`           | Targeted geo-alerts (`high` priority)     | `species`, `breedIfIdentifiable`, `colour`, `size`, `distinctiveMarkings`     |

## 6. Shared Platform Architecture

All three categories share:

- **Frontend UI & Design System:** Unified `Layout`, `ReportCard`, `ImageUploader`, `MapLocationPicker`, `ReportsMapView`, `MatchExplanationCard`, `SightingModal`, and `ClaimModal`.
- **Shared Domain Core (`shared/`):** Single source of truth (`types.ts`, `categories.config.ts`, `reportValidation.schema.ts`, `matching.service.ts`, `tagSanitizer.ts`, `geo.utils.ts`) imported by both Vite frontend and Firebase Cloud Functions.
- **Backend Orchestration (`functions/`):** Express API + recovery orchestrator handling Gemini calls, caching, matching, targeted alerting, and verification audit trails.

## 7. Core Differentiators

1. **Multimodal Search (Photo, AI Reference, Rough Sketch):** Explicit `imageReferenceType` selector + built-in canvas sketch pad; never asserts authenticity from appearance.
2. **Community-Powered Urgent Alerts:** Geo-fenced, category-subscribed alerts with safe public summaries and direct "Submit a sighting" CTAs.
3. **Owner-Defined Verification:** Private questions stored outside public report documents, supported by an auditable approve/reject/escalate review workflow.
4. **Explainable Matching:** Displays positive evidence signals, proximity, chronology, contradictions, and explicit confidence limitations.
5. **Unified Recovery Network:** Zero duplicated apps or category-specific silos.

## 8. Feature Descriptions

- **Dashboard (`/dashboard`):** Live counts of active reports, potential matches, recent sightings, urgent alerts, pending claims, and recovered items.
- **Explore (`/explore`):** Unified manual feed with keyword, category, report type, tag, area, attribute, date, status, sorting, and cursor pagination.
- **AI Search (`/ai-search`):** Upload a photo/AI reference or draw a rough sketch + natural language query to rank compatible reports with evidence cards.
- **Report Wizard (`/report`):** Category-first dynamic wizard with Gemini attribute/tag extraction, tag sanitization, Maps picker, and private verification Q&A.
- **Report Detail (`/reports/:id`):** Public attributes, reference-type badges, Google Map pins, sightings timeline, potential matches, and contextual **Submit a Sighting** / **I Found / Claim This Item** modals.
- **Map (`/map`):** Unified Google Maps view of reports and sightings with category, area, and time-window filters.
- **Notifications (`/notifications`):** In-app Notification Centre + subscription preferences (geo-radius, categories, max daily alerts, FCM push opt-in).
- **My Reports (`/my-reports`):** Manage report lifecycle (`recovered`, `closed`), review incoming claims with AI consistency advisory notes, and track submitted claims.

## 9. Google Technology Integrations

See [GOOGLE_INTEGRATIONS.md](GOOGLE_INTEGRATIONS.md) for detailed architecture, source files, failure modes, and verification steps covering:

- **Google Gemini API** (`@google/genai`)
- **Firebase Authentication**
- **Cloud Firestore**
- **Firebase Storage**
- **Google Maps Platform** (`@vis.gl/react-google-maps`)
- **Firebase Cloud Messaging (FCM)**

## 10. AI and Agent Architecture

TRACEGRID uses a deterministic-plus-LLM hybrid orchestration pipeline (`functions/src/services/recoveryOrchestrator.service.ts`):

- **LLM Boundary (`gemini.service.ts`):** Handles _unstructured_ multimodal interpretation (photos, sketches, descriptions -> structured JSON validated by Zod) and optional non-binding claim answer consistency notes.
- **Deterministic Logic (`matching.service.ts`, `alert.service.ts`, `geo.utils.ts`):** Handles all math, Haversine distances, temporal ordering, contradiction penalties, alert rate limiting, and deduplication without wasting LLM calls.
- **Caching (`imageAnalysis.service.ts`):** Hashes image + category + reference type with SHA-256 into `imageAnalysisCache` so repeated analyses incur zero redundant Gemini calls.

## 11. Matching Algorithm

`shared/matching.service.ts` evaluates compatible pairs (`lost <-> found`, `missing/stolen <-> sighted`):

- **Attribute Similarity:** Category-weighted comparison across `CATEGORY_DEFINITIONS[category].attributeFields`.
- **Contradiction Penalties:** Explicit negative weights for conflicting `species`, `vehicleType`, `objectType`, `make`, `brand`, or `colour`, plus negative chronology (sighting before reported loss).
- **Tag & Text Overlap:** Jaccard/token overlap on sanitized tags and description keywords.
- **Spatial & Temporal Signals:** Haversine proximity bands (`<= 2 km`, `<= 10 km`, `<= 30 km`, `> 100 km`) and timestamp delta scoring.
- **Explainability:** Emits typed `evidenceSignals` (`matched`, `contradiction`, `proximity`, `temporal`, `limitation`) and states explicitly that similarity is not verified ownership.

## 12. Database Schema (Cloud Firestore)

- `users/{uid}`: User profile, role (`member` | `moderator` | `admin`), `alertPreferences` (categories, watch lat/lng, `radiusKm`, `pushEnabled`, `fcmToken`, `maxAlertsPerDay`).
- `reports/{reportId}`: Public report metadata (`category`, `reportType`, `urgency`, `title`, `description`, sanitized `tags`, `attributes`, `images`, approximate `location`, `incidentAt`, `status`, counts).
- `reports/{reportId}/privateVerification/ownerQuestions`: Locked subcollection storing owner verification questions + `expectedAnswer` (readable only by owner/admin/server).
- `sightings/{sightingId}`: Community sightings linked to `reportId` with Gemini attributes and `matchScore`.
- `matches/{pairKey}`: Ranked candidate match records with `evidenceSignals` and `explanation`.
- `claims/{claimId}`: Claimant verification answers, supporting evidence, `aiConsistencyNote`, and review status.
- `notifications/{notificationId}`: User-private in-app notifications.
- `communityAlerts/{reportId}`: Safe public alert summaries with `expiresAt` and `status`.
- `alertDeliveries/{reportId}_{uid}` & `alertRateLimits/{uid}_{YYYY-MM-DD}`: Deduplication and daily rate-limit state.
- `auditLogs/{logId}`: Immutable server-written audit trail for verification, claims, alerts, and status changes.
- `imageAnalysisCache/{sha256}`: Cached Gemini structured output.

## 13. Security Measures

- **Server-Side API Boundary:** `GEMINI_API_KEY` and `FIREBASE_SERVICE_ACCOUNT_JSON` stay strictly server-side and are excluded from Vite's explicit client `envPrefix`.
- **Rate Limiting & Defensive Headers:** Express middleware enforces sliding-window rate limits (`429` + `Retry-After`), an image MIME allowlist (`jpeg`, `png`, `webp`, `gif`), and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`) across Express, `vercel.json`, and `firebase.json`.
- **Firestore & Storage Rules:** `firestore.rules` locks `privateVerification` to owner/admin, blocks client writes to `auditLogs` and `imageAnalysisCache`, and validates category/reportType combinations. `storage.rules` enforces UID-scoped paths, `image/*` MIME types, and an 8 MB limit.
- **Privacy Redaction:** `shared/tagSanitizer.ts` strips phone numbers, emails, ID keywords, and license-plate patterns from public tags; `shared/geo.utils.ts` rounds public coordinates to ~275m precision.
- **Verification Isolation:** `GET /api/reports/:id/verification-questions` returns only `{ id, prompt, hint }`—never `expectedAnswer`.

## 14. Testing Methodology

Automated tests run via **Vitest** and **React Testing Library** (`npm test`):

| Test Suite                            | Coverage Area                                                                                                                                             | Observed Result |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `tests/reportValidation.test.ts`      | Report schema validation, invalid category/type rejection, Gemini JSON schema validation, private tag sanitization, status transitions, alert eligibility | 9/9 passed      |
| `tests/matchingEngine.test.ts`        | Category-aware matching, incompatible pair rejection, contradiction penalties (species/chronology), AI Search ranking                                     | 5/5 passed      |
| `tests/alertTargeting.test.ts`        | Geo-radius targeting, category subscriptions, duplicate-alert prevention, daily rate limiting                                                             | 3/3 passed      |
| `tests/imageAnalysisCache.test.ts`    | Deterministic SHA-256 cache keys & Firestore cache hit path                                                                                               | 2/2 passed      |
| `tests/ownershipVerification.test.ts` | Stripping `expectedAnswer`, self-claim prevention, reviewer authorization, alert closure & audit log creation                                             | 3/3 passed      |
| `tests/apiRoutes.test.ts`             | Express API `/api/health`, security headers, 401 auth gate, MIME allowlist, validation errors, `verification-questions` stripping, 429 rate limiting        | 6/6 passed      |
| `tests/orchestrator.test.ts`          | `orchestrateNewReport` private match vs community alerts, `orchestrateSightingSubmission` resilience & scoring, `dispatchNotification` stale token cleanup| 4/4 passed      |
| `tests/exploreFiltering.test.tsx`     | Unified feed search & filtering UI behavior                                                                                                               | 1/1 passed      |
| `tests/uiComponents.test.tsx`         | `ReportCard`, `MatchExplanationCard`, dynamic `ReportWizardPage` category switching, `HeroRecoverySimulator`, `firestore.rules` assertions                | 5/5 passed      |
| `tests/modalsAndPages.test.tsx`       | `SightingModal` & `ClaimModal` Escape-key accessibility & verification prompts, `NotificationsPage` alert prefs, `MyReportsPage` claim review & status      | 4/4 passed      |

> Note: External Firebase/Gemini network calls are isolated behind mocks in unit tests; live behavior requires configured `.env` and `functions/.env` credentials.

## 15. Application Screens & End-to-End Scenarios

- **Landing (`/`) & Dashboard (`/dashboard`)**: Immediate CTAs to report or find something, plus summary metrics and active urgent alerts.
- **Scenario 1 — Lost Belonging:** Report a lost backpack with a photo or rough sketch in `/report` (or find via `/ai-search`), match against a found report, answer owner-defined private verification questions in `/reports/:id`, and approve recovery in `/my-reports`.
- **Scenario 2 — Stolen Vehicle:** Report a stolen motorcycle in `/report` -> marked `critical`, dispatches targeted alert to opted-in nearby members -> another member opens alert, submits a sighting with image/location/time -> Gemini + matching engine evaluate and notify the owner.
- **Scenario 3 — Missing Pet:** Report a missing dog -> nearby opted-in users receive a safe sighting request -> community member submits a photo sighting -> Gemini extracts coat/species/markings and notifies the owner.

## 16. Architecture Diagram

```mermaid
flowchart LR
  U[React + TypeScript + Vite UI] -->|Firebase Auth Token| API[Cloud Functions Express API]
  U -->|Indexed Queries + Pagination| FS[(Cloud Firestore)]
  U -->|Validated Image Uploads| ST[(Firebase Storage)]
  U -->|Location Picker & Pins| GM[Google Maps Platform]
  U -->|Web Push Opt-In| FCM[Firebase Cloud Messaging]

  API -->|Multimodal JSON Extraction| GEM[Google Gemini API]
  API -->|SHA-256 Cache| FS
  API -->|Shared Matching Engine| M[shared/matching.service.ts]
  API -->|Targeted Geo-Alerts| FCM
  API -->|Private Q&A + Audit Logs| FS
```

### Recovery Decision Pipeline

```mermaid
flowchart LR
  Intake[Multimodal Intake] --> Extract[Gemini JSON + Zod + Tag Sanitizer]
  Extract --> Match[Deterministic Attribute & Geo Matching]
  Match -->|Belongings Lost/Found| Private[Private Match Notification]
  Match -->|Missing/Stolen Vehicle or Missing Pet| Alert[Targeted Geo-Fenced Community Alert]
  Private --> Verify[Private Verification Q&A & Claim Review]
  Alert --> Sighting[Scored Community Sighting] --> Verify
  Verify --> Audit[Audit Trail & Safe Recovery Closure]
```

### Repository Structure

| Folder / File | Purpose |
| --- | --- |
| `src/` | React + TypeScript + Vite frontend (`pages/`, `components/`, `services/`, `context/`) |
| `shared/` | Single source of truth shared by UI and backend (`types.ts`, `categories.config.ts`, `matching.service.ts`, `reportValidation.schema.ts`, `tagSanitizer.ts`, `geo.utils.ts`) |
| `functions/src/` | Express API (`app.ts`, `routes/`, `middleware/`) and recovery/alert/Gemini services |
| `api/[...path].ts` | Vercel serverless adapter re-exporting `functions/src/app.ts` |
| `tests/` | Vitest + React Testing Library automated test suites |
| `public/` | Static assets and `firebase-messaging-sw.js` push worker |
| `SECURITY.md` / `ACCESSIBILITY.md` / `TEST_RESULTS.md` | Security boundary docs, accessibility notes, and captured test results |

## 17. Deployment Instructions

1. Install dependencies:
   ```bash
   npm install
   npm --prefix functions install
   ```
2. Build & test locally:
   ```bash
   npm run typecheck
   npm test
   npm run build
   npm run functions:build
   ```
3. **Option A — Unified Vercel Full-Stack Deployment (Free Spark Firebase + Serverless `/api`, No Cloud Billing Needed):**
   - Import the GitHub repository on [Vercel](https://vercel.com/new) (uses [`vercel.json`](vercel.json) and [`api/[...path].ts`](api/%5B...path%5D.ts) to serve both the Vite SPA and `/api/*` from one URL).
   - Add all frontend variables from `.env.example` (`FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID`, `FIREBASE_VAPID_KEY`, `GOOGLE_MAPS_API_KEY`, `API_BASE_URL=/api`, `USE_INLINE_IMAGES=true`) plus server secrets (`GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `FIREBASE_SERVICE_ACCOUNT_JSON`) in Vercel Project Environment Variables.
   - Deploy Firestore rules/indexes via `npx firebase-tools deploy --only firestore` and add your `*.vercel.app` domain to **Firebase Console -> Authentication -> Settings -> Authorized domains**.
4. **Option B — Firebase Hosting + Cloud Functions (Blaze Plan):**
   - Copy `firebase.blaze.json` over `firebase.json` and run `npx firebase-tools deploy`.

## 18. Environment Configuration

See [`.env.example`](.env.example) for all required variables:

- Frontend (`.env`): `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID`, `FIREBASE_VAPID_KEY`, `GOOGLE_MAPS_API_KEY`, `API_BASE_URL`
- Server (`functions/.env` or Vercel Env Vars): `GEMINI_API_KEY`, `GEMINI_MODEL`, `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `ALLOWED_ORIGIN`

## 19. Live Demo Link

Live deployment: **[https://tracegrid-mu.vercel.app](https://tracegrid-mu.vercel.app)** (unified Vercel SPA + `/api/*` serverless backend connected to Firebase Auth, Cloud Firestore, FCM, Google Maps Platform, and Google Gemini API).

See also: [SECURITY.md](SECURITY.md) | [ACCESSIBILITY.md](ACCESSIBILITY.md) | [TEST_RESULTS.md](TEST_RESULTS.md) | [GOOGLE_INTEGRATIONS.md](GOOGLE_INTEGRATIONS.md)

## 20. Limitations & Future Improvements

- **Visual Embedding Search:** Currently matches structured Gemini-extracted attributes + sanitized tags + spatial/temporal signals; adding multimodal vector embeddings could further improve visual similarity when text attributes are sparse.
- **Moderator Escalation Queue UI:** Escalated claims are recorded in `claims` and `auditLogs`; a dedicated moderator triage console can be added on top of the existing `role === 'moderator' | 'admin'` rules.
- **Live Push & External API Verification:** End-to-end live verification requires active Firebase project credentials, Maps API billing/key, and a Gemini API key in `.env` / `functions/.env`.
