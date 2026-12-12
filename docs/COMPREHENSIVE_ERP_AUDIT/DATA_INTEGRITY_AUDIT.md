# Data Integrity & Demo Data Audit

> **Audit date:** 2026-12-11 · **Baseline:** `a25ed08`, with the change in `2baad1b` (0.7.32) assessed separately below.
> Method: probe scripts loaded every seed module and checked referential integrity, currency consistency and backing transactions. The master auditor inspected a fresh browser profile's `localStorage` after first load.

## 1. Headline

**The operational stores contain fabricated business documents that are presented as real, unlabelled, and re-installed automatically.** This one issue (AM-01) contaminates the dashboard, sales reports, profit, AR balances, aging, statements, shipment status, inventory value and smart alerts. It also breaks 5 unit tests.

### What a brand-new, empty browser contains after the first page load (browser-verified)

| Store key | Records | Backed by underlying transactions? | Labelled demo in UI? |
|---|---|---|---|
| `sales-invoices:v1` | 37 (36 **posted** credit, USD, `SI-REF-001…036`; 1 draft) — USD 46,777 receivables | **No**: no stock issues, no receipts, no `stockPostedAt` | **No** (notes field "Dashboard demo seed" only, not shown on the dashboard) |
| `import-shipments:v1` | 11 (`ISH-REF-*`; 7 in transit, 3 arrived, 1 delayed) | No PO; "arrived" ones never posted stock | No |
| `warehouse-stock:v1` | 10 balances, **0 movements** | No: no receipt or opening movements | No |
| `cashboxes:v1` / `bank-accounts:v1` | USD 50,000 + EGP 500,000 each (EGP 5.85 M equivalent) | One "Opening balance" adjustment movement each; **no equity / partner-capital counterpart**; bank name "Demo Bank" | Partially (bank name only) |
| `exchange-rates:v1` | 3 rates (48.20 / 48.35 / 48.50, dated Dec 2025) | n/a | Note in the FX list only; not on the dashboard card |
| `customers:v1` | 2 customers with free-floating totals (12,500 / 8,000) that disagree with derived AR (24,579 / 22,198) | No | Notes only |

### Integrity consequences (verified)

| Consequence | Evidence |
|---|---|
| Items sold far more than they ever held (item-003 sold 454 against 22 in stock) | WS7 probe |
| Cancelling or returning a demo invoice adds stock that was never issued (+17 / +38 units; 15 → 32) | WS2, WS4 probes |
| Approving a landed-cost allocation on a demo shipment changed a **real** catalog item's landed cost (null → 65) | WS3 probe |
| Item-level ledger replays to −5 while the balance is 75 | Browser |
| AR aging and statements list demo invoices as overdue receivables | Browser |
| Dashboard "Total Sales EGP 437,349 (+7.1%)", "Net Profit EGP 172,781" are demo-derived | Browser |

### Re-seeding behaviour

- **0.7.30 (baseline):** the stores re-install the demo pack whenever the list is empty — on first visit, after a user deletes all records, and after an unreadable payload is discarded (AM-09).
- **0.7.32 (committed during the audit, `2baad1b`):** `ensureDashboardReferenceSeed()` now **merges** the demo pack next to the user's real invoices and shipments on every seed-version bump (v7). It uses `__resetSalesInvoicesStoreForTests` / `__resetImportShipmentsStoreForTests` from runtime code. This **widens** the contamination from empty browsers to every browser, including those holding genuine test or client data. **Recommendation: revert 2baad1b before any client demo or UAT.**

## 2. Referential integrity

| Check | Result |
|---|---|
| Seeded invoice → customer / item / warehouse IDs exist | OK |
| Duplicate IDs or codes in catalog seeds (19 items, 7 spares, 5 engines) | None |
| Suppliers (22) and warehouses (4) seeds | Consistent |
| Catalog EGP prices vs USD × 48.5 | 10 items rounded rather than exact (minor) |
| Item deletion while referenced by posted invoices | Allowed (AM-12) |
| Deleted item ID reuse re-attaching orphans | Reproduced (AM-12) |
| Test fixtures imported by runtime code | None found |
| Test-only helpers called by runtime code | **Yes** (`__…ForTests` in the seed path; AM-53) |

## 3. Currency integrity

Every seeded sales invoice is USD while cashboxes/banks hold both currencies. Aggregates that add USD to EGP raw are listed in AM-04: profit by item/customer/supplier, invoice summary, sales by customer, customer list balance, supplier totals and CSV, partner capital and ownership, and supplier price-history statistics. Documents store no FX rate (AM-19).

## 4. Durability integrity

| Risk | Status |
|---|---|
| Quota / write failures | Ignored by 18 stores (AM-52) |
| Unreadable or newer-schema payload | Silently replaced, by the demo pack where one exists (AM-09) |
| Restore | Undone by the next save (AM-09) |
| History truncation | Cashbox/bank movements and audit log capped at 500; item price history at 50 (AM-41, AM-21, AM-47) |
| Cross-tab | Lost updates (AM-11) |

