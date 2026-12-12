# Phase 1 — Discovery: W-540 Unified Pending Trades, Holding Rebuild, Corporate Action Legs & Fyers Guard (`w540-pending-trades-rebuild-alignment`)

- **Feature slug:** `w540-pending-trades-rebuild-alignment` (Row `#26`)
- **Track:** Feature
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens`
  - `master` at `b71fcd9` (unchanged since intake)
  - `m1.29-runlog` **pinned per `Q1` approval at `c040c49b`** — audited below at that exact commit (`git checkout c040c49b`)
  - ⚠️ **Branch has moved since intake.** `origin/m1.29-runlog` is now at `d3f39b56`, 4 commits ahead of the approved `c040c49b` pin, including `W-540e1: replay opening holdings at the ex-date — D-1350` (not audited; out of the approved `Q1` scope). See **Q1-OPEN** below.
- **Frontend baseline:** `origin/development` at `bf09b63` (PR #54 merged) — current working branch is `feature/broker-tradebook-upload-simplify`; **Phase 4 must branch from `development` at `bf09b63`, not from the current branch.**

---

## 1. Plain-Language Summary

Five independent pieces of backend work are ready to be wired into the UI:

1. **Fyers Excel-resave guard** — purely client-side. When a Fyers `.csv` has been opened and re-saved by Excel, Excel silently breaks the exact text format the backend parser requires (CRLF line endings, `AM/PM` stripped from timestamps, trailing `.00` stripped from numbers, `="12345"` order-id formulas evaluated to bare numbers). Today the user only finds out after uploading, via a generic row-level `400` from the backend. The guard should catch the tell-tale signs **before** upload and warn the user to re-export from Fyers instead of opening the file in Excel.
2. **Unified Pending Trades** — one new backend store (`pending_trades`) and one new controller replace what used to be two separate, unrelated things in the UI: "Temporary Transactions" (trades waiting for a corporate action) and "Held Trades" (trades the owner must answer because they look like a duplicate). Both now live in the same table and the same 4 endpoints, with one consistent `resolution` vocabulary (`RECORD`, `RECORD_CORRECTED`, `NOT_A_TRADE`, `SAME_TRADE`) usable per row **or** per group of rows that share a holding key.
3. **Corporate Action typed legs + structured perform result** — a corporate action can now carry one or more typed "legs" (`TO_INSTRUMENT`, `CASH_PER_UNIT`, `FACE_VALUE_TO`, `CALL`, `LAPSE`) describing exactly what it does to a holding, and quarterly "Perform" now returns a structured breakdown of every action it considered — performed / already performed / skipped, and why — instead of an opaque success message.
4. **Holding Rebuild (admin) & Holding Corrections (user)** — a super-user tool to dry-run every place a user's replayed trade history disagrees with what's stored, and to rebuild one holding key at a time (showing before/after lots and realised gains); plus a read-only history for the user themselves of every correction that touched their holdings, and a draft-staleness flag so a Tax Filing draft can say "a holding you're taxed on changed since you computed this."
5. **(`Q2`, approved) App-wide `<ui-select>`** — a reusable, `ControlValueAccessor`-based wrapper around PrimeNG's already-installed-but-unused `<p-select>`, replacing the 16 files / 45 raw `<select>` elements across the app with one themed, accessible component — mirroring the existing `<ui-input>` pattern exactly.

Who can use what: items 1–3 are for any signed-in user (corporate-action *creation/editing/deleting/single-perform* stays `SUPER_USER`-only, unchanged); item 4's rebuild/dry-run is `SUPER_USER`-only (an admin tool, keyed by target user email), while reading one's own holding corrections is any signed-in user; item 5 touches every role equally since it is a pure UI primitive.

---

## 2. Endpoints

| Method | Path | Purpose | Auth/roles | Notes |
|---|---|---|---|---|
| `GET` | `/api/v1/me/portfolio/pending-trades?status=&page=&size=` | List the caller's pending trades | Any signed-in user | **New (W-540b2).** `status` optional, defaults to `PENDING`. Server forces sort `transactionDate, executedAt, fileRow` — any client sort param is ignored. |
| `POST` | `/api/v1/me/portfolio/pending-trades/{id}/resolution` | Resolve one pending trade | Any signed-in user | **New.** Body: `PendingTradeResolutionRequest`. |
| `POST` | `/api/v1/me/portfolio/pending-trades/groups/{groupId}/resolution` | Resolve every row of a group in one call | Any signed-in user | **New.** Same body shape; `quantity`/`price` corrections are rejected when the group has more than one row. |
| `POST` | `/api/v1/me/portfolio/pending-trades/release` | Release every row that is no longer blocked (redrive) | Any signed-in user | **New.** No body. Internally also redrives legacy `TEMPORARY` transactions — see **R1-OPEN**. |
| `GET` | `/api/v1/me/portfolio/held-trades?page=&size=` | ⚠️ **Legacy** — list held trades | Any signed-in user | **Unchanged**, but its table (`held_trades`) is **frozen read-only** by the `V48` migration until a future `W-540m`. Still live today; see **R1-OPEN**. |
| `POST` | `/api/v1/me/portfolio/held-trades/{id}/answers` | ⚠️ **Legacy** — answer a held trade | Any signed-in user | **Unchanged.** Writes into the frozen table; new trades no longer land here (they land in `pending_trades`). |
| `GET` | `/api/v1/me/portfolio/temporary-transactions` | ⚠️ **Legacy** — list temporary transactions | Any signed-in user | **Unchanged**, same freeze caveat. |
| `POST` | `/api/v1/me/portfolio/temporary-transactions/redrive` | ⚠️ **Legacy** — redrive temporary transactions | Any signed-in user | **Unchanged.** Still internally called by the new `pending-trades/release`. |
| `GET` | `/api/v1/me/corporate-actions` / `/{id}` | List / get corporate actions | Any signed-in user | **Changed response shape** — now includes `legs`, `announcementDate`, `windowOpens`, `windowCloses`, `windowSettles`. URL unchanged. |
| `POST` | `/api/v1/admin/corporate-actions` | Create a corporate action | `SUPER_USER` | **Changed request shape** — accepts optional `legs`; **if omitted, the backend derives canonical legs itself** from the existing legacy fields (`ratio`, `allotmentDate`, `demergerDetail`, etc.) for `STOCK_SPLIT`, `BONUS`, `NAME_OR_SYMBOL_CHANGE`, `ISIN_CHANGE`, `DEMERGER`. **The Add-Corporate-Action form needs no new input fields for these types** — see **Finding F1** below. `DIVIDEND`/`BUYBACK`/`RIGHTS_ISSUANCE` get no legs unless the UI sends them explicitly (they are not perform-eligible anyway). |
| `PATCH` | `/api/v1/admin/corporate-actions/{id}` | Change priority | `SUPER_USER` | Unchanged. |
| `DELETE` | `/api/v1/admin/corporate-actions/{id}` | Delete | `SUPER_USER` | Unchanged. |
| `PUT` | `/api/v1/admin/corporate-actions/{id}/perform` | Perform one action by id (today: `NAME_OR_SYMBOL_CHANGE` only) | `SUPER_USER` | **Unchanged** — still returns plain `text/plain`, **not** the new structured result. Used today by `corporate-action-list`'s "Apply now" button. |
| `PUT` | `/api/v1/me/corporate-actions/perform?allBrokers=` | Perform every due action for a quarter, per broker or all brokers | Any signed-in user (demo account blocked client-side) | **Response shape changed** — now returns `CorporateActionPerformResult` (structured JSON), not an echo of the request. **The frontend already calls the correct URL but mis-types the response** — see **Finding F2**. |
| `GET` | `/api/v1/admin/portfolio/users/{email}/holding-rebuild/differences?page=&size=` | Dry-run: every stored-vs-replayed difference for a user | `SUPER_USER` | **New.** `{email}` is a path variable — the admin must already know/enter the target user's email (no lookup-by-list endpoint exists). |
| `POST` | `/api/v1/admin/portfolio/users/{email}/holding-rebuild` | Rebuild one holding key (stock + broker + account holder) | `SUPER_USER` | **New.** Body: `HoldingRebuildRequest`. Returns before/after figures in one response. |
| `GET` | `/api/v1/me/portfolio/holding-corrections?page=&size=` | The caller's own holding-correction history, newest first | Any signed-in user | **New.** |
| *(no new endpoint)* | Tax Filing draft payload (`GET`/`PUT` on the existing draft routes) | Draft now carries `holdingsChanged` | Any signed-in user | **New field only**, not a new route — see **Finding F3**. |

All endpoints above follow the existing `/api/v1/{public|me|admin}/{module}` convention (`ApiZones`) and the existing RFC 9457 `ProblemDetail` error shape already documented in prior features' discovery docs — no change to error conventions.

---

## 3. Per-Endpoint Detail

### 3.1 Pending Trades (`W-540b2`)

**`PendingTradeResponse`** (list item):
```
id, status, reasonCode, reason, resemblesId?, groupId?, source, fileName?, fileRow?,
stockCode, stockName?, assetType?, brokerName, accountHolderId, accountHolder?,
transactionType, transactionDate (yyyy-MM-dd), quantity, price,
resolution?, resolvedBy?, resolvedAt?, resolutionNote?
```
**Enums:**
- `status`: `PENDING` · `RECORDED` · `NOT_A_TRADE` · `SAME_TRADE`
- `reasonCode`: `RESEMBLES_RECORDED` · `WAITING_BEHIND` · `AWAITING_CORPORATE_ACTION` · `REFUSED_ON_RELEASE`
- `resolution` (request & response): `RECORD` · `RECORD_CORRECTED` · `NOT_A_TRADE` · `SAME_TRADE`
- `source`: `BROKER_IMPORT` · `BY_HAND` (unchanged from legacy `HeldTradeSource`)

**`PendingTradeResolutionRequest`** (request body for both resolve endpoints):
```
resolution: PendingTradeResolution   (required)
quantity?: number                    (RECORD_CORRECTED only, > 0; rejected on multi-row groups)
price?: number                       (RECORD_CORRECTED only, >= 0; rejected on multi-row groups)
corporateActionId?: string           (RECORD_CORRECTED only, optional even then)
note?: string
```
Validation (server, `400 BAD_REQUEST`):
- `RECORD_CORRECTED` requires at least one of `quantity` / `price` / `corporateActionId`; any other resolution must send none of them.
- `quantity` must be `> 0`; `price` must be `>= 0`.
- Correcting `quantity`/`price` on a **group** with more than one row is refused — only a single row may take a numeric correction; a group may still be resolved as a whole with `RECORD` / `RECORD_CORRECTED` (via `corporateActionId` only) / `NOT_A_TRADE` / `SAME_TRADE`.
- Resolving an already-resolved row/group with the **same** resolution is idempotent (`alreadyResolved: true`, `200`); with a **different** resolution it is a `400` conflict ("already resolved as X … cannot be resolved as Y").
- A `WAITING_BEHIND` row cannot be resolved while an earlier row of the same holding key is still open (`requireNotBlockedBehindEarlier`) — `400`.

**`PendingTradeResolutionResponse`:**
```
id?, groupId?, status, resolution, alreadyResolved: boolean, releasedCount: number, message: string
```
(`id` is `null` on the group-resolve response; `groupId` is `null` on the single-row response.)

**`PendingTradeReleaseResponse`** (from `POST .../release`):
```
recorded: string[], stillPending: string[], failed: Record<id, reasonMessage>, message: string
```

**Status transitions (Mermaid):**
```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> RECORDED: resolution = RECORD / RECORD_CORRECTED
    PENDING --> NOT_A_TRADE: resolution = NOT_A_TRADE
    PENDING --> SAME_TRADE: resolution = SAME_TRADE
    RECORDED --> [*]
    NOT_A_TRADE --> [*]
    SAME_TRADE --> [*]
    note right of PENDING
      reasonCode explains *why* it is pending:
      RESEMBLES_RECORDED, WAITING_BEHIND,
      AWAITING_CORPORATE_ACTION, REFUSED_ON_RELEASE
    end note
