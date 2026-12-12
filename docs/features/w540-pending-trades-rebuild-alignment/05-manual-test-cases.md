# Manual Test Cases — W-540 Unified Pending Trades, Holding Rebuild, Corporate Action Legs & Fyers Guard (`w540-pending-trades-rebuild-alignment`)

**Environment:** local · **Build/commit:** `feature/w540-pending-trades-rebuild-alignment`, base `bf09b63`, all 29 work items uncommitted · **Tested by:** Thiru · **Date:** 2026-12-13 (checklist authored; execution not yet started)
**Status values:** PASS · FAIL · BLOCKED · SKIPPED · **Not Run** — every case below is `Not Run`. No case in this document has been executed. Do not change a result to PASS without actually performing the steps against the running app.

## Summary
| Priority | Cases | Pass | Fail |
|---|---|---|---|
| P1 | 47 | 0 | 0 |
| P2 | 65 | 0 | 0 |
| P3 | 18 | 0 | 0 |
| **Total** | **130** | **0** | **0** |

**Test these first (highest risk):**
1. **Holding Rebuild execute** (`TC-FN-HR-09`–`13`) — a mutating admin action against real stored holdings/P&L; confirm the dialog genuinely gates every call and the in-flight guard genuinely blocks a second concurrent rebuild.
2. **Pending Trades resolution validation** (`TC-VAL-PT-*`) — a wrong `RECORD_CORRECTED` quantity/price writes a real trade; the client-side gating must match the backend's rules exactly, not just look right.
3. **R1 legacy-endpoint absence** (`TC-API-06`, `TC-REG-05`) — walk all 8 journeys with the Network tab open; `held-trades`/`temporary-transactions` must never fire, including the migrated `upload-transactions` pre-check.
4. **Demo-account mutation blocking** (`TC-SEC-06`) — must still block the quarterly corporate-action perform call exactly as before this feature.
5. **`<ui-select>` keyboard accessibility** (`TC-UI-SEL-*`) — a regression here affects every form screen in the app, not just this feature's own.

---

