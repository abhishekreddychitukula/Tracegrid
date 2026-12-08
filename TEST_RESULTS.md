# Automated Test & Build Results — TRACEGRID

- **Run Date:** `2026-12-08 19:06:43 +05:30`
- **Node.js Version:** `v20.20.0`
- **Test Runner:** Vitest `v2.1.9` + React Testing Library (`jsdom`)
- **Result Summary:** `10 passed (10)` test files, `42 passed (42)` tests, `0` failed.
- **Additional Verified Checks (same run):**
  - `npm run functions:build` (`tsc`) — passed (exit code `0`)
  - `npm run typecheck` (`tsc --noEmit`) — passed (exit code `0`)
  - `npm run build` (`tsc -b && vite build`) — passed (exit code `0`)

---

## Suite Summary

| Suite | Passed | Duration | Scope |
| --- | --- | --- | --- |
| `tests/orchestrator.test.ts` | 4 / 4 | 22ms | Report matching vs community alerts, sighting scoring resilience, stale FCM token cleanup |
| `tests/apiRoutes.test.ts` | 6 / 6 | 245ms | Express `/api/health`, security headers, 401 auth, MIME allowlist, validation errors, `verification-questions` stripping, 429 rate limiting |
| `tests/matchingEngine.test.ts` | 5 / 5 | 13ms | Category-aware attribute similarity, incompatible pairs, contradiction penalties, AI search ranking |
| `tests/alertTargeting.test.ts` | 3 / 3 | 6ms | Geo-fence radius targeting, subscriptions, duplicate-alert prevention, daily rate limits |
| `tests/reportValidation.test.ts` | 9 / 9 | 22ms | Zod schemas, invalid category/type rejection, tag redaction, status transitions, alert triggers |
| `tests/imageAnalysisCache.test.ts` | 2 / 2 | 9ms | Deterministic SHA-256 cache keys & Firestore cache hit path |
| `tests/ownershipVerification.test.ts` | 3 / 3 | 10ms | Prompt-only verification retrieval, self-claim blocking, review authorization, alert closure & audit logs |
| `tests/exploreFiltering.test.tsx` | 1 / 1 | 440ms | Unified Explore search & location filtering UI |
| `tests/modalsAndPages.test.tsx` | 4 / 4 | 692ms | `SightingModal` & `ClaimModal` Escape accessibility, `NotificationsPage` preferences, `MyReportsPage` claim review |
| `tests/uiComponents.test.tsx` | 5 / 5 | 769ms | `ReportCard`, `MatchExplanationCard`, dynamic `ReportWizardPage` switching, `HeroRecoverySimulator`, `firestore.rules` & `storage.rules` checks |

---

## Raw `npm test` Output

```text
> tracegrid@1.0.0 test
> vitest run


 RUN  v2.1.9 C:/Users/Abhishek  Reddy . C/OneDrive/Desktop/hackthons/tracegrid

 ✓ tests/orchestrator.test.ts (4 tests) 22ms
 ✓ tests/apiRoutes.test.ts (6 tests) 245ms
 ✓ tests/matchingEngine.test.ts (5 tests) 13ms
 ✓ tests/alertTargeting.test.ts (3 tests) 6ms
 ✓ tests/reportValidation.test.ts (9 tests) 22ms
 ✓ tests/imageAnalysisCache.test.ts (2 tests) 9ms
 ✓ tests/ownershipVerification.test.ts (3 tests) 10ms
 ✓ tests/exploreFiltering.test.tsx (1 test) 440ms
   ✓ 6. Search and Filtering on Unified Explore Feed > filters across unified reports by search text and location 438ms
 ✓ tests/modalsAndPages.test.tsx (4 tests) 692ms
 ✓ tests/uiComponents.test.tsx (5 tests) 769ms
   ✓ 6 & UI Verification: Unified Report Card, Explainable Match, Dynamic Wizard, and Security Rules > dynamically updates report types and form attributes when switching categories in ReportWizardPage 514ms

 Test Files  10 passed (10)
      Tests  42 passed (42)
   Start at  19:06:43
   Duration  6.11s (transform 1.58s, setup 3.23s, collect 6.66s, tests 2.23s, environment 16.51s, prepare 2.49s)
```

> Note: Firebase/Gemini external network calls are mocked in unit/component tests; live integration is verified against the deployed application at `https://tracegrid-mu.vercel.app`.