```
Resolving an anchor row (or group) also auto-releases every `WAITING_BEHIND` row stacked behind the same holding key, in file order, recording each as-is unless it also resembles an existing trade (held again) or fails validation (held again, with a reason).

### 3.2 Corporate Action Legs & Perform Result (`W-540c2`, `W-540d3b`)

**`CorporateActionLegDto`** (request & response, one entry per leg, used in both `CorporateActionDto.legs` on create/update and `CorporateActionResponse.legs` on read):
```
kind: CorporateActionLegKind
targetStockCode?, targetStockName?, targetIsin?: string
ratio?: string                 (TO_INSTRUMENT)
costSharePercent?: BigDecimal  (TO_INSTRUMENT, demerger cost-split; must sum to 100 across a demerger's instrument legs)
creditedOn?: date              (TO_INSTRUMENT)
cashPerUnit?: BigDecimal       (CASH_PER_UNIT, must be > 0)
faceValueTo?: BigDecimal       (FACE_VALUE_TO, must be > 0)
callAmount?: BigDecimal, callDueDate?: date   (CALL, both required together)
lapseDate?: date               (LAPSE, required)
```
`kind` enum: `TO_INSTRUMENT` · `CASH_PER_UNIT` · `FACE_VALUE_TO` · `CALL` · `LAPSE`.

**Per-type leg rules the backend enforces** when legs are sent explicitly (relevant if a future UI ever lets a super-user override the derived legs):
| Type | Rule |
|---|---|
| `STOCK_SPLIT` | ≥ 1 `TO_INSTRUMENT` leg; each leg's `ratio` must parse as a split ratio. |
| `BONUS` | ≥ 1 `TO_INSTRUMENT` leg; `ratio` must be a whole-number ratio (`[1-9]\d*:[1-9]\d*`). |
| `DEMERGER` | ≥ 2 `TO_INSTRUMENT` legs (parent + each demerged child); every leg's `costSharePercent` must sum to exactly `100`. |
| `NAME_OR_SYMBOL_CHANGE` | Exactly one `TO_INSTRUMENT` leg naming `targetStockCode` **and** `targetStockName`. |
| `ISIN_CHANGE` | Exactly one `TO_INSTRUMENT` leg naming `targetIsin`. |
| `DIVIDEND` / `BUYBACK` / `RIGHTS_ISSUANCE` | Any kind-valid legs accepted; no shape requirement (these are recorded, not applied/rebuilt). |

**`CorporateActionDto`** gained since the last audit (fields the existing `CorporateActionDto` frontend model is missing): `announcementDate`, `windowOpens`, `windowCloses`, `windowSettles` (all `LocalDate`; window chronology validated server-side: opens ≤ closes ≤ settles), `legs: CorporateActionLegDto[]`.

**`CorporateActionPerformResult`** (new response of `PUT /api/v1/me/corporate-actions/perform`):
```
actions: PerformedAction[]
```
```
PerformedAction: {
  corporateActionId, type, stockCode,
  recordDate (yyyy-MM-dd), brokerName,
  outcome: PERFORMED | ALREADY_PERFORMED | SKIPPED,
  reason?: string,                 // set when ALREADY_PERFORMED or SKIPPED
  holdings: HoldingOutcome[]        // empty unless outcome = PERFORMED
}
HoldingOutcome: {
  stockCode, brokerName, accountHolderId,
  status: HoldingRebuildStatus,     // REBUILT | UNCHANGED | REFUSED_NOT_REPLAYED | REFUSED_V1_FLOW
  reason?: string
}
```
One `PerformedAction` entry per **(action, broker)** pair considered for the requested quarter — i.e. `allBrokers=true` yields multiple entries per action, one per `BrokerName`. `SKIPPED`'s `reason` currently references the **legacy** redrive path verbatim ("redrive it at `POST /api/v1/me/portfolio/temporary-transactions/redrive`") — see **R2-OPEN**.

**Finding F1:** Because `CorporateActionLegShapes.resolveAndValidate` derives canonical legs automatically from the existing legacy fields when the `legs` array is omitted, the **Add Corporate Action form needs no new input fields** for `STOCK_SPLIT` / `BONUS` / `NAME_OR_SYMBOL_CHANGE` / `ISIN_CHANGE` / `DEMERGER` — it can keep sending exactly what it sends today. New UI work here is **read-side only**: show `legs` on `corporate-action-list`'s detail view, and surface the structured perform result.

**Finding F2:** `CorporateActionService.performBatchCorporateActions` in `corporate-action.service.ts:76-96` already calls the **correct** URL (`PUT /api/v1/me/corporate-actions/perform`) and the correct `allBrokers` query param, but its return type is declared `Observable<CorporateActionPerformDto>` (the request echo type) — the real backend response is `CorporateActionPerformResult`. Only the TypeScript model/typing is stale, not the call itself.

### 3.3 Holding Rebuild & Holding Corrections (`W-540d1a`, `W-540d2a/b`)

**`HoldingDifference`** (one row of the dry-run list):
```
stockCode, brokerName, accountHolderId,
kind: LOT | OUTCOME | NOT_REPLAYED,
id: string,            // the lot's buy txn id / the sale's txn id / the stock code for NOT_REPLAYED
field: string,         // which fact differs
stored: string, replayed: string,
hasV1OrFlowlessTrade: boolean   // the holding carries a pre-W-283a1 / V1-flow trade — differences here read against V1's rules
```

**`HoldingRebuildRequest`** (body, `POST .../holding-rebuild`): `{ stockCode, brokerName, accountHolderId }` — all required.

**`HoldingRebuildResult`:**
```
status: REBUILT | UNCHANGED | REFUSED_NOT_REPLAYED | REFUSED_V1_FLOW
reason?: string                       // set when refused
differences: HoldingDifference[]      // as the dry run would list for this key
before: { lots: LotFigure[], realisedGainByYear: Record<yearLabel, number> }
after: { ...same shape... }           // equal to `before` unless status = REBUILT
LotFigure: { stockCode, brokerName, quantity, price }
```

**`HoldingCorrectionResponse`** (one page item of `GET .../holding-corrections`):
```
id, stockCode, brokerName, accountHolderId,
fromDate (yyyy-MM-dd),
quantityBefore, quantityAfter,
realisedGainBefore: Record<yearLabel, number>,
realisedGainAfter: Record<yearLabel, number>,
createdAt (ISO datetime with Z)
```

No new enums beyond `HoldingRebuildStatus` and `HoldingDifferenceKind` (both listed above) and the existing `BrokerName`.

### 3.4 Tax Filing Draft Staleness (`W-540d4`)

**Finding F3:** The frontend's `DraftView.staleness?: DraftStaleness` (`stale?`, `reason?`) is a **pre-existing, unrelated** field (always `null` in every current usage — `itr-workspace.service.ts:54` and all specs) and is never rendered in any template. `W-540d4` adds a **separate, new** field, not an extension of it:
```
DraftView.holdingsChanged?: {
  since: string          // ISO datetime, UTC, when the first correction was seen
  accountHolderId: string
  correctionIds: string[]  // every holding-correction id seen since, oldest first
} | null
```
Set when a holding the draft's tax profile is taxed on is corrected (via Holding Rebuild); cleared only when the draft is computed again. No new endpoint — this rides on the existing draft read model (`DraftView`, in `itr-workspace.model.ts`). The UI has **zero existing rendering** for either staleness concept today — this is a wholly new surface in whichever Tax Filing component shows `DraftView` (`itr-workspace-panel`, `itr-computation-panel`, etc. — exact placement is a Phase 2 decision).

### 3.5 Fyers Excel-Resave Guard

No backend endpoint — the guard is a purely client-side pre-upload check. The backend's `FyersTradebook` parser (unchanged) enforces, byte-for-byte:
| Rule | Exact backend requirement | What Excel's resave typically breaks |
|---|---|---|
| Encoding | Strict UTF-8 (`CodingErrorAction.REPORT`) | Excel may resave as a different codepage |
| Date & time | `dd MMM uuuu, hh:mm:ss a` e.g. `02 Apr 2025, 12:38:01 PM` (locale `ENGLISH`, strict) | Excel auto-reformats the cell and/or strips `AM`/`PM` |
| Numbers | `\d{1,3}(,\d{3})*\.\d{2}` — always 2 decimals, comma-grouped thousands | Excel strips trailing `.00` on whole numbers |
| Order IDs | `="(\d+)"` (a literal spreadsheet formula string) | Excel evaluates the formula to a bare number, dropping the `="..."` wrapper |
| Header row | Exact 11-column header match, including trailing `OMS order ID` | A trailing `\r` (CRLF) on the last field of the header line breaks the exact-equality check → "No Fyers tradebook header found" |

A resave in Excel most commonly introduces CRLF (`\r\n`) line endings; because the backend splits strictly on `\n`, a trailing `\r` lands on the **last column of every row** (`OMS order ID`), breaking that column's `="..."` check first. These five signatures are exactly what a client-side pre-upload scan should test for on a selected `FYERS` file, **before** parsing/upload, to warn early rather than let the user hit a row-level `400` after upload.

---

## 4. Data Relationships

```mermaid
erDiagram
    PENDING_TRADES {
        string id
        string status
        string reasonCode
        string groupId
        string resemblesId
    }
    CORPORATE_ACTIONS {
        string id
        string type
    }
    CORPORATE_ACTION_LEGS {
        string corporateActionId
        string kind
    }
    HOLDING_CORRECTIONS {
        string stockCode
        string brokerName
        string accountHolderId
    }
    TAX_DRAFTS {
        string id
        string holdingsChanged
    }

    CORPORATE_ACTIONS ||--o{ CORPORATE_ACTION_LEGS : "has"
    PENDING_TRADES }o--o| CORPORATE_ACTIONS : "AWAITING_CORPORATE_ACTION reasonCode references"
    PENDING_TRADES }o--o{ PENDING_TRADES : "groupId groups rows of the same holding key"
    PENDING_TRADES }o--o| PENDING_TRADES : "resemblesId / WAITING_BEHIND points at an earlier row"
    CORPORATE_ACTIONS ||--o{ HOLDING_CORRECTIONS : "perform → rebuild produces"
    HOLDING_CORRECTIONS }o--|| TAX_DRAFTS : "marks taxed drafts holdingsChanged"
