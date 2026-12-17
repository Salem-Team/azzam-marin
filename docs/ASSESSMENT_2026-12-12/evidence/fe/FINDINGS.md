# FE workstream: UI/UX assessment findings

> AZZAM MARINE ERP · independent assessment · 2026-12-12 · workstream `fe` · measurement only, no fixes
> **Build:** production build (`next start`) of the frozen snapshot `scratchpad/live` (11:58 EET) at http://localhost:3499. The fe workstream did not restart or rebuild it.
> **Browser:** headless Playwright Chromium, from the snapshot's node_modules. This is not a connected Chrome.
> **Demo workspace:** opened through the UI (`/settings/backup` → "Open demo workspace" → confirm), and the storage state was reused.
> **Real workspace:** a fresh browser context with empty localStorage (language preference only).
> **Arabic:** switched with the header "Switch to Arabic" button (cookie + `azzam-marine:preferences:v1`). `dir`/`lang` were checked on every load.
> **Evidence:** `scripts/`, `results/` (raw JSON, `analysis.json`, `route-results.json`, `fe-rows.json`, `rownav.txt`) and `shots/` (40 curated screenshots; about 930 more in `scratchpad/assess/fe/shots/`).
> **Combined with business logic by the coordinator:** `fe-rows-combined.csv`.

## 1. Headline numbers

| Measure | Value |
|---|---|
| Routes (`src/app/**/page.tsx`) | **117**: 61 static, 56 dynamic. The prior PR head had 84 |
| Rendered and swept | **104**: the 61 static routes plus 43 dynamic routes reached through real in-app links. 34 of those links came from demo data; 9 appeared after records were created through the UI in this run |
| Not reachable | **13** (§2.2) |
| Page loads | **1,356**, made up of:<br>• demo EN + AR: 61 routes × 7 widths × 2 = 854<br>• real EN + AR: 61 routes × 2 widths (1440, 375) × 2 = 244<br>• dynamic: 43 routes × 3 widths (375, 768, 1440) × EN/AR = 258 |
| HTTP 200 / correct `dir` and `lang` | 1,356 / 1,356 for both |
| Horizontal document overflow / elements off-screen outside a scroller | **0 / 0** |
| App shell | Below 1024 px, bottom nav and no sidebar: 660 / 660. At 1024 px and above, sidebar and no bottom nav: 696 / 696 |
| Loads with console or page errors | **51**, all React #418 hydration errors, on 4 routes. 0 failed requests (the prior `/dev-build.json` 404 is gone) |
| Numeric truncation | 42 raw flags. Of these, money/KPI values are really truncated on 2 routes and codes on 3. The rest are descriptive text, reviewed and judged harmless |
| 24-hour clock strings | **0**. Times render as "12:42 pm" and "2:00 ص" |
| AR loads with English UI text | 36 / 678 raw flags, of which 1 is a real UI leak (backup dataset keys). The rest are the brand and tagline, the vendor credit, bilingual master-data fields and the language-preview sample. Element-level leaks are in §6 |
| Orphaned grid cells | 14 loads on 4 routes, confirmed by screenshot |
| **Route-level pass** | **75 / 117 = 64.1 %**: 29 FAIL, 13 NOT TESTED. The prior figure was 59 / 84 = 70.2 %. As in the prior report, global defects (AM-51/FE-02, AM-55, bottom-nav labels) are not applied per route |
| **Annex 01 FE rows, UI side only** | 378 listed, 339 in scope (36 OUT_OF_SCOPE and 3 BLOCKED excluded). UI_PASS **135**, UI_FAIL 109, UI_PARTIAL 62, NOT TESTED 33. That is **135 / 339 = 39.8 %**, before business logic is applied |

**Row-set deviation.** The prior row set was 353 − 11 − 4 = 338. The same rule on the current matrix gives 354 rows, with 11 CR-blocked and **3** CD-blocked, so 340. I also excluded the HTTPS row (TA-SEC-07), which is `N/A in repo`, giving 339. The 24 rows marked `—` or `n/a` are listed as OUT_OF_SCOPE in the CSV, so none is dropped silently.

