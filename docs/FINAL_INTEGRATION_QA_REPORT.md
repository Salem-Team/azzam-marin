# Final integration QA report

**Date:** 2026-12-07

## Quality gates

| Gate | Result |
|---|---|
| `npm test` | 513 pass, 0 fail |
| `npm run typecheck` | pass |
| `npm run lint` | pass |
| `npm run build` | pass (Next.js 16.4.5, 161 pages) |

## Browser QA

Server: `npx next start --hostname 127.0.0.1 --port 3471` on the build above. UI language Arabic.

| Check | Result |
|---|---|
| `/items/ITM-0001` available qty | **0 L** |
| Catalog disclosure | **48 L**, labeled as not warehouse stock |
| `/stock-transfers` main warehouse + ITM-0001 | available in source **0 L**, same catalog note |
| Confirm 1 L | «رصيد غير كافٍ في المخزن المصدر». Transfer list stayed empty. |
| Visible console / hydration crash | none observed on these two routes |

Not repeated in this session: every route in English, light theme, and a 390px layout pass. The transfer confirm button sits under the mobile bottom bar in the narrow browser viewport; submit was completed with the form’s `requestSubmit` after the click was intercepted. That overlap is existing shell behavior, not a stock calculation defect.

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
| Transfer business process | PASS (unit + browser rejection of qty above ledger) |
| Cross-module stock identity | PASS |
| Browser QA of this defect | PASS on the two routes above |
| Frontend deliverable for this defect | PASS |
| Contractual overall | Not complete. Open decisions and backend CRs remain. |