## Functional — Pending Trades (`J1`, Screen: Pending Trades tab)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-PT-01 | List loads with default filter | Signed-in user with ≥1 pending trade | 1. Open Investments → Pending Trades tab | List loads with `status=PENDING` implied; count badge matches `page.totalElements` | P1 | Not Run | |
| TC-FN-PT-02 | Status filter changes the query | Same | 1. Change status filter (`ui-select`) to a resolved status | List re-fetches with the new `status` query param; results match | P2 | Not Run | |
| TC-FN-PT-03 | Pagination | ≥2 pages of pending trades | 1. Click next/prev page controls | Correct page of rows loads each time; no duplicate/missing rows at page boundaries | P2 | Not Run | |
| TC-FN-PT-04 | Reason-code badges render | Rows with each `reasonCode` | 1. Inspect each row's badge | `RESEMBLES_RECORDED`/`WAITING_BEHIND`/`AWAITING_CORPORATE_ACTION`/`REFUSED_ON_RELEASE` each render distinct, readable copy | P2 | Not Run | |
| TC-FN-PT-05 | Resolve a single row as RECORD | A `PENDING` row | 1. Open row's resolve control 2. Select "Record" 3. Confirm/submit | No confirm dialog required; `POST .../{id}/resolution` fires with `resolution:"RECORD"`; row leaves the list/updates status on success | P1 | Not Run | |
| TC-FN-PT-06 | Resolve as RECORD_CORRECTED — quantity only | Same | 1. Select "Record Corrected" 2. Enter quantity only 3. Submit | Request sent with `quantity` set, `price`/`corporateActionId` omitted; success | P1 | Not Run | |
| TC-FN-PT-07 | Resolve as RECORD_CORRECTED — price only | Same | 1. Select "Record Corrected" 2. Enter price only 3. Submit | Success, as above with `price` only | P2 | Not Run | |
| TC-FN-PT-08 | Resolve as RECORD_CORRECTED — corporateActionId only | A row with an available corporate action to link | 1. Select "Record Corrected" 2. Pick a corporate action via the `ui-select` picker 3. Submit | Success with `corporateActionId` only | P2 | Not Run | |
| TC-FN-PT-09 | Resolve as NOT_A_TRADE | Same | 1. Select "Not a Trade" 2. Confirm dialog appears 3. Cancel | Dialog shown; cancelling fires **zero** network requests | P1 | Not Run | |
| TC-FN-PT-10 | Confirm NOT_A_TRADE | Same | 1. Repeat TC-FN-PT-09 but click Confirm | Request fires with `resolution:"NOT_A_TRADE"`; success | P1 | Not Run | |
| TC-FN-PT-11 | Resolve as SAME_TRADE (with confirm) | Same | 1. Select "Same Trade" 2. Confirm | Confirm dialog required and honoured; success | P1 | Not Run | |
| TC-FN-PT-12 | Group resolve — RECORD | A `groupId` with >1 row | 1. Use "Resolve group" 2. Select Record 3. Submit | `POST .../groups/{groupId}/resolution` fires; `releasedCount` reflected in UI | P1 | Not Run | |
| TC-FN-PT-13 | Group resolve — RECORD_CORRECTED via corporateActionId only | Same | 1. Resolve group as Record Corrected, corporateActionId only | Success — qty/price not sent | P2 | Not Run | |
| TC-FN-PT-14 | Group resolve — NOT_A_TRADE / SAME_TRADE | Same | 1. Resolve group as each | Confirm dialog required for both; success on confirm | P2 | Not Run | |
| TC-FN-PT-15 | Idempotent re-resolve (same resolution) | A row already resolved as X | 1. Attempt to resolve again as X | `alreadyResolved: true`, treated as success, not shown as an error | P2 | Not Run | |
| TC-FN-PT-16 | Conflicting re-resolve (different resolution) | Same row | 1. Attempt to resolve again as a different resolution | `400` conflict surfaced via `extractErrorMessage`, not swallowed | P1 | Not Run | |
| TC-FN-PT-17 | `WAITING_BEHIND` blocked while earlier row open | A row with `reasonCode=WAITING_BEHIND` whose earlier same-key row is still `PENDING` | 1. Attempt to resolve the `WAITING_BEHIND` row | Backend `400` surfaced clearly, not a generic failure | P2 | Not Run | |
| TC-FN-PT-18 | Auto-release behind an earlier resolved row | Same setup as TC-FN-PT-17 | 1. Resolve the earlier row 2. Refresh / observe | The `WAITING_BEHIND` row auto-releases (recorded or re-held with its own reason) without a separate user action | P1 | Not Run | |
| TC-FN-PT-19 | Release — mixed outcome | Some trades now releasable, some not | 1. Click Release | Summary shows `recorded`/`stillPending`/`failed` correctly, each id+reason for `failed` | P2 | Not Run | |
| TC-FN-PT-20 | Release — all-empty outcome | Nothing releasable | 1. Click Release | Empty arrays render as "none", not blank | P3 | Not Run | |
| TC-FN-PT-21 | Loading state | Throttled network | 1. Open the tab | Spinner/loading shown while `list.length===0` and request in flight | P3 | Not Run | |
| TC-FN-PT-22 | Empty state | No pending trades for this user | 1. Open the tab | "Nothing to review" empty state, no error shown | P2 | Not Run | |
| TC-FN-PT-23 | Error state + Retry | Force a `GET` failure (e.g. DevTools block request) | 1. Open the tab | `ui-alert` danger shown via `extractErrorMessage`; Retry re-issues the request | P2 | Not Run | |