## 2. Route inventory

### 2.1 Results

Loads per route: 18 for a static route (14 demo + 4 real) and 6 for a dynamic route. Full per-route data is in `results/route-results.json`.

**PASS (75):** `/`, `/alerts/[key]`, `/alerts/rules/[id]`, `/approvals`, `/approvals/rules/[id]`*, `/audit-log`, `/audit-log/[id]`*, `/automatic-repricing/[id]`, `/bank-accounts`, `/bank-accounts/[id]`, `/bulk-price-updates`, `/bulk-price-updates/[id]`*, `/cashboxes`, `/cashboxes/[id]`, `/containers`, `/cross-reference/[id]`, `/customer-balances`, `/customers/[id]`, `/exchange-rates/[id]`, `/finance`, `/fiscal-years`, `/fiscal-years/[id]`*, `/goods-receipts`, `/import-costs`, `/import-shipments/[id]`, `/items/[itemCode]`, `/low-stock`, `/marine-engines/[id]`, `/partners`, `/price-history`, `/price-lists/[id]`, `/quotations`, `/quotations/[id]`*, `/receipts-payments/[id]`*, `/reports/financial/ap-aging`, `…/bank-movement`, `…/cash-flow`, `…/cash-movement`, `…/customer-statements`, `…/customer-statements/[id]`, `…/supplier-statements`, `…/supplier-statements/[id]`, `/reports/inventory`, `/reports/inventory/warehouses/[id]`, `/reports/profit`, `/reports/profit/{brands,categories,customers,items,periods}/[…]`, `/reports/profitability-dashboard`, `/reports/purchasing-import`, `/reports/purchasing-import/{items,shipments,suppliers}/[id]`, `/reports/sales`, `/reports/sales/{customers,items,periods}/[…]`, `/sales-invoices/[id]`, `/sales-returns/[id]`*, `/settings/document-numbering`, `/settings/languages`, `/settings/users`, `/stock-adjustments`, `/stock-movements`, `/stock-transfers`, `/stock-transfers/[id]`*, `/stocktaking`, `/stocktaking/[id]`*, `/supplier-balances`, `/supplier-purchase-prices/[id]`, `/suppliers/[id]`, `/warehouses`, `/warehouses/[id]`.

\* reached through a link after a record was created in the UI.

| Route | How reached | Defects | Result |
|---|---|---|---|
| `/alerts` | static | FE-01 P2 | FAIL |
| `/automatic-repricing` | static | FE-01 P2 | FAIL |
| `/cross-reference` | static | FE-01 P2 | FAIL |
| `/customers` | static | FE-01 P2 | FAIL |
| `/dashboard` | static | AM-17 P2; AM-54 P3; UI-N07 P3 | FAIL |
| `/exchange-rates` | static | FE-01 P2 | FAIL |
| `/import-shipments` | static | FE-01 P2 | FAIL |
| `/items` | static | UI-N05 P3 | FAIL |
| `/marine-engines` | static | FE-01 P2 | FAIL |
| `/price-lists` | static | FE-01 P2 | FAIL |
| `/products` | static | UI-N05 P3 | FAIL |
| `/purchase-invoices` | static | UI-N06 P3 | FAIL |
| `/purchase-orders` | static | UI-N02 P2 | FAIL |
| `/receipts-payments` | static | UI-N01 P2 | FAIL |
| `/reports/financial` | static | UI-N02 P2; UI-N08 P3 | FAIL |
| `/reports/financial/ar-aging` | static | FE-07 P3 | FAIL |
| `/reports/inventory/items/[id]` | demo link | AM-63 P3 | FAIL |
| `/sales-invoices` | static | FE-01 P2 | FAIL |
| `/sales-returns` | static | UI-N03 P2 | FAIL |
| `/settings/backup` | static | FE-07 P3; AM-63 P3 | FAIL |
| `/settings/company` | static | UI-N03 P2 | FAIL |
| `/settings/cost-visibility` | static | FE-07 P3 | FAIL |
| `/settings/hardware` | static | UI-N03 P2 | FAIL |
| `/settings/users/[id]` | demo link | UI-N03 P2 (1 of 6 loads); FE-07 P3 | FAIL |
| `/spare-parts` | static | FE-01 P2 | FAIL |
| `/spare-parts/[id]` | demo link | AM-63 P3 | FAIL |
| `/stock-movements/[id]` | demo link | AM-63 P3 | FAIL |
| `/supplier-purchase-prices` | static | FE-01 P2 | FAIL |
| `/suppliers` | static | FE-01 P2 | FAIL |
| 13 routes in §2.2 | not reachable | — | NOT TESTED |

