# Full System Data Integrity Report — AZZAM MARINE ERP

**Date:** 2026-12-05 · SoT: browser `localStorage` (`azzam-marine:*`)  
**Snapshot:** [`_qa-artifacts/full-system-audit/sot-snapshot.json`](./_qa-artifacts/full-system-audit/sot-snapshot.json)

---

## 1. Source-of-truth map

| Domain | Authoritative source | Display / derived |
| --- | --- | --- |
| Warehouse qty | `inventory-stock-store` → `warehouse-stock:v1` balances | Items/spares on-hand helpers |
| Cash | `cashboxes-store` balances | Finance KPIs |
| Banks | `bank-accounts-store` balances | Finance KPIs |
| AP outstanding | **Derived** `postedPurchaseInvoiceOutstandingByCurrency` / `listApAgingRows` (total − linked − FIFO unallocated) | Supplier balances / aging |
| PI.outstandingAmount | Live field on invoice (linked payments) | Invoice detail — **may differ** from derived AP |
| AR outstanding | Customer AR helpers / invoice remaining | Customer balances |
| Credit surplus | Unallocated customer receipts | Customer balances (separate from AR) |
| Activity | `client-activity-store` | Audit log FE-only |

---

## 2. Independent calculations (closing)

### Treasury

```
Cash active USD: 540 + 0 = 540
Banks active USD: 50 + 210 = 260
Total: 800
```

UI Finance “Cash & banks” = **USD 800** → **MATCH**

### Inventory

| Item | wh-main | wh-new-parts | Total |
| --- | ---: | ---: | ---: |
| item-001 | 48 | 0 | **48** |
| item-002 | 5 | 0 | **5** |
| item-003 | 14 | 3 | **17** |
| item-004 | 10 | 0 | **10** |

Internal transfer conservation: totals unchanged by WH moves (item-003 split).

### AP — Yanmar PI-2026-0001

| Step | Amount |
| --- | ---: |
| Invoice total (5 × 50) | 250 |
| Linked PAY-0007 | −85 |
| Field outstandingAmount | **165** |
| Unallocated PAY-0002 | −25 |
| Unallocated PAY-0004 | −40 |
| **Derived AP remaining** | **100** |

Supplier balances UI: Invoiced 250 · Payments 150 · Balance **100** → **MATCH derived**  
Invoice field 165 → **explained divergence** (DEF-FS-004), not dual ledgers.

### AR

Posted SI outstanding sum (UI): **0**  
Credit surplus retained on customers (e.g. QA-INT 100, Alexandria 400) — **not** cash refund (**OUT_OF_SCOPE**).

---

## 3. Invariants checked

| Invariant | Result |
| --- | --- |
| Transfer conserves total stock | PASS |
| GR posts stock; PI does not re-post stock | PASS (prior + SoT) |
| SI post issues once; return restores once | PASS (prior) |
| Duplicate convert quotation blocked by `convertToInvoiceId` | PASS (button removed after convert) |
| Draft documents do not move stock/cash | PASS (QT→SI draft) |
| AP derived == UI balances | PASS |
| Treasury open+movements narrative | PASS vs integrated audit trail |

---

## 4. Rounding / exceptions

- Currency kept split USD/EGP in finance helpers (no silent blend in AP/AR USD columns).  
- Gross profit / inventory value KPIs are **catalog-cost estimates** (documented in KPI basis).  
- FIFO unallocated application is intentional; operators must use aging/balances for AP truth.
