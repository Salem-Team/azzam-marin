# Purchase Invoice Unified Workflow Report

**Date:** 2026-12-09  
**Version context:** `0.7.13` workspace  
**CRs:** [`CR-PURCHASE-INVOICE-01`](./change-requests/CR-PURCHASE-INVOICE-01.md), [`CR-PURCHASE-INVOICE-02`](./change-requests/CR-PURCHASE-INVOICE-02.md)

---

## 1. Existing purchasing architecture

| Stage | Document | Inventory | AP |
|-------|----------|-----------|----|
| Commitment (data model) | Purchase Order store (`origin: manual \| direct_invoice`) | No | No |
| Employee primary document | Purchase Invoice (`origin: direct \| matched`) | No on create/post | Yes on post |
| Stock posting | Goods Receipt → `receiveStock` + `operationId` | Yes (once) | No |
| Settlement | Receipts & Payments linked to PI | No | Reduces outstanding |

Before CR-02, employees still saw **Purchase Orders** as an active nav leaf and dashboard shortcut beside Purchase Invoices.

---

## 2. Purchase Order capabilities identified

Annex §6.1 fields already covered in the PO store/UI:

- Number, supplier, order date, currency, lines (qty/price), totals, status
- Warehouse preference, brands, treasury hint, reference, expected delivery
- Status lifecycle, receive progress, convert-to-invoice, GR linkage

Employee create/edit of **new** manual POs is retired from active UX (CR-02). Capability for receiving/AP remains via commitment PO behind direct invoices and legacy archive.

---

## 3. Capabilities moved into Purchase Invoice

| Capability | Status | Evidence |
|------------|--------|----------|
| Direct create without prior PO | **PASS** | `createDirectPurchaseInvoice` + wizard default |
| Supplier search / details | **PASS** | PI create dialog searchable supplier |
| Item search (name/part/OEM/barcode) | **PASS** | Existing PI wizard (CR-01) |
| Warehouse + lines + totals | **PASS** | Direct form + unit tests |
| Receive Goods / Pay Supplier actions | **PASS** | List + detail CTAs |
| Legacy PO conversion (controlled) | **PASS** | `convertPurchaseOrderToInvoice` + wizard “Convert legacy…” |
| List filters (date/supplier/status/currency/search) | **PASS** | Enhanced `/purchase-invoices` directory |
| Receiving status column | **PASS** | List `pi.col.receive` |

---

## 4. Purchase Order navigation and workflow retirement

| Change | Status | Evidence |
|--------|--------|----------|
| Sidebar omits Purchase Orders | **PASS** | Chrome: Purchasing group shows Suppliers → … → Purchase Invoices → GR… (no PO leaf) |
| Mobile purchasing tab → PI | **PASS** | `mobile-navigation.ts` + unit test |
| Dashboard shortcut → Purchase invoice | **PASS** | Chrome dashboard shortcut label “Purchase invoice” |
| Global search omits retired leaf | **PASS** | Search filters `item.retired` |
| Create PO CTA removed | **PASS** | Legacy archive CTA = “Go to Purchase Invoices” |
| Routes retained | **PASS** | `/purchase-orders` still loads as legacy archive |

`NavItem.retired` keeps routes/breadcrumbs while hiding active chrome (`ACTIVE_NAV_ITEMS` / `NAV_ITEM_COUNT`).

---

## 5. Legacy record preservation

| Check | Status | Notes |
|-------|--------|-------|
| PO storage key retained | **PASS** | `azzam-marine:purchase-orders:v1` |
| No auto-conversion of historical POs | **PASS** | Unit: `purchase-invoice-direct-workflow.test.ts` |
| Legacy banner + archive empty copy | **PASS** | Chrome screenshot `docs/_qa-artifacts/pi-unified/legacy-po-archive.png` |
| Commitment PO under direct PI | **PASS** | `origin: "direct_invoice"` (Annex §6.1 data model) |

---

## 6. Purchase Invoice workflow

Primary path: **Direct invoice (primary)** → draft PI + commitment PO → Post → Receive → Pay.

Secondary path: **Convert legacy purchase order** for remaining convertible manual POs only.

---

## 7. Goods Receipt integration

| Check | Status | Evidence |
|-------|--------|----------|
| Receive from PI uses commitment PO | **PASS** | `goodsReceiptsHref({ po: invoice.purchaseOrderId })` |
| Partial then full receive qty exact | **PASS** | `purchase-invoice-direct-workflow.test.ts` |
| Chrome full GR walk this session | **PARTIAL** | Wizard opened; supplier select unstable under Next.js error overlay (`items-store emit`). Domain path covered by unit tests + prior CR-01 Chrome evidence |

---

## 8. Inventory integration

| Check | Status | Evidence |
|-------|--------|----------|
| PI create/post does not increase stock | **PASS** | Unit test |
| GR posts stock once / idempotent `operationId` | **PASS** | Existing GR + direct-workflow tests |
| No duplicate stock on PI post after GR | **PASS** | Unit test |

---

## 9. Supplier integration

Posted PI remains AP / statement source. Pay Supplier deep-links receipts-payments with invoice prefill (CR-01 + unit payment test).

---

## 10. Treasury integration

Cash/bank settlement rules unchanged. Unit test clears AP via opening-funded cashbox. Chrome cash post still requires funded session cashbox (**PARTIAL** for live cash UI).