**Flags reviewed and not counted as defects:**
- card subtitles cut off with dates on `/import-costs` and `/sales-returns`
- the summary on `/audit-log/[id]`
- engine names on `/warehouses/[id]`
- the AR shipment hero subtitle
- the brand and tagline, and "Developed by Rootk Systems"
- the preview sample on `/settings/languages`

### 2.2 Not reachable (13)

- **No link in the demo data:** `/approvals/[id]`, `/containers/[id]`, `/goods-receipts/[id]`, `/import-costs/[id]`, `/partners/[id]`, `/purchase-invoices/[id]`, `/purchase-orders/[id]`, `/price-history/[id]`. The demo has no purchase invoice, PO, goods receipt, cost worksheet, partner, approval request or costed container. Price-history rows render as plain rows, not links.
- **Automation gap:** the purchase-invoice wizard and the add-partner dialog were not completed.
- **Legacy redirects (direct URL only, no link):**
  - `/products/[partNumber]` → spare-part/item detail (works)
  - `/purchases/[id]` → `/purchase-invoices/[id]`
  - `/supplier-payments/[id]` → `/receipts-payments?rp=…`
- **Period drill-downs:** `/reports/inventory/periods/[key]` and `/reports/purchasing-import/periods/[key]` render without error by direct URL (2026-06), but no in-app link to them was found. Not swept.

## 3. Sweep summary

| Set | Loads | Hydration errors | Numeric truncation flags | Orphaned cells | AR leak flags | AR text in EN |
|---|---|---|---|---|---|---|
| Demo EN, 61 routes × 7 widths | 427 | 21 | 12 | 4 | — | 7 |
| Demo AR, 61 routes × 7 widths | 427 | 21 | 14 | 4 | 28 | — |
| Real EN + AR, 61 routes × 2 widths | 244 | 8 | 4 | 4 | 8 | 2 |
| Dynamic (demo links), 34 × 3 × 2 | 204 | 1 | 6 | 2 | 0 | 0 |
| Dynamic (after UI creates), 9 × 3 × 2 | 54 | 0 | 6 | 0 | 0 | 0 |
| **Total** | **1,356** | **51** | **42** | **14** | **36** | **9** |

The overflow, off-screen, HTTP, `dir`/`lang`, shell and 24-hour checks were clean on all 1,356 loads.

## 4. Interaction results (demo workspace; EN and AR unless marked)

