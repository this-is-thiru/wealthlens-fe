# Phase 2 — Plan: Account Holders Management UI (`account-holders-management`)

- **Feature Slug:** `account-holders-management`
- **Track:** Feature
- **Status:** AWAITING APPROVAL
- **Approved Decisions:**
  - `Q0` (Rule 7 waiver): Feature-scoped unit-test waiver granted (`*.spec.ts` executed via `npm run test:ci`).
  - `Q1` (Placement — Option A): Add `AccountHoldersPanelComponent` as an `app-expansion-panel` under **Settings → Account & Preferences**, directly below the Account panel; preserve the existing 3-tab structure.
  - `Q2` (Merge Confirmation): Use `ConfirmDialogService` (`tone: 'danger'`) clearly naming source holder, target holder, irreversible nature, and cross-module impact before calling `POST /{id}/merge`.

---

## 1. Existing App Scan & Reuse Strategy
- **Host page:** `src/app/shared/components/settings/settings.component.{ts,html,spec.ts}` (route `/settings`, guarded by `authGuard`).
- **Existing service to extend:** `src/app/core/services/account-holder.service.ts` (+ `account-holder.service.spec.ts`).
- **New standalone component:** `src/app/shared/components/settings/components/account-holders-panel/account-holders-panel.component.{ts,html,spec.ts}` (matching `privacy-rights-panel/` and `account-erasure-panel/` sibling pattern).
- **Shared primitives reused:** `app-expansion-panel`, `ui-button`, `ui-badge`, `ui-alert`, `ConfirmDialogService`, `lucide-icon` (registered icons only: `Users`/`User`, `Plus`, `Edit2`/`Pencil`, `GitMerge`/`ArrowRight`, `Check`, `X`, `RotateCw`, `AlertTriangle`), `NotificationService`, `AuthService`, `extractErrorMessage`.

---

## 2. User Journeys (End to End)

1. **List Account Holders (`GET /api/v1/me/portfolio/account-holders`):**
   - On panel init, loads all holders for the signed-in user (`own: true` primary holder first, then alphabetical by name).
   - Displays loading indicator, error banner with **Retry**, or populated list with `Primary` badge on `own: true`.
   - In Demo mode, displays demo holders (`Thiru (Primary)`, `Priya (Spouse)`) with a read-only Demo banner and disabled mutation controls.
2. **Register a New Holder (`POST /api/v1/me/portfolio/account-holders`):**
   - User enters a holder name in the inline Add Holder form and clicks **Add Holder**.
   - Client validation checks non-blank trimmed value and case-/whitespace-folded duplicate check against loaded holders (matching backend `AccountHolders.folded()`), preventing unnecessary `400` calls while still surfacing any backend RFC 9457 error.
   - On `200 OK`, appends/re-sorts the list (`own` first, then `localeCompare`), clears the input, and shows a success toast via `NotificationService`.
3. **Rename a Holder (`PUT /api/v1/me/portfolio/account-holders/{id}`):**
   - Available for **every** holder (including `own: true`).
   - Clicking **Rename** opens inline edit mode for that row (`<input>` + **Save** / **Cancel**, `Enter` saves, `Escape` cancels).
   - Client validation enforces non-blank name, detects no-op unchanged name, and checks folded uniqueness against other holders.
   - On `200 OK`, updates the row in place, re-sorts, exits edit mode, and shows a success toast noting that the updated name applies across all trades, Demat accounts, and reports.
