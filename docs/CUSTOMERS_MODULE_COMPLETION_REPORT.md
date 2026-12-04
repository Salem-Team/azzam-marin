# Customers Module Completion Report

**Date:** 2026-12-03  
**Scope:** Phase 1 of Technical Annex remaining-gaps closure (TA-01-08, TA-08-01…05, TA-02-03-01, TA-AC-14)  
**Architecture:** Frontend-only — browser persistence; not a server AR ledger.

## Summary

Customers now have a directory with navigable rows, a details page with derived AR KPIs, sales/returns/receipts tabs, a chronological statement, and client activity coverage on create/update/status.

## Implemented

| Capability | Evidence |
|------------|----------|
| Master data CRUD + duplicate code check | `customers-store.ts`, directory modal |
| Detail route `/customers/[id]` | `src/app/(erp)/customers/[id]/page.tsx` |
| Profile tabs (overview, invoices, returns, receipts, statement, activity) | `customer-details-view.tsx` |
| Derived outstanding AR (invoices − return credits − receipts) | `customer-ar.ts`, `finance-balances.ts` |
| Directory balance uses derived outstanding | `customers-directory.tsx` |
| Deactivate / activate | Details header + `setCustomerStatus` |
| Activity logging | `logClientActivity` on create/update/status |
| Record navigation | `customerDetailsHref`, `RecordTableRow` / `StretchedRecordLink` |
| EN/AR labels | `src/i18n/ops.ts` customer detail keys |

## Tests

```bash
npx tsx --test src/lib/customer-ar.test.ts src/lib/customers-store.test.ts
```

- Outstanding formula + draft exclusion + statement order
- Create, duplicate code rejection, status + activity

## Limitations (honest)

- Not a multi-user / server-secured AR ledger.
- Seed `CustomerRecord.balance` / `totalSales` fields remain demo fields; UI outstanding uses derived formula.
- Invoice/return row links go to module list routes (no dedicated sales document detail IDs yet).
- No AR aging UI in this phase (finance phase).
- Bulk import remains unavailable (honest dialog).

## Files touched

- `src/lib/customer-ar.ts` (+ test)
- `src/lib/finance-balances.ts` (return credits)
- `src/lib/customers-store.ts` (activity)
- `src/lib/receipts-payments-store.ts` (test seed reset)
- `src/lib/record-routes.ts` (`customerDetailsHref`)
- `src/components/customers/customer-details-view.tsx`
- `src/components/customers/customers-directory.tsx`
- `src/app/(erp)/customers/[id]/page.tsx`
- `src/i18n/ops.ts`