## 5. Required clean-up (no business rule invented)

1. Remove automatic demo installation from all production stores and from the dashboard mount. Revert 0.7.32.
2. If a demo company is needed for sales demos, load it only through an explicit, labelled action into a **separate** namespace, with a persistent "DEMO DATA" banner on every screen while it is active, and a one-click purge.
3. Never seed **posted** financial documents or stock balances without movements. Seed opening balances only as documented opening entries, with a counterpart once a capital/equity model is decided (DEC-TA2-GL-01, DEC-TA2-PIC-*).
4. Add a reconciliation self-check (balances vs ledger; AR vs documents) runnable from settings, and a test that a fresh store is empty.

## Appendix — Demo-data source inventory (WS7, verbatim)

| Source file | Entities | Backed by transactions? | Labelled demo in UI? | Integrity issues |
|---|---|---|---|---|
| `config/mock-dashboard-ops.ts` → `buildDashboardSalesSeed` | 37 sales invoices (36 **posted** credit, 1 draft), USD 46,777, customers `cus-alexandria-marine` / `cus-red-sea`, warehouse `wh-main` | **No.** No stock issues, no receipts, customer totals not updated | **No.** Only `notes:"Dashboard demo seed"` and the number `SI-REF-nnn`. No badge or banner, and `isDashboardSalesSeedId` is used only by the seeder. | References resolve (probe: 0 broken). Sold quantities far exceed stock: e.g. `item-003` sold 454 vs 22 seeded; 10 items sold with 0 stock. Creates USD 46,777 of AR outstanding (`finance overview accountsReceivableUsd 46777`). |
| same → `buildDashboardStockSeed` | 10 warehouse balance rows in `wh-main` | **No.** `movements: []`, no GR or opening entries | No | Inventory value KPI is 263,729 EGP from these unbacked rows. Disagrees with catalog `qtyOnHand` for 19 of 19 items (e.g. item-003: catalog 120 vs ledger 22). The catalog figure is documented as informational. |
| same → `buildDashboardShipmentSeed` | 11 import shipments (7 in transit, 3 arrived, 1 delayed), supplier `sup-yanmar` | No PO; the arrived ones have `stockPostedAt:null` | No | 3 "arrived" shipments never posted stock. |
| `lib/dashboard-reference-seed.ts` (**modified during audit**) | Re-installs the three packs above | — | No | The current version **merges the demo pack next to the user's real invoices and shipments every time the seed version is bumped (v7 now)**. It replaces any `si-ref-*` / `ish-ref-*` records, including a demo draft the user posted, which orphans the stock movements and receipts created by that posting. It uses `__reset*ForTests`. |
| Store hydrate in `sales-invoices-store.ts:127-134`, `import-shipments-store.ts:158-159`, `inventory-stock-store.ts:153-158` | Same packs | — | No | Re-seeded **whenever the stored list is empty or unreadable**: on first visit, after an unreadable payload, or if the user ever reaches 0 records. |
| `config/mock-customers.ts` | 2 customers, totals 12,500/8,000 and 3,200/3,200 | No (free-floating) | Notes field only ("Seed demo customer") | The record totals disagree with the invoice-derived AR (24,579 / 22,198). The totals are not displayed but are still mutated by receipt posting. |
| `cashboxes-store.ts` SEED (+ bank-accounts seed) | Cashboxes USD 50,000 / EGP 500,000. Banks report USD 50,000 / EGP 500,000 | Cashboxes have an "Opening balance" `adjustment` movement. There is no equity or partner-capital counterpart: partners capital is 0. The bank movement backing was not checked. | Movement note only | Liquidity KPI is 5,850,000 EGP on a fresh session. `ensureCanonicalSeeds` re-adds deleted or emptied seed cashboxes. |
| `exchange-rates-store.ts` SEED | 3 rates, 48.2 / 48.35 / 48.5 | n/a | Note "Seed demo rate — not live market data" in the FX list | Missing seed rows are re-added when the stored list contains only seed IDs. |
| `config/mock-catalog.ts` | 19 items, 7 spares, 5 engines | n/a (master data) | `catalog.demoData` key exists | No duplicate IDs or codes. EGP prices are rounded rather than exactly USD×48.5 (e.g. 17.5×48.5 = 848.75 vs 850; 10 items). Minor. |
| `config/mock-suppliers.ts` | 22 suppliers | Totals all 0 and ID lists empty (consistent) | — | OK |
| `config/mock-warehouses.ts` | 4 warehouses | — | — | OK |
| `config/mock-supplier-ledger.ts` | PO/purchase/payment amounts derived from supplier balances | **Made up** | — | Now empty, because all seed lists are empty. Its only UI consumer is dead. |
| `config/mock-dashboard.ts` | Old static KPI arrays (`PRODUCT_CATEGORIES_TOTAL = 28_300_000`, …) | Made up | — | Runtime use is limited to `PURCHASE_ORDERS` for static params and `mock-products`; the dashboard cards that rendered it are dead. |
| `config/mock-shell.ts` | `MOCK_USER` | — | — | Used as the activity actor (frontend only). |
| Test fixtures imported by runtime code | None found | — | — | — |


