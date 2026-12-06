# Phase 4 — Implementation Notes: Account Holders Management UI (`account-holders-management`)

- **Feature Slug:** `account-holders-management`
- **Branch:** `feature/account-holders-management` (branched from verified `origin/development` at `db1f996`)
- **Status:** AWAITING APPROVAL

---

## 1. What Was Built

1. **Service Extensions (`WI-1.1`, `WI-1.2`):**
   - Extended `src/app/core/services/account-holder.service.ts` with `registerAccountHolder(name)`, `renameAccountHolder(id, name)`, and `mergeAccountHolder(id, intoId)` matching `AccountHolderController` (`/api/v1/me/portfolio/account-holders`) verbatim (`AccountHolderRequest`, `AccountHolderMergeRequest`; zero `DELETE` methods).
   - Added strict Demo-mode mutation guards (`throwError` with zero HTTP calls) while preserving deterministic Demo holders on `GET` and real-user HTTP error propagation.
   - Expanded `account-holder.service.spec.ts` to 8 unit tests achieving **100%** statement, branch, function, and line coverage.
2. **Account Holders Panel (`WI-2.1`, `WI-2.2`):**
   - Built standalone `AccountHoldersPanelComponent` (`src/app/shared/components/settings/components/account-holders-panel/`):
     - Lists holders sorted with `own: true` primary holder first, then alphabetically via `localeCompare` (`S2871`).
     - Inline **Register Account Holder** form with non-blank and case-/whitespace-folded (`foldHolderName`) duplicate validation.
     - Inline **Rename** workflow available on all holders (including `own: true`), with duplicate prevention and `Escape` cancellation.
     - Inline **Merge** workflow strictly restricted to `own: false` holders when `>= 2` holders exist; excludes source holder from target `<select>` (preventing self-merge) while allowing `own: true` as a merge target.
     - Danger confirmation via `ConfirmDialogService` (`tone: 'danger'`) explicitly naming source holder, target holder, irreversibility, and cross-module impact before calling `POST /{id}/merge`; canceling makes zero HTTP calls.
     - RFC 9457 error handling via `extractErrorMessage` (including broker-import conflict rollbacks) preserving the holder list untouched.
     - Demo-mode read-only banner (`role="status"`) and disabled/blocked mutations.
     - Strictly uses `docs/design-system.md` `@theme` tokens and verified icons from `src/app/core/icons/lucide-icons.ts`, with `takeUntilDestroyed` on every subscription, `<label for>`, `type="button"`, and `role="alert"`.
3. **Settings Integration (`WI-3.1`):**
   - Mounted `<app-account-holders-panel />` in `SettingsComponent` (`settings.component.ts` + `settings.component.html`) under **Account & Preferences** directly below the Account panel, preserving the exact 3-tab structure.
4. **Comprehensive Unit Tests (`WI-4.1`):**
   - Created `account-holders-panel.component.spec.ts` (11 tests, **86.66%** line / **91.89%** function coverage) covering sorting, load error+retry, register + folded duplicate guard, primary holder rename, ownership/self-merge constraints, Danger confirmation cancel vs confirm, broker-import conflict rollback, Demo isolation, and `Escape` dismissal.

---

## 2. Files Created & Modified
- **Created:**
  - `src/app/shared/components/settings/components/account-holders-panel/account-holders-panel.component.ts`
  - `src/app/shared/components/settings/components/account-holders-panel/account-holders-panel.component.html`
  - `src/app/shared/components/settings/components/account-holders-panel/account-holders-panel.component.spec.ts`
- **Modified:**
  - `src/app/core/services/account-holder.service.ts`
  - `src/app/core/services/account-holder.service.spec.ts`
  - `src/app/shared/components/settings/settings.component.ts`
  - `src/app/shared/components/settings/settings.component.html`

---

## 3. Verification Results (Local, Docker-Free per Rule 11)
| Check | Command | Result |
|---|---|---|
| Formatting | `npm run format:changed` | ✅ PASS (13 changed files formatted) |
| ESLint + Suppressions | `npx eslint src --prune-suppressions` | ✅ PASS (0 errors, 0 warnings) |
| Lint + Format + Typecheck | `npm run verify` | ✅ PASS (`ngc` + `tsc` 0 errors) |
| Unit Tests (CI mode) | `npm run test:ci` | ✅ PASS (**69/69** files, **318/318** tests, **75.02%** overall line coverage; `account-holder.service.ts` **100%** lines, `account-holders-panel.component.ts` **86.66%** lines) |
| Production Build | `npm run build` | ✅ PASS (initial transfer `175.50 kB`, 0 warnings) |

---

## 4. Deviations, Limitations & Follow-Ups
- **Deviations from plan:** None.
- **How to run locally:** `npm start` → sign in (or enter Demo mode) → open `/settings` → **Account & Preferences** → **Account Holders** panel.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Completed all 6 work items (`WI-1.1`–`WI-4.1`) and verified with `verify`, `test:ci`, and `build`. |
