# Real User Chrome QA Report — AZZAM MARINE ERP

**Date:** 2026-12-04 (final operational quality closure) · **Integrated cycle addendum:** 2026-12-05  
**Environment:** Google Chrome via DevTools MCP · `http://localhost:3000` · isolated storage context `azzam-chrome-qa`  
**Constraint:** Frontend-only (browser `localStorage`) — no server ACID, CoA, GL, or JE claims  
**Objective:** Execute Annex business journeys as a real user, fix actionable defects, retest in Chrome  
**Closure companion:** [`FINAL_OPERATIONAL_QUALITY_CLOSURE_REPORT.md`](./FINAL_OPERATIONAL_QUALITY_CLOSURE_REPORT.md) · [`INTEGRATED_BUSINESS_CYCLE_AUDIT.md`](./INTEGRATED_BUSINESS_CYCLE_AUDIT.md)

---

## 1. Browser environment

| Item | Value |
|------|--------|
| App URL | `http://localhost:3000` |
| Isolation | `isolatedContext=azzam-chrome-qa` |
| Locale / theme | EN LTR light · AR RTL · light/dark |
| Viewport | Desktop 1440/1024 + ~390×844 mobile emulation |
| Session actor | Ahmed Azzam (System Administrator) |

---

## 2. Test data strategy

- Unique labels: `QA-CHROME-CUS`, `Chrome QA Customer/Supplier`, `QA-RCV-001`, `BANK-USD-QA`, `QA-CHROME` notes
- No deletion of seed masters
- No real bank rails
- Data confined to isolated Chrome context

---

## 3. Modules inspected (Chrome)

| Domain | Routes |
|--------|--------|
| Users | `/settings/users` |
| Customers / Sales | `/customers`, `/sales-invoices`, `/sales-returns` |
| Inventory | `/stock-adjustments`, `/stock-transfers`, `/stock-movements`, `/stocktaking`, `/items/ITM-0001` |
| Purchasing | `/suppliers`, `/purchase-orders`, goods receipts, `/purchase-invoices` |
| Finance | `/finance`, `/cashboxes`, `/bank-accounts`, `/receipts-payments`, `/customer-balances`, `/supplier-balances` |
| Reports | `/reports/financial` (snapshot, aging, statements, CSV) |
| Dashboard | `/dashboard` visual EN/AR |

---

## 4. Journey dependency map

```
Customer → Receive stock → SI post → RCT (cash/bank) → AR/treasury
                 ↘ SR post → restock + return credits (duplicate blocked)

Supplier → PO confirm (no stock/AP) → GR (stock+) → PI (AP) → PAY (partial/full)

Warehouse A ──transfer──▶ Warehouse B (qty conserved)
Bank A ──same-currency transfer──▶ Bank B (balance conserved)
Stocktaking → snapshot → count → approve → post → ledger adjust

Reports ← derived AR/AP + treasury stores + inventory ledger
```

---

## 5. Workflows executed

### Core sales / AR
| ID | Workflow | Result |
|----|----------|--------|
| W1 | Customer create `QA-CHROME-CUS` | **PASS** |
| W2 | Manual receive ITM-0001×10 (list after DEF-01) | **PASS** |
| W3 | `SI-2026-0001` post + stock issue | **PASS** |
| W4 | `RCT-0001` full settlement → cashbox | **PASS** |
| W5 | `SR-2026-0001` + duplicate prevention | **PASS** |

### Purchasing / AP
| ID | Workflow | Result |
|----|----------|--------|
| W6 | PO→GR→PI→`PAY-0002` partial | **PASS** |
| W6b | `PAY-0003` full settle → AP **0** | **PASS** |

### Inventory continuation
| ID | Workflow | Result |
|----|----------|--------|
| W10 | Stock transfer ITM-0001×2 Main→New | **PASS** |
| W11 | Movements show transfer out/in | **PASS** |
| W12 | Stocktaking **full lifecycle** `STK-0001` → **Posted** (−1 Main) | **PASS** |
| W13 | Issue qty 0/empty → Required, no ledger change | **PASS** |

### Treasury continuation
| ID | Workflow | Result |
|----|----------|--------|
| W14 | Add `BANK-USD-QA` (enables Transfer) | **PASS** |
| W15 | Unallocated bank receipt `RCT-0004` USD 80 → BANK-USD | **PASS** (allocation UI: no invoice link + FIFO hint) |
| W16 | Same-currency bank transfer 30: BANK-USD 80→50, QA 0→30 | **PASS** |

### Reports / UX / closure
| ID | Workflow | Result |
|----|----------|--------|
| W17 | Financial snapshot + AR/AP aging + statements | **PASS** |
| W18 | Export `finance-snapshot.csv` download fired | **PASS** |
| W19 | EN/AR × light/dark + mobile | **PASS** |
| W20 | DEF-06 PO blank lines: Continue → Review 1 line | **PASS** |
| W21 | DEF-07 `/finance` topbar vs date — no overlap | **PASS** |
| W22 | DEF-08 allocation column accuracy | **PASS** |
| W23 | DEF-09 full transfer reference + copy | **PASS** |
| W24 | Credit surplus column (no cash refund claim) | **PASS** |
| W8 | Users FE create `chrome.qa.user@…` Sales role | **PARTIAL** (no server RBAC) |

