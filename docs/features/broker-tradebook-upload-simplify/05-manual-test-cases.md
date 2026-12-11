# Phase 5 — Manual Test Checklist: Simplify Upload Transactions (`broker-tradebook-upload-simplify`)

- **Feature slug:** `broker-tradebook-upload-simplify` (Row `#25`)
- **Branch:** `feature/broker-tradebook-upload-simplify` (9 local commits, HEAD `573109b`)
- **Status:** All manual test cases are **Not Run** (documentation-only phase).

---

## 1. Functional Journeys (Guided 2-Step Flow & Live File Preview)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-BU-01** | P0 | Guided Step 1 lock & progression | Signed in as real user; navigate to `/investments`; expand **Import Broker Tradebook** | 1. Inspect initial state.<br>2. Click `ZERODHA`.<br>3. Verify Account Holder defaults to `Self`.<br>4. Click **Continue to Upload**. | 1. No broker pre-selected; **Continue to Upload** disabled; Step 2 shows muted locked card (`Complete Step 1 above to unlock file upload and preview.`).<br>2. Step 1 footer shows `Selected: ZERODHA · Self`; **Continue to Upload** enabled.<br>3. Step 1 collapses to `✓ ZERODHA · Self (.xlsx, max 20 MB) [Change]`; Step 2 dropzone unlocks. | Not Run |
| **TC-BU-02** | P0 | Zerodha `.xlsx` File Preview & import | Step 1 confirmed for `ZERODHA · Self` | 1. Drop or browse a valid Zerodha `.xlsx` tradebook.<br>2. Inspect preview table.<br>3. Click **Import ZERODHA Tradebook**. | 1. File header card shows name, size, `ZERODHA · Self`, and row count.<br>2. Metadata banner skipped; `Trade Type` shows green `BUY` / red `SELL` pills; numeric columns right-aligned.<br>3. Progress bar completes; green alert + success notification appear; CTA switches to **Import Another File**. | Not Run |
| **TC-BU-03** | P0 | Fyers `.csv` Exchange selection, File Preview & non-own holder | Signed in with at least one family holder (e.g. `Chandana`) | 1. Select `FYERS` → verify `Exchange *` (`NSE` / `BSE`) appears.<br>2. Choose `BSE` and select `Chandana` in Account Holder `<p-select>`.<br>3. Click **Continue to Upload**, drop a valid Fyers `.csv`.<br>4. Click **Import FYERS Tradebook**. | 1. Summary bar shows `✓ FYERS (BSE) · Chandana (.csv, max 20 MB)`.<br>2. Preview skips client PII label rows and strips `="..."` around order IDs; search bar appears only if `> 5` rows.<br>3. Import succeeds; trades land under `Chandana`. | Not Run |
| **TC-BU-04** | P1 | Upstox `.xlsx` preview (3 layouts + trailing transition notice) | Step 1 confirmed for `UPSTOX · Self` | 1. Drop an Upstox `.xlsx` export.<br>2. Scroll preview table to the last row. | Header auto-detected across Upstox layouts; trailing RKSV/Upstox transition notice row is excluded from preview rows; preview caps display at 100 rows when larger. | Not Run |
| **TC-BU-05** | P1 | Edit Step 1 (`Change`) & `Import Another File` | File selected or import completed in Step 2 | 1. After import completes, click **Import Another File**.<br>2. Drop a Zerodha `.xlsx`, then click **Change** in Step 1 summary bar and switch broker to `FYERS`. | 1. Step 2 resets to dropzone while keeping Step 1 confirmed; cannot double-submit the finished file.<br>2. Switching to `FYERS` automatically clears the incompatible `.xlsx` file. | Not Run |

---

## 2. API Integration & Data (Verify in Browser DevTools Network Tab)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-BU-06** | P0 | `POST /api/v1/me/portfolio/transactions/broker-imports` multipart contract | DevTools Network tab open | 1. Import Zerodha `.xlsx` for `Self`.<br>2. Import Fyers `.csv` (`BSE`) for a family holder. | 1. Multipart has `file`, `brokerName=ZERODHA`, `accountHolderId=<self-uuid>`; **no** `exchangeName`, **no** `accountType`.<br>2. Multipart has `file`, `brokerName=FYERS`, `exchangeName=BSE`, `accountHolderId=<holder-uuid>`; **no** `accountType`. | Not Run |
| **TC-BU-07** | P0 | `PUT /api/v1/me/portfolio/broker-import-starts` JSON contract | Step 1 active; broker selected | 1. Click **First time for `<BROKER>`? Set Import Start Date**.<br>2. Pick a date and click **Save Start Date**. | JSON body is `{ brokerName, accountHolderId: <uuid-or-null>, startsOn: "YYYY-MM-DD" }` (never `""` and never `accountType`); success alert + toast shown. | Not Run |

---

## 3. Backend–UI Compatibility

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-BU-08** | P0 | Duplicate / `0 recorded` import warning tone | Re-upload a previously imported Fyers/Zerodha file | 1. Upload the same tradebook file a second time.<br>2. Observe inline alert and toast/notification center. | Inline `<ui-alert tone="warning">` (amber/yellow) with title **`Already imported`**; amber/yellow warning toast & notification history entry (`type: 'warning'`, never green success); CTA switches to **Import Another File**. | Not Run |
| **TC-BU-09** | P1 | Held-trades / corporate-action hold response | Backend returns `... held for your answer` or `held back for a corporate action` | 1. Import a file triggering a held trade. | Amber warning alert (`Completed with rows on hold`) with bulleted detail explanation + warning toast; blocker banners refresh automatically. | Not Run |

