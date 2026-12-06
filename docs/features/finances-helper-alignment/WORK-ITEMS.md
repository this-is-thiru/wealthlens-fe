# Work Items — Finances & Helper Alignment (`finances-helper-alignment`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Finances Models & `FinancesService`** | — | IN_REVIEW |
| WI-1.1 | Create `src/app/features/finances/models/finances.model.ts` (`CalculationType`, `StepUpFrequency`, `FinanceRequest`, `FinanceResponse`, `StepUpSIPRequest`, `InterestRateResponse`, `percentToFraction`) | — | IN_REVIEW |
| WI-1.2 | Create `src/app/features/finances/services/finances.service.ts` + `.spec.ts` (`calculate`, `calculateInterestRate` against `@PublicApi` `/api/v1/public/finances/*`) | WI-1.1 | IN_REVIEW |
| **WI-2** | **Lazy `/calculators` Page & Navigation Integration** | WI-1 | IN_REVIEW |
| WI-2.1 | Create `CalculatorsComponent` (`.ts`, `.html`, `.spec.ts`) + `finances.routes.ts` (2 `ui-tabs`: Loan/EMI Calculator & Step-Up SIP Rate Calculator with fractional step-up conversion, validation, RFC 9457 error handling), register `/calculators` in `app.routes.ts`, and add nav link in `HeaderComponent` | WI-1.2 | IN_REVIEW |
| **WI-3** | **Template Fields (`HelperController`) Integration** | — | IN_REVIEW |
| WI-3.1 | Add `getTemplateFields()` (`GET /api/v1/public/templates/fields`) to `TransactionService` + `.spec.ts` and display official template columns in `UploadTransactionsComponent` | — | IN_REVIEW |
| **WI-4** | **Printable Privacy Notice Link (`PrivacyPageController`) & Verification** | WI-2, WI-3 | IN_REVIEW |
| WI-4.1 | Add safe external printable `/privacy` notice link (`target="_blank" rel="noopener noreferrer"`) to `PrivacyRightsPanelComponent` + `.spec.ts`, and verify `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build` | WI-2.1, WI-3.1 | IN_REVIEW |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 5 granular work items (`WI-1.1`–`WI-4.1`) in strict dependency order for Phase 2 Planning. |
| 1.1 | 2026-12-06 | Phase 4 approved; all 5 sub-items remain `IN_REVIEW` through Phase 5 Manual Test Checklist (`05-manual-test-cases.md`) until Phase 6 completion. |
| 1.2 | 2026-12-06 | Phase 5 approved; Phase 6 Commit & Push Preparation complete (read-only Git audit + 4-commit manifest); awaiting explicit approval to commit & push. |
