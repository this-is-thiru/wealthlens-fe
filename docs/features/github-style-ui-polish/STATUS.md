# Status — GitHub-Style UI Polish (Tier 1)

| Field | Value |
|---|---|
| Slug | `github-style-ui-polish` |
| Track | Feature (Pure UI / Design System Polish) |
| YouTrack | — |
| Branch | `feature/github-style-ui-polish` (branched from `origin/development`) |
| Current phase | 5 — Manual Test Checklist |
| Phase status | AWAITING APPROVAL |
| Last updated | 2026-12-22 14:58 |

## Approval log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-22 | PENDING | Initial intake for Tier 1 GitHub-style dark polish |

## Open questions
| # | Question | For | Status |
|---|---|---|---|
| Q1 | Confirm Tier 1 scope: (1) Cool slate dark tokens (`#0D1117` / `#161B22` / `#21262D` / `#30363D`), (2) Quiet `1px`-bordered monochrome `app-expansion-panel` icons, (3) Compact GitHub-style page headers on core workspace pages, (4) Flat crisp `ui-button` fills (removing glow shadows/gradients). | Thiru | OPEN |
| Q2 | Should we keep the **Home** marketing landing page hero intact and apply compact headers only to **workspace pages** (`/investments-tracking`, `/portfolio-analytics`, `/tax-filing`, `/broker-charges`, `/calculators`)? *(Recommended: Yes)* | Thiru | OPEN |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-22 14:45
- **Phase:** 0 — Intake
- **Last completed:** Created branch `feature/github-style-ui-polish` from `origin/development`, initialized `STATUS.md` and `WORK-ITEMS.md`, and added row `#38` to `docs/BACKLOG.md`.
- **In progress:** Awaiting Phase 0 approval gate.
- **Files touched:** `docs/features/github-style-ui-polish/STATUS.md`, `docs/features/github-style-ui-polish/WORK-ITEMS.md`, `docs/BACKLOG.md`.
- **Uncommitted changes:** yes
- **Next exact step:** After `APPROVE`, run **Phase 1 — Discovery** (audit `src/styles.scss`, `docs/design-system.md`, `ui-button`, `app-expansion-panel`, PrimeNG dark overrides, and workspace page headers) and write `01-discovery.md`.