| # | Interaction | EN | AR | Result and evidence |
|---|---|---|---|---|
| 1 | Mobile bottom nav and "More" drawer at 375/768 | ✔ | ✔ | Opens with `aria-modal`, from the left in EN and the right in AR. Groups expand. The `/items` link navigates and closes the drawer. Escape closes it, and the top-bar menu also opens it. Focus does not move into the drawer (FE-05). `shots/int-*-375-drawer*.png` |
| 2 | Global search | ✔ | ✔ | "Yanmar"/"يانمار" → 2 results with code, price and quantity; clicking opens `/items/ITM-ENG-6LY3` |
| 3 | List search on `/items` | ✔ | ✔ | "Mercury" → 1 row. A search with no match shows the empty-state text, translated in AR |
| 4 | Filter chip | ✔ | — | "Below minimum" → 6 rows |
| 5 | Sorting | ✔ | ✔ | Sort menu with 5 options, translated in AR. Column headers are not sortable (no `aria-sort`) |
| 6 | Pagination | ✔ | ✔ | 19 results; Next shows different rows |
| 7 | Date range on `/sales-invoices` | ✔ | ✔ | Default 1 Jan–31 Dec 2026: 37/37. Last 7 days: 2/2 (12 and 9 Dec). This month: 3/3, all in December. Presets translated in AR |
| 8 | Export of the filtered set | ✔ | — | Each export matched the filtered list:<br>• items filter, 3 rows → CSV with 3 lines<br>• SI "Yanmar", 6/37 → 6 lines<br>• shipments 9/9; movements 1/1<br>• suppliers "Marine", 18 → Excel with 18 rows<br>• customers 1; spare parts 3<br>Export is disabled on empty lists. **The items CSV has no BOM**; the SI, shipment, FX and movement CSVs do (FE-06). Supplier and customer Excel file names use the range end date (P3) |
| 9 | Import honesty | ✔ | — | No fake success anywhere:<br>• items and spare parts: real CSV path, with template and duplicate policy<br>• customers: CSV<br>• suppliers: "not available yet — field map not approved (DEC-TA2-XIE-ENT)"<br>• SI: "cannot be imported"<br>• PI: "not available" |
| 10 | 16 create dialogs: `aria-modal`, accessible name, initial focus, Escape | 16/16 | 16/16 | Item, spare part, supplier, customer, quotation, SI, SR, PI, GR, transfer, adjustment, receipt, payment, FX, shipment, import cost |
| 11 | Focus trap (AM-51) | ✘ | ✘ | Tab leaves 14 of 16 dialogs and reaches the sidebar. The supplier and shipment dialogs have more than 25 tab stops, so they were not proven either way. `shots/am51-focus-outside-dialog.png` |
| 12 | Focus returned to the trigger on close | ✘ | ✘ | 0/16; focus lands on BODY (FE-02) |
| 13 | Validation on empty submit | ✔ | ✔ | Field messages are translated, for example "Enter the rate."/"أدخل السعر.", "Choose a posted invoice."/"اختر فاتورة مرحّلة.", and customer "Enter the English name."/"أدخل الاسم بالإنجليزية.". The supplier form shows "Required" ×3 with `aria-invalid`. SI and import cost disable Save and show a checklist. **Vouchers disable Save with no message (FE-04)** |
| 14 | Valid create (EN) | ✔ | — | Success feedback shown and the record appears for: supplier, customer, item (5-step wizard, SKU `ITM-0011`), SI draft `si-0038`, FX 51.37 (reprice confirmation → "Repricing applied (1 lines)"), receipt `rp-0001`, adjustment +2, quotation `qt-0001`, transfer, return `sr-0001`, stocktake `stk-0001`, FY `fy-0001`, bulk update `bpu-0001`, approval rules. **Not created:** PI, GR, shipment, import cost, partner |
| 15 | Clicking a row opens the record by id | partial ✘ | — | The identifier link in the first cell always opens the right record. Clicks on other cells work on `/items`, `/warehouses`, `/stock-movements` and `/low-stock`, but do nothing on 12 lists (FE-01). `results/rownav.txt` |
| 16 | SI post → cancel; toasts | ✔/✘ | — | The post and cancel confirmations list the consequences. Posting shows two notifications. The "Sales invoice posted" banner is still beside "Invoice cancelled" 6 s after cancelling (AM-55). The timeline uses 12-hour times |
| 17 | Editing a draft twice (AM-10) | ✔ | — | "Draft updated" ×2 |
| 18 | Bulk apply confirmation (AM-40) | ✔ | — | "Confirm bulk price update bpu-0001 · +5% … Lines to update 2" |
| 19 | Visible keyboard focus | ✔ | ✔ | On `/items`, 20/20 tab stops show a focus ring. Each dialog has one or two stops with no ring |
| 20 | Not found | ✔ | — | An unknown route gives the 404 page. A missing record gives "Invoice not found" (HTTP 200, because the data is client-side) |
| 21 | Empty states (real workspace) | ✔ | ✔ | Present, but empty charts show grey bars (UI-N06). The real workspace comes pre-seeded (FE-08) |
| 22 | Loading state | — | — | NOT TESTED |
| 23 | Language choice survives reload | ✔ | ✔ | Kept in a cookie and localStorage |

