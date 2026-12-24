# Status — Backend Contract Alignment (`072c1b52` → `b7f7f2de`)

| Field         | Value                                |
| ------------- | ------------------------------------ |
| Slug          | `backend-contract-alignment`         |
| Track         | Feature                              |
| YouTrack      | —                                    |
| Branch        | `feature/backend-contract-alignment` |
| Current phase | 6 — Commit & Push                    |
| Phase status  | IN REVIEW                            |
| Last updated  | 2026-12-24 17:27                     |

## Goal

Fix every gap found in the 2026-12-24 read-only audit in one feature, P0 to P3.

## Baseline

- **Backend (read-only):** `C:\Users\raja1\IdeaProjects\wealthlens` `master` @ `b7f7f2de`. Later backend commits are out of scope unless approved.
- **Frontend:** `development` @ `3e11318`.
- **Evidence so far:** source comparison only. Neither app was run.

## Scope

| #   | Priority | Area                | Work                                                                                                                                   |
| --- | -------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | P0       | ITR workspace       | Send backend regime codes (`NEW_TAX_REGIME`, `FIRST_SCHEDULE_RATES`) and return kinds (`S139_1/4/5` for 2025-26; `S263_1` for 2026-27) |
| S2  | P0       | ITR workspace       | Show `totalIncome`, `bill`, `credits`, `finalAmount` and regime `bill` instead of fields the backend does not send (shown as ₹0)       |
| S3  | P0       | Broker charges      | Send `lots[].acquisitionDate`, counted back from the trade date                                                                        |
| S4  | P1       | Tradebook upload    | IPO credit dates for Upstox, by scrip code                                                                                             |
| S5  | P1       | Portfolio analytics | Fix or replace the client capital gains estimate                                                                                       |
| S6  | P1       | Movements           | Opening suggestions, `OPENING_POSITION` movements, `previousOwnerAcquisition` on gifts                                                 |
| S7  | P1       | ITR workspace       | Regime `standings` and calendar `note`                                                                                                 |
| S8  | P1       | Portfolio           | Holding history (`/holding-entries`)                                                                                                   |
| S9  | P2       | Portfolio           | `unknownCostStocks`, `lotEvidence`, `acquisitions`, `movementCredits`, import period, broker/holder reset                              |
| S10 | P2       | Tax                 | `notIncluded` on forecast, calendar and claims                                                                                         |
| S11 | P2       | Admin               | Bond maturities, REIT/InvIT register, 2018 valuations                                                                                  |
| S12 | P3       | Clean-up            | Enum and type drift, fold counts, unused code, admin methods out of shared services                                                    |

**Out of scope:** backend changes, including exposing `X-Held-Trades` through CORS.

## Approval log

| Phase                 | Date       | Result       | Notes                                                            |
| --------------------- | ---------- | ------------ | ---------------------------------------------------------------- |
| 0 — Intake            | 2026-12-24 | APPROVED     | Recommendations on Q1–Q4 accepted; stop at every gate            |
| 1 — Discovery         | 2026-12-24 | APPROVED     | Recommendations on D1 and D2 accepted                            |
| 2 — Planning          | 2026-12-24 | APPROVED     | D3: keep the component. D4: one change                           |
| 3 — Design            | 2026-12-24 | PRE-APPROVED | Run Phases 3–5 without stopping; stop before any commit          |
| 4 — Development       | 2026-12-24 | PRE-APPROVED | Same instruction as Phase 3                                      |
| 5 — Manual test cases | 2026-12-24 | APPROVED     | Commit, push and pull request approved; manual cases not run yet |

## Open questions

