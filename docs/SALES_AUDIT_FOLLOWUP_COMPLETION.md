# Sales audit follow-up — completion notes

**Date:** 2026-12-03  
**Scope:** Frontend-only follow-ups after sales-module audit (no engine rebuild).

## Applied

| Gap | Fix |
|-----|-----|
| List deep-links unused | `quotationsHref` / `salesInvoicesHref` / `salesReturnsHref` in `record-routes`; directories consume `?qt=` / `?si=` / `?sr=` with row highlight + scroll |
| Catalog sell price not autofilled | `catalog-sell-price.ts` wired into quotation + sales invoice line item select |
| Convert quotation ignored payment method UI | Convert dialog exposes cash / credit / bank_transfer → `ConvertQuotationOptions.paymentMethod` |
| Return reject/cancel silent in activity | `logClientActivity` on reject + cancel in `sales-returns-store` |
| Dashboard sales ignored returns | `postedSalesEgp` / gross-profit estimate net posted return credits |
| Customer statement/detail bare list links | Highlight hrefs from `customer-ar` + customer detail invoice/return tabs |
| Stale traceability Placeholder rows | Updated TA-02-03-02…06 + module summary + compliance matrix sales rows |

## Preserved / still BLOCKED

- No dedicated sales invoice/quotation **detail pages** (list highlight is the FE navigation pattern).
- Email / WhatsApp send remain **BLOCKED** (no gateway).
- PDF remains browser print HTML only.
- AR remains frontend projection — not server ledger.

## Tests / gates

See session quality-gate output for `catalog-sell-price.test.ts`, `customer-ar.test.ts`, lint, typecheck, build.