## Appendix — Dashboard widget data provenance (WS5, verbatim)


Fresh-session values come from probe p1. "Seed-injected" means the widget computes from the real store, but on an empty session that store is auto-filled with demo records built in `src/config/mock-dashboard-ops.ts`, through `sales-invoices-store.ts:126-138`, `import-shipments-store.ts:152-163`, `inventory-stock-store.ts:150-160`, and again via `dashboard-reference-seed.ts:32-86` on dashboard mount. The demo invoices are `status:"posted"`, `paymentMethod:"credit"`, `currency:"USD"` (`mock-dashboard-ops.ts:113-116`). They post no stock movements and no AR receipts, yet feed AR, statements, aging, profit and sales reports.

| Widget | Data source (file:line) | Real / seed / mock / hardcoded | Labelled as demo on dashboard? | Responds to date range? |
|---|---|---|---|---|
| Welcome banner + DateRangeFilter | `dashboard-welcome.tsx`; `dashboard-home.tsx:29-31` (default last30) | Static image + real filter state | n/a | It is the filter |
| KPI Liquidity (5,850,000 EGP) | `dashboard-metrics.ts:256-267` ← `finance-balances.ts:275-290` ← cashbox/bank SEED (`cashboxes-store.ts:44-68`, `bank-accounts-store.ts:23-68`: 50k USD + 500k EGP each) | Store-derived from **seed opening balances** | No | No (point-in-time) |
| KPI Total sales (437,348.75 EGP, +7.1 %) | `dashboard-metrics.ts:123-173` | Store-derived, **100 % seed invoices** on a fresh install (si-ref-*, "growth" engineered at `mock-dashboard-ops.ts:66-88`) | No | Yes (and prior-period %) |
| KPI Inventory value (263,729 EGP) | `dashboard-metrics.ts:241-254` ← `inventory-reports.ts:275-350` ← seed balances | Seed-injected **and miscalculated** (D-DSH-02) | No | No |
| KPI Gross profit (172,781.25 EGP, +7.2 %) | `dashboard-metrics.ts:175-239` | Seed invoices × estimate cost | No (tooltip says "estimate") | Yes |
| KPI Upcoming shipments (8) | `dashboard-metrics.ts:276-282` | Seed shipments (ish-ref-*) | No | No |
| KPI Stock shortages (13) | `dashboard-metrics.ts:295` ← `inventory-low-stock.ts` | Seed ledger vs real minStock | No | No |
| Sales distribution donut | `product-categories-chart.tsx:55-118` ← `dashboard-sales-distribution.ts:23-60` | Seed invoices ("baskets rotated so the donut shows a realistic spread", `mock-dashboard-ops.ts:22-24`) | No | Yes |
| Sales trend (Sales + "Profit") | `sales-trend-chart.tsx:53-65` ← `dashboard-sales-trend.ts:69-122` | Seed sales; purchases real (none). "Profit" = sales − purchases (D-DSH-03). | No | Partially (only the period end shifts the 12-month window) |
| Quick actions | `quick-shortcuts-card.tsx:24-60` | Hardcoded links | n/a | No |
| Recent operations | `recent-operations-card.tsx:95-139` | Seed sales invoices (+ real PIs) | No | Yes |
| Shipment status (7 / 3 / 1) | `shipment-status-card.tsx:20-44` | Seed shipments. The code comment "Empty store → honest zeros (no fabricated demo counts)" (`:15-16`) is **false**. | No | No |
| Exchange rates | `exchange-rates-card.tsx:22-45` ← FX SEED (`exchange-rates-store.ts:23-58`, notes "Seed demo rate — not live market data") | Seed FX rows | **No.** i18n `fx.demoNote` exists (`src/i18n/dashboard.ts:321,486`) but is never rendered (grep). | No |
| (not mounted) Best sellers, Low stock table, Recent activities, PO card, Inventory status, Stocktaking ops | `src/components/dashboard/*.tsx` | — | — | — |
| Legacy `config/mock-dashboard.ts` constants | used only by `app/(erp)/purchase-orders/[id]/page.tsx:2` | Mock | n/a | n/a |

The only "demo" marks anywhere are the `notes: "Dashboard demo seed"` / `documentNotes` fields on seed records, visible only on record detail screens. Nothing on the dashboard says the data is demo.

---