```
`pending_trades` replaced both `held_trades` (frozen read-only) and `transactions(status='TEMPORARY')` (migrated rows deleted) via the `V48` migration — it is the single source of truth for anything a user still has to answer or that is waiting on a corporate action.

---

## 5. What the UI Can Use — Current-State Audit

| Area | Current state | Replaces / extends |
|---|---|---|
| **Temp Transactions + Held Trades** | `TempCorporateTabsComponent` (`investments-tracking/components/temp-corporate-tabs/`) hosts 4 tabs: `TempTransactionsTableComponent` (calls `getTemporaryTransactions` + `redriveTemporaryTransactions` + the quarterly perform form), `HeldTradesTableComponent` (calls `getHeldTradesPage` + `answerHeldTrade`, `SAME_TRADE`/`DIFFERENT_TRADE`), `AddCorporateActionComponent`, `CorporateActionListComponent`. | All of `TempTransactionsTableComponent` + `HeldTradesTableComponent`'s *data* calls are superseded by the 4 `pending-trades` endpoints; the quarterly-perform sub-form inside `TempTransactionsTableComponent` stays (it calls the still-current `.../corporate-actions/perform`), just needs the result-handling updated per F2. |
| **Corporate Actions** | `CorporateActionDto` (`shared/models/corporate-action.model.ts`) has no `legs`, `announcementDate`, `windowOpens/Closes/Settles`. `CorporateActionService.performSingleCorporateAction` → `PUT /api/v1/admin/corporate-actions/{id}/perform`, `responseType: 'text'` (unchanged, stays text). `performBatchCorporateActions` → correct URL, wrong response type (F2). | Model needs the 4 new fields + `legs`; perform-result handling in `temp-transactions-table`/`corporate-action-list` needs updating for the structured result. |
| **Admin console** | `AdminConsoleComponent` (`features/admin/pages/admin-console/`) has 5 `TabItem`s: Tax Jobs, Gazette Watch, Charges Admin, DPDP Privacy, Holdings & Instruments — **no existing "P&L Rebuild" or "Holding Rebuild" tab**; that name in `BACKLOG.md` row `#19` was aspirational and was never built. **Charges Admin**'s free-text-email lookup (`chargesUserEmail` + 3 lookup buttons) is the closest existing pattern for "enter a target user, then look something up"; **Gazette Watch**'s shipped-vs-stored "drift list + apply" (`loadScheduleDrift`/`applyShippedSchedule`) is the closest pattern for "list differences, then act on one." A new 6th tab would follow the same `TabItem[]` + `signal<AdminTab>` pattern. `superUserGuard` (`core/guards/role.guard.ts`) already gates the whole `/admin` route. | Holding Rebuild tab is **entirely new** UI; no existing component to extend. |
| **Tax Filing draft staleness** | `DraftView.staleness` exists in the model and service (`itr-workspace.model.ts`, `itr-workspace.service.ts`) but is **never read in any template** — confirmed by grep across every `.ts`/`.html` in `features/tax-filing`. | `holdingsChanged` is a wholly new field needing wholly new UI; no existing staleness banner/badge to extend. |
| **Native `<select>` inventory (`Q2`)** | 45 occurrences across 16 files: `broker-charges.component.html` (8), `itr-profile-references-panel.component.html` (6), `broker-import-panel.component.html` (4), `tax-profiles-panel.component.html` (4), `property-sales-panel.component.html` (3), `itr-computation-panel.component.html` (3), `itr-workspace-panel.component.html` (3), `admin-instruments-panel.component.html` (2), `calculators.component.html` (2), `held-assets-panel.component.html` (2), `itr-documents-panel.component.html` (2), `tax-filing.component.html` (2), and 1 each in `admin-privacy-panel`, `admin-console`, `itr-salary-import-panel`, `account-holders-panel`. All use `[(ngModel)]` with the same hand-rolled class string (`w-full rounded-lg border border-border bg-surface-alt px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent`). | PrimeNG's `SelectModule` (`p-select`) is **already imported and exported** by `core/prime-ng.module.ts` but currently **unused** anywhere (0 template hits) — confirming the plan to wrap it, not add a new dependency. The sibling `ui-input` (`shared/ui/input/input.component.ts`) is the exact pattern to mirror: selector `ui-input` (not `app-`), standalone, `ControlValueAccessor` via `NG_VALUE_ACCESSOR`/`forwardRef`, auto-id via a module-level `nextId` counter, `@Input() error`/`disabled`. `shared/ui/index.ts` is the barrel to add `ui-select` to. |
| **Fyers upload entry point** | `BrokerTradebookUploadComponent` (`investments-tracking/components/broker-tradebook-upload/`): file selection via `onBrokerFilePicked()` (input/drag-drop) → `validateBrokerFile()` (`upload-validation.util.ts`) → `parsePreview()` (`broker-tradebook-preview.util.ts`). The guard would hook in alongside/after `validateBrokerFile` when `this.brokerName === 'FYERS'`, before `parsePreview` runs. | New client-side check only; no existing resave-detection code anywhere in the repo. |

