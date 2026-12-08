# CR-PURCHASE-INVOICE-01 — Purchase Invoice–First Purchasing UX

> **Status:** OWNER-AUTHORIZED IMPLEMENTATION (commercial client sign-off still recommended)  
> **Date:** 2026-12-08  
> **Does not remove Annex §6.1 Purchase Orders** — PO remains the commitment / receiving anchor.

---

## 1. Business justification

Employees need to create and manage **Purchase Invoices (فاتورة شراء)** as the primary purchasing document instead of being forced through a separate Purchase Order wizard for every buy. The existing FE cycle was **PO → GR → PI**, which is correct for three-way match but adds unnecessary duplicate entry for common day-to-day purchases.

## 2. Annex Requirement IDs affected

| ID / area | Impact | Notes |
|-----------|--------|-------|
| Annex 01 §6.1 أمر الشراء | **Preserved** | Direct PI creates a linked `origin: "direct_invoice"` approved PO automatically |
| Annex 01 § إدارة الموردين — المشتريات | Strengthened | Posted PI remains the AP / statement source |
| Annex 01 §5 استلام البضائع | Unchanged | Stock still posts only via Goods Receipt → `receiveStock` |
| TA-06-00 / TA-AC-10 | Extended UX | Classic PO path remains; PI becomes primary nav entry |

## 3. Approved FE scope (implemented)

1. Navigation: **Purchase Invoices** as primary purchasing leaf (`/purchase-invoices`).
2. Direct create wizard: supplier, warehouse, dates, currency, item search, lines, totals.
3. Auto commitment PO behind each direct invoice (not a silent rename of PO screens).
4. Receive Goods / Pay Supplier actions from invoice list + detail.
5. Classic **Match to purchase order** path retained (qty still capped by received).
6. Historical manual POs are **not** auto-converted.

## 4. Explicit non-goals

- No stock increase on invoice create/post.
- No destructive conversion of historical POs into invoices.
- No change to unresolved landed-cost / DEC-TA2-COST rules.
- No server GL / multi-user AP claims.

## 5. Decisions recorded

| Decision | Choice |
|----------|--------|
| Eliminate PO documents entirely? | **No** — commitment PO retained under direct invoices |
| Invoice before receive allowed? | **Yes** for `origin: "direct"` only |
| Matched PO→GR→PI qty rule? | **Unchanged** for `origin: "matched"` |
