# Purchase Invoice Workflow Transform

**Date:** 2026-12-08  
**Version context:** `0.7.7` workspace  
**CR:** [`docs/change-requests/CR-PURCHASE-INVOICE-01.md`](./change-requests/CR-PURCHASE-INVOICE-01.md)

---

## 1. Existing Purchasing Workflow

| Stage | Document | Inventory | AP |
|-------|----------|-----------|----|
| Commitment | Purchase Order (`purchase-orders-store`) | No | No |
| Stock posting | Goods Receipt → `receiveStock` + `operationId` | Yes (once) | No |
| Supplier bill | Purchase Invoice post → `applySupplierPurchasePosting` | No | Yes |
| Settlement | Receipts & Payments linked to PI | No | Reduces outstanding |

Previous employee path forced **PO → GR → matched PI**. Purchase Invoices existed as routes but were **missing from navigation**.

## 2. Annex Compliance Assessment

| Annex area | Verdict | Notes |
|------------|---------|-------|
| §6.1 أمر الشراء | **PASS** (preserved) | Direct PI creates linked `origin: "direct_invoice"` approved PO |
| §5 استلام البضائع | **PASS** | Stock still only via GR |
| Supplier purchases / statement | **PASS** | Posted PI remains AP source |
| Eliminate PO entirely | **BLOCKED** without CR rewrite | Not done — commitment PO retained |

Owner-authorized UX change documented in **CR-PURCHASE-INVOICE-01**. Commercial client sign-off still recommended.

## 3. Business Model Changes

| Change | Detail |
|--------|--------|
| `PurchaseInvoiceOrigin` | `matched` \| `direct` |
| `PurchaseOrderOrigin` | `manual` \| `direct_invoice` |
| `createDirectPurchaseInvoice` | Creates commitment PO + draft PI; **no** `receiveStock` |
| Matched create | Unchanged — qty still capped by received |
| Historical POs | Never auto-converted |

## 4. Purchase Invoice UX Changes — **PASS**

- Nav leaf **فواتير الشراء / Purchase Invoices** primary under Purchasing.
- CTA **إنشاء فاتورة شراء / Create Purchase Invoice**.
- 4-step wizard: Direct (default) or Match to PO.
- Item search by name / part / OEM / barcode; UoM + cost hint; running total.
- Detail actions: Post, Receive Goods, Pay Supplier, View Supplier / PO / GR / Movements.

## 5. Goods Receipt Integration — **PASS**

- Receive from PI list/detail → `goodsReceiptsHref({ po })` auto-opens GR.
- Chrome: partial receive 4(+1 oil) → remaining 6 prefilled → complete.
- Feedback: “تم استلام 5 من أصل 11… يتبقى 6.”

## 6. Inventory Integration — **PASS**

- Create/post PI does **not** increase stock (sticky copy + unit tests).
- GR posts stock once; duplicate `clientRequestId` idempotent (unit).
- Partial + full receive qty exact (Chrome + `purchase-invoice-direct-workflow.test.ts`).

## 7. Supplier Financial Integration — **PASS**

- Post PI → AP aging row `PI-2026-0001` / Volvo / USD 462 (Chrome).
- Pay deep-link prefills supplier, PI `PI-2026-0001 (462)`, amount `462`, USD.
- Payment settlement with opening-funded cashbox covered by unit test.

## 8. Treasury Integration — **PASS** (prefill) / **PARTIAL** (Chrome cash post)

| Check | Status |
|-------|--------|
| Pay Supplier opens receipts-payments create | PASS |
| Prefill supplier + PI + amount + currency | PASS |
| Full cash post in Chrome session | PARTIAL — requires funded cashbox; unit test uses opening balance (honest funding) |

## 9. Existing PO Handling — **PASS**

- `/purchase-orders` retained; historical `origin: "manual"` records untouched.
- Unit: creating direct PI does not mutate legacy PO / does not invent conversion.

## 10. Migration or Conversion Findings

| Topic | Finding |
|-------|---------|
| Auto-convert historical POs → PI | **Not implemented** (by design) |
| Destructive rewrite | None |
| Duplicate inventory risk on conversion | N/A — no conversion path |

## 11. Reports Integration — **PASS** (source documents)

- AP aging / supplier balances / finance overview already consume posted PIs.
- Direct PIs use same stores → same report inputs.
- No double-count of PO commitments as posted purchases.

## 12. Chrome Test Evidence

Server: `http://127.0.0.1:3482` (Next dev). Locale: AR.

| Test | Result | Evidence |
|------|--------|----------|
| A Direct create | **PASS** | `PI-2026-0001`, origin مباشرة, linked `PO-0040-2026`, total USD 462; persisted after reload |
| B Partial + full GR | **PASS** | `GR-0012-2026`; remaining 6; then remainder; receive CTA cleared after full |
| C Pay prefill | **PASS** | Dialog: Volvo + PI-2026-0001 (462) + amount 462 |
| D Historical POs | **PASS** | PO routes retained; unit non-conversion |
| E Cross-module | **PASS** | PI list ↔ GR ↔ AP aging ↔ Pay dialog agree on refs/amounts |

Artifacts: `docs/_qa-artifacts/pi-workflow/*.png`

## 13. Automated Test Results

| Gate | Result |
|------|--------|
| `purchase-invoice-direct-workflow.test.ts` | **PASS** |
| `purchase-invoices-ap.test.ts` | **PASS** |
| `goods-receipts-store.test.ts` | **PASS** |
| `record-routes.test.ts` | **PASS** |
| `npm run typecheck` | **PASS** |
| ESLint (changed purchasing files) | **PASS** |
| `npm run build` | **PASS** |

## 14. Remaining Issues

| ID | Severity | Issue |
|----|----------|-------|
| RI-01 | Low | Aging table column headers still partially English on AR page |
| RI-02 | Low | Chrome cash payment not completed without opening-funded cashbox in session |
| RI-03 | Process | Commercial signature of CR-PURCHASE-INVOICE-01 pending |

## 15. Required CRs and Client Decisions

| Item | Status |
|------|--------|
| CR-PURCHASE-INVOICE-01 | Owner-authorized FE implemented |
| Eliminate PO documents entirely | **Not approved** — would need separate CR |
| Landed-cost / DEC-TA2-COST | Unchanged / OPEN |

## 16. Final Readiness Verdict

**READY for frontend employee use of Purchase Invoice–first purchasing** where authorized by CR-PURCHASE-INVOICE-01.

| Acceptance criterion | Status |
|----------------------|--------|
| Clear primary Create Purchase Invoice workflow | **PASS** |
| No unnecessary duplicate document entry (direct path) | **PASS** |
| Supplier + item correctness | **PASS** |
| Approved calculations | **PASS** |
| GR linked correctly | **PASS** |
| Inventory +1 once / no PI stock duplication | **PASS** |
| Partial receiving | **PASS** |
| Supplier balances / pay link | **PASS** |
| Historical POs preserved | **PASS** |
| EN/AR nav + wizard | **PASS** |
| Chrome E2E create→GR→post→pay-prefill | **PASS** |
| Typecheck / lint / build / regression | **PASS** |

**Not claimed:** server AP, multi-user audit, or commercial annex rewrite removing Purchase Orders.
