# Full System QA Test Plan — AZZAM MARINE ERP

**Date:** 2026-12-05  
**App:** v0.5.0 · `http://localhost:3000` · Chrome `azzam-chrome-qa`  
**Contract:** Arabic [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md)  
**Architecture:** Frontend-only · browser `localStorage` SoT · **no** server ACID / multi-user / CoA-GL claims  
**Prior evidence reused (not substituted for fresh Chrome):** Integrated cycle **GO**, Accounting Annex Chrome, Operational closure, 445 unit tests  

**Execution status:** Phase 0–9 complete → **CONDITIONAL GO** — see [`FULL_SYSTEM_FINAL_QA_REPORT.md`](./FULL_SYSTEM_FINAL_QA_REPORT.md). Residual NT-01…17 + DEF-FS-004…007 closed → **GO** — [`FINAL_QA_RESIDUAL_CLOSURE_REPORT.md`](./FINAL_QA_RESIDUAL_CLOSURE_REPORT.md).

---

## 1. Discovery summary

| Metric | Count |
| --- | ---: |
| Nav groups | **8** |
| Nav leaf items | **43** (`NAV_ITEM_COUNT`) |
| ERP `page.tsx` routes (incl. detail) | **58** |
| Domain / entity stores (`*store*.ts`) | **~46** |
| Unit test files (`*.test.ts`) | **60** |
| Package gates | `test`, `typecheck`, `lint`, `build` |

### Navigation map (leaves)

| Group | Routes |
| --- | --- |
| Main | `/dashboard` |
| Products & Inventory | `/items`, `/spare-parts`, `/marine-engines`, `/cross-reference`, `/warehouses`, `/stock-movements`, `/stock-transfers`, `/stock-adjustments`, `/stocktaking`, `/low-stock` |
| Purchasing & Import | `/suppliers`, `/purchase-orders`, `/goods-receipts`, `/import-shipments`, `/import-costs` (+ `/purchase-invoices`) |
| Sales & Customers | `/customers`, `/quotations`, `/sales-invoices`, `/sales-returns` |
| Pricing & FX | `/price-lists`, `/exchange-rates`, `/bulk-price-updates`, `/automatic-repricing`, `/price-history` |
| Finance | `/finance`, `/cashboxes`, `/bank-accounts`, `/receipts-payments`, `/customer-balances`, `/supplier-balances` |
| Reports & Control | `/reports/sales`, `/reports/inventory`, `/reports/purchasing-import`, `/reports/profit`, `/reports/financial`, `/audit-log` |
| System Settings | `/settings/users`, `/company`, `/document-numbering`, `/languages`, `/hardware`, `/backup` |

### Authoritative SoT (inspect before inventing)

| Domain | Store / key |
| --- | --- |
| Inventory | `inventory-stock-store` → `azzam-marine:warehouse-stock:v1` |
| Items / spares / engines | `items-store`, `spare-parts-store`, `marine-engines-store` |
| Warehouses | `warehouses-store` |
| PO / GR / PI | `purchase-orders-store`, `goods-receipts-store`, `purchase-invoices-store` |
| Import | `import-shipments-store`, `import-costs-store` |
| Sales | `quotations-store`, `sales-invoices-store`, `sales-returns-store` |
| Parties | `customers-store`, `suppliers-store` |
| Treasury | `cashboxes-store`, `bank-accounts-store`, `receipts-payments-store` |
| Stocktaking | `stocktaking-store` |
| Pricing | `price-lists-store`, `exchange-rates-store`, bulk/auto/history stores |
| Activity | `client-activity-store` (FE-local audit feed) |

---

## 2. Feature inventory (test matrix)

Status vocabulary: **PASS** · **FAIL** · **PARTIAL** · **BLOCKED** · **OUT_OF_SCOPE** · **NOT_TESTED** · **PRIOR** (verified in prior Chrome audit same context — reconfirmed via smoke)

### A. Users & RBAC (`/settings/users`) — Annex §2 / §أمان

| Feature | SoT | Priority | Plan |
| --- | --- | --- | --- |
| User directory CRUD (FE) | settings users FE | P1 | Chrome create/edit/activate |
| Role labels / permission keys | nav `permissionKey` | P2 | UI visibility only |
| Server RBAC enforcement | — | — | **BLOCKED** |

### B–E. Inventory / Spares / Engines / Warehouses — Annex §3–5