## Validation — Pending Trades
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-VAL-PT-01 | RECORD_CORRECTED with none of qty/price/corporateActionId | Same row | 1. Select Record Corrected 2. Leave all three empty 3. Attempt submit | Submit is disabled/blocked client-side; **no request sent** | P1 | Not Run | |
| TC-VAL-PT-02 | Quantity boundary — 0 | Same | 1. Enter quantity `0` | Blocked client-side (`quantity > 0` required) | P1 | Not Run | |
| TC-VAL-PT-03 | Quantity boundary — negative | Same | 1. Enter quantity `-1` | Blocked client-side | P2 | Not Run | |
| TC-VAL-PT-04 | Price boundary — exactly 0 | Same | 1. Enter price `0` | **Allowed** (`price >= 0`) — confirm this is not over-blocked | P2 | Not Run | |
| TC-VAL-PT-05 | Price boundary — negative | Same | 1. Enter price `-1` | Blocked client-side | P2 | Not Run | |
| TC-VAL-PT-06 | Multi-row group — qty/price disabled, not hidden | A group with >1 row | 1. Open group resolve, select Record Corrected | Quantity/Price inputs are visibly present but **disabled**, with explanatory copy; corporateActionId/Note remain editable | P1 | Not Run | |
| TC-VAL-PT-07 | Multi-row group — cannot force a qty/price correction | Same | 1. Attempt to enable/submit qty or price on the group via devtools or otherwise | Impossible from the rendered UI (control genuinely disabled, not just visually styled) | P1 | Not Run | |

## Functional — Corporate Action Legs & Perform Result (`J2`, `J3`, Screen: All Actions)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-CA-01 | `TO_INSTRUMENT` leg (split/bonus/name-change/ISIN-change/demerger) | An action with a `TO_INSTRUMENT` leg | 1. Open All Actions tab | Plain-language sentence naming target instrument/ratio renders correctly | P2 | Not Run | |
| TC-FN-CA-02 | `CASH_PER_UNIT` leg | An action with this leg kind | 1. View the action | Renders "₹X/unit cash"-style copy | P2 | Not Run | |
| TC-FN-CA-03 | `FACE_VALUE_TO` leg | Same | 1. View | Renders correctly | P3 | Not Run | |
| TC-FN-CA-04 | `CALL` leg | Same | 1. View | Renders call amount + due date | P3 | Not Run | |
| TC-FN-CA-05 | `LAPSE` leg | Same | 1. View | Renders lapse date | P3 | Not Run | |
| TC-FN-CA-06 | Action with no `legs` | A legacy/un-derived action | 1. View | Renders exactly as it did before this feature — no broken template, leg line simply omitted | P1 | Not Run | |
| TC-FN-CA-07 | Add Corporate Action form unchanged | Super-user | 1. Open Add Action tab 2. Inspect fields and submit payload (Network tab) | Identical fields and payload shape to before this feature — no new leg-input fields | P1 | Not Run | |
| TC-FN-CA-08 | Quarterly perform — single broker | Due actions exist for the quarter | 1. Pick quarter/year/one broker 2. Perform | Structured result: one block per `PerformedAction` with outcome and (if `PERFORMED`) a `holdings[]` breakdown | P1 | Not Run | |
| TC-FN-CA-09 | Quarterly perform — `allBrokers=true` | Same, multiple brokers eligible | 1. Perform with "All brokers" | One `PerformedAction` entry per (action, broker) pair — multiple rows per action across brokers | P2 | Not Run | |
| TC-FN-CA-10 | `ALREADY_PERFORMED` outcome | An action already performed this quarter | 1. Perform again | Shows reason text, no holdings breakdown | P2 | Not Run | |
| TC-FN-CA-11 | `SKIPPED` outcome — rewritten message | An action that gets skipped (e.g. a trade still pending) | 1. Perform | Displayed reason names "Release" on the Pending Trades tab — **not** the legacy `temporary-transactions/redrive` path text | P1 | Not Run | R2 — critical wording fix |
| TC-FN-CA-12 | `SKIPPED` reason not matching the legacy pattern | A `SKIPPED` reason with unrelated text | 1. Perform (or simulate via a mocked response if reachable) | Original reason text passes through **unchanged** | P2 | Not Run | |
| TC-FN-CA-13 | Perform error (e.g. conflict) | Force a `409`/`500` from the perform call | 1. Perform | Error surfaced via `extractErrorMessage`, not a silent failure | P2 | Not Run | |