---

## 4. Validation

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-BU-10** | P1 | Wrong file extension & >20 MB rejection | Step 2 active for `ZERODHA` (`.xlsx`) | 1. Drop a `.csv` file.<br>2. Drop a file `> 20 MB`. | Both rejected client-side before any API call; dismissible red `Invalid file` alert + error notification shown. | Not Run |
| **TC-BU-11** | P1 | Broker header mismatch warning + `Change Broker` shortcut | Step 2 active for `UPSTOX` | 1. Drop a Zerodha `.xlsx` file (valid `.xlsx` extension, wrong broker headers).<br>2. Click **Change Broker** in the warning alert. | Amber `Header check` warning banner appears with fallback preview and **Change Broker** button; clicking it re-opens Step 1 so the user can switch to `ZERODHA` without firing a bad import. | Not Run |

---

## 5. Error Handling & Resilience

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-BU-12** | P0 | Missing Import Start Date (400) + 1-click shortcut | First-time broker with no start date saved | 1. Attempt to import without setting start date.<br>2. Click **Set Import Start Date** inside the error alert. | Red error alert displays backend RFC 9457 `detail` and shows **Set Import Start Date** button; clicking it opens Step 1 with the Import Start Date inset panel expanded and focused. | Not Run |
| **TC-BU-13** | P1 | Account Holders API failure (`500`) fallback | Simulate `GET /api/v1/me/portfolio/account-holders` returning `500` | 1. Open `/investments` and inspect Account Holder `<p-select>`.<br>2. Confirm Step 1 and import a tradebook. | Non-blocking inline error (`Could not load additional account holders. Importing will default to Self.`); dropdown still shows `Self`; multipart omits `accountHolderId` and JSON sends `accountHolderId: null`. | Not Run |
| **TC-BU-14** | P1 | `409` collision, `500` (`X-Request-Id`), and network offline errors | DevTools Network throttling / mock responses | 1. Trigger `409`, `500`, and offline failure during import. | Clear classified red error banner (`Concurrent trade collision`, server error with `X-Request-Id`, or `Connection problem`); `Import <BROKER> Tradebook` stays enabled for retry (`hasCompletedImportForCurrentFile` remains `false`). | Not Run |

---

## 6. Security

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-BU-15** | P1 | Demo-mode refusal & XSS-safe preview | Signed in as `demo@wealthlens.com` (and real user with crafted CSV cell `<img src=x onerror=alert(1)>`) | 1. Try importing and saving start date in demo mode.<br>2. Preview a CSV containing HTML/script payload in a symbol cell. | 1. Demo mode refused client-side with `403` message; no network mutation sent.<br>2. Angular interpolation renders payload as inert text (no script execution); no tokens/PII leaked to URLs or console. | Not Run |

---

## 7. UI Consistency, Responsiveness & Accessibility

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-BU-16** | P1 | Visual parity, PrimeNG dropdown, mobile & keyboard a11y | Desktop (`1440px`) and mobile (`375px`) viewports | 1. Inspect circular step badges (`1`, `2`), `h-[42px]` Broker pills vs `<p-select>`, and Start Date `size="md"` Save button.<br>2. Open `<p-select>` dropdown.<br>3. Tab to dropzone and press `Enter`/`Space`. | 1. Controls align flush on desktop and wrap cleanly at `375px` with no horizontal page overflow.<br>2. `<p-select>` renders dark surface + emerald active highlight matching `/tax-filing` Year dropdown.<br>3. Dropzone and radiogroups are keyboard-operable with visible focus rings. | Not Run |

---

## 8. Regression

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-BU-17** | P1 | Legacy Excel template & duplicate panel removed; parent page intact | Navigate to `/investments` | 1. Inspect **Import Broker Tradebook** panel.<br>2. Complete an import and inspect Holdings, Temporary, and Corporate Actions sections. | 1. Zero mode tabs, zero Excel template UI, zero "Official Template Columns" strip, and zero duplicate `<app-broker-import-panel>`.<br>2. Holdings and blocker banners refresh cleanly on `uploadComplete`; Property Sales expansion panel unaffected. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | IDs |
|---|---|---|
| **P0** | 7 | `TC-BU-01`, `TC-BU-02`, `TC-BU-03`, `TC-BU-06`, `TC-BU-07`, `TC-BU-08`, `TC-BU-12` |
| **P1** | 10 | `TC-BU-04`, `TC-BU-05`, `TC-BU-09`, `TC-BU-10`, `TC-BU-11`, `TC-BU-13`, `TC-BU-14`, `TC-BU-15`, `TC-BU-16`, `TC-BU-17` |
| **Total** | **17** | **17/17 Not Run** (`7 P0`, `10 P1`) |

**Riskiest areas to test first:**
1. **`TC-BU-06` & `TC-BU-07`:** Multipart & JSON payloads (`accountHolderId` for `Self` vs family holder vs API-failure fallback; zero `accountType`).
2. **`TC-BU-08`:** `0 recorded, N already recorded` amber warning banner + warning toast/notification.
3. **`TC-BU-01` & `TC-BU-12`:** Guided 2-step lock/confirm/change flow and 1-click **Set Import Start Date** recovery on 400 error.
4. **`TC-BU-02`, `TC-BU-03`, `TC-BU-04`:** Real exported broker files (Zerodha `.xlsx`, Upstox `.xlsx`, Fyers `.csv`) parsed cleanly in live File Preview.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-11 | Created Phase 5 manual test checklist (`TC-BU-01`–`TC-BU-17`, all marked **Not Run**). |
