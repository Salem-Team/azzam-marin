# Final integration QA report

**Date:** 2026-12-07

## Quality gates

| Gate | Result |
|---|---|
| `npm test` | 513 pass, 0 fail |
| `npm run typecheck` | pass |
| `npm run lint` | pass |
| `npm run build` | pass (Next.js 16.4.5, 161 pages) |

## Browser QA — Chrome

Tool: Chrome DevTools on real Chrome. Server: `http://127.0.0.1:3471` (the production build above). Console filter `error` on item, transfer, and inventory report: **no messages**.

Screenshots: `docs/_qa-artifacts/chrome-integration/`.

| Check | Result |
|---|---|
| Fresh ledger, `/items/ITM-0001` | Available **0 L**. Catalog note **48 L** is not warehouse stock. |
| Fresh ledger, transfer from main warehouse | Available in source **0 L**. Same catalog note. |
| Receipt 10 L into main warehouse | One receipt movement. Balance `wh-main` = 10. |
| Transfer form after receipt | Available in source **10 L**. Catalog note still 48. |
| Confirm 2.5 L, button clicked twice | One transfer out and one transfer in. Main **7.5**, new parts **2.5**. Total **10**. |
| Item inventory tab | Available 10, total 10, main 7.5, new parts 2.5. Movements use 12-hour time. |
| Reload the item page | Same balances from `localStorage`. |
| `/reports/inventory` | `WH-MAIN 7.5` and `WH-NEW 2.5`, item total 10, status low (min 20). |
| Mobile 390×844, Arabic RTL | Available **10 L**, catalog note 48. |
| English LTR, light scheme, 390px | Available qty **10 L**, warehouse qty **10**, catalog qty **48**, reserved “Not tracked”. `lang=en`, `dir=ltr`. |

## Resolved defect

Item details and stock transfer showed different “available” numbers for ITM-0001 because details used catalog `qtyOnHand` (48) and transfer used the warehouse ledger (0). Both operational numbers are now the ledger. The catalog 48 remains visible as a non-operational reference.

## Remaining issues

- Seed items with a minimum and no ledger row are out of stock, including in smart alerts. That matches the ledger rule.
- `DEC-TA2-*` decisions stay OPEN. Profit figures that depend on valuation stay estimates.
- No server GL, multi-user sync, authz, messaging, hardware, or cloud backup.

## Explicit exclusions

Backend, SQL, Prisma, server RBAC, durable cloud files, SMS/WhatsApp/email, and automatic host backups were not added.

## Status split

| Layer | Status |
|---|---|
| UI for ITM-0001 available qty | PASS |
| Domain stock identity | PASS |
| Transfer business process | PASS (unit + Chrome receipt, double-click, and conserved transfer) |
| Cross-module stock identity | PASS (item, transfer, report, refresh) |
| Browser QA of this defect | PASS in Chrome (AR/EN, desktop/390, light) |
| Frontend deliverable for this defect | PASS |
| Contractual overall | Not complete. Open decisions and backend CRs remain. |