## 5. UI/UX defects

| ID | Sev | Defect | Scope | Evidence |
|---|---|---|---|---|
| UI-N02 | P2 | Money and KPI values cut off with an ellipsis. `/reports/financial` tiles show "USD 5…" and "USD 4…" at 1280/1440 (EN) and at 1280 (AR). `/purchase-orders` KPIs show "T o." and "U" at 1024, and "USD 0" at 1280 | 2 routes | `shots/demo-en-1280-_reports_financial.png`, `demo-ar-1280-_reports_financial.png`, `demo-en-1024-_purchase-orders.png` |
| UI-N03 | P2 | Hydration error #418 on every load of `/sales-returns`, `/settings/company` and `/settings/hardware`, and on 1 of 6 loads of `/settings/users/[id]` | 4 routes | `results/results-demo-*.json`; `shots/demo-en-375-_sales-returns.png` |
| FE-01 | P2 | Rows show `cursor:pointer`, but clicks outside the first cell do nothing. The stretched-link `::after` is confined to the first cell, which is `position:relative`. This breaks design rule 13 | `/sales-invoices`, `/customers`, `/suppliers`, `/import-shipments`, `/exchange-rates`, `/marine-engines`, `/cross-reference`, `/spare-parts`, `/alerts`, `/price-lists`, `/supplier-purchase-prices`, `/automatic-repricing` | `results/rownav.txt` |
| AM-51 | P2 | The shared modal has no focus trap (14 of 16 dialogs) | global | `shots/am51-focus-outside-dialog.png` |
| FE-02 | P2 | Focus is not returned to the trigger when a dialog closes (0 of 16) | global | `results/results-dialogs.json` |
| AM-17 | P2 | The dashboard labels a gross figure "Net Profit"/"صافي الربح" | `/dashboard` | `shots/demo-ar-1440-_dashboard.png` |
| UI-N01 residual | P2 | The `/receipts-payments` list shows "USD 12" for 12.35; the record itself shows 12.35 | 1 route | `results/results-interactions2.json` |
| FE-08 | P2 | A fresh real workspace is pre-populated (19 items, 2 customers, 4 warehouses, FX history) and shows 17 critical low-stock alerts on day one. This is the same issue as DI-N2 | real workspace | `shots/real-en-1440-_dashboard.png`, `scripts/real.mjs` |
| AM-54 | P3 | The dashboard FX card lists USD rows by date and shows "Last update 1 Jan 2026" with no stale-rate warning | `/dashboard` | dashboard screenshot |
| AM-55 | P3 | Posting shows duplicate notifications, and the posted banner stays after cancelling | global | `shots/int-en-am55-after-cancel.png` |
| AM-63 | P3 | English and raw strings in AR:<br>• spare-part detail shows "Catalog spine for spare-part module." and "United States"<br>• raw `demo-opening:…` references on the inventory item report and the movement detail<br>• raw dataset keys on `/settings/backup` | 4 routes | `shots/am63-ar_*.png`, `demo-ar-375-_settings_backup.png` |
| FE-06 | P3 | The items CSV export has no BOM | `/items` | `results/results-export.json` |
| FE-07 | P3 | Orphaned half-width card: the 5th KPI at 375 px on backup, cost-visibility and users/[id]; the "90+" bucket at 768/1024 on ar-aging | 4 routes | `shots/demo-en-375-_settings_backup.png`, `demo-en-768-_reports_financial_ar-aging.png` |
| UI-N05 | P3 | The item code / part number / OEM line is cut off in mobile cards at 375/430 px | `/items`, `/products` | `shots/demo-en-375-_items.png` |
| UI-N06 | P3 | Grey placeholder bars under empty charts | `/purchase-invoices`, real `/dashboard` | `shots/real-en-1440-_*.png` |
| UI-N07 | P3 | Bottom-nav labels are cut off at 375 px in EN ("Dashboa…", "Purchasi…"); in AR, recent operations show "…-037" | global / dashboard | screenshots |
| UI-N08 | P3 | Opening balances are shown as "+USD 100,000" of net cash flow | `/reports/financial` | screenshot |
| FE-03 | P3 | Supplier form and item-wizard inputs have no programmatic labels | dialogs | `scripts/create.mjs`, `probe-si.mjs` |
| FE-04 | P3 | The voucher Save button is disabled with no reason given | receipts dialog | `results/results-dialogs2.json` |
| FE-05 | P3 | The mobile drawer does not move focus inside when it opens | mobile shell | `results/results-drawer.json` |