## Functional — Holding Rebuild (`J4`, Screen: Admin → Holding Rebuild, super-user only)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-HR-01 | Lookup — loading | Throttled network | 1. Enter a valid email 2. Look Up | Loading state shown while the differences `GET` is in flight | P3 | Not Run | |
| TC-FN-HR-02 | Lookup — empty differences | A user whose holdings match their replayed history | 1. Look up that user | "No differences — holdings match replayed history" empty state | P2 | Not Run | |
| TC-FN-HR-03 | Lookup — populated differences | A user with known differences | 1. Look up | Rows grouped by `(stockCode, brokerName, accountHolderId)`; `field`/`stored`/`replayed` shown; `hasV1OrFlowlessTrade` badge shown when true | P1 | Not Run | |
| TC-FN-HR-04 | Lookup — pagination | >1 page of differences | 1. Page through | Correct paging, no duplicate/missing rows | P3 | Not Run | |
| TC-FN-HR-05 | Lookup — "no such user" | An email with no account | 1. Look up | `lookupError` shows a clear "no such user" message, distinct from any later `rebuildError` | P1 | Not Run | |
| TC-FN-HR-06 | Lookup error does not clear a prior successful list | Already-loaded differences for user A | 1. Look up a bad email for user B | User A's list state is not corrupted by the failed B lookup (separate error state) | P2 | Not Run | |
| TC-FN-HR-07 | Rebuild button scoped per distinct key | A key with multiple difference rows | 1. Inspect | One "Rebuild" button per distinct `(stockCode, brokerName, accountHolderId)`, not per individual difference row | P2 | Not Run | |
| TC-FN-HR-08 | Rebuild confirm dialog — content | Click Rebuild on a key | 1. Click Rebuild | Confirm dialog names the exact key and states the action mutates stored data | P1 | Not Run | |
| TC-FN-HR-09 | Rebuild confirm — cancel makes zero calls | Same | 1. Click Rebuild 2. Cancel the dialog | **Zero** network requests fired | P1 | Not Run | |
| TC-FN-HR-10 | Rebuild confirm — execute | Same | 1. Click Rebuild 2. Confirm | `POST .../holding-rebuild` fires with the exact key; result banner shows `status` + before/after figures | P1 | Not Run | |
| TC-FN-HR-11 | Rebuild result — `REBUILT` | A key that actually changes | 1. Execute | Before/after lots and realised-gain-by-year differ as expected and render correctly | P1 | Not Run | |
| TC-FN-HR-12 | Rebuild result — `UNCHANGED`/`REFUSED_NOT_REPLAYED`/`REFUSED_V1_FLOW` | Keys producing each status | 1. Execute each | Each status + its `reason` (if refused) renders clearly, distinct from `REBUILT` | P2 | Not Run | |
| TC-FN-HR-13 | Double-submit guard (`rebuildingKey`) | Two distinct keys available | 1. Click Rebuild+Confirm on key A 2. Immediately click Rebuild on key B while A is in flight | Key B's Rebuild button is disabled until A's call resolves — no concurrent rebuild requests | P1 | Not Run | |
| TC-FN-HR-14 | Post-rebuild list refresh | After a successful rebuild | 1. Observe the differences list | The rebuilt key disappears or shows `UNCHANGED` on the next look-up, without a manual page reload | P2 | Not Run | |
| TC-FN-HR-15 | Rebuild error | Force a `500` on execute | 1. Execute | Error surfaced via `extractErrorMessage`; list left in a consistent (not corrupted) state | P2 | Not Run | |

## Validation — Holding Rebuild Email Lookup
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-VAL-HR-01 | Empty email | — | 1. Leave email blank 2. Click Look Up | Blocked client-side; **no request sent** | P1 | Not Run | |
| TC-VAL-HR-02 | Malformed email (no `@`) | `"notanemail"` | 1. Enter, Look Up | Blocked client-side; no request sent | P1 | Not Run | |
| TC-VAL-HR-03 | Whitespace + mixed case normalization | `"  Foo@Bar.com  "` | 1. Enter, Look Up, inspect the actual request | Request path uses `foo@bar.com` (trimmed + lowercased) | P1 | Not Run | |

