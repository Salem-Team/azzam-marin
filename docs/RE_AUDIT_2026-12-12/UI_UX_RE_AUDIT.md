# UI/UX Re-Audit

> AZZAM MARINE ERP · independent re-audit · 2026-12-12 · read-only
> **Build tested: the production build (`next build` + `next start`) of PR head `8f140f9`.** The uncommitted working tree **cannot be built**: `next build` fails on `src/components/settings/hardware-settings-workspace.tsx:21` (TS2345, missing `invoicePrinterName`). Its 21 new routes therefore have no production-build evidence and are not accepted.
> **Browsers:** headless Playwright Chromium (sweep) and the built-in Claude browser (interactive checks). Claude in Chrome (connected Chrome) was not used.
> Evidence: [`evidence/ui/`](evidence/ui/). It holds the sweep scripts, per-load results JSON, analysis output and 71 curated screenshots. All 471 screenshots were captured in the scratch area.

## 1. Result

| Measure | Value |
|---|---|
| Routes discovered (`src/app/**/page.tsx`) | PR head: **84** (61 static, 23 dynamic) · working tree: 105 (+21 uncommitted, not buildable) |
| Routes actually rendered and inspected | **72**: 61 static + 11 record pages, reached by following real links in the demo workspace. 12 record routes were not reachable because demo data has no POs, PIs, vouchers, stocktakes, partners, fiscal years, approvals or supplier statements |
| Page loads measured | **1,081**: demo EN and AR × 7 widths × 61 routes; real workspace EN at 1440/375 and AR at 1440; record pages EN/AR × 1440/375 |
| Widths | 375, 430, 768, 1024, 1280, 1440, 1600 |
| Languages | English LTR and Arabic RTL, every static route at every width |
| `dir` attribute correct (rtl for AR, ltr for EN) | 1,081 / 1,081 |
| Horizontal document overflow / elements off-screen outside a scroller | **0 / 0** on every load |
| Interaction states exercised in the browser | 18 (§4) |
| Visual reference comparison | Dashboard (AR 1440) against `docs/_qa-artifacts/dashboard-reference/client-reference-exact-20261210.png`. No approved references exist for other screens, so none were invented |
| Route-level automated pass (engineering indicator) | **59 / 84 = 70.2 %**. 13 inspected routes have a defect and 12 were not reachable. The global P3 defect (`dev-build.json` 404) is excluded |
| **Strict UI completion, Annex 01 UI requirement rows** | **22 / 338 = 6.5 %** |
| The same rule applied to the prior matrix | 53 / 339 = 15.6 % "fully implemented"; that figure required no rendered evidence |
| Prior score (2026-12-11, weighted judgement) | **68 / 100** |

### What the 22 means

- **The row set.** Annex 01 rows with a frontend aspect: 353 rows, minus 11 out of scope and 4 blocked by a client decision, leaves 338.
- **The VERIFIED rule.** A row counts as VERIFIED only when all three hold:
  1. Its business logic is VERIFIED (see the Business Logic report).
  2. The specific element was seen rendered on an inspected route, in EN and AR, at all widths, with no layout or console defect.
  3. No open UI defect applies to it.
