# Phase 4 — Implementation Notes: Simplify Upload Transactions (`broker-tradebook-upload-simplify`)

- **Feature slug:** `broker-tradebook-upload-simplify` (Row `#25`)
- **Branch:** `feature/broker-tradebook-upload-simplify` (branched from verified `origin/development` at `72f5b76`; 9 local commits — not pushed, no PR opened)
- **Rule 7 Waiver (`Q0`):** GRANTED (Vitest `*.spec.ts` executed via `npm run test:ci`)
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Self-Contained Commits Executed (Independently Verified, Tested & Built)

| WI | Commit Hash | Conventional Commit Message | Files |
|---|---|---|---|
| **WI-1** | `ae61db8` | `feat(upload): add broker tradebook file preview parser utility` | 2 (`+340 / -0`) |
| **WI-2** | `1283966` | `refactor(upload): archive Excel template upload into standalone component` | 3 (`+499 / -0`) |
| **WI-3** | `695647d` | `feat(upload): add 3-step BrokerTradebookUploadComponent with live file preview` | 3 (`+1068 / -0`) |
| **WI-4** | `b54d56a` | `refactor(upload): simplify UploadTransactionsComponent shell to broker tradebook only` | 4 (`+88 / -2199`, incl. `-10` pruned ESLint suppressions) |
| **UI Polish** | `7e2aaff` | `style(upload): compact broker toolbar, BUY/SELL preview badges, and updated Fyers note` | 4 (`+175 / -145`) |
| **Dropdown Parity** | `fbd98b1` | `style(upload): use PrimeNG p-select for Account Holder dropdown` | 2 (`+21 / -11`) |
| **Step/Spacing Polish** | `b0eb14d` | `style(upload): unify Step 1/2 circular badges, control heights, and Start Date panel spacing` | 1 (`+75 / -49`) |
| **Duplicate Warning Tone** | `a3c92f5` | `fix(upload): show warning alert and notification when 0 trades are recorded` | 4 (`+79 / -13`) |
| **Guided Progressive Flow** | `573109b` | `feat(upload): guide broker upload in 2 progressive steps and default account holder to Self` | 3 (`+705 / -425`) |

---

## 2. Summary of What Was Built

1. **WI-1 (`ae61db8`) — Broker Tradebook Preview Parser (`broker-tradebook-preview.util.{ts,spec.ts}`):**
   - Smart header detection matching backend `ZerodhaTradebook.java` (skips metadata banner), `UpstoxTradebook.java` (3 layouts + skips trailing RKSV transition notice), and `FyersTradebook.java` (skips client PII label lines + strips Excel `="..."` formula wrappers on order IDs).
   - Formats Excel serial dates cleanly via `parseDateCell()` and emits a non-blocking mismatch warning with fallback preview when expected broker headers are absent.
2. **WI-2 (`1283966`) — Archived Standalone `ExcelTemplateUploadComponent`:**
   - Preserved all Excel template upload, quarter/sheet preview, validation, and download code in `src/app/features/investments-tracking/components/excel-template-upload/` (removed bulky "Official Template Columns" badge strip). Not rendered in `UploadTransactionsComponent`; compiles & passes tests cleanly.
3. **WI-3 (`695647d`) — `BrokerTradebookUploadComponent` (Clean 3-Step Flow + File Preview):**
   - **Step 1 — Broker & Holder:** `ZERODHA`/`UPSTOX`/`FYERS` selector, Fyers-only `NSE`/`BSE` exchange selector, optional `accountHolderId` dropdown (`"My Own Account (Default)"` + non-blocking inline error on API failure), and collapsible one-time Import Start Date (`accountHolderId: null` when unselected).
   - **Step 2 — Drop File & Live Preview:** Drag/drop or browse (`.xlsx`/`.csv`, max 20 MB), live parsed File Preview card with search filter, 100-row display cap, mismatch warning alert, and **Choose Different** button.
   - **Step 3 — Import:** Progress bar, `POST /transactions/broker-imports` (omits `accountHolderId` when unselected; never sends `accountType`), result alerts, and `importComplete` emission.
4. **WI-4 (`b54d56a`) — Slim `UploadTransactionsComponent` Shell:**
   - Reduced `upload-transactions.component.ts` from 843 → 107 lines and `upload-transactions.component.html` from 940 → 48 lines.
   - Removed Excel template rendering, mode switcher tabs, and the duplicate `<app-broker-import-panel>`; pruned 10 legacy suppressions from `eslint-suppressions.json`.

---

## 3. Local Verification Results (Docker-Free, Rule 11)

| Check | Command | Result |
|---|---|---|
| Format changed | `npm run format:changed` (×2) | ✅ PASS |
| ESLint prune | `npx eslint src --prune-suppressions` | ✅ PASS (0 errors; pruned 10 legacy suppressions from `eslint-suppressions.json`) |
| Verify (lint + format + typecheck) | `npm run verify` | ✅ PASS |
| Unit tests + coverage | `npm run test:ci` | ✅ PASS — **97/97 test files (+3 new), 431/431 tests, 75.81% line coverage** (vs **76.05%** baseline on `origin/development` `72f5b76` → `-0.24%`, due to secondary error/download branches in newly extracted standalone `ExcelTemplateUploadComponent` & `BrokerTradebookUploadComponent`) |
| Production build | `npm run build` | ✅ PASS (`investments-component` shrunk `223.51 kB` → **`193.22 kB` (-30.3 kB)**; initial total `756.63 kB` → **`745.60 kB` (-11.0 kB)**) |

- **Manual Testing:** Not yet executed (Phase 5 checklist next).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-10 | Initial Phase 4 Implementation Notes for `broker-tradebook-upload-simplify` with 4 independently verified commits (`ae61db8`, `1283966`, `695647d`, `b54d56a`). |
| 1.1 | 2026-12-10 | Added UI/UX polish commit `7e2aaff` (compact 1-row Step 1 toolbar, tighter dropzone, hidden empty footer, BUY/SELL badges + right-aligned `tabular-nums` + conditional preview search, updated Fyers note). |
| 1.2 | 2026-12-10 | Added commit `fbd98b1` switching Account Holder dropdown to PrimeNG `<p-select>` matching the app's dark emerald dropdown style. |
| 1.3 | 2026-12-10 | Added commit `b0eb14d` unifying Step 1 & Step 2 circular numbered badges (`1` / `2`, matching `temp-transactions-table`), equal `h-[42px]` control heights, Step 2 card container symmetry, header-anchored Import Start Date toggle, inset Start Date sub-panel, `Import Start Date` label, and flush `size="md"` Save button. |
| 1.4 | 2026-12-10 | Added commit `a3c92f5` classifying `0 recorded` / already-imported backend summaries as `tone: 'warn'` (`Already imported` / `No new transactions recorded`) so both the inline `<ui-alert tone="warning">` and the toast/notification (`type: 'warning'`) display amber/yellow warning styling instead of green success. |
| 1.5 | 2026-12-11 | Added commit `573109b` converting broker upload into a guided 2-step progressive flow (no pre-selected broker; Step 2 locked until Step 1 confirmed; collapsed Step 1 summary bar with `Change`; `Import Another File` after completion; pre-import summary caption; `Change Broker` on header mismatch; 1-click `Set Import Start Date` on missing-start-date 400 error) and removing `My Own Account (Default)` so Account Holder defaults directly to backend `Self` (with `Self` fallback on API error). |