## Functional — Holding Corrections (`J5`, Screen: Corrections tab, read-only)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-HC-01 | Tab is clearly read-only and distinct | — | 1. Open the Corrections tab | Header states it's read-only; visually/semantically distinct from Pending Trades/All Actions/Add Action; **no action buttons anywhere** on the screen | P2 | Not Run | |
| TC-FN-HC-02 | Loading state | Throttled network | 1. Open tab | Loading indicator shown | P3 | Not Run | |
| TC-FN-HC-03 | Empty state | User with no corrections | 1. Open tab | "Your holdings have never been rebuilt" empty state | P2 | Not Run | |
| TC-FN-HC-04 | Error state | Force a `GET` failure | 1. Open tab | `ui-alert` danger + Retry | P2 | Not Run | |
| TC-FN-HC-05 | Populated state | User with ≥1 correction | 1. Open tab | `quantityBefore → quantityAfter` and a per-year realised-gain diff render correctly; `createdAt` shown | P1 | Not Run | |
| TC-FN-HC-06 | Pagination | >1 page | 1. Page through | Correct paging | P3 | Not Run | |

## Functional — Tax Filing Stale-Holdings Banner (`J6`, Screen: Draft workspace)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-TX-01 | No banner when `holdingsChanged` is null | A normal, non-stale draft | 1. Open the draft | No banner rendered at all | P2 | Not Run | |
| TC-FN-TX-02 | Banner shown | A draft whose `holdingsChanged` is set (via a prior Holding Rebuild on a taxed holding) | 1. Open the draft | Dismissible warning banner states holdings changed since the draft was computed | P1 | Not Run | |
| TC-FN-TX-03 | Dismiss is session-only | Same | 1. Dismiss 2. Reopen the draft without recalculating | Banner **reappears** — dismiss does not clear the server-side field; this is intended, not a bug | P2 | Not Run | |
| TC-FN-TX-04 | Recalculate triggers the real compute call | Same | 1. Click Recalculate 2. Inspect Network tab | Same compute endpoint the Computation panel's own "Compute" button fires | P1 | Not Run | |
| TC-FN-TX-05 | Recalculating state | Same | 1. Click Recalculate | Button shows a loading state while the call is in flight | P3 | Not Run | |
| TC-FN-TX-06 | Banner clears after recalculation | Same | 1. Wait for recalculation to complete 2. Observe | Next draft fetch has `holdingsChanged=null`; banner disappears | P2 | Not Run | |
| TC-FN-TX-07 | Banner never blocks the rest of the workspace | Banner shown | 1. With the banner visible, use other inputs/panels/status controls | Everything else remains fully interactive — banner is advisory only | P1 | Not Run | |

## Functional — Fyers Excel-Resave Guard (`J7`, Screen: Broker Tradebook Upload)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-FY-01 | Clean Fyers file | A genuine, unaltered Fyers `.csv` export | 1. Select FYERS broker 2. Pick the file | No warning shown; proceeds straight to preview | P2 | Not Run | |
| TC-FN-FY-02 | CRLF line endings | Same file re-saved in Excel (CRLF) | 1. Pick the file | Warning shown, names the likely Excel-resave cause | P1 | Not Run | |
| TC-FN-FY-03 | Missing AM/PM | A file with AM/PM stripped from timestamps | 1. Pick the file | Warning shown | P1 | Not Run | |
| TC-FN-FY-04 | Missing trailing `.00` | A file with whole-number amounts (no decimals) | 1. Pick the file | Warning shown | P1 | Not Run | |
| TC-FN-FY-05 | Evaluated `="..."` order IDs | A file where order IDs are bare numbers, not formula strings | 1. Pick the file | Warning shown | P1 | Not Run | |
| TC-FN-FY-06 | Header-row mismatch | A file whose header row doesn't exactly match | 1. Pick the file | Warning shown | P2 | Not Run | |
| TC-FN-FY-07 | Warning is dismissible | Any of the above | 1. Dismiss the warning | Warning hides; does not reappear until a new file is picked | P3 | Not Run | |
| TC-FN-FY-08 | Upload stays enabled regardless | Any warning-triggering file | 1. Observe the Upload button | **Always enabled** — advisory only, never blocking | P1 | Not Run | |
| TC-FN-FY-09 | Guard never runs for non-FYERS brokers | A ZERODHA/UPSTOX file with CRLF endings | 1. Select ZERODHA or UPSTOX 2. Pick a CRLF file | No warning — guard is scoped to `brokerName === 'FYERS'` only | P2 | Not Run | |

