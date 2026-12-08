# Security Policy & Architecture — TRACEGRID

TRACEGRID separates public recovery discovery from private ownership verification, personal contact details, and server-side AI/notification privileges.

---

## 1. Threat Model & Trust Boundaries

| Asset / Surface | Threat | Mitigation Implemented | Source |
| --- | --- | --- | --- |
| **Private Verification Answers (`expectedAnswer`)** | Claimant reads owner answers from Firestore or API | Stored under `/reports/{id}/privateVerification/ownerQuestions` (owner/admin only in `firestore.rules`); `GET /api/reports/:id/verification-questions` returns `{ id, prompt, hint }` only | [firestore.rules](firestore.rules), [ownershipVerification.service.ts](functions/src/services/ownershipVerification.service.ts) |
| **Claim Fraud / Self-Approval** | Claimant spoofs `reportOwnerId` or self-approves a claim | Backend blocks self-claims (`report.reporterId === claimantId`); Firestore `claims` rule verifies `reportOwnerId` against parent report's `reporterId`, forbids `claimantId == reportOwnerId`, requires `status == 'pending'` on create, and restricts updates via `.affectedKeys().hasOnly(['status', 'reviewNotes', 'updatedAt'])` | [firestore.rules](firestore.rules), [ownershipVerification.service.ts](functions/src/services/ownershipVerification.service.ts) |
| **Public PII / Full License Plates** | Accidental exposure of phones, emails, IDs, or exact home addresses | `tagSanitizer.ts` strips phone numbers, emails, IDs, and license plates; `geo.utils.ts` rounds public coordinates (`approximateCoordinates`); `firestore.rules` rejects `phone`, `email`, and `licensePlate` keys on report/sighting creation | [tagSanitizer.ts](shared/tagSanitizer.ts), [geo.utils.ts](shared/geo.utils.ts), [firestore.rules](firestore.rules) |
| **API Abuse / Gemini Quota Exhaustion** | Unauthenticated calls or rapid-fire AI/write spam | `requireAuth` checks Firebase ID tokens (`verifyIdToken`); `createRateLimiter` enforces sliding-window per-UID/IP limits (`20/min` AI, `15/min` writes) returning HTTP `429` + `Retry-After` | [auth.middleware.ts](functions/src/middleware/auth.middleware.ts), [rateLimit.middleware.ts](functions/src/middleware/rateLimit.middleware.ts) |
| **Malicious File Uploads** | Executable/SVG uploads or oversized files | `storage.service.ts`, `storage.rules`, and `isAllowedImageMimeType` allow only `image/jpeg`, `image/png`, `image/webp`, `image/gif` up to `8 MB`; Storage writes are UID-scoped (`/{folder}/{userId}/...`) and claim reads are restricted to uploader UID | [storage.rules](storage.rules), [auth.middleware.ts](functions/src/middleware/auth.middleware.ts) |
| **Server-Managed Counters & Logs** | Client alters `sightingsCount`, `matchesCount`, or `auditLogs` | `firestore.rules` forbids client writes to `auditLogs`, `matches`, `communityAlerts`, and `imageAnalysisCache`, and locks report/sighting update keys via `affectedKeys().hasOnly(...)` | [firestore.rules](firestore.rules) |
| **Browser Security Headers** | MIME sniffing, clickjacking, referrer leakage | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` sent on Express API, Vercel, and Firebase Hosting responses | [rateLimit.middleware.ts](functions/src/middleware/rateLimit.middleware.ts), [vercel.json](vercel.json), [firebase.json](firebase.json) |

---

## 2. Public & Protected API Routes

All routes are served under `/api/*` via [app.ts](functions/src/app.ts) and [api/[...path].ts](api/%5B...path%5D.ts):

| Method & Path | Authentication | Authorization / Validation | Rate Limit |
| --- | --- | --- | --- |
| `GET /api/health` | Public | Returns Firebase Admin + Gemini config status (no secrets) | — |
| `GET /api/reports/:id/verification-questions` | Public | Strips `expectedAnswer`; returns `{ id, prompt, hint }` only | — |
| `POST /api/ai-search` | Public | Zod body check (`aiSearchBodySchema`) + `isAllowedImageMimeType` | `20 req / 60s` (`ai`) |
| `POST /api/analyze-image` | Bearer Firebase ID Token (`requireAuth`) | Zod (`analyzeBodySchema`) + `isAllowedImageMimeType` | `20 req / 60s` (`ai`) |
| `POST /api/reports` | Bearer Firebase ID Token (`requireAuth`) | `createReportSchema` + tag sanitization + `approximateCoordinates` | `15 req / 60s` (`write`) |
| `PATCH /api/reports/:id/status` | Bearer Firebase ID Token (`requireAuth`) | Owner or admin only (`report.reporterId === uid || isAdmin`) + `canTransitionStatus` | — |
| `POST /api/reports/:id/sightings` | Bearer Firebase ID Token (`requireAuth`) | `createSightingSchema` + `isAllowedImageMimeType` + parent report check | `15 req / 60s` (`write`) |
| `POST /api/reports/:id/claims` | Bearer Firebase ID Token (`requireAuth`) | `createClaimSchema` + blocks self-claims (`reporterId === claimantId`) | `15 req / 60s` (`write`) |
| `POST /api/claims/:id/review` | Bearer Firebase ID Token (`requireAuth`) | Verified report owner or admin only (`claim.reportOwnerId === uid || isAdmin`) | — |

---

## 3. Secrets & Environment Boundary Policy

- **Client-safe variables only:** [vite.config.ts](vite.config.ts) restricts `envPrefix` explicitly to public Firebase client config, `GOOGLE_MAPS_API_KEY`, `API_BASE_URL`, `USE_EMULATORS`, `USE_INLINE_IMAGES`, and `VITE_`.
- **Server-only secrets:** `GEMINI_API_KEY` and `FIREBASE_SERVICE_ACCOUNT_JSON` never carry a client-exposed prefix and are never bundled into frontend assets.
- **Role Custom Claims:** Elevated `moderator` and `admin` privileges in `firestore.rules` (`isModerator()`, `isAdmin()`) check `request.auth.token.role`; client profile updates in `/users/{userId}` cannot escalate `role`.
- **CORS:** Production deployments set `ALLOWED_ORIGIN` to the deployed frontend origin(s) in server environment variables.