No P0 or P1 UI defects were found.

## 6. Localization

- **Direction:** `dir`/`lang` correct on 1,356 / 1,356 loads. In RTL the sidebar is on the right and the drawer opens from the right.
- **Translated:** validation messages, empty states, date presets, sort options, toasts, search results and drawer groups.
- **Real AR leaks:** listed under AM-63 in §5.
- **Reviewed and not counted:**
  - the brand lockup and "Developed by Rootk Systems"
  - manufacturer names, codes, SKUs, currency codes and "Ctrl + Enter"
  - the English sample on `/settings/languages`
  - `/settings/company`, which shows both the EN and AR address fields (this is also why Arabic appears on that page in EN)
- **Seed notes** such as "Seed demo rate — not live market data" stay in English. They are data, not UI text.
- **Dates and times:** Gregorian months in Arabic with bidi isolation, 12-hour times with "ص/م", and no 24-hour strings.

## 7. Results by width

| Width | Loads | Overflow | Shell | Findings |
|---|---|---|---|---|
| 375 | 330 | 0 | bottom nav ✔ | UI-N05; FE-07 (3 settings routes); UI-N07 labels; a raw reference cut off on the inventory item report |
| 430 | 122 | 0 | ✔ | UI-N05 |
| 768 | 208 | 0 | ✔ | FE-07 on ar-aging |
| 1024 | 122 | 0 | sidebar ✔ | UI-N02 on POs; FE-07 on ar-aging |
| 1280 | 122 | 0 | ✔ | UI-N02 on POs and financial (EN and AR) |
| 1440 | 330 | 0 | ✔ | UI-N02 on financial (EN) |
| 1600 | 122 | 0 | ✔ | — |

UI-N03 and FE-01 occur at every width.

## 8. Visual reference: dashboard, AR at 1440 px

`shots/demo-ar-1440-_dashboard.png` compared with `docs/_qa-artifacts/dashboard-reference/client-reference-exact-20261210.png`.

- **Matches:** navy sidebar on the right; hero with the official logo; KPI order; three-column chart row (donut, trend, shortcuts); recent operations; shipment donut; FX card; design tokens; Cairo typeface.
- **Differences:**
  - the FX card shows USD history by date instead of USD/EUR/GBP, with no stale warning
  - document numbers are cut off
  - the "صافي الربح" label
  - amounts in EGP instead of USD (a configuration choice, not judged)

No reference images exist for other screens, and none were invented.

## 9. Prior defects

