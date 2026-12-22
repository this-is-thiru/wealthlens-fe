# 03 — Design — Zoneless Change Detection — Signals Migration

No UI changes: layout, styles and tokens are untouched. This document shows the rendering flow.

## Before vs after: an API result inside an expansion panel
```mermaid
sequenceDiagram
  participant U as User
  participant P as Panel component
  participant API as Backend
  participant A as Angular scheduler
  U->>P: click Expand (template event)
  P->>A: event → refresh (panel opens, "Loading…")
  P->>API: GET /…
  API-->>P: response (subscribe callback)
  alt Before: plain field
    P->>P: this.rows = data
    Note over A: nothing scheduled — view stays on "Loading…" until the next click
  else After: signal
    P->>P: this.rows.set(data)
    P->>A: signal write schedules refresh
    A-->>U: rows rendered immediately
  end
```

## What triggers a view refresh (zoneless)
| Source | Refreshes the view? |
|---|---|
| Signal `.set()` / `.update()` read by a template | Yes |
| Template event listener / component `output()` | Yes |
| `async` pipe emission | Yes |
| `markForCheck()` | Yes (workaround; removed from migrated files) |
| HTTP response, `setTimeout`, Promise, `setInterval` on its own | **No** |

## Dev guard
```mermaid
flowchart LR
  D{isDevMode?} -- yes --> G[provideCheckNoChangesConfig<br/>exhaustive, every 1000 ms]
  G --> C[re-check every view incl. OnPush]
  C -->|binding changed silently| E[NG0100 via ErrorHandler → console]
  D -- no / production --> N[no guard provider<br/>compiled to empty list]
```

## Work-item areas
| Area | Files (component + template + spec) |
|---|---|
| Settings | settings, privacy-rights-panel, account-erasure-panel |
| Investments | trade-amendments, custody-transfers, pending-trades-table, corporate-action-list, security-movements, holding-corrections-list, add-corporate-action, corporate-action-perform-form, broker-tradebook-upload, portfolio-stocks, excel-template-upload, holdings-opening-panel, property-sales-panel, upload-transactions, temp-corporate-tabs |
| Auth (Group B) | sign-in, sign-up, change-password, `RateLimitCountdown` util |
| Admin | staged-corporate-actions-panel, admin-instruments-panel, admin-privacy-panel, admin-charges-panel, admin-console |
| Portfolio Analytics | portfolio-analytics page, holdings-reconciliation-panel, xirr-calculator-panel |
| Shared / platform | `main.ts`, `change-detection.providers.ts`, zone.js removal, style-guide, notification-toast & modal specs |

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created (Phase 3) |
