# Sales Cycle Gap Closure Report

**Date:** 2026-12-03  
**Scope:** Phase 2 of Technical Annex remaining-gaps closure (TA-09-*, TA-AC-15…17)  
**Depends on:** Customers Phase 1 (`customer-ar` outstanding formula)

## Summary

Sales quotations and invoices already had domain stores and inventory posting. This pass closes frontend UX gaps (draft edit, print) and cash/bank settlement so posted cash/bank invoices clear customer AR via receipt vouchers.

## Implemented

| Gap | Change |
|-----|--------|
| Quotation draft edit | `quotationToForm` + directory Edit → `updateQuotation` |
| Quotation print | Browser print window (not claimed as PDF gateway / WhatsApp send) |
| Sales invoice draft edit | `salesInvoiceToForm` + directory Edit → `updateSalesInvoice` |
| Cash / bank settlement on post | Auto create+post customer receipt; `settlementReceiptId` on invoice |
| Credit sales | No settlement receipt; outstanding remains |
| Cancel posted cash/bank | Best-effort `voidReceiptPayment` on settlement |
| Returns → AR | Already via `postedSalesReturnCreditsForCustomer` (Phase 1) |

## Tests

```bash
npx tsx --test src/lib/sales-inventory.test.ts src/lib/quotations-store.test.ts src/lib/customer-ar.test.ts
```

Includes cash settlement → AR zero; credit → outstanding; quotation draft update.

## Limitations

- Print is browser `window.print` / print HTML — not a branded PDF service.
- Email / WhatsApp delivery remains **BLOCKED** / deep-link only (AMB-02).
- Settlement uses default active cashbox/bank matching currency — not user-picked per invoice in UI yet.
- No dedicated `/sales-invoices/[id]` detail route yet.
- Server GL / immutable audit remain **BLOCKED**.

## Files

- `src/types/sales.ts` — `settlementReceiptId`
- `src/lib/sales-invoices-store.ts` — settle on post / void on cancel
- `src/lib/quotations-store.ts` — `quotationToForm`
- `src/components/sales/quotations-directory.tsx`
- `src/components/sales/sales-invoices-directory.tsx`
- `src/i18n/quotations.ts`, `src/i18n/sales.ts`
- `src/lib/sales-inventory.test.ts`, `src/lib/quotations-store.test.ts`