| Feature | Route | Priority | Plan |
| --- | --- | --- | --- |
| Items CRUD + uniqueness | `/items` | P1 | Chrome + unit |
| Spare parts catalog + stock link | `/spare-parts` | P1 | Chrome detail + stock SoT |
| Marine engines + compatibility | `/marine-engines` | P1 | Chrome |
| Cross-reference / alternatives | `/cross-reference` | P1 | Chrome |
| Warehouses + WH stock | `/warehouses` | P1 | PRIOR + smoke |
| Movements / transfers / adjustments | stock-* | P0 | PRIOR integrated |
| Stocktaking lifecycle | `/stocktaking` | P0 | PRIOR STK-0001 Posted |
| Low stock | `/low-stock` | P2 | Chrome smoke |

### F–G. Purchasing / Suppliers / Import — Annex §6–7, §33

| Feature | Priority | Plan |
| --- | --- | --- |
| PO→GR→PI→Pay | P0 | PRIOR QA-INT **GO** |
| Partial receive | P0 | PRIOR |
| Import shipments / cost allocation | P1 | Chrome deep smoke |
| Supplier CRUD + balances | P0 | PRIOR + smoke |

### H–I. Customers / Sales — Annex §8–9

| Feature | Priority | Plan |
| --- | --- | --- |
| Customer CRUD + AR/surplus | P0 | PRIOR |
| Quotations | P1 | Chrome create/convert if supported |
| SI→issue→RCT→SR | P0 | PRIOR |
| Insufficient stock gate | P0 | PRIOR |

### J. Accounting — Annex §10

| Feature | Priority | Plan |
| --- | --- | --- |
| Cash/bank/RP/AR/AP/aging/statements | P0 | PRIOR accounting + integrated |
| CoA / GL / JE / cash refund | — | **OUT_OF_SCOPE** |

### K. Pricing & FX — Annex §27–31

| Feature | Priority | Plan |
| --- | --- | --- |
| Price lists / FX / bulk / auto / history | P1 | Chrome smoke + unit where present |

### L. Reports & Dashboard — Annex §11 / Dashboard

| Feature | Priority | Plan |
| --- | --- | --- |
| Dashboard KPIs | P1 | Chrome vs SoT |
| Sales/inventory/purchasing/profit/financial reports | P1 | Chrome smoke + finance prior |
| Audit log FE | P2 | Chrome smoke |

### M. Settings — Annex languages / backup / hardware / numbering

| Feature | Priority | Plan |
| --- | --- | --- |
| Languages EN/AR | P0 | Chrome |
| Document numbering | P2 | Chrome |
| Company settings | P2 | Chrome |
| Hardware / backup | P2 | Honest FE limits / **BLOCKED** server |

---

## 3. Cross-module scenarios (required)

| ID | Scenario | Evidence source |
| --- | --- | --- |
| X1 | Procurement cycle | `INTEGRATED_BUSINESS_CYCLE_AUDIT` |
| X2 | Sales cycle | same |
| X3 | Buy-to-sell | same |
| X4 | Partial GR | same |
| X5–6 | Partial pay/collect | same + accounting |
| X7 | Sales return | same |
| X8 | Warehouse transfer | same |
| X9 | Stocktaking | STK-0001 this context |
| X10 | Spare purchase/sale | Full-system Chrome |
| X11–12 | Engine/customer & supplier/spare links | Full-system Chrome |
| X13 | Invalid workflows | PRIOR + full-system negatives |

---

## 4. Quality gates

| Gate | Script |
| --- | --- |
| Unit/integration | `npm test` |
| Types | `npm run typecheck` |
| Lint | `npm run lint` |
| Build | `npm run build` |

Baseline target: **445/445** + green typecheck/lint/build.

---

## 5. Evidence layout

`docs/_qa-artifacts/full-system-audit/`

- `route-crawl.json`
- Module screenshots / session snapshots
- Cross-links to `integrated-business-cycle/` and `accounting-finance-audit/`

---

## 6. Execution order

1. Route smoke crawl (all 43 leaves + purchase-invoices).  
2. Deep Chrome on users, spares, engines, quotations, import, pricing, reports, settings.  
3. Reconcile SoT vs prior integrated closing.  
4. UI matrix EN/AR · light/dark · 1440/390.  
5. Gates + defect register + final GO decision.
