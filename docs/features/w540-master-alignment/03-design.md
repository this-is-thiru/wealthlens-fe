# Phase 3 — Design: W-540 Master Backend Alignment (`w540-master-alignment`)

- **Feature slug:** `w540-master-alignment` (Row `#30`)
- **Design tokens:** Strictly reuse `docs/design-system.md` (`ui-badge`, `ui-alert`, `ui-button`, `ui-input`, `ui-select`, `ConfirmDialogService`, Lucide icons).

## 1. Key UI Additions & Adjustments
1. **Pending Trades `TENDER` Resolution (`WI-2`):**
   - When `row.reasonCode === 'INSIDE_TENDER_WINDOW'`, include `{ value: 'TENDER', label: 'Tender' }` in the resolution radio cards.
   - Selecting `TENDER` reveals a required `Accepted quantity` `<ui-input type="number">` (pre-filled with `row.quantity`, validated `0 <= acceptedQuantity <= row.quantity`, `0` = tender rejected).
2. **Buyback Optional Ex-Date (`WI-2`):**
   - On `AddCorporateActionComponent`, when `type === 'BUYBACK'`, `Ex-date` label omits the `*` required marker and helper text notes *"Optional for buybacks if only record date is known."*
3. **Holdings Reconciliation Causes & Replayed Qty (`WI-3`):**
   - In the `App Open` cell, when `line.app.replayedQuantity` differs from `line.app.openQuantity`, show a subtle muted caption: `Replayed: X`.
   - Below the status badge (or in a `Likely Causes` column/sub-line), render compact `<ui-badge tone="warning" | "info" | "neutral">` chips for `line.likelyCauses` (`Pending row`, `V1 / flowless trade`, `Action not applied`, `Transfer not recorded`, `Unexplained`).
   - Replace native `<select id="recon-broker">` with `<ui-select>`.
4. **Trade Amendments (`WI-4`):**
   - New `TradeAmendmentsPanelComponent` (mounted inside `TempCorporateTabsComponent` as a 4th tab **"Trade Amendments"** alongside Pending Trades, Corporate Actions, and Holding Corrections):
     - **Form:** Transaction ID (`<ui-input>`), Kind (`VOID` / `AMEND` via `<ui-select>`), Reason (`<ui-input>`, required), and conditional `Quantity`, `Price`, `Transaction Date` fields when `kind === 'AMEND'`. `VOID` prompts `ConfirmDialogService.confirm(..., variant: 'danger')`.
     - **Audit History Table:** Paginated `GET /api/v1/me/transactions/amendments` showing Kind badge (`VOID` danger / `AMEND` warning), Transaction ID, Reason, Before/After JSON summary, and Timestamp.
   - Demo mode shows an informational empty/read-only state and blocks mutations with `403`.

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Initial Phase 3 Design for `w540-master-alignment`. |
