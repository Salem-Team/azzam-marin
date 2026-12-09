# CR-PURCHASE-INVOICE-02 — Retire Purchase Order as Active Employee Workflow

> **Status:** OWNER-AUTHORIZED IMPLEMENTATION (this session)  
> **Date:** 2026-12-09  
> **Extends:** [`CR-PURCHASE-INVOICE-01.md`](./CR-PURCHASE-INVOICE-01.md)  
> **Does not rewrite Annex §6.1** — commitment / receiving anchor remains in the data model.

---

## 1. Business justification

Employees must manage purchasing from **Purchase Invoices (فواتير الشراء)** only. A separate active Purchase Order module creates a competing workflow and forces duplicate document thinking. Historical PO records remain preserved for reference and conversion; new purchasing starts at the invoice.

## 2. Annex Requirement IDs affected

| ID / area | Impact | Notes |
|-----------|--------|-------|
| Annex 01 §6.1 أمر الشراء | **Preserved in data model** | Direct PI still creates `origin: "direct_invoice"` commitment PO for GR / `receiveStock` |
| Annex 01 § إدارة الموردين — أوامر الشراء | **UX change** | Supplier “PO” history remains readable; operational create moves to PI |
| Annex 01 §5 استلام البضائع | Unchanged | Stock posts only via Goods Receipt |
| TA-06-00 / nav leaf count | **UX retirement** | PO removed from active sidebar / mobile purchasing tab / shortcuts |

## 3. Approved FE scope

1. Remove Purchase Orders from active sidebar navigation and global-search suggested/active leaves.
2. Mobile purchasing tab → `/purchase-invoices`.
3. Dashboard shortcut → Create / open Purchase Invoice (not PO).
4. Keep `/purchase-orders` + `/purchase-orders/[id]` as **legacy archive** (read + convert + receive for historical manual POs).
5. Remove employee “New purchase order” CTA; replace with link to Create Purchase Invoice.
6. Do **not** delete PO storage, commitment records, or historical relationships.
7. Do **not** auto-convert all historical POs into posted invoices.

## 4. Explicit non-goals

- No stock increase on invoice create/post.
- No destructive deletion of PO records or linked GRs/payments.
- No change to unresolved landed-cost / DEC-TA2-COST rules.
- No server GL / multi-user AP claims.
- No annex text rewrite.

## 5. Decisions recorded

| Decision | Choice |
|----------|--------|
| Eliminate PO as separate active employee module? | **Yes** (this CR) |
| Delete historical PO documents? | **No** |
| Keep commitment PO under direct PI? | **Yes** (Annex §6.1 / GR anchor) |
| Match-to-legacy-PO path? | **Retained** for converting remaining convertible manual POs only |
| Invoice before receive (direct)? | **Yes** (unchanged from CR-01) |