## UI — `<ui-select>` Standardization (`J8`, all 16 migrated files + 2 new usages)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-UI-SEL-01 | Keyboard — new usages | Pending Trades status filter; group-resolution corporate-action picker | 1. Tab to the control 2. Arrow-key through options 3. Enter to select 4. Escape to close | Full keyboard operability, matches native `<select>` expectations | P1 | Not Run | |
| TC-UI-SEL-02 | Keyboard — migrated investments/admin group | One representative control each in `broker-import-panel`, `property-sales-panel`, `admin-instruments-panel`, `admin-console`, `account-holders-panel` | 1. Repeat the keyboard check above | Same — no regression vs. the native `<select>` they replaced | P1 | Not Run | |
| TC-UI-SEL-03 | Keyboard — migrated tax-filing group | One representative control each in `itr-profile-references-panel`, `tax-profiles-panel`, `itr-computation-panel`, `itr-workspace-panel`, `held-assets-panel`, `itr-documents-panel`, `tax-filing.component`, `itr-salary-import-panel` | 1. Repeat | Same | P1 | Not Run | |
| TC-UI-SEL-04 | Keyboard — `broker-charges` + `calculators` group | One representative control each | 1. Repeat | Same | P2 | Not Run | |
| TC-UI-SEL-05 | Label/`aria-label` association | All of the above | 1. Inspect each control's accessible name (screen reader or devtools accessibility tree) | Every control has a working label/`aria-label` association; any file that was missing one before now has it | P1 | Not Run | |
| TC-UI-SEL-06 | Disabled state preserved | A control that is conditionally disabled in its original file (e.g. dependent dropdowns) | 1. Trigger the disabling condition | Control visually and functionally disabled, matching prior native-`<select>` behaviour | P2 | Not Run | |
| TC-UI-SEL-07 | Validation/error state preserved | A control with a validation-driven invalid state | 1. Trigger the invalid condition | Error styling/`aria-invalid` shown, matching the file's prior validation behaviour | P2 | Not Run | |
| TC-UI-SEL-08 | Option set unchanged | Any static- or API-driven options list | 1. Open the dropdown | Exact same options as before migration, same order | P2 | Not Run | |
| TC-UI-SEL-09 | Responsive behaviour | Mobile viewport (≈375px) | 1. Open a few representative controls at mobile width | Renders/opens correctly, no overflow/clipping | P2 | Not Run | |
| TC-UI-SEL-10 | No native `<select>` remains | Entire app | 1. Inspect DOM across all migrated screens (or re-run `grep -r "<select\b" src/app`) | Zero native `<select>` tags, except the one in `holdings-reconciliation-panel.component.ts` confirmed out of scope at Discovery/Planning | P3 | Not Run | Cross-check against the dev-time grep already run in Phase 4 |

## API Integration & Data
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-API-01 | Pending trades list request shape | — | 1. Open Pending Trades tab, inspect Network tab | `GET /api/v1/me/portfolio/pending-trades?status=&page=&size=` — exact path/params | P2 | Not Run | |
| TC-API-02 | Resolve/group-resolve/release request shapes | — | 1. Perform each action, inspect Network tab | Exact paths/payloads per `01-discovery.md` §3.1 | P2 | Not Run | |
| TC-API-03 | Holding Rebuild requests | — | 1. Look up + rebuild, inspect Network tab | `GET/POST /api/v1/admin/portfolio/users/{email}/holding-rebuild...` with email correctly path-encoded | P2 | Not Run | |
| TC-API-04 | Holding Corrections request | — | 1. Open Corrections tab, inspect | `GET /api/v1/me/portfolio/holding-corrections?page=&size=` | P3 | Not Run | |
| TC-API-05 | Corporate action perform request/response | — | 1. Perform, inspect | `PUT /api/v1/me/corporate-actions/perform` (unchanged URL); response body is now the structured `CorporateActionPerformResult` JSON | P2 | Not Run | |
| TC-API-06 | Legacy endpoints never fire | Walk all 8 journeys end to end | 1. With Network tab open throughout, exercise every journey | `held-trades`/`temporary-transactions` endpoints **never** appear in the network log | P1 | Not Run | Critical — R1 |

