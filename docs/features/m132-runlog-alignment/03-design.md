# Design — Backend `m1.32-runlog` Full Alignment (`m132-runlog-alignment`)

| Field | Value |
|---|---|
| Slug | `m132-runlog-alignment` |
| Design System | `docs/design-system.md` (existing tokens, `<ui-select>`, `<ui-button>`, `<ui-badge>`, `<ui-alert>`, `ConfirmDialogService`) |
| Date | 2026-12-16 |

---

## 1. User App (`/investments-tracking` → `TempCorporateTabsComponent`)
Adds a 4th tab **`Movements & Transfers`** with a clean sub-toggle:
- **Sub-view 1 — Security Movements (`SecurityMovementsPanelComponent`):**
  - Record form: `Reason` (`IPO_CREDIT`, `ESOP_CREDIT`, `GIFT`, `FAMILY_TRANSFER`), `Direction` (`CREDIT` / `DEBIT`), `Broker`, `Asset Type`, `Account Holder`, `Stock Code`, `Quantity`, `Movement Date`, optional `Unit Cost` / `Total Cost` / `Charges` / `Notes`, conditional `Allotment / Transfer Date` (ESOP/Transfer), and conditional `Previous Owner Acquisition Date` + `Counterparty Holder` (Gift / Family Transfer).
  - Filterable recorded movements list below (filter by reason / stock code).
- **Sub-view 2 — Custody Transfers (`CustodyTransfersPanelComponent`):**
  - Record form: `From Broker` ≠ `To Broker`, `Asset Type`, `Account Holder`, `Stock Code`, `Quantity`, `Transfer Date`, optional `DP Charge`, `Notes`, optional comma-separated `Source Lot IDs`.
  - Recorded transfers list with toggleable `includeVoided`, expandable moved-lot links (`sourceLotId → destinationLotId`, `movedQuantity`, `originalAcquisitionDate`, `unitCost`), and Danger-confirmed **Undo** button.

---

## 2. Admin Portal (`/admin/corporate-actions` & `/admin/charges`)
- **`/admin/corporate-actions` (`AdminCorporateActionsComponent`):**
  - Adds a 3rd tab **`Staged Review Queue`** (`StagedCorporateActionsPanelComponent`):
    - **Import Exchange CSV** card: `Exchange` (`NSE` / `BSE`), `Held Only` checkbox (default `true`), `.csv` file picker, Import button → 4-count receipt (`Staged`, `Duplicate`, `Not Held`, `Non-Structural`).
    - **Staged Queue** table: filter by `PENDING_REVIEW` / `PROMOTED` / `REJECTED`, pagination, **Promote** (parses `proposedPayloadJson` into `CorporateActionDto` with editable stockCode/type/dates/ratio before confirming) and Danger-confirmed **Reject** (requires review note).
  - **`AddCorporateActionComponent`:** Includes all 7 new `CorporateActionType` options + tender window dates (`windowOpens`, `windowCloses`, `windowSettles`, `announcementDate`) for `BUYBACK`.
- **`/admin/charges` (`AdminConsoleComponent`):**
  - Adds **Instrument Profile Drift Monitor** card right below Schedule Drift Monitor: lists drifted fund/scheme profiles (`stockCode`, `startDate`, `fileName`, `differingFields`) with Danger-confirmed **Apply Shipped** action.

---

## Follow-up Design Notes (`WI-6`, 18 Dec 2026)
- **Zerodha IPO Credit Dates (`BrokerTradebookUploadComponent`):** Compact optional card shown when `brokerName === 'ZERODHA'` and a file is selected, with `+ Add IPO Credit Date` adding `(Symbol, <ui-date-picker>, Remove)` rows using existing `bg-surface/60 border-border rounded-xl` tokens.
- **Staged Import Skipped Codes:** Compact mono list under the 4-card import receipt whenever `skippedNotHeldCodes.length > 0`.
- **Shared Calendar Consistency:** All 10 remaining native `type="date"` inputs in `m132` panels replaced with `<ui-date-picker>` so the entire application uses one WealthLens dark-theme calendar.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Created Phase 3 design for all 4 `m1.32-runlog` alignment areas. |
| 1.1 | 2026-12-18 | Added design notes for Zerodha IPO credit dates, skipped codes display, and `<ui-date-picker>` consistency. |
