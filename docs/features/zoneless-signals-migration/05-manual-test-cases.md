# Manual Test Cases — Zoneless Change Detection — Signals Migration

**Environment:** local (`npm start` on :4200 after a restart, backend on :8080) · **Build/commit:** uncommitted working tree on `chore/zoneless-signals-migration` · **Tested by:** Thiru · **Date:** —
**Status values:** PASS · FAIL · BLOCKED · SKIPPED · Not Run

**Common setup:**
1. Restart the dev server, which still loads zone.js if it was started before this change.
2. Sign in with a real account that has holdings and trades.
3. Open DevTools: Console filtered to `NG0100`, and the Network tab.

**Universal pass rule:**
- Data appears as soon as its network request finishes, with **no extra click, scroll or hover**.
- No new `NG0100` appears, except the known PrimeNG `DatePicker` item: `null` → `''`, "_DatePicker component".

## Summary
| Priority | Cases | Pass | Fail |
|---|---|---|---|
| P1 | 13 | | |
| P2 | 15 | | |
| P3 | 4 | | |

**Test these first (highest risk):**
1. TC-FN-05 / TC-FN-06: broker tradebook upload (16 converted values, multi-step async flow).
2. TC-FN-12: Portfolio Analytics initial load and holdings enrichment (logic rewritten to immutable updates).
3. TC-FN-02: Settings → privacy rights panel (12 values, 3 parallel requests).
4. TC-VAL-01 / TC-VAL-02: form fields on converted signals keep typed values and reset correctly.
5. TC-FN-17: rate-limit countdown on sign-in.

## Settings
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-01 | Settings loads business time zone | Signed in | 1. Open `/settings` 2. Wait for `GET` time-zone request | Time zone value replaces the loading state immediately | P2 | Not Run | |
| TC-FN-02 | Privacy rights panel loads notice, breach notices, grievances | Signed in | 1. Settings → Privacy tab/panel 2. Expand the privacy panels | Notice contact, breach notices (or empty state) and grievances (or "No grievances raised yet") render when each request finishes; no "Loading…" stuck | P1 | Not Run | |
| TC-FN-03 | Raise a grievance | Signed in | 1. Type text 2. Submit | Button shows loading; on response, new grievance with "Ref: …" appears at top, text box clears, success toast | P1 | Not Run | |
| TC-FN-04 | Account erasure request receipt | Test account only | 1. Settings → erasure panel 2. Submit request 3. Click copy receipt | Receipt view replaces form on response; "Copied" state toggles back after delay | P2 | Not Run | Use a disposable test account |

## Investments
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-05 | Broker tradebook upload — preview | A Zerodha/Fyers tradebook file | 1. Investment Tracking → Upload Tradebook 2. Pick holder + broker 3. Choose file | Parsing spinner then preview rows render without interaction; Fyers re-save warning shows when applicable | P1 | Not Run | |
| TC-FN-06 | Broker tradebook upload — import | Preview from TC-FN-05 | 1. Confirm step 1 2. Import | Progress/phase text advances; result summary renders when done | P1 | Not Run | |
| TC-FN-07 | Portfolio stocks list + per-stock transactions | Holdings exist | 1. Open Portfolio Stocks 2. Expand a stock | Holdings, filters (asset types, brokers, holders) render on load; stock transactions render on expand | P1 | Not Run | |
| TC-FN-08 | Pending trades — load, resolve, release | A pending trade exists | 1. Open Pending Trades 2. Resolve one 3. Release | Table loads; outcome/release banner shows on response | P2 | Not Run | |
| TC-FN-09 | Trade amendments / custody transfers / security movements | Trades exist | 1. Expand each panel 2. Record one entry in each 3. Undo/void it | Lists load on expand; outcome banners and list refresh render on response | P1 | Not Run | |
| TC-FN-10 | Corporate actions — list, detail, priority edit, delete | Corporate actions exist | 1. Open list 2. Open detail 3. Edit priority 4. Delete one (test data) | Each response renders without extra click | P2 | Not Run | |
| TC-FN-11 | Add / perform corporate action; holding corrections; Excel template upload; openings; property sales | Test data | Exercise each form once, submit | Success/validation messages and result panels appear on response | P2 | Not Run | |

