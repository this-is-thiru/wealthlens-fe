# Work Items — Backend `m1.32-runlog` Full Alignment (`m132-runlog-alignment`)

Per autonomous Phase 1–5 instructions, **no Git staging, commits, pushes, or PRs** will be performed until after Phase 5 review.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Security Movements Ledger (`W-540h1`, `W-540n1`, `W-526`)** | — | DONE |
| WI-1.1 | Create `security-movement.model.ts`, `SecurityMovementService` (+ spec), and `SecurityMovementsPanelComponent` (+ spec) for IPO, ESOP (allotment date), Gift & Family Transfers (prior-owner date & counterparty), wired under `TempCorporateTabsComponent`. | — | DONE |
| **WI-2** | **Own-Account Custody Transfers (`W-525a`, `W-525b`)** | WI-1 | DONE |
| WI-2.1 | Create `custody-transfer.model.ts`, `CustodyTransferService` (+ spec), and `CustodyTransfersPanelComponent` (+ spec) for recording, listing (with lot links), and Danger-confirmed undoing of own-account transfers, wired under `TempCorporateTabsComponent`. | WI-1.1 | DONE |
| **WI-3** | **Staged Corporate Actions Review Queue & New Action Shapes (`W-540q1`, `W-540q2`, `W-540i1`, `W-540i2`, `W-564`)** | — | DONE |
| WI-3.1 | Update `CorporateActionType` & `CorporateActionDto`, add `StagedCorporateActionService` (+ spec) and `StagedCorporateActionsPanelComponent` (+ spec) in `/admin/corporate-actions`, and update `AddCorporateActionComponent` with new types & buyback window/offer-price fields. | — | DONE |
| **WI-4** | **Charges Instrument Profile Drift (`W-221a`) & Fyers Intraday Hint (`W-570`)** | — | DONE |
| WI-4.1 | Add `ChargeInstrumentDrift`, `getInstrumentProfileDrift()`, and `applyShippedInstrumentProfile()` to `BrokerChargesService` (+ spec), render Instrument Profile Drift card in `/admin/charges`, and update Fyers upload hint in `upload-validation.util.ts`. | — | DONE |
| **WI-5** | **Full Verification, Implementation Notes & Manual Test Checklist** | WI-1..WI-4 | DONE |
| WI-5.1 | Run `npm run format:changed`, `npm run verify`, `npm run test:ci`, `npm run build` (Docker-free, Rule 11), write `04-implementation-notes.md` and `05-manual-test-cases.md` (all `Not Run`), and update `STATUS.md` & `BACKLOG.md`. | WI-1.1..WI-4.1 | DONE |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Initialized `WORK-ITEMS.md` during Phase 0 Intake. |
| 1.1 | 2026-12-16 | Populated `WI-1.1`–`WI-5.1` during Phase 2 Planning. |
| 1.2 | 2026-12-16 | Completed `WI-1.1`–`WI-5.1` (all `IN_REVIEW` pending Phase 5 review & Phase 6 commit/push). |
| 1.3 | 2026-12-16 | Marked `WI-1`–`WI-5` `DONE` for Phase 6 Commit & Push. |