## Backend–UI Compatibility
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-CMP-01 | `PendingTradeResponse` fields render | A variety of pending trades | 1. Inspect rendered rows against raw API response | Every field (`id`,`status`,`reasonCode`,`groupId`,`stockCode`, etc.) renders, nothing shows as `undefined`/blank unexpectedly | P2 | Not Run | |
| TC-CMP-02 | Enum values render correctly | All `PendingTradeStatus`/`PendingTradeResolution`/`PendingReasonCode`/`HeldTradeSource` values | 1. Inspect | Every enum value has human-readable copy, none fall through to a raw enum string | P2 | Not Run | |
| TC-CMP-03 | Holding Rebuild/Corrections fields render | Real differences/corrections data | 1. Inspect | `HoldingDifference`/`HoldingRebuildResult`/`HoldingCorrectionResponse` fields all render correctly | P2 | Not Run | |
| TC-CMP-04 | Corporate action leg fields render per kind | One action per leg `kind` | 1. Inspect | Each kind's specific fields (ratio, cashPerUnit, faceValueTo, callAmount/callDueDate, lapseDate) render correctly | P2 | Not Run | |
| TC-CMP-05 | `DraftView.holdingsChanged` fields render | A stale draft | 1. Inspect banner copy against raw `since`/`accountHolderId`/`correctionIds` | Fields reflected correctly (e.g. the "since" date shown matches) | P3 | Not Run | |

## Error Handling
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-ERR-01 | 400 on resolve | Invalid payload (simulate via devtools if needed) | 1. Trigger | Error message shown via `extractErrorMessage`, not a raw stack/blank screen | P2 | Not Run | |
| TC-ERR-02 | 401 session expiry mid-action | Expire the session token during a mutating call | 1. Trigger any mutation (resolve/release/rebuild/perform) after expiry | Existing app-wide session-expiry handling kicks in (redirect/re-auth), not a silent hang | P2 | Not Run | |
| TC-ERR-03 | 403 on an admin-only call | A non-super-user somehow calls a Holding Rebuild endpoint directly | 1. Trigger (API client or devtools) | Handled gracefully, consistent with existing 403 handling elsewhere | P3 | Not Run | |
| TC-ERR-04 | 404 — pending trade no longer exists | Resolve an id that was already deleted/migrated away | 1. Trigger | Clear error shown; subsequent list refresh recovers cleanly | P2 | Not Run | |
| TC-ERR-05 | 409 conflict | Resolve an already-differently-resolved trade (also covered by TC-FN-PT-16) | 1. Trigger | Clear conflict message, not a generic failure | P2 | Not Run | |
| TC-ERR-06 | 500 on any new endpoint | Force a server error | 1. Trigger on Pending Trades / Holding Rebuild / Corrections / Perform | `ui-alert` danger shown; Retry available where the screen has one | P2 | Not Run | |
| TC-ERR-07 | Network failure (offline) | Disable network mid-action | 1. Go offline 2. Click Release (or similar) | Error shown, no partial/inconsistent UI state (e.g. no phantom "success") | P2 | Not Run | |
| TC-ERR-08 | Slow response | Throttle network (e.g. "Slow 3G") | 1. Perform any mutating action | Loading state displays throughout; no premature timeout, no duplicate request fired | P2 | Not Run | |
| TC-ERR-09 | Double-submit prevention | Any mutating button | 1. Rapid double-click Resolve/Release/Rebuild | Button disables on first click; exactly one request fires | P1 | Not Run | |

## Security
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-SEC-01 | Holding Rebuild route guarded | A non-super-user account | 1. Navigate directly to the admin Holding Rebuild tab/URL | Blocked by `superUserGuard`, same as other admin tabs | P1 | Not Run | |
| TC-SEC-02 | No sensitive data leaks into the URL beyond the expected email path param | — | 1. Inspect the Holding Rebuild request URLs | Only the target email appears as the documented path variable; no additional PII/financial data appended to any URL | P2 | Not Run | |
| TC-SEC-03 | No unexpected persistence to local/session storage | — | 1. After using Pending Trades / Holding Rebuild / Corrections, inspect `localStorage`/`sessionStorage` | No new sensitive data persisted beyond existing app session conventions | P2 | Not Run | |
| TC-SEC-04 | XSS via free-text fields | A `note` on `RECORD_CORRECTED` containing `<script>alert(1)</script>`-style text | 1. Submit, then view it rendered back | Renders as literal text, never executes | P1 | Not Run | |
| TC-SEC-05 | Token expiry during Holding Rebuild execute | Expire token mid-flow | 1. Trigger execute after expiry | Existing session-expiry handling triggers; rebuild does not silently "succeed" against an unauthenticated request | P2 | Not Run | |
| TC-SEC-06 | Demo-account mutation blocking (quarterly perform) | Signed in as the fixed demo account | 1. Attempt quarterly perform | Blocked client-side exactly as before this feature — unchanged behaviour | P1 | Not Run | Critical regression check |