- **What passes:** engines (7 rows; the detail page shows the fields), customers (5), suppliers (4), returns (3; prior browser journey J-S2 plus this audit's cancel/restock run), the transfers list (1), and cashbox and bank balances (2).
- **What does not:**
  - Item rows: card text is truncated at 375/430 px.
  - Cross-reference rows: hydration error.
  - PO rows: numbers truncated at 1024/1280 px.
  - Warehouse rows: hydration error.
  - Import-cost and goods-receipt rows: these depend on a form or dialog that was not opened in this audit.
- **Why 6.5 % sits so far below the 70 % route pass.** About 81 % of rows (274) are still PARTIALLY_IMPLEMENTED or NOT_IMPLEMENTED for business-logic reasons. A screen that renders well but shows a wrong number is not accepted.

**Verdict: NOT ACCEPTED.** Layout robustness is now strong: zero overflow at 7 widths in both directions, mobile card lists, the AM-30 dashboard fix holds. Correctness defects remain in what the screens display, plus hydration errors on 6 routes and dialog accessibility.

## 2. Prior UI defects: current status

| ID | Prior finding | Status | Evidence |
|---|---|---|---|
| AM-10 | Second save on the sales invoice fails ("updated in another tab") | **FIXED_AND_VERIFIED** | Browser: create draft → edit qty → save → "Draft updated", total USD 35 |
| AM-30 | Dashboard KPI money truncated at 1024–1440 | **FIXED_AND_VERIFIED** (dashboard) | 0 truncated numeric elements on `/dashboard` across 7 widths × EN/AR × demo/real. The **same class of defect remains** on `/reports/financial` (1280/1440: "USD 50,0…", "USD 46,7…") and `/purchase-orders` (1024/1280) → tracked as UI-N02 |
| AM-46 | Date-range label vs rows mismatch | **FIXED_AND_VERIFIED** | Browser: "This month" → only 4 December invoices listed |
| AM-50 | Dense lists sideways-scroll on mobile | **FIXED_AND_VERIFIED** | At 375 the table is hidden and 16 record cards render; doc overflow 0 on all 1,081 loads |
| AM-40 | No confirmation on cancel / bulk apply / FY close | **FIXED_NOT_VERIFIED (partial)** | Browser: post and cancel confirmation dialogs present. FY close has a confirmation (bl-b). Bulk price apply was not re-checked in the browser |
| AM-29 | Supplier donut fabricated | **FIXED_NOT_VERIFIED** | Code: `suppliers-overview.tsx:SourcingCard` uses `hub.byCountry` purchases converted to USD in `suppliers-hub.ts`. Rendered, but values not hand-checked |
| AM-17 | "Net Profit" KPI is a gross estimate | **STILL_OPEN** | Dashboard EN 375 screenshot: "Net Profit EGP 172,781"; AR: "صافي الربح". The sales-invoice page correctly says "Gross profit (est.)" |
| AM-05 (display) | Inventory value understated | **STILL_OPEN** | Dashboard shows "Inventory Value EGP 263,729": the same figure the prior audit showed as ~95 % understated |
| AM-51 | Dialogs have no focus trap | **STILL_OPEN** | Browser: cancel dialog open (`aria-modal=true`), 6 × Tab → focus on sidebar link "Smart Alerts", outside the dialog |
| AM-54 | FX card stale / unlabeled | **STILL_OPEN (partly fixed)** | `/exchange-rates` now shows source, user, recorded time and the "Seed demo rate — not live market data" note. The dashboard still shows "Last update 1 Jan 2026" on 12 Dec 2026 with no stale warning, and the FX card lists history rows by date instead of currencies (the reference shows USD/EUR/GBP) |
| AM-55 | Duplicate / persistent toasts | **STILL_OPEN** | Browser: the "Sales invoice posted" toast stays on screen after the invoice is cancelled, next to "Invoice cancelled" |
| AM-63 | Hard-coded English in AR; CSV BOM | **STILL_OPEN (partly fixed)** | Fixed: "Bucket" now "الفئة"; CSV writer adds a BOM (`download-blob.ts`). Still English in AR: import-shipment detail column headers ("Item, Unit cost, Weight, Allocated"); item/spare detail "Catalog spine spare part module"; country "United States"; raw reference strings `demo-opening:main:item` on `/warehouses`; FX source "system" |
| AM-36 (UI) | Backup "browser only" disclaimer not rendered | **STILL_OPEN** | Browser `/settings/backup`: only Excel export/import and demo controls |
| AM-56 | Users: admin guard bypass via Edit; persona filters | NOT RE-TESTED in this audit | — |

## 3. New UI defects

| ID | Sev | Defect | Evidence |
|---|---|---|---|
| UI-N01 | **P2** | Money is rounded to whole units in the sales-invoice form and record. A 17.50 unit price shows as "USD 18", and 2 × "USD 18" shows a total of "USD 35" | Browser (demo), SI-2026-0001 |
| UI-N02 | P2 | Money ellipsis-truncated on `/reports/financial` (1280/1440, EN and AR) and on `/purchase-orders` KPIs (1024/1280) | `evidence/ui/shots/demo-en-1440-_reports_financial.png`; sweep `truncSamples` |
| UI-N03 | P2 | React hydration error #418 (server/client mismatch) on `/containers`, `/cross-reference`, `/low-stock`, `/reports/purchasing-import`, `/warehouses`, `/import-shipments/[id]`, at every width and in both languages | sweep `errors` |
| UI-N04 | P3 | The production build polls `/dev-build.json` every 60 s and gets 404 on every page, so there is a console error everywhere | network log, built-in browser |
| UI-N05 | P3 | Item/part identifiers in mobile item cards are ellipsis-truncated at 375/430 ("…OEM REC-35890") with no way to read the full code | sweep |
| UI-N06 | P3 | The empty purchase-trend chart renders grey bars that look like data under "No invoices in this period" | `demo-en-375-_purchase-invoices.png` |
| UI-N07 | P3 | The bottom-nav labels truncate at 375 ("Dashboa…", "Purchasi…"). The dashboard "Recent operations" hides the document number's leading part in AR ("…-037 فاتورة مبيعات") | screenshots |
| UI-N08 | P3 | The financial reports cash-flow card presents opening balances as a +USD 100,000 inflow (the on-screen face of AM-26) | screenshot |

## 4. Interaction states exercised (built-in browser, production build)

| # | State | Result |
|---|---|---|
| 1 | Open the "New sales invoice" dialog | ✔ |
| 2 | Disabled Save before the required lines | ✔ |
| 3 | Live validation checklist ("Ready to save") | ✔ |
| 4 | Item selector dropdown with search and availability badge | ✔ |
| 5 | Save draft → navigate to record by stable ID (`/sales-invoices/si-0038`) | ✔ |
| 6 | Edit draft + second save (AM-10) | ✔ |
| 7 | Post confirmation dialog with consequences listed | ✔ |
| 8 | Success toast with links | ✔ (stays too long, AM-55) |
| 9 | Cancel confirmation dialog | ✔ |
| 10 | Status timeline Draft → Posted → Stock issued → Cancelled with 12-hour times | ✔ |
| 11 | Stock tab movements −2 / +2 | ✔ |
| 12 | Dialog keyboard focus trap | ✘ (AM-51) |
| 13 | Date-range picker → preset → apply → filtered rows | ✔ |
| 14 | Mobile (375) list → cards, no overflow | ✔ |
| 15 | Open-demo confirmation | ✔ |
| 16 | Exit-demo confirmation with per-type counts | ✔ |
| 17 | Empty state (real workspace purchase invoices) | ✔, with UI-N06 |
| 18 | Language toggle AR → EN persisted | ✔ |

Not exercised: error states caused by storage failure, permission-restricted controls (there is no enforcement; CR-AUTH-01), and pagination beyond page 1.

## 5. Visual reference comparison (dashboard, AR 1440)

Compared with the approved reference, layout, hierarchy, KPI order (liquidity, sales, inventory value, net profit, incoming shipments, shortages), the three-column chart row, quick shortcuts, recent operations, shipments donut, FX card, navy sidebar on the right in RTL, the Cairo typeface and the colour tokens all match.

Differences:
- The FX card lists USD history rows by date rather than USD/EUR/GBP.
- "Last update 1 Jan 2026" carries no stale warning.
- The reference shows USD money; the build shows EGP (a configuration choice, not judged).
- Recent-operation document numbers are truncated in AR.

Screens other than the dashboard have no approved reference, so only the design system rules were applied.

## 6. Remaining design gaps (priority)

1. UI-N01 money precision. Every money display must show the stored precision.
2. UI-N03 hydration errors on 6 routes.
3. UI-N02 truncated money on financial reports and POs (the same rule that fixed AM-30).
4. AM-17 "Net Profit" label; AM-05 value shown.
5. AM-51 focus trap and restore in the shared dialog component.
6. AM-63 remaining English strings; raw reference keys on `/warehouses`.
7. AM-54 stale FX warning; AM-55 toast lifecycle; AM-36 backup disclaimer.
8. Browser evidence for the 12 unreachable record routes and all forms (seeded test data required).
9. Make the uncommitted working tree build (TS2345, 2 lint errors), then repeat this sweep on its 21 new routes.