| ID | Status | Evidence |
|---|---|---|
| AM-10 | FIXED_AND_VERIFIED | "Draft updated" ×2 |
| AM-17 | STILL_OPEN | Dashboard label in EN and AR |
| AM-29 | FIXED_AND_VERIFIED (no fabricated data) | "Sourcing by country — No posted purchases in this period." Populated values NOT TESTED |
| AM-30 | FIXED_AND_VERIFIED | 0 truncation on `/dashboard` at 7 widths × EN/AR × demo/real |
| UI-N02 | STILL_OPEN (worse on POs) | §5 |
| AM-36 (UI) | FIXED_AND_VERIFIED | The backup page says "data saved on this device", "stored in this browser" and "Daily automatic backup — Server needed" |
| AM-40 | FIXED_AND_VERIFIED | Confirmations on bulk apply, SI post/cancel and FX → reprice |
| AM-46 | FIXED_AND_VERIFIED | "Last 7 days" and "This month" rows match the period |
| AM-50 | FIXED_AND_VERIFIED | 0 overflow on 1,356 loads; cards on mobile |
| AM-51 | STILL_OPEN | 14/16 dialogs; plus FE-02 |
| AM-54 | STILL_OPEN (dashboard) | `/exchange-rates` now shows source and user; the dashboard card is stale and lists rows by date |
| AM-55 | STILL_OPEN | §4 #16 |
| AM-63 | STILL_OPEN (partly fixed) | Shipment detail headers and `/warehouses` references fixed; the §5 items and FE-06 remain |
| UI-N01 | FIXED_AND_VERIFIED on documents; residual on the voucher list | SI 3 × 17.55 = USD 52.65; posted SI USD 17.50; quotation USD 35.10; voucher record 12.35; voucher list "USD 12" |
| UI-N03 | The prior 6 routes are FIXED_AND_VERIFIED; the same class of error REGRESSED on 4 new routes | §5 |
| UI-N04 | FIXED_AND_VERIFIED | 0 failed requests |
| UI-N05 to N08 | STILL_OPEN | §5 |

## 10. FE rows (`fe-rows.csv`)

**Columns:** id, ui_result, severity, evidence, note, plus matrix context. Duplicate IDs carry a `#2` suffix.

**Grading rule** (`scripts/fe_rows.py`), applied in this order:
1. **Route mapping:** each module is mapped to its routes.
2. **OUT_OF_SCOPE:** the row has no frontend aspect or is CR-blocked. **BLOCKED:** the row is blocked by a client decision.
3. **NOT TESTED:** the matrix gives no frontend status, another workstream owns the row, or its routes were unreachable.
4. **UI_FAIL:** an open route-specific defect applies. FE-01 applies only to list and navigation rows.
5. **UI_PARTIAL:** any of the following:
   - the route is clean but the matrix frontend status is partial;
   - a capability or related form was not exercised (print, barcode, messaging, upload, permissions);
   - the requirement's key terms were not found in the rendered text.
6. **UI_PASS:** all of the following:
   - every mapped route is clean in EN and AR at every swept width;
   - the form was exercised where relevant;
   - the key terms were found in the rendered page or form text.

| UI_PASS | UI_FAIL | UI_PARTIAL | NOT TESTED | OUT_OF_SCOPE | BLOCKED |
|---|---|---|---|---|---|
| 135 | 109 | 62 | 33 | 36 | 3 |

**UI_FAIL breakdown:** 72 P2 and 37 P3. By driver: UI-N05 38, UI-N02 21, dashboard issues (AM-17/AM-54/UI-N07) 19, FE-07 12, UI-N03 11, UI-N08 11, FE-01 11, UI-N06 10, UI-N01 10, AM-63 7.

**Limits:**
- The element check is automated. A spot-check of 18 random UI_PASS rows found no wrong pass.
- As in the prior report, global accessibility defects are not applied to individual rows.

**Combined with business logic (coordinator), in `fe-rows-combined.csv`:** a row is FE VERIFIED only if it is UI_PASS here **and** every business-logic row with the same ID is PASS. A row with no business-logic aspect is VERIFIED on UI_PASS alone.

| Outcome | Rows |
|---|---:|
| VERIFIED (UI_PASS and business logic PASS) | 69 |
| VERIFIED (UI_PASS, no business-logic aspect) | 7 |
| UI_PASS, but business logic not PASS | 59 |
| Not UI_PASS | 204 |
| OUT_OF_SCOPE | 36 |
| BLOCKED | 3 |

**Strict FE score: 76 / 339 = 22.4 %.**

## 11. Not covered

- Valid creates for the PI wizard, goods receipt, shipment, import cost and partner. These forms were opened and validated only.
- Valid creates in AR.
- Loading states and storage-failure states; pagination beyond page 2.
- The 13 unreachable record routes.
- Nothing here covers backend, authentication, authorization, database or server security. All data is in browser localStorage.

*Saved by the coordinating session. The worker's write was blocked by the harness, so it returned this content as text.*
