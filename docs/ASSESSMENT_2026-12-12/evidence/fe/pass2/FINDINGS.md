# Frontend workstream, pass 2 (continuation)

## Scope of this pass

- **Browser:** headless Playwright Chromium. This is not a connected Chrome.
- **Build:** production build of the same frozen snapshot, served at `localhost:3499`.
- **Data:** demo workspace in EN and AR. Every record used to reach a new route was created through the UI.
- **Rules:** measurement only. No repo source was edited and nothing was committed.
- **Evidence in this folder:**
  - `route-table-v2.csv`: all 117 routes, with columns route, pass1_result, pass2_class, pass2_ui, defects, evidence.
  - `fe-rows-v2.csv`: per-requirement UI result, plus whether the function was exercised.
  - `fe-rows-v2-combined.csv`: the same rows combined with the business-logic result (built by the coordinator).
  - `results/`, `scripts/`, `shots/` (about 210 PNG files).

## Definitions

| Term | Meaning |
|---|---|
| **FUNCTIONAL** | The route's primary actions were exercised end to end in the UI, in both EN and AR, and the visible result was correct. For read-only lists, "primary actions" means filter, search, export, import dialog, date range and drill-down. |
| **IMPLEMENTED_ONLY** | The route renders, but either its primary action was not exercised or its figures were not checked against an expected value. |
| **BROKEN** | A primary action gives a wrong or missing visible result. |
| **NOT_REACHABLE** | There is no in-app entry point. Behaviour was tested by direct URL. |
| **UI result** | The route has no open UI defect. |

## 1. Routes

| Class | Routes | UI PASS | UI FAIL | n/a |
|---|---:|---:|---:|---:|
| FUNCTIONAL | 42 | | | |
| IMPLEMENTED_ONLY | 70 | | | |
| BROKEN | 1 (`/containers`, FE-19) | | | |
| NOT_REACHABLE | 4 (`/containers/[id]` FE-20; `/products/[partNumber]`, `/purchases/[id]`, `/supplier-payments/[id]` FE-12) | | | |
| **Total** | **117** | **74** | **39** | **4** |

**The 13 routes not reached in pass 1:**
- **Now reached in-app (9):** the purchase invoice record, the commitment PO, the goods receipt, the import-cost worksheet, the partner, the approval request, two price-history entries, and two period drill-downs (reached by clicking a trend bar).
- **Still not reachable in-app (4):** listed in the NOT_REACHABLE row above.

**Newly reached routes, swept:** 10 routes × 7 widths × EN/AR = **140 loads**.
- All 140 loads were clean: HTTP 200, correct dir/lang, no overflow, correct shell, no 24-hour times, no console errors.
- Minor layout flags are recorded as FE-18.

## 2. Interactions exercised end to end (EN and AR unless noted)

| Area | What was done | Result |
|---|---|---|
| Suppliers | create, edit, deactivate, delete | Works |
| Customers | create, edit, delete | Works; a duplicate code is rejected |
| Items | create; 5-step edit wizard; deactivate and activate | Works |
| Warehouses | create | Works, but no success toast is shown (FE-15) |
| Purchase invoice | 4-step wizard: 4 × 12.35, total USD 49.40 → draft → post | Works. Void and supplier payment (PAY-0001) were run in EN only |
| Goods receipt | post against the invoice | "Receipt posted — stock updated." |
| Import shipment | create; update stage | Works |
| Import cost | worksheet → submit → approve and apply → post to stock | Landed total USD 355, USD 35.50 per unit, as expected |
| Containers | stage move on a record | Works, but the board never lists new shipments (FE-19) |
| Partners | add; contribute EGP 1,000; deactivate | Works |
| Approvals | raise a request, then approve (EN) and reject (AR) | Works |
| Sales invoice | create, post; cancel (EN) | Works. Posting from a warehouse with no stock is rejected with an Arabic message |
| Quotation | 2 × 17.55 = 35.10 → send → accept → convert to invoice draft | Works |
| Sales return | create → post | Customer credit USD 42 |
| Receipt voucher | 15.75 → post → void | Works |
| Stocktaking | create → count → complete → submit → approve → post | Works. Submitting before all lines are counted is blocked |
| FX rates | save a rate; enter negative, zero and text values; future date | Saved and rejected as expected; a future date is shown as "Scheduled". The message for a negative rate is wrong (FE-16) |
| Bulk price update | +5% → preview → apply | 17.50 becomes 18.38 in price history |
| Fiscal year | create | Works |
| Alerts | acknowledge | Works |
| Document numbering | edit and save | Works |
| Lists (all 61 static routes) | search; zero-result search; export; import dialog; date range; drill-down | All work. Many CSV exports have no BOM (FE-06, now wider) |

**What was not exercised:**
- Credit and bank-transfer sales; surprise stocktake.
- Bulk updates filtered by category or brand.
- Auto-repricing in AR.
- Create, edit and delete for engines, cross-reference and price lists.
- Every report figure, and every audit-log value.

## 3. States

Method:
- **Loading:** CPU throttled ×20, plus 400 ms latency at 50 KB/s.
- **Empty:** a real workspace, plus a search that returns zero results.
- **Error:** a corrupted storage key, a missing record id, and storage filled up before a save.

