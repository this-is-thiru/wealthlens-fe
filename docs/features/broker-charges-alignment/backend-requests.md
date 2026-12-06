# Backend Requests — Broker Charges Alignment (`broker-charges-alignment`)

> Optional backend enhancements identified during read-only discovery of `this-is-thiru/wealthlens` (`master`).
> **Frontend is NOT blocked** by these items — the UI uses verified `ChargeCategory`-based classification (`STATUTORY` vs Broker, Exchange & Other Charges) without implying tax deductibility.

---

## BE-BC-01 — Optional `deductibleForCapitalGains` Flag on `ChargeCatalogueResponse`
- **Priority:** Low (Optional Enhancement)
- **Target Endpoint:** `GET /api/v1/me/charges/charge-catalogue` (`ChargeScheduleController` / `ChargeCatalogueResponse`)
- **Current Backend Contract (`master`):**
  ```java
  public record ChargeCatalogueResponse(
      String code,
      String displayName,
      ChargeCategory category,
      String description,
      String statutoryReference,
      EntityStatus status
  )
  ```
- **Gap:** The backend does not expose a tax-deductibility flag per charge code. Indian Income Tax deductibility for capital gains (e.g., Section 48 — STT disallowed, brokerage/exchange/SEBI/GST/stamp duty rules varying by asset class and regime) cannot be inferred solely from `ChargeCategory`.
- **Requested Enhancement (if desired in future):** Expose an authoritative boolean/enum (e.g. `deductibleForCapitalGains` or per-asset-class tax treatment metadata) on `ChargeCatalogueResponse` so the UI can display capital-gains deductibility without client-side guesswork.
- **Current Frontend Handling:** Displays honest `ChargeCategory`-based totals (**Statutory Levies (`STATUTORY`)** vs **Broker, Exchange & Other Charges**) and displays `description`, `status`, and `statutoryReference` in the Charge Catalogue table.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Logged optional backend enhancement `BE-BC-01`. |