## UI Consistency, Responsiveness & Accessibility
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-UI-01 | Design-system token consistency | All 5 new/changed screens | 1. Visually compare against existing pages (colors, spacing, type) | No new/inconsistent tokens — matches `docs/design-system.md` throughout | P3 | Not Run | |
| TC-UI-02 | Mobile viewport (~375px) | Pending Trades, Holding Rebuild differences, Holding Corrections | 1. Resize to mobile width | Tables/panels stack or scroll per the existing responsive pattern, no horizontal overflow | P2 | Not Run | |
| TC-UI-03 | Confirm dialogs are keyboard-accessible | `NOT_A_TRADE`/`SAME_TRADE`/Rebuild-execute dialogs | 1. Open a dialog 2. Press Escape 3. Tab through its buttons | Escape dismisses; focus is trapped inside the dialog while open, consistent with existing `ConfirmDialogService` behaviour | P2 | Not Run | |

## Regression
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-REG-01 | All Actions tab unaffected | — | 1. Use All Actions as before (list, paginate) | Behaves exactly as before this feature, aside from the new leg/perform-result display | P2 | Not Run | |
| TC-REG-02 | Add Action tab unaffected | Super-user | 1. Submit a new corporate action | Identical payload/behaviour to pre-feature (also covered by TC-FN-CA-07) | P1 | Not Run | |
| TC-REG-03 | Remaining tab order/labels correct | `TempCorporateTabsComponent` | 1. Open the host page | 4 tabs in the expected order: Pending Trades, All Actions, Add Action, Corrections | P3 | Not Run | |
| TC-REG-04 | Non-Fyers broker upload flows unaffected | ZERODHA/UPSTOX files | 1. Upload as before | Completely unaffected by the new Fyers-only guard | P2 | Not Run | |
| TC-REG-05 | `upload-transactions` pre-upload blocker still works | A user with open pending trades | 1. Attempt an upload that should be blocked/warned | Still correctly blocks/warns, now sourced from `PendingTradeService.getOpenPendingCount` instead of the legacy counts | P1 | Not Run | Confirms the second legacy dependency found during Phase 4 was migrated correctly |
| TC-REG-06 | Unrelated Tax Filing workspace features unaffected | A non-stale draft | 1. Load/edit/transition a draft's status, use other panels | All continue to work exactly as before; only the (absent) banner is new | P2 | Not Run | |
| TC-REG-07 | Out-of-scope native `<select>` left untouched | `holdings-reconciliation-panel.component.ts` | 1. Inspect this one remaining native `<select>` | Still a native `<select>`, not accidentally migrated or broken — confirmed out of scope at Discovery/Planning | P3 | Not Run | |
| TC-REG-08 | Two pre-existing, out-of-scope bugs are unchanged (not fixed, not worsened) | `broker-charges` signal/`ngModel` quirk; `itr-workspace-panel` `(clicked)` handlers | 1. Exercise Broker Charges simulation end to end 2. Click the affected `itr-workspace-panel` buttons | Broker Charges simulation still functions (bug present but not newly broken); the `(clicked)` buttons remain inert exactly as before — both now tracked as separate backlog chores, not fixed here | P2 | Not Run | See `docs/BACKLOG.md` new rows for the follow-up chores |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | Initial Phase 5 manual test checklist: 130 cases (47 P1 / 65 P2 / 18 P3) across Functional (all 8 journeys/7 screens), Validation, API Integration, Backend–UI Compatibility, Error Handling, Security, UI Consistency/Responsiveness/Accessibility, and Regression. All results `Not Run` — execution not yet performed. |