| State | Result |
|---|---|
| **Loading** | **FAIL (FE-09).** The dashboard, items, sales invoices, suppliers, purchase invoices and financial reports show "0" values and empty-state text before the data loads. There is no skeleton or loading indicator, in EN or AR. |
| **Empty** | **PASS** on the searchable lists: an empty-state message appears on all 49. The real workspace, however, is pre-seeded with data (FE-08 = DI-N2). |
| **Error: corrupted key** | **FAIL (FE-10).** The sales invoice and shipment lists go empty with no message. Items, suppliers and customers keep showing seed data. Only `/settings/backup` reports "Unreadable data 1". The coordinator confirmed the same behaviour independently (C2). |
| **Error: missing record id** | **PASS.** Each of 10 entities shows a "not found" message with a back link in EN and AR (HTTP 200, because data is client-side). Unknown routes return a real 404. |
| **Error: storage full on save** | **PASS** on customers: "Could not save. Try again." is shown, the dialog stays open and nothing is saved. The coordinator confirmed this independently (C3). |
| **Success** | **PASS**: toasts appear and the user is taken to the record. Exceptions: creating a warehouse or a shipment shows no toast. |
| **Validation** | **PASS** on the forms tested: negative quantity, discount larger than the line, duplicate codes, required fields, issuing more stock than is available, FX rate out of range. Exception: the wrong message for a negative FX rate (FE-16). |
| **Disabled with a reason** | **FAIL (FE-04, now wider).** These buttons are disabled with no explanation: sales invoice Save draft and Remove item; voucher Save; import-cost Save and Submit; Export on empty lists; the cost-visibility admin switches. |

## 4. New or changed defects in pass 2

| ID | Sev | Defect |
|---|---|---|
| FE-19 | P2 | The `/containers` board and its KPIs never show newly created shipments, including one created from its own "New shipment" button. Likely cause (coordinator code read): the board's period defaults to "This year" (`containers-overview.tsx:408`), and a December shipment with the default transit time arrives in 2027. Either way the user gets no explanation. |
| FE-20 | P2 | `/containers/[id]` has no in-app entry point; the board links to `/import-shipments/*` instead. |
| FE-11 | P2 | The `/receipts-payments` KPI shows **EGP 0** for a posted USD 49.40 payment in the EGP view, and "USD 49" in the USD view. |
| FE-14 | P2 | `/approvals` table rows are not links to their records (design rule 13). |
| FE-09 | P2 | Pages show zero values instead of a loading state before data loads. |
| FE-10 | P2 | A corrupted storage key empties a module or shows seed data, with no message in that module. |
| FE-01 | P2, wider | Row click is confined to one cell on 15 lists. This pass adds `/purchase-invoices`, `/partners` and `/price-history`. |
| FE-12 | P3 | The legacy routes have no entry point. `/supplier-payments/<id>` lands on the list rather than the record. A PO id under `/purchases/` shows "Purchase invoice not found". An unknown product goes to `/items` with no message. |
| FE-13 | P3 | The shipment record shows "kg kg". |
| FE-15 | P3 | Creating a warehouse shows no success toast. |
| FE-16 | P3 | A negative FX rate gives the wrong validation message. |
| FE-17 | P3 | Price-history detail in AR shows English "percent" and an unformatted "17.5". |
| FE-18 | P3 | Truncated dates on the goods receipt and import-cost records; orphaned KPI cards on the PO record. |
| FE-04 | P3, wider | Disabled buttons give no reason (see §3). |

All pass-1 defects are still open, since the snapshot did not change. Those are AM-17, AM-51, AM-54, AM-55, AM-63, UI-N01 residual, UI-N02, UI-N03, UI-N05 to N08, FE-02, FE-03 and FE-05 to FE-08.

## 5. Requirement rows re-graded

**New rule:** a row is UI_PASS only if its specific function was exercised by an interaction, or its displayed value was checked against an expected value, in both EN and AR, with no open UI defect. A row that was rendered and matched on keywords only is now UI_PARTIAL (NOT_EXERCISED).

| Result | Pass 1 | Pass 2 |
|---|---:|---:|
| UI_PASS | 135 | **62** |
| UI_FAIL | 109 | 120 |
| UI_PARTIAL | 62 | 135 |
| NOT TESTED | 33 | 22 |
| OUT_OF_SCOPE | 36 | 36 |
| BLOCKED | 3 | 3 |

**What moved:**
- 98 rows went from UI_PASS to NOT_EXERCISED (partial).
- 5 rows went from UI_PASS to UI_FAIL.
- 30 rows were upgraded by real interactions.
- 80 rows in total were exercised.

**Combined with business logic** (`fe-rows-v2-combined.csv`):

| Outcome | Rows |
|---|---:|
| VERIFIED (UI_PASS and all business-logic rows with that ID PASS) | **26** |
| UI_PASS, but business logic not PASS | 36 |
| Not UI_PASS | 277 |
| OUT_OF_SCOPE | 36 |
| BLOCKED | 3 |

**Strict frontend score: 26 / 339 = 7.7 %.** The UI side alone is 62 / 339 = 18.3 %.

*Saved by the coordinating session from the worker's returned text. The full 117-row route table is in `route-table-v2.csv`.*
