# Status — Portfolio Stocks & Property Sales UX Simplification & Alignment

| Field | Value |
|---|---|
| Slug | `stocks-property-ux-alignment` |
| Track | Feature |
| YouTrack | — |
| Branch | `feature/stocks-property-ux-alignment` (branched from `origin/development` @ `daa99d7`) |
| Current phase | 5 — Manual Test Checklist |
| Phase status | AWAITING APPROVAL |
| Last updated | 2026-12-20 19:59 |

## Approval log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-20 | PENDING | Initial intake created |

## Open questions
| # | Question | For | Status |
|---|---|---|---|
| Q1 | Is there a newer backend commit/branch after `04e90c2` (16 Dec) to audit against? (`gh` CLI is not installed locally and no local backend checkout was found under `Coding/`.) If so, please share the Swagger/OpenAPI JSON, controller files, or commit diff — otherwise Phase 1 will audit against the verified `04e90c2` contracts in `docs/features/property-sales-stocks-click-fix/01-discovery.md` + current frontend code. | Thiru | OPEN |
| Q2 | Do you want a working YouTrack ticket ID for this feature, or omit it? | Thiru | OPEN |
| Q3 | Any specific scope limits (e.g. should **Property Sales** support Edit/Duplicate, tax-preview/capital-gains calculation summary, or keep only backend-backed CRUD)? | Thiru | OPEN |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-20 19:36
- **Phase:** 0 — Intake
- **Last completed:** Created feature folder `docs/features/stocks-property-ux-alignment/`, initialized `STATUS.md` and `WORK-ITEMS.md`, and added row `#37` to `docs/BACKLOG.md`. Verified `gh` CLI is not installed and no local backend repo checkout exists under `c:\Users\raja1\Documents\Coding`.
- **In progress:** Awaiting Phase 0 approval gate and answers to Q1–Q3.
- **Files touched:** `docs/features/stocks-property-ux-alignment/STATUS.md`, `docs/features/stocks-property-ux-alignment/WORK-ITEMS.md`, `docs/BACKLOG.md`.
- **Uncommitted changes:** yes (plus pre-existing uncommitted Figma/design files on `chore/design-lifecycle-skill`)
### Checkpoint 2 — 2026-12-20 19:59
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Audited backend `master` @ `4f3cbee` (62 commits since `04e90c2`), completed WI-1 through WI-5 (models/services, Portfolio Stocks UX, Property Sales UX, new `HoldingsOpeningPanelComponent` for `POST /holdings/openings` & `GET /covered-periods`, new Pending Trade reason codes & `KEEP_RESIDUAL_OPENING`), verified `typecheck`, `lint`, `format:check`, `test:ci` (541/541 passed), and `build`.
- **In progress:** Awaiting manual review & Phase 5 approval before commit/push.
- **Files touched:** `pending-trade.model.ts`, `portfolio-workflows.model.ts`, `portfolio-workflows.service.ts`, `pending-trades-table.component.ts`, `portfolio-stocks.component.{ts,html,spec.ts}`, `property-sales-panel.component.{ts,html}`, `holdings-opening-panel.component.{ts,html}`, `investments.component.{ts,html}`, `docs/features/stocks-property-ux-alignment/*`, `docs/BACKLOG.md`.
- **Uncommitted changes:** yes (do not commit without explicit `APPROVE`)
- **Next exact step:** After `APPROVE`, proceed to **Phase 6 — Commit & Push** (staging only `stocks-property-ux-alignment` files, leaving pre-existing Figma design files unstaged).