---

## 6. Gaps, Risks & Open Questions

- **Q1-OPEN — Branch drift.** `origin/m1.29-runlog` is now at `d3f39b56`, 4 commits past the approved `c040c49b` pin (adds `W-540e1`, a `W-551` Flyway-baseline test, and 2 `docs:` commits). Confirm whether Phase 2+ should stay pinned to `c040c49b` (as approved) or move the pin forward — staying pinned is recommended since `W-540e1` was not part of the audited/approved scope.
- **R1-OPEN — Legacy endpoint retirement timing.** `held_trades` is explicitly frozen read-only by the `V48` migration comment ("stays read-only until a future `W-540m`"), but `HeldTradeController`/`TemporaryTransactionsController` are still live, unmarked, and un-deprecated. Should this feature's UI **stop calling** `GET /held-trades`, `POST /held-trades/{id}/answers`, and `GET /temporary-transactions` entirely (switching fully to `pending-trades`), or keep them live until the backend formally removes them at `W-540m`? Recommend asking the backend developer directly rather than assuming.
- **R2-OPEN — Stale message text in `SKIPPED` perform results.** `CorporateActionPerformResult.PerformedAction.reason` for a `SKIPPED` outcome still tells the user to redrive at the **legacy** `POST /api/v1/me/portfolio/temporary-transactions/redrive` rather than the new unified `POST /api/v1/me/portfolio/pending-trades/release`. Should the UI rewrite this message client-side, or is a backend fix expected? Flag to the backend developer; don't silently patch displayed backend text without their sign-off.
- **R3-OPEN — Holding Rebuild target-user selection.** `GET/POST .../users/{email}/holding-rebuild...` requires the admin to already know the exact email; there is no backend search/list-of-users endpoint in this feature's scope. Confirm the Holding Rebuild tab's user-entry UX should mirror Charges Admin's free-text email field (same limitation accepted there) rather than wait for a lookup endpoint.
- **R4-OPEN — Legacy `CorporateActionPerformDto`'s `month` typing.** The frontend's `CorporateActionPerformDto.month: string` and `temp-transactions-table`'s `QUARTERS` constant already match the backend's month-name-to-quarter logic (`JANUARY`/`APRIL`/`JULY`/`OCTOBER`) exactly — confirmed, no change needed, listed here only so Phase 2 doesn't re-derive it.
- **Assumption A1** — `CorporateActionLegDto` validation rules (per-type leg-shape requirements) only bite when the UI sends `legs` explicitly; since Finding F1 shows the Add-Corporate-Action form doesn't need to, Phase 2 is expected to scope the Add form as **unchanged** and put all leg-related UI work on the **read/detail/perform-result** side. Flag if Phase 2 planning disagrees.
- **Assumption A2** — No backend sample/contract exists yet for exactly how a Tax Filing panel should *act* on `holdingsChanged` (e.g., should it block computing, just show a dismissible banner, or require explicit acknowledgement?) — this is a UX decision for Phase 2/3, not something the backend prescribes.
- **No open questions on:** enum parity (`AssetType`, `BrokerName`, `TransactionType`, `HeldTradeSource` are byte-for-byte unchanged from what the frontend already models), pagination/error shape (unchanged `PagedModel` + RFC 9457 `ProblemDetail` conventions already in use), or the `ui-select` target library (PrimeNG `SelectModule` already installed and already exported, just unused).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | Initial Phase 1 Discovery, read-only, covering Pending Trades, Corporate Action Legs/Perform Result, Holding Rebuild/Corrections, Tax Filing draft staleness, Fyers resave guard and the `Q2` `<ui-select>` audit, against backend `master` (`b71fcd9`) + `m1.29-runlog` pinned at `c040c49b`, and frontend `origin/development` (`bf09b63`). |
