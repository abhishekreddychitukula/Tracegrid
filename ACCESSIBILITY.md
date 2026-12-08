# Accessibility Conformance & Evidence — TRACEGRID

TRACEGRID is designed for keyboard usability, clear semantic structure, non-color redundancy, and screen-reader compatibility across desktop and mobile viewports.

---

## 1. Semantic Landmarks & Navigation

- **Skip Link:** [Layout.tsx](src/components/Layout.tsx) provides a keyboard-accessible `Skip to main content` link targeting `#main-content`.
- **Landmarks & Headings:** Every view wraps navigation inside `<header>` / `<nav aria-label="Primary navigation">` / `<main id="main-content">` / `<footer>`, with section headings (`aria-labelledby`) and one primary `<h1>` per page.
- **Active State Announcements:** Primary and mobile navigation use React Router `<NavLink>` (emitting `aria-current="page"` on the active route), and toggle button groups (`CategorySelector`, `ReportWizardPage` report types, `ImageUploader`, `HeroRecoverySimulator`) expose `aria-pressed`.

---

## 2. Keyboard & Modal Accessibility

- **Shared Accessible Dialog ([Modal.tsx](src/components/Modal.tsx)):** Used by both [SightingModal.tsx](src/components/SightingModal.tsx) and [ClaimModal.tsx](src/components/ClaimModal.tsx):
  - `role="dialog"`, `aria-modal="true"`, and `aria-labelledby` bound to the modal heading.
  - Moves focus into the dialog container when opened, closes on `Escape` or backdrop click, and restores focus to the triggering element on close.
- **Focus Indicators & Motion ([src/index.css](src/index.css)):**
  - Global `:focus-visible` outline (`outline-2 outline-offset-2 outline-brand-700`) and input focus ring styles ensure clear keyboard focus visibility.
  - `@media (prefers-reduced-motion: reduce)` collapses transitions and animations for motion-sensitive users.

---

## 3. Forms, Inputs, Maps & Non-Visual Alternatives

- **Explicit Label Bindings:** All form controls in `ReportWizardPage`, `AiSearchPage`, `SightingModal`, `ClaimModal`, `ImageUploader`, `NotificationsPage`, and `MapLocationPicker` ([GoogleMapsWidgets.tsx](src/components/GoogleMapsWidgets.tsx)) bind visible `<label htmlFor>` to unique element `id`s (via `useId()` where components repeat).
- **Validation & Live Regions:**
  - Validation error alerts use `role="alert"`, with `aria-invalid` and `aria-describedby="wizard-form-errors"` on `ReportWizardPage`.
  - Toast notifications use `aria-live="polite"`, and the notification feed in [NotificationsPage.tsx](src/pages/NotificationsPage.tsx) marks the list with `aria-live="polite"`.
- **Map & Sketch Keyboard Alternatives:**
  - `MapLocationPicker` provides direct keyboard-editable `Approximate Area / Location`, `Latitude (approx.)`, and `Longitude (approx.)` inputs alongside the `Use GPS` button and interactive Google Map.
  - `ReportsMapView` falls back to accessible clickable report summary cards whenever interactive Maps are unavailable or unused.
  - `ImageUploader` pairs the `<canvas>` rough-sketch pad with standard file upload and text description entry so drawing is never required.

---

## 4. Non-Color Redundancy & Meaningful Alt Text

- **Badges ([Badges.tsx](src/components/Badges.tsx)):** Category, status, urgency, and reference-type chips combine icons + explicit text labels (never color alone). Unread items in [NotificationsPage.tsx](src/pages/NotificationsPage.tsx) include an explicit `Unread` text pill and `Mark read` button.
- **Images:** Report and detail images build descriptive `alt` attributes from the report title and reference type ([ReportCard.tsx](src/components/ReportCard.tsx), [ReportDetailPage.tsx](src/pages/ReportDetailPage.tsx)), while decorative icons use `aria-hidden="true"`.

---

## 5. Automated UI & Accessibility Verification

Verified via `@testing-library/react` and `@testing-library/user-event` in `npm test`:
- [tests/modalsAndPages.test.tsx](tests/modalsAndPages.test.tsx): Verifies `role="dialog"`, `Escape`-key dismissal in `SightingModal` and `ClaimModal`, `<label>` associations in `NotificationsPage`, and accessible review controls in `MyReportsPage`.
- [tests/uiComponents.test.tsx](tests/uiComponents.test.tsx): Verifies keyboard-accessible `getByRole` / `getByLabelText` queries across `ReportWizardPage`, `ReportCard`, `MatchExplanationCard`, and `HeroRecoverySimulator`.