4. **Merge a Non-Primary Holder (`POST /api/v1/me/portfolio/account-holders/{id}/merge`):**
   - **Eligibility:** Merge action is shown **only** on `own: false` holders when at least 2 holders exist (`own: true` holder is NEVER eligible as a merge source, and CAN be selected as a merge target).
   - Clicking **Merge** opens an inline merge panel for that row with a **Target Holder** `<select>` listing all holders *except* the source holder (preventing self-merge).
   - Clicking **Merge Holder** opens `ConfirmDialogService.confirm({ title, message, confirmLabel, cancelLabel, tone: 'danger' })` explicitly naming:
     - Source holder being permanently removed,
     - Target holder receiving all records,
     - Irreversible nature of the operation,
     - Cross-module impact (portfolio holdings, transactions, trade outcomes, held trades, broker import starts, linked Demat accounts, and recorded charges).
   - If the user cancels, **no HTTP call** is made.
   - If confirmed, calls `POST /api/v1/me/portfolio/account-holders/{id}/merge` with `{ intoId }`.
   - On `200 OK`: removes the merged source holder from the list, closes the merge panel, and shows a success toast.
   - On `400` (e.g., broker import-start conflict rolled back by `AccountHolderRows`) or any error: preserves the holder list untouched and displays the verbatim RFC 9457 `detail` message in an inline `role="alert"` banner.

---

## 3. Service Contract Extensions (`AccountHolderService`)

| Method | HTTP Call | Body | Response | Demo Mode Behavior |
|---|---|---|---|---|
| `getAccountHolders()` | `GET /api/v1/me/portfolio/account-holders` | — | `AccountHolderResponse[]` | Returns deterministic `DEMO_ACCOUNT_HOLDERS` (0 HTTP calls) |
| `registerAccountHolder(name)` | `POST /api/v1/me/portfolio/account-holders` | `{ name: trimmed }` | `AccountHolderResponse` | Throws/errors immediately without HTTP call (`throwError`) |
| `renameAccountHolder(id, name)` | `PUT /api/v1/me/portfolio/account-holders/${encodeURIComponent(id)}` | `{ name: trimmed }` | `AccountHolderResponse` | Throws/errors immediately without HTTP call (`throwError`) |
| `mergeAccountHolder(id, intoId)` | `POST /api/v1/me/portfolio/account-holders/${encodeURIComponent(id)}/merge` | `{ intoId }` | `AccountHolderResponse` | Throws/errors immediately without HTTP call (`throwError`) |

- Zero `DELETE` methods (matching backend).
- Zero silent mock fallbacks for real users.

---

## 4. States, Validation, Accessibility & SonarQube Checklist

- **States handled:** Initial loading, error + Retry, populated list, inline Add validation/submitting, inline Rename validation/submitting, inline Merge target selection/confirming/submitting, Demo read-only mode.
- **Validation rules:**
  - Folded name helper: `foldHolderName(name) = name.replace(/\s+/g, ' ').trim().toLowerCase()`.
  - Non-blank trimmed name required for register and rename.
  - Duplicate folded name rejected inline before API call (and RFC 9457 `400` handled as server-side authority).
  - Merge target `<select>` excludes source `id` (prevents self-merge); Merge action hidden for `own: true`.
- **Sorting (`typescript:S2871`):** Always sort with explicit comparator `(a, b) => Number(b.own) - Number(a.own) || a.name.localeCompare(b.name)`.
- **Accessibility:** `<label for>` on every input/select, `type="button"` on all non-submit buttons, `role="alert"` on error/validation banners, keyboard `Escape` to cancel inline rename/merge, `takeUntilDestroyed(this.destroyRef)` on every `.subscribe()`.
- **Design system:** Strictly use `docs/design-system.md` `@theme` tokens (`bg-surface`, `bg-surface-alt`, `border-border`, `text-text-secondary`, `bg-accent`, `border-danger`, `bg-warning/10`).

---

## 5. Risks & Assumptions
- **Risk:** Broker import-start conflict (`400`) during merge rolls back server-side — UI must display the exact RFC 9457 `detail` message clearly and never optimistically delete the source row before the API succeeds.
- **Assumption:** Lucide icons used in `AccountHoldersPanelComponent` will be checked against `src/app/core/icons/lucide-icons.ts` before implementation so no unregistered icon names are referenced.

---

## 6. Verification Commands (Phase 4)
```powershell
npm run format:changed
npx eslint src --prune-suppressions
npm run verify
npm run test:ci
npm run build
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 Plan incorporating approved `Q0`–`Q2` decisions (`Settings → Account & Preferences` panel + Danger `ConfirmDialogService` merge flow). |