| #   | Question                                                                                                                                    | For         | Status                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------- |
| Q1  | S2: headline figure — `finalAmount` (after credits) with `bill` (total tax) beside it? Recommended: yes                                     | Thiru       | ANSWERED: yes                                           |
| Q2  | S5: replace the client estimate with `GET /profit-and-loss`, and link to Tax Filing for tax? Recommended: yes                               | Thiru       | ANSWERED: yes                                           |
| Q3  | S9: include broker/holder reset? It permanently deletes that broker's data. Recommended: yes, with typed holder-name confirmation           | Thiru       | ANSWERED: yes                                           |
| Q4  | Rule 7 forbids spec files, but two ITR specs assert the wrong contract. Allow spec updates, as in `m132-runlog-alignment`? Recommended: yes | Thiru       | ANSWERED: yes, spec updates allowed for this feature    |
| Q5  | Run Phases 1–5 without stopping at each gate, as in the last two alignments?                                                                | Thiru       | ANSWERED: from Phase 3, run to Phase 5 without stopping |
| Q6  | Is there an endpoint listing a year's regimes and return kinds? None found in the audit                                                     | Backend dev | OPEN                                                    |
| Q7  | Can CORS expose `X-Held-Trades`?                                                                                                            | Backend dev | OPEN                                                    |
| Q8  | 2026-27: is it intended that no ITR form accepts `S263_4` or `S263_5`?                                                                      | Backend dev | OPEN                                                    |
| D1  | Custom date ranges have no server profit figure. Show "not available" there? Recommended: yes                                               | Thiru       | ANSWERED: yes                                           |
| D2  | Leave out the return kinds used for replies to tax notices? Recommended: yes                                                                | Thiru       | ANSWERED: yes                                           |
| D3  | Delete the unused `BrokerImportPanelComponent`? Recommended: yes                                                                            | Thiru       | ANSWERED: no, keep it                                   |
| D4  | Two pull requests, P0 first? Recommended: yes                                                                                               | Thiru       | ANSWERED: no, all at once                               |

## Checkpoints

<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-24 16:24

- **Phase:** 0 — Intake
- **Last completed:** Combined audit; feature folder and backlog row #40 created.
- **In progress:** none
- **Files touched:** `docs/features/backend-contract-alignment/STATUS.md`, `docs/features/backend-contract-alignment/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only)
- **Next exact step:** After `APPROVE`, write `01-discovery.md` from backend `b7f7f2de`.

### Checkpoint 2 — 2026-12-24 16:35

- **Phase:** 1 — Discovery
- **Last completed:** `01-discovery.md` v1.0, from backend `b7f7f2de`.
- **In progress:** none
- **Files touched:** `01-discovery.md`, `STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only)
- **Next exact step:** After `APPROVE`, write the Phase 2 plan and fill `WORK-ITEMS.md`.

### Checkpoint 3 — 2026-12-24 16:42

- **Phase:** 2 — Planning
- **Last completed:** `02-plan.md` v1.0; `WORK-ITEMS.md` filled (12 work items, 39 sub-items). User erasure status dropped from S12: a held account cannot sign in.
- **In progress:** none
- **Files touched:** `02-plan.md`, `WORK-ITEMS.md`, `STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only)
- **Next exact step:** After `APPROVE`, write `03-design.md` with wireframes for the changed screens.

### Checkpoint 4 — 2026-12-24 16:49

- **Phase:** 3 — Design
- **Last completed:** `03-design.md` v1.0
- **In progress:** none
- **Files touched:** `03-design.md`, `02-plan.md`, `WORK-ITEMS.md`, `STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only)
- **Next exact step:** Create `feature/backend-contract-alignment` from `development`, then start WI-1.1.

### Checkpoint 5 — 2026-12-24 17:12

- **Phase:** 4 — Development
- **Last completed:** WI-1 to WI-12, built in groups. Build, lint, typecheck, format check and 566 tests pass. Backend is still at `b7f7f2de`.
- **In progress:** none
- **Files touched:** see `04-implementation-notes.md`
- **Uncommitted changes:** yes (code, specs and docs)
- **Next exact step:** Write `05-manual-test-cases.md`.

### Checkpoint 6 — 2026-12-24 17:12

- **Phase:** 5 — Manual test cases
- **Last completed:** `05-manual-test-cases.md` v1.0, 63 cases.
- **In progress:** none
- **Files touched:** `05-manual-test-cases.md`, `STATUS.md`, `WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (everything on this branch)
- **Next exact step:** Thiru runs the manual cases. Commit only after an explicit `APPROVE`.

### Checkpoint 7 — 2026-12-24 17:27

- **Phase:** 6 — Commit & Push
- **Last completed:** Approval to commit, push and open a pull request into `development`.
- **In progress:** Commit and push
- **Files touched:** `STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** no, once this commit is made
- **Next exact step:** Check GitHub Actions and the Sonar quality gate. Thiru runs the manual cases before merging.
