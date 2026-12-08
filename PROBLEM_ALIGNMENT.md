# Problem Statement Alignment — TRACEGRID

TRACEGRID addresses the core Lost & Found recovery problem—intelligently connecting reports through multimodal evidence, structured attributes, spatial-temporal matching, ownership verification, and targeted notifications—through **one unified platform** serving **Personal Belongings**, **Vehicles**, and **Pets**.

## Alignment Matrix

| Original Requirement | TRACEGRID Feature | Implementation Evidence | Automated Test / Demo |
| --- | --- | --- | --- |
| **Images** | Multimodal intake & search supporting real photos, AI reference images, and rough sketches with explicit `imageReferenceType` disclosure. | `functions/src/services/gemini.service.ts`, `functions/src/services/imageAnalysis.service.ts`, `src/components/ImageUploader.tsx` | `tests/reportValidation.test.ts`, `tests/imageAnalysisCache.test.ts`, `/report` & `/ai-search` |
| **Descriptions** | Natural-language extraction into category-specific structured JSON attributes + sanitized user-editable tags. | `shared/categories.config.ts`, `shared/tagSanitizer.ts`, `functions/src/services/gemini.service.ts` | `tests/reportValidation.test.ts` (tag sanitization & schema checks) |
| **Timestamps** | Chronological & temporal compatibility scoring (`evaluateTemporality`) penalizing sightings before loss time and weighting recent observations. | `shared/matching.service.ts` (`evaluateTemporality`) | `tests/matchingEngine.test.ts` (chronology & temporal tests) |
| **Locations** | Google Maps Platform picker & unified map view with server-side coordinate approximation (~275m grid) for privacy. | `src/components/GoogleMapsWidgets.tsx`, `src/pages/MapPage.tsx`, `shared/geo.utils.ts` | `tests/matchingEngine.test.ts` (Haversine proximity) & `/map` |
| **Potential Matches** | Shared deterministic matching engine with category-aware attribute weights, contradiction penalties, and explainable `evidenceSignals`. | `shared/matching.service.ts`, `src/components/MatchExplanationCard.tsx` | `tests/matchingEngine.test.ts` & `tests/uiComponents.test.tsx` |
| **Ownership Questions** | Private owner-defined verification questions stored in `privateVerification` subcollection; expected answers never sent to claimants; auditable approve/reject/escalate flow. | `functions/src/services/ownershipVerification.service.ts`, `src/components/ClaimModal.tsx`, `src/pages/MyReportsPage.tsx`, `firestore.rules` | `tests/ownershipVerification.test.ts` (answer stripping, authz, audit log) |
| **Notifications** | Split strategy: private match notifications for belongings; geo-fenced, rate-limited, deduplicated FCM + in-app alerts for missing/stolen vehicles & missing pets. | `functions/src/services/alert.service.ts`, `functions/src/services/notification.service.ts`, `src/pages/NotificationsPage.tsx` | `tests/alertTargeting.test.ts` (geo-fence, dedup, rate limit) |
| **Agentic Workflow** | Event-driven recovery orchestration: intake -> Gemini extraction -> matching -> targeted alerting -> sighting analysis -> claim verification -> alert closure. | `functions/src/services/recoveryOrchestrator.service.ts`, `functions/src/index.ts` | End-to-end Scenarios 1–3 in `/report`, `/ai-search`, `/reports/:id`, `/my-reports` |

---

## Why Vehicles and Pets Are Natural Extensions of the Same Recovery Architecture

Personal belongings, vehicles, and pets share the exact same underlying recovery primitives—**visual/attribute identity, spatial-temporal trajectory, community sighting verification, and safe handoff**—while differing only in **workflow rules, urgency, and privacy constraints**:

1. **Shared Multimodal & Spatial-Temporal Core:** Whether matching a navy backpack with a yellow zipper, a matte-grey motorcycle with a cracked mirror, or a golden retriever with a blue collar, the platform extracts structured visual attributes via Gemini, computes Haversine proximity, checks chronological consistency, and explains every match signal transparently.
2. **Configurable Category Rules Instead of Duplicated Apps:** `shared/categories.config.ts` parameterizes valid report types (`lost`/`found` vs `missing`/`stolen`/`sighted` vs `missing`/`sighted`), attribute schemas, contradiction penalties (e.g., `Dog` vs `Cat`), and verification examples in one place.
3. **Notification Policy Differentiation:** Ordinary lost belongings benefit from quiet private matching to avoid alert fatigue, whereas missing pets and stolen/missing vehicles are time-critical and mobile, justifying geo-targeted community sighting alerts with strict privacy redaction and non-confrontation safety guardrails.