---

## 11. Reports integration

AP aging / supplier balances consume posted PIs (unchanged). Dashboard recent operations now prefer Purchase Invoices over PO rows to avoid competing purchasing signals. Mock KPI “open POs” href retargeted to `/purchase-invoices` (label remains mock KPI — not claimed as live ledger).

Follow-up from capability inventory ([Inventory PO vs PI gaps](ede430a7-ec61-44f0-8821-3a01e1797d6a)): purchasing/import report KPIs now surface **posted Purchase Invoices** first and count **manual/legacy POs** separately so silent `direct_invoice` commitment rows are not presented as a second active purchasing volume. Receiving qty KPIs still use **all** commitment POs (correct GR anchor).

---

## 12. Data migration and conversion safety

| Topic | Status |
|-------|--------|
| Auto-convert all historical POs → posted PI | **Not implemented** (by design) |
| Controlled conversion with confirmation | **PASS** (existing convert dialog/store) |
| Destructive rewrite | None |

---

## 13. Chrome E2E evidence

Server: `http://127.0.0.1:3482` (Next dev). Locale: EN.

| Test | Result | Evidence |
|------|--------|----------|
| PO absent from active Purchasing nav | **PASS** | Snapshot + screenshot |
| Purchase Invoices primary leaf + Create CTA | **PASS** | `/purchase-invoices` |
| Dashboard shortcut Purchase invoice | **PASS** | `/dashboard` |
| Legacy archive banner / no New PO | **PASS** | `/purchase-orders` screenshot |
| Create wizard opens (Direct primary / Convert legacy) | **PASS** | Dialog labels |
| Full create → GR → Pay Chrome walk | **PARTIAL** | Blocked by intermittent Next overlay `items-store.ts @ emit` during supplier selection; domain covered by automated tests |
| Arabic RTL labels for new strings | **PARTIAL** | i18n keys present; live AR switch not fully verified this session |

Artifact: `docs/_qa-artifacts/pi-unified/legacy-po-archive.png`

---

## 14. Automated test results

| Gate | Result |
|------|--------|
| `purchase-invoice-unified-workflow.test.ts` | **PASS** |
| `purchase-invoice-direct-workflow.test.ts` | **PASS** |
| `npm run typecheck` | **PASS** |
| `npm run lint` | **PASS** |
| `npm run build` | **PASS** (clean `.next` rebuild after stopping concurrent next processes) |

---

## 15. Governance and CR assessment

| Item | Status |
|------|--------|
| Annex §6.1 PO document | **Preserved in data model** via commitment PO — not deleted |
| CR-PURCHASE-INVOICE-01 | Still valid (PI-first) |
| CR-PURCHASE-INVOICE-02 | Owner-authorized: retire PO as active employee module |
| Annex text rewrite | **Not done** (correct) |
| Commercial client sign-off | Recommended |

Retiring the **active UX leaf** does not remove Annex §6.1; the commitment document remains under direct invoices. Eliminating commitment POs entirely would be a separate contractual change — **not** done.

---

## 16. Remaining defects

| ID | Severity | Issue |
|----|----------|-------|
| RI-U01 | Medium | Chrome create wizard supplier selection can reset while Next.js reports `items-store.ts @ emit` (max update depth style). Needs store snapshot stability review. |
| RI-U02 | Low | Full Chrome GR/Pay walk not re-proven in this session after overlay interference |
| RI-U03 | Process | Commercial signature of CR-02 pending |
| RI-U04 | Low | Concurrent Next/dev processes can corrupt `.next` mid-build — isolate build when verifying |
| RI-U05 | Low | PI detail page still lacks draft **Edit** / **Void** UI (store APIs exist) — inventory gap |
| RI-U06 | Low | Import shipment create still picks a PO id (required by shipment model); not an active “Create PO” workflow |

---

## 17. Production limitations

- Frontend-local persistence only — not multi-user ACID.
- Commitment PO remains an internal receiving anchor (honest Annex alignment).
- No server GL / authorization claims.
- Historical PO archive is URL-accessible; not advertised in active nav.

---

## Acceptance criteria summary

| Criterion | Status |
|-----------|--------|
| PO no longer separate active purchasing workflow | **PASS** |
| PI is primary purchasing entry point | **PASS** |
| Required PO capabilities available via PI / legacy convert | **PASS** / **PARTIAL** (brands/expected-delivery extras remain PO-archive fields) |
| Employees need not create PO first | **PASS** |
| PI create / supplier / items / calculations | **PASS** (unit + wizard shell) |
| GR / partial receive / stock once | **PASS** (unit) |
| Supplier balances / payments linked | **PASS** (unit) |
| Historical POs preserved | **PASS** |
| Reports consistent (no PO+PI double-count as posted purchases) | **PASS** |
| No broken routes for legacy PO | **PASS** |
| EN/AR strings for retirement | **PASS** (keys); AR live **PARTIAL** |
| Chrome E2E | **PARTIAL** |
| Typecheck / lint | **PASS** |
| Build | **PASS** |

### Final readiness verdict

**READY for employee use of Purchase Invoice as the sole active purchasing workflow**, with PO retained as a legacy/commitment data layer per CR-02. Complete Chrome create→receive→pay walk should be re-run after resolving RI-U01.