## Portfolio Analytics
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-12 | Initial load and holdings | Holdings exist | 1. Open `/portfolio-analytics` | KPI cards, allocation, trading performance and holdings render on load; values (invested, P&L, share %) match `development` build | P1 | Not Run | Compare against development |
| TC-FN-13 | Tabs and reconcile | — | 1. Switch through all 4 tabs 2. Run Reconcile Holdings, change status filter | Each tab renders its data; reconciliation result and filters update immediately | P1 | Not Run | |
| TC-FN-14 | XIRR with prices | Open positions | 1. Include open positions 2. Enter prices 3. Calculate | Result % and message render on response | P2 | Not Run | |
| TC-FN-15 | Export holdings / transactions | — | Click each Export button | Exporting state shows; file downloads; error + retry show on failure | P2 | Not Run | |

## Admin
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-16 | Admin console panels | Admin account | 1. Open Admin console 2. Staged corporate actions: import CSV, promote/reject 3. Instruments: alias/fold/bond/fund forms 4. Privacy panel lookup 5. Charges: publish schedule 6. Admin amend | Queues, results and feedback render on response; forms reset after success | P1 | Not Run | |

## Auth
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-17 | Rate-limit countdown | Trigger HTTP 429 (repeat wrong password) | Watch message | "Try again in N seconds" counts down every second to 0 and disappears | P1 | Not Run | |
| TC-FN-18 | Sign-up privacy notice; change password | — | 1. Open sign-up 2. Change password in Settings | Notice loads; loading states clear on response | P2 | Not Run | |

## Validation / forms
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-VAL-01 | Typing into signal-bound inputs | Custody transfer / trade amendment forms | Type values, submit with invalid data | Typed values stay; validation messages unchanged from `development` | P1 | Not Run | |
| TC-VAL-02 | Form reset after success | Admin instruments / charges publish | Submit valid form | Fields reset to defaults immediately | P2 | Not Run | |

## Expansion panels
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-19 | Expand → API → render (original bug) | Any panel that loads on expand | Click expand once and do nothing else | Content appears when the request finishes | P1 | Not Run | |
| TC-FN-20 | Expand All / Collapse All | Page with several panels | Click Collapse All, then Expand All | All panels toggle together | P3 | Not Run | |

## Platform (chore behaviours)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-CI-01 | App boots without zone.js | Restarted dev server | Console: `typeof Zone` | `'undefined'`; no NG0914 warning; only `main.js` (no `polyfills.js`) | P1 | Not Run | |
| TC-CI-02 | Dev guard reports a silent change | Dev server | Temporarily change one migrated field back to a plain field written in `subscribe`, load the screen, wait 2 s | `NG0100` with the component name in console; revert afterwards | P2 | Not Run | |
| TC-CI-03 | Known third-party guard report | Page with a date picker | Load page | Only the PrimeNG `_DatePicker` NG0100 (`null` → `''`); no visible defect | P3 | Not Run | |
| TC-CI-04 | Production build has no guard | `npm run build` + serve `dist` | Open app, wait, check console | No NG0100 messages; app behaves as in dev | P2 | Not Run | |
| TC-CI-05 | Clean install | Fresh clone or `rm -rf node_modules` | `npm ci`, `npm start` | Installs without zone.js; app starts | P2 | Not Run | |
| TC-CI-06 | CI pipeline | After push (Phase 6) | Check GitHub Actions | Lint, format, typecheck, tests, build, Docker jobs green | P2 | Not Run | |

## Regression
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-REG-01 | Visual parity | — | Compare main screens with `development` | No layout, colour or spacing change | P2 | Not Run | |
| TC-REG-02 | Home page animations | — | Open `/home`, scroll through | Hero/feature animations play (NgZone code paths) | P3 | Not Run | |
| TC-REG-03 | Demo mode | Signed out | Explore Demo Dashboard | Sample data renders; demo-only pages show "Not available in demo" | P3 | Not Run | |
| TC-REG-04 | Tax Filing page | Taxpayer profile exists | 1. Open Tax Filing 2. Switch tabs 3. Toggle the 3 panels 4. With a fresh account (no profiles), open the page | Capital gains and profiles render on response; tabs and panels toggle; Profiles panel opens by itself when there are no profiles | P2 | Not Run | |

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created (Phase 5) |
| 1.1 | 2026-12-22 | TC-REG-04 updated: tax-filing now migrated |
