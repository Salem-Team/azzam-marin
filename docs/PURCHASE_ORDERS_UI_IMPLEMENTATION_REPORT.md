# Purchase Orders UI Implementation Report

**Date:** 2026-12-02  
**Scope:** Frontend redesign of `/purchase-orders` to match the attached enterprise reference (Arabic RTL + dark navy aesthetic), while preserving existing purchasing domain logic.

## Summary

The Purchase Orders directory was rebuilt as a dense operational list with header actions, six KPI cards, a full filter bar (Apply/Reset), a multi-column table with pagination/selection, and an inline selected-order workspace (info + tabs). Create validation, Import/Export/Reports, and goods-receipt linkage reuse the existing frontend stores. Creating/confirming a PO still does **not** increase stock; stock changes remain owned by goods receipts + the shared inventory ledger.

### Visual fidelity pass (2026-12-02)

Compared against the attached Arabic RTL dark-navy reference at **1440×900** in Chrome DevTools:

- **6 KPI cards** in one row (`.am-po-page` + `data-count="6"`).
- **Compact single-row filter bar** (search, supplier, warehouse, currency, status, date range, Apply, Reset) — fixed control widths so nothing clips off-screen.
- **Dense table** without Created-by column; selected row uses `.am-po-row-selected` (blue tint + RTL-aware accent edge).
- **High-contrast light summary card** in dark theme (`.am-po-summary-card`) beside dark tabbed details — matches the reference’s light order-info panel.
- **Purchase-value KPI** reports per-currency totals (`USD · EGP`) instead of blending currencies into one USD figure.
- Partial line receipts get a subtle warning tint in the items tab.

## Files changed

| File | Change |
| --- | --- |
| `src/components/purchasing/purchase-orders-directory.tsx` | Full list-page redesign (header, KPIs, filters, table, create modal, pagination) |
| `src/components/purchasing/purchase-order-workspace-panel.tsx` | **New** — selected-order info panel + tabs (items, receipts, attachments, notes, activity) + financial summary |
| `src/i18n/ops.ts` | New PO UI strings (AR/EN), status/KPI labels aligned to reference, pagination/`toCount` support |
| `src/app/globals.css` | 6-up KPI layout; `.am-po-row-selected`, `.am-po-filter-bar`, `.am-po-summary-card` dark high-contrast summary |
| `docs/PURCHASE_ORDERS_UI_IMPLEMENTATION_REPORT.md` | This report |

Unchanged by design: `purchase-orders-store`, `goods-receipts-store`, inventory ledger, detail route (`purchase-order-details-view.tsx`), Technical Annex.

## Components reused

- Shell sidebar / topbar / theme / language (existing layout)
- `PageFrame` / `PageSurface`
- `CatalogKpiStrip`
- `DateRangeFilter` + `date-range.ts`
- `StatusBadge`
- `PaginationBar`
- `ModalDialog` + `ToastProvider`
- `purchase-orders-store` / `goods-receipts-store` / `items-store` / `suppliers-store` / `warehouses-store` / `client-activity-store`
- `formatMoney` / `formatIsoDate` / `formatDateTime`
- `purchaseOrderDetailsHref` / reports link `/reports/purchasing-import`

## UI features implemented

1. **Header** — title, reference subtitle, breadcrumbs, primary “New PO”, Import (honest unavailable dialog), Export (filtered CSV), Reports.
2. **Six KPIs** (live data) — total, pending (draft+submitted), confirmed (approved), fully received, in receiving (partial), total purchase value (non-cancelled).
3. **Filter panel** — search, supplier, warehouse, currency, status, date range, Apply, Reset.
4. **Table** — checkbox, PO #, supplier avatar+name, dates, currency, item count, total qty, total value, received value, remaining value, status badge, row actions (view / edit draft / receive / cancel).
5. **Selection** — row highlight + details workspace below.
6. **Workspace tabs** — Items (with manufacturer/UOM from catalog), Receipts, Attachments (honest FE-only unavailable), Notes, Activity log.
7. **Financial summary** — subtotal + grand total only (no invented discount/extra-cost fields).
8. **Create modal** — supplier, dates, currency, warehouse, reference, notes, multi-line items with inline validation.
9. **Pagination** — page size 10/25/50 + numbered pages.
10. **Themes / locales** — light + dark; AR RTL + EN LTR via existing providers.

## Business workflows connected

| Rule | Status |
| --- | --- |
| Create PO does not change stock | Preserved (`createPurchaseOrder` draft only) |
| Confirm/approve does not change stock | Preserved (`setPurchaseOrderStatus`) |
| Stock increases only on posted goods receipt | Preserved (`goods-receipts-store` → shared ledger) |
| Partial receipts + remaining qty | Preserved (`applyReceiptToPurchaseOrder`, outstanding qty) |
| Over-receipt blocked | Preserved (store + acceptance tests) |
| Duplicate receipt posting guarded | Preserved (`clientRequestId` / acceptance D) |
| FX snapshot not rewritten | Preserved |
| Edit only while draft | Preserved (detail page + store) |
| Receive from list when approved/partial | Link to `/goods-receipts?po=…` |

## Tests executed and results

| Check | Result |
| --- | --- |
| `npm run lint` | Pass |
| `npm run typecheck` | Pass |
| `npm run build` | Pass |
| `npx tsx --test src/lib/purchase-orders-store.test.ts src/lib/purchasing-management-acceptance.test.ts src/lib/goods-receipts-store.test.ts` | **15/15 pass** (create/confirm/partial/over-receipt/duplicate/FX/activity) |
| Manual UI (Chrome DevTools) | Created PO `PO-0040-2026` (Volvo Penta / oil / 10×45 USD); KPIs updated; table + workspace tabs rendered; dark mode verified; 6-up KPIs at 1440px width |

## Known limitations

- **Frontend-only** — browser persistence; not server authorization/audit.
- **Import** — control visible; unavailable dialog (no fake success).
- **Attachments** — tab present; no file storage in this build.
- **Discount / additional costs** — not in PO domain model; omitted from financial summary rather than faked.
- **Bulk checkbox** — selection UI only (no bulk cancel/export action yet).
- **Mixed-currency KPI value** — shown as separate currency totals joined with `·` (never summed across currencies).
- **DateRangeFilter** — trigger label defaults to “this month” visually when parent value is unset (shared component behavior); list filtering still treats unset period as “all” until Apply commits a range via `onChange`.
- Detail page (`/purchase-orders/[id]`) not restyled in this pass; list-page workspace complements it.

## Technical Annex gaps remaining

Annex §6.1 PO fields and create/status/lines are covered at FE level (see `REQUIREMENTS_TRACEABILITY.md` TA-06-01-*). Still incomplete / out of this UI scope:

- Backend persistence, multi-user authz, durable server audit
- Full import shipment / container / landed-cost distribution (separate modules)
- PO attachment documents
- Any AP posting beyond FE purchasing documents

No annex text was modified.