---

## 6. Financial & stock reconciliation (closure)

| Metric | Observed | Notes |
|--------|----------|--------|
| Cash USD | **50** | 250 − PAY-0002 − PAY-0003 |
| Bank USD | **80** | RCT-0004 80; transfer conserves 50+30 |
| Cash + banks | **130** | Matches `/finance` treasury KPI |
| AR outstanding USD | **0** | Settled SI + return credits + receipts |
| Credit surplus (QA-CHROME-CUS) | **330** | Shown separately — not erased by `max(0,…)` |
| AP USD | **0** | PI 200 − PAY 200 |
| ITM-0001 Main | **12** | Prior 13 − STK-0001 adjust 1 |
| ITM-0001 New | **2** | Transfer in |
| Company stock total | **14** | Conserved after stocktaking |

---

## 7. Defects → fixes

| ID | Fix | Retest |
|----|-----|--------|
| DEF-01 | Workspace receive/issue in adjustments list | Chrome + unit |
| DEF-02 | `useClientMounted` on balance directories | Chrome |
| DEF-03 | PI detail store snapshot | Code + list posted |
| DEF-04 | Finance reports mount gate | Chrome |
| DEF-06 | `pruneEmptyPoLines` on PO Continue/Save | Chrome + unit |
| DEF-05 | Supplier auto-code | By design — no change |
| DEF-07 | Shared topbar CSS grid + finance mount gate | Chrome overlap=false |
| DEF-08 | `resolveVoucherAllocationDisplay` + Allocation column | Chrome + unit |
| DEF-09 | Full `transferKey` + copy | Chrome |
| Bonus | Adjustment signed qty for stocktaking decreases | Chrome item inventory −1 |

Full register: [`ERP_BUSINESS_PROCESS_GAP_REGISTER.md`](./ERP_BUSINESS_PROCESS_GAP_REGISTER.md).

---

## 8. Quality gates (closure)

| Gate | Result |
|------|--------|
| `npm test` | **445/445 pass** |
| `npm run typecheck` | **Pass** (exit 0) |
| `npm run lint` | **0 errors** (2 hook-deps warnings) |
| `npm run build` | **Pass** (exit 0) |

---

## 9. Remaining BLOCKED / OUT_OF_SCOPE

| Item | Classification |
|------|----------------|
| Server RBAC / SQLite users | BLOCKED |
| CoA / GL / JE | OUT_OF_SCOPE |
| Multi-user ACID audit | BLOCKED |
| Hardware / bank sync | OUT_OF_SCOPE |
| Cash refund of customer credit surplus | **OUT_OF_SCOPE** (Annex §10.3) — surplus displayed honestly |

---

## 10. Definition of done

- [x] Critical Annex journeys executed in Chrome (sales, purchasing, inventory transfer, **stocktaking post**, treasury transfer, reports)
- [x] Actionable defects DEF-01…09 fixed with regression tests where applicable
- [x] Fixes retested in Chrome
- [x] Cross-module balances reconcile
- [x] EN/AR + light/dark + narrow width checked
- [x] Suite / typecheck / lint / build executed with current evidence
- [x] Limitations documented honestly
- [x] Final closure report written

**Verdict:** FE ERP critical paths — including complete stocktaking lifecycle — are usable end-to-end in Chrome. Remaining items are backend/architecture limits or Annex OUT_OF_SCOPE decisions.

---

## 11. Integrated business cycle addendum (2026-12-05)

Cross-module Chrome journey with unique `QA-INT-2026-*` masters in the same `azzam-chrome-qa` context:

| Journey | Result |
| --- | --- |
| SUP-2444 → PO-0041 → GR-0013 → PI-2026-0002 → PAY-0008 | **PASS** |
| CUS → SI-2026-0002 → issue → RCT-0009 | **PASS** |
| SR-2026-0002 → restock + surplus 100 | **PASS** |
| Transfer 3 units conserved | **PASS** |
| Partial GR PO-0042 (6+4) | **PASS** |
| Insufficient stock SI-0003 | **PASS** |
| Reload + finance KPI USD 1,000 | **PASS** |
| Stocktaking Create→Post (STK-0001) | **PASS** (49→48) |
| Full supplier settlement PAY-0010 | **PASS** (AP QA 0) |
| Dark + mobile ~390 supplier balances | **PASS** |

Evidence: [`INTEGRATED_BUSINESS_CYCLE_AUDIT.md`](./INTEGRATED_BUSINESS_CYCLE_AUDIT.md) · [`CROSS_MODULE_FINANCIAL_INVENTORY_RECONCILIATION.md`](./CROSS_MODULE_FINANCIAL_INVENTORY_RECONCILIATION.md) · suite **445/445**. Decision: **GO**.
