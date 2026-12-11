# Backlog

Every feature and chore, in priority order. Updated by the agent at each phase change.

| # | Slug | Name | Track | Phase | Status | YouTrack | Folder |
|---|---|---|---|---|---|---|---|
| 1 | git-safety | Git safety & branch environments (development / staging / release, PR flow, CI + Sonar gates, Docker tags, hooks) | Chore | 6 — Commit & Push | AWAITING APPROVAL | — | `docs/features/git-safety/` |
| 2 | service-structure | Service folder structure refactor (move feature-owned services from `core/services/` to `features/<name>/services/`) | Chore | 6 — Commit & Push | DONE | — | `docs/features/service-structure/` |
| 3 | api-v1-migration | API v1 migration (align existing UI services, auth/refresh/DPDP consent, pagination, RFC 9457 errors & validation to backend `master`) | Feature | 6 — Commit & Push | IN PROGRESS | — | `docs/features/api-v1-migration/` |
| 4 | auth-backend-alignment | Auth UI & Backend Alignment (`src/app/features/auth` + auth plumbing aligned to backend `master`) | Feature | 6 — Commit & Push | DONE | — | `docs/features/auth-backend-alignment/` |
| 5 | auth-ui-hardening | Auth UI Production Hardening (cross-tab session sync, `autocomplete`, live `429` countdown, modal focus trap & focus restoration) | Feature | 6 — Commit & Push | DONE | — | `docs/features/auth-ui-hardening/` |
| 6 | upload-transactions-alignment | Upload Transactions UI & Backend Alignment (`upload-transactions`, `TransactionService`, templates, manual/bulk transaction contracts) | Feature | 6 — Commit & Push | DONE | — | `docs/features/upload-transactions-alignment/` |
| 7 | investments-tracking-alignment | Investments Tracking Components & Held Trades Alignment (`portfolio-stocks`, `temp-corporate-tabs`, `temp-transactions-table`, `add-corporate-action`, `corporate-action-list`, Held Trades UI) | Feature | 6 — Commit & Push | DONE | — | `docs/features/investments-tracking-alignment/` |
| 8 | home-notifications-alignment | Home & Notifications Alignment (`home`, `hero-scene`, `feature-story`, `product-reveal`, `notifications`, `NotificationService`, `NotificationToastComponent`) | Feature | 6 — Commit & Push | DONE | — | `docs/features/home-notifications-alignment/` |
| 9 | portfolio-analytics-alignment | Portfolio Analytics Alignment (`portfolio-analytics`, `/api/v1/me/portfolio/analytics/*`, XIRR, Export, Holdings Reconciliation, demo vs. real-user isolation) | Feature | 6 — Commit & Push | DONE | — | `docs/features/portfolio-analytics-alignment/` |
| 10 | privacy-settings-alignment | Privacy & Settings Alignment (`settings`, TimeZone, DPDP Breach Notices, Privacy Rights, Grievances, Account Erasure) | Feature | 6 — Commit & Push | DONE | — | `docs/features/privacy-settings-alignment/` |
| 11 | broker-charges-alignment | Broker Charges Alignment (`broker-charges`, `/api/v1/{public,me}/charges/*`, simulation, schedules, accounts, AMC cycles, demo vs. real-user isolation) | Feature | 6 — Commit & Push | DONE | — | `docs/features/broker-charges-alignment/` |
| 12 | account-holders-management | Account Holders Management UI (`/api/v1/me/portfolio/account-holders` list, register, rename, merge, Demo guards, a11y) | Feature | 6 — Commit & Push | DONE | — | `docs/features/account-holders-management/` |
| 13 | tax-filing-alignment | Tax Filing Alignment (`tax-filing`, `/api/v1/{public,me}/tax/*`, capital gains, ITR schedules, tax profile, Demo isolation, a11y) | Feature | 6 — Commit & Push | IN PROGRESS | — | `docs/features/tax-filing-alignment/` |
| 14 | itr-workspace | ITR Filing Workspace (`/api/v1/me/tax/*` drafts, `If-Match` ETags, compute, regime comparison, PDF reports, imports, documents, erasure) | Feature | 6 — Commit & Push | IN PROGRESS | — | `docs/features/itr-workspace/` |
| 15 | itr-workspace-imports-refs | ITR Workspace Milestone 2 (Reference Entities CRUD, Salary Workbook Import, Document Upload/Parse/Confirm, Declarations & Diagnostics) | Feature | 6 — Commit & Push | IN PROGRESS | — | `docs/features/itr-workspace-imports-refs/` |
| 16 | itr-workspace-diagnostics | ITR Workspace Milestone 3 (Declarations, First-Figure, Elections, Optimise, Forecast, TDS, Reconciliation, Calendar, Claims & Integrity) | Feature | 6 — Commit & Push | IN PROGRESS | — | `docs/features/itr-workspace-diagnostics/` |
| 17 | portfolio-advanced-workflows | Portfolio Advanced Workflows (`BrokerImportController`, `OutsourcedTradeMoveController`, `PropertySaleController`) | Feature | 6 — Commit & Push | IN PROGRESS | — | `docs/features/portfolio-advanced-workflows/` |
| 18 | finances-helper-alignment | Finances & Helper Alignment (`FinancesController`, `HelperController`, `PrivacyPageController`) | Feature | 6 — Commit & Push | IN PROGRESS | — | `docs/features/finances-helper-alignment/` |
| 19 | admin-operations-console | Admin Operations Console — Milestone 1 (Core `/admin` + `superUserGuard`, P&L Rebuild, Tax Jobs, Gazette Watch, Charges Admin & 2 Admin URL Bug Fixes) | Feature | 6 — Commit & Push | IN PROGRESS | — | `docs/features/admin-operations-console/` |
| 20 | admin-dpdp-privacy | Admin Operations Console — Milestone 2 (DPDP Privacy Admin: Grievance Queue, Account Erasure Admin, Breach Notices — 10 endpoints) | Feature | 6 — Commit & Push | IN PROGRESS | — | `docs/features/admin-dpdp-privacy/` |
| 21 | admin-instruments-holdings | Admin Operations Console — Milestone 3 (Holdings & Instruments Admin: Holdings Lookup, Aliases, Bond Facts, Fund Shares — 8 endpoints) | Feature | 6 — Commit & Push | IN PROGRESS | — | `docs/features/admin-instruments-holdings/` |
| 22 | portfolio-search-property-panel-fix | Portfolio Server-Side Search (`POST /stocks/search`, `POST /assets/search`) & Property Sales `<app-expansion-panel>` Fix | Feature | 6 — Commit & Push | DONE | — | `docs/features/portfolio-search-property-panel-fix/` |
| 23 | account-type-holds-portfolio-removal | Breaking Backend Alignment (`W-505a`/`W-505b`): Remove `accountType` & `holdsPortfolio`, wire P&L `accountHolderId` | Feature | 6 — Commit & Push | DONE | — | `docs/features/account-type-holds-portfolio-removal/` |
| 24 | admin-isin-alignment | Admin Dead-Letter, Stock Code Fold & ISIN Alignment (`W-488`, `W-521`–`W-523`, `W-532`: 4 `@AdminApi` endpoints + ISIN fields/enum) | Feature | 6 — Commit & Push | DONE | — | `docs/features/admin-isin-alignment/` |
| 25 | broker-tradebook-upload-simplify | Simplify Upload Transactions: Broker Tradebook only + File Preview, archive Excel Template to standalone component | Feature | 6 — Commit & Push | DONE | — | `docs/features/broker-tradebook-upload-simplify/` |

**Phase values:** 0 Intake · 1 Discovery · 2 Planning · 3 Design · 4 Development · 5 Test Checklist · 6 Commit & Push
**Status values:** NOT STARTED · IN PROGRESS · AWAITING APPROVAL · BLOCKED · DONE
