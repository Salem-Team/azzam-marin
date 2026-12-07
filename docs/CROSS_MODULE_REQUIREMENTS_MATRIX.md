# Cross-module requirements matrix

**Date:** 2026-12-07  
Line-level Annex IDs remain in `docs/REQUIREMENTS_TRACEABILITY.md` and `docs/TECHNICAL_ANNEX_COMPLIANCE_MATRIX.md`.  
This matrix is the **integration** view for FE-deliverable closure. Backend/DEC rows are not marked PASS.

| Theme | Store / selector | Business rule | Process | Tests | Browser | Status |
|---|---|---|---|---|---|---|
| Stock identity | `inventory-stock-store` + `item-on-hand` | Ledger else 0; seed informational | Item / transfer / sell / alert | item-on-hand, inventory-*, catalog-query | Chrome ITM-0001 | PASS |
| Low stock | `listLowStockRows` + `buildLowStockReport` | Same operational qty | Dashboard + `/low-stock` | inventory-reports | Chrome low-stock | PASS |
| GR → stock | `goods-receipts-store` | receiveStock + PO qty | Journey A | goods-receipts / purchasing | — | PASS |
| SI → stock | `sales-invoices-store` | issueStock | Journey B | sales-inventory; annex-six D post | — | PASS |
| SR → stock | `sales-returns-store` | receive sellable | Journey C | sales-inventory | — | PASS |
| AP / AR | PI/SI + derived aging | Outstanding ≠ cash flow | Finance | accounting-e2e / erp-financial | — | PASS |
| RP treasury | `receipts-payments-store` | Party + funding | Payments | receipts-payments tests | — | PASS |
| Party scalars | suppliers/customers | Idempotent voucher ids | Retry-safe | party-posting-idempotency | — | PASS |
| SPH | `supplier-price-history` | Derived | Journey F | supplier-price-history | — | PASS |
| Profitability | profit-reports / dashboard | Estimate + DEC open | Reports | profit / journey | — | PARTIAL (DEC) |
| Fiscal | fiscal-years / fiscal-close | Snapshot soft | Journey G | fiscal-* tests | — | PARTIAL (DEC) |
| Partners | partners-capital-store | Capital ≠ cash | Journey H | partners tests | Honesty UI | PASS FE |
| Approvals | approvals-store | FE-local ≠ RBAC | Alerts/approvals | approvals tests | — | PARTIAL honesty |
| Item documents | item-documents-store | IndexedDB | Journey K | item-documents tests | — | PASS FE |
| Purchase return stock | — | — | — | — | — | **NOT IMPLEMENTED** |
| AuthZ / GL / MSG / HW / BK | CR | Server | — | — | — | BLOCKED |

## Annex FE coverage (honest)

| Lens | Value |
|---|---|
| Annex 01 FE closable | 307/307 PASS |
| Annex 01 strict | 307 PASS / 5 PARTIAL / 26 BLOCKED of 338 |
| Annex 02 FE-deliverable | 293/293 (incl. labeled DEC interim) |
| Annex 02 contractual | 241 PASS / 52 PARTIAL / 9 BLOCKED of 302 |
