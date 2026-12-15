# Status — Upload Progress Alignment & App-Wide API Path Sanitization (`upload-progress-and-api-sanitization`)

| Field | Value |
|---|---|
| Slug | `upload-progress-and-api-sanitization` |
| Track | Feature (UX Bugfix & Security/Copy Hygiene) |
| YouTrack | — |
| Branch | `fix/upload-progress-and-api-sanitization` (branched from verified `origin/development` at `d97057e`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-15 23:47 |

## Goal
Resolve two reported UI/UX issues cleanly across the application:
1. **Align Upload Progress Bar & Loading Spinner with API Response Time:**
   - Currently, `HttpEventType.UploadProgress` hits `100%` as soon as the browser finishes sending the file bytes, while the backend is still parsing and recording trades — leaving the UI stuck showing `100%` alongside a spinning loader.
   - Replace with a true two-phase indicator: **Uploading file…** (network transfer progress) → **Processing trades on server…** (indeterminate progress bar while awaiting `HttpEventType.Response`, never showing `100%` prematurely), clearing cleanly when the API response completes.
2. **Eliminate Raw API Endpoint Paths from All User-Facing UI Copy & Messages:**
   - Remove every hardcoded visible `/api/v1/...` path across all Angular templates and component strings (e.g., `portfolio-analytics.component.html`, `admin-console.component.html`, etc.).
   - Introduce a shared `sanitizeApiEndpoints()` utility wired into `extractErrorMessage()`, `NotificationService`, and upload/workflow response summaries so backend-returned strings like `at GET /api/v1/me/portfolio/pending-trades`, `at PUT /api/v1/me/portfolio/broker-import-starts`, or `at POST /api/v1/admin/portfolio/instrument-aliases` are rewritten into plain user-friendly text (with a generic fallback stripping any remaining `/api/v\d+/...` paths).

## Scope & Constraints
- **Frontend only:** No backend modifications.
- **No loss of error clarity:** Rewritten messages must still tell the user *what to do* (e.g., `"in the Pending Trades tab"` instead of `"at GET /api/v1/me/portfolio/pending-trades"`).
- **Rule 7 waiver:** Approved (feature-scoped Vitest `*.spec.ts` unit tests via `npm run test:ci`).
- **Rule 11 compliance:** 100% Docker-free local verification (`npm run verify`, `npm run test:ci`, `npm run build`).
- **Base commit:** `origin/development` at `d97057e` (includes merged PR #59 `admin-portal-separation`).

## Approval Log
| Phase | Status | Date | Notes |
|---|---|---|---|
| 0 — Intake | APPROVED | 2026-12-15 | Approved autonomous execution through Phase 5 with Rule 7 waiver (no Git stage/commit/push/PR). |
| 1 — Discovery | DONE | 2026-12-15 | Completed `01-discovery.md` auditing upload progress handlers and all frontend/backend `/api/v1/...` leaks. |
| 2 — Planning | DONE | 2026-12-15 | Completed `02-plan.md` & `WORK-ITEMS.md`. |
| 3 — Design | DONE | 2026-12-15 | Completed `03-design.md`. |
| 4 — Development | DONE | 2026-12-15 | Implemented `WI-1`–`WI-3` + verified `verify`, `test:ci` (110/110 files, 511/511 tests), `build` (`04-implementation-notes.md`). |
| 5 — Test Checklist | APPROVED | 2026-12-15 | Approved manual test checklist (12 cases, all `Not Run`). |
| 6 — Commit & Push | DONE | 2026-12-15 | Committed implementation + lifecycle docs and pushed `fix/upload-progress-and-api-sanitization`. |

## Checkpoints

### Checkpoint 1 — 2026-12-15 23:25
- **Phase:** 0 — Intake
- **Last completed:** Verified `origin/development` at `d97057e`, created `docs/features/upload-progress-and-api-sanitization/{STATUS,WORK-ITEMS}.md`, and added Row `#32` to `docs/BACKLOG.md`.
- **In progress:** Awaiting Phase 0 Intake approval.
- **Files touched:** `docs/features/upload-progress-and-api-sanitization/STATUS.md`, `docs/features/upload-progress-and-api-sanitization/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0 intake docs only; no app code touched, no branch created)
- **Next exact step:** Upon `APPROVE`, proceed to Phase 1 — Discovery (`01-discovery.md`, read-only audit of all upload progress handlers, `extractErrorMessage()`, `NotificationService`, and every visible `/api/v` reference across `src/app/`).

### Checkpoint 2 — 2026-12-15 23:36
- **Phase:** Phases 1–5 (Discovery, Planning, Design, Development, Manual Test Checklist)
- **Last completed:** Completed `01-discovery.md`, `02-plan.md`, `WORK-ITEMS.md`, `03-design.md`; created `fix/upload-progress-and-api-sanitization` from `origin/development` (`d97057e`); implemented `WI-1`–`WI-3`; verified `npm run format:changed`, `npm run verify`, `npm run test:ci` (110/110 files, 511/511 tests, 76.2% lines), `npm run build`; wrote `04-implementation-notes.md` and `05-manual-test-cases.md` (12 cases, all `Not Run`).
- **In progress:** Awaiting Phase 5 review & Phase 6 authorization.
- **Files touched:** 2 new files + 9 modified app/spec files + `docs/features/upload-progress-and-api-sanitization/*` + `docs/BACKLOG.md`
- **Uncommitted changes:** yes (nothing staged, committed, pushed, or PR'd per explicit instructions)
- **Next exact step:** Stop and await Thiru's review and explicit authorization before any Git staging, commit, push, or PR actions.

### Checkpoint 3 — 2026-12-15 23:47
- **Phase:** 6 — Commit & Push
- **Last completed:** Marked `WI-1`–`WI-4`, `STATUS.md`, and `BACKLOG.md` Row `#32` as `DONE`, committing implementation + lifecycle docs and pushing `fix/upload-progress-and-api-sanitization` to `origin`.
- **In progress:** None
- **Files touched:** `src/` (11 files) + `docs/features/upload-progress-and-api-sanitization/*` + `docs/BACKLOG.md`
- **Uncommitted changes:** no (committed & pushed)
- **Next exact step:** User creates and merges PR from `fix/upload-progress-and-api-sanitization` → `development`, and runs manual test cases (`05-manual-test-cases.md`).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-15 | Created Phase 0 Intake `STATUS.md` for `upload-progress-and-api-sanitization`. |
| 1.1 | 2026-12-15 | Completed Phases 1–5 autonomously; recorded Checkpoint 2 and stopped before any Git commit/push/PR. |
