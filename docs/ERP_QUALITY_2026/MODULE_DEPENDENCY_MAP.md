# Module Dependency Map

Built on 2026-12-13 from the actual `import` graph of `src/lib/*-store.ts`, not from the annex. Every store is a browser localStorage store (frontend only). Business processes P1–P12 are defined in `BUSINESS_REQUIREMENTS_MAP.md`.

## How documents move

```
Suppliers ─┬─> Purchase invoice (PO merged into PI, CR-PI-03) ──> Goods receipt ──> Inventory stock
           │        │  approval gate (approvals-store, D12/D13)        ▲
           │        ├──> Receipts & payments (supplier payment) ──> Cashboxes / Bank accounts
           │        └──> Purchase returns (TA3-PRT, pending CR-ANNEX-03) ──> Inventory stock
           └─> Import shipment ──> Import costs (landed cost) ──> Item cost ──> Profit reports
Customers ──> Quotation ──> Sales invoice ──┬──> Inventory stock (issue)
                                             ├──> Receipts & payments (customer receipt) ──> Treasury
                                             └──> Sales returns ──> Inventory stock / customer credit
Exchange rates ──> Price lists / Auto-repricing / Bulk updates ──> Catalog sell price (items-store)
Warehouses ──> Transfers / Adjustments / Stocktaking ──> Inventory stock
Expenses ──> Treasury            Partners capital ──> Treasury
Fiscal years ──> Fiscal close (snapshot of stock, partners, FX)
Every mutation ──> client-activity-store (Audit Log hub)
```

## Store-level imports (who reads whom)

| Store | Depends on | Process |
|---|---|---|
| items-store | inventory-stock | P1 |
| spare-parts-store | items, inventory-stock, exchange-rates, marine-engines | P1 |
| price-lists-store | items, exchange-rates, price-history, approvals | P1 |
| automatic-repricing-store | items, price-lists, exchange-rates | P1 |
| bulk-price-updates-store | items, price-lists | P1 |
| purchase-invoices-store | suppliers, items, purchase-orders, goods-receipts, receipts-payments, purchase-returns, cashboxes, bank-accounts | P2 |
| purchase-orders-store | suppliers, items, exchange-rates, purchase-invoices, document-numbering | P2 |
| goods-receipts-store | purchase-orders, import-shipments, items, inventory-stock, warehouses, document-numbering | P2, P6 |
| purchase-returns-store | purchase-invoices, suppliers, items, inventory-stock, warehouses | P5 |
| import-shipments-store | suppliers, purchase-orders, items, inventory-stock, warehouses | P3 |
| import-costs-store | import-shipments, items | P3 |
| quotations-store | customers, items, warehouses, sales-invoices | P4 |
| sales-invoices-store | customers, items, inventory-stock, warehouses, receipts-payments, sales-returns, cashboxes, bank-accounts, approvals | P4 |
| sales-returns-store | sales-invoices, inventory-stock, warehouses | P5 |
| receipts-payments-store | customers, suppliers, sales-invoices, purchase-invoices, sales-returns, cashboxes, bank-accounts | P4, P7 |
| inventory-stock-store | items, warehouses | P6 |
| stocktaking-store | items, inventory-stock, warehouses | P6 |
| expenses-store | cashboxes, bank-accounts | P7 |
| partners-capital-store | cashboxes, bank-accounts, exchange-rates | P10 |
| fiscal-close-store | fiscal-years, inventory-stock, items, warehouses, exchange-rates, partners-capital | P9 |
| engine-compatibility-store | marine-engines, spare-parts | P1 |
| item-suppliers-store | items, suppliers | P1, P2 |

Shared infrastructure used by every store:
- `browser-entity-store`: guarded load/save and quarantine.
- `storage-transaction`: atomic multi-key writes (AM-52), and the reloader registry used by the cross-tab bridge (AM-11).
- `client-activity-store`: the audit trail.
- `cross-tab-sync`.

## Cross-cutting gaps the graph shows

| # | Finding | Effect | Status |
|---|---|---|---|
| G1 | No posting store imports `fiscal-years-store` or `fiscal-close-store`. Sales/purchase invoices, receipts/payments, returns, expenses, goods receipts, stocktaking and import costs all post into a closed year without any notice | A document dated inside a closed fiscal year changes figures after the close snapshot | **Blocked by `DEC-TA2-FY-CLOSE`** (soft warn / hard block / adjustment-only). The register's interim default is "soft UI + snapshot", and the soft warning is not built. → defect EQ-03 |
| G2 | Expenses and partner capital write movements straight into the cashbox and bank stores (`__applyCashboxMovement` / `__applyBankMovement`), so stored balances include them. Reports that rebuild cash flow from documents must still include those sources | A cash-flow report that reads documents only would disagree with the stored balance | To check in W7 / W8 (corrected 2026-12-13: an earlier draft said balances were summed by readers, but the code shows they are stored) |
| G3 | `fiscal-close-store` reads live stock, partners and FX when closing | A back-dated close takes figures as of the click (D14 / AM-07) | Open (`DEC-TA2-FY-CLOSE`) |
| G4 | Profit uses landed cost; inventory value uses catalog cost (D5) | Reports disagree on cost | **Blocked** (`DEC-TA2-COST-01`) |
| G5 | The cross-tab bridge needed a reloader per store. Stores without a registered reloader: brands, fiscal close, item documents, company / users / hardware settings | Those stores can still lose a write from another tab | AM-11 fixed for the 36 registered stores. Residual recorded |
| G6 | No supplier purchase returns in the old docs; the route now exists (TA3-PRT) | Scope conflict | `CLIENT_DECISIONS_REQUIRED.md` CDR-01 |

## Highest-risk workflows (to run end to end)

| ID | Workflow | Why it is risky | Stores crossed |
|---|---|---|---|
| W1 | Purchase invoice → approval → goods receipt → supplier payment → supplier statement | Money and stock cross 6 stores; partial payments; approval staleness | PI, approvals, GR, stock, R&P, treasury |
| W2 | Sales invoice (credit) → receipt (partial, unlinked FIFO) → aging → statement | Double collection (B5), aging total vs balance (AM-16) | SI, R&P, treasury, customers |
| W3 | Sales return after partial receipt | Credit vs refund, restock by condition | SR, SI, stock, R&P |
| W4 | Import shipment → landed cost approval → item cost → profit report | Cost basis is undecided (COST-01). Past profit moves after allocation (AM-33) | shipments, costs, items, reports |
| W5 | FX rate update → auto-repricing → price lists / catalog (EGP-only items included) | Bulk price rewrite; zeroing (NEW-BLA-01/02); drift KPI (EQ-01) | FX, repricing, price lists, items |
| W6 | Stock transfer and stocktaking adjustment | Negative stock; transfer legs must post together | warehouses, stock, stocktaking |
| W7 | Expense paid from a cashbox → treasury balance → cash-flow report | The reader must include expenses (G2) | expenses, treasury, reports |
| W8 | Dashboard KPIs vs module totals (liquidity, sales, inventory value, profit) | Every reader must agree | all |
| W9 | Fiscal year close → post a back-dated document | G1 / G3 | fiscal, all posting stores |
