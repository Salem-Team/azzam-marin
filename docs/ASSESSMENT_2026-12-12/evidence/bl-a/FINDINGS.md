# BL-A findings: catalog, inventory, purchasing, suppliers, pricing/FX, import costs

> Workstream `bl-a` · independent assessment 2026-12-12 · store/calculation level · no source edited
> Code under test: frozen snapshot `scratchpad/live` (11:58 EET), cloned to `scratchpad/assess/bl-a-clone`. Probes: `npx tsx audit/<probe>.ts` against the real stores with in-memory localStorage. Expected values were worked out by hand before each run and are written in the probe comments.
> Unit tests in the same clone: **962/962 pass** (`unit-tests-summary.txt`).

## 1. Summary

| Result | Rows |
|---|---:|
| PASS | 105 |
| FAIL | 34 |
| PARTIAL | 30 |
| NOT TESTED | 1 |
| BLOCKED | 2 |
| OUT_OF_SCOPE | 1 |
| **Total rows** | **173** |

**Strict PASS, approved in-scope rows: 105 / 170 = 61.8 %.**

Only PASS counts toward that figure. PARTIAL, FAIL and NOT TESTED all count as not passed.

**How the rows were chosen:** these are Annex 01 rows of `MASTER_TRACEABILITY_MATRIX.csv` whose ID section is TA-03, 04, 05, 06, 07, 27, 28, 29, 30, 31, 32 or 33, or any AUD-* ID, and whose Business Logic Status cell is not blank, "—" or N/A. That gives 174 rows, minus TA-28-01 (its cell is "—"), so **173 rows**. TA-03-01-11 appears twice in the matrix, and both rows are kept.

**Excluded the same way as `RE_AUDIT_2026-12-12/BUSINESS_LOGIC_RE_AUDIT.md`:**
- OUT_OF_SCOPE: TA-29-07 (CR-AUTH-01).
- BLOCKED: TA-05-13 and AUD-INV-11-01 (DEC-TA2-COST-01). The valuation arithmetic was still tested and is correct.

That leaves a **denominator of 170**. TA-03-02-07 (CR-SCALE-01) stays in the denominator as NOT TESTED, as in the prior report.

**Deviation from the prior report's counting rule:** the prior rule credited a row only if the 2026-12-11 matrix had already marked it FULLY. As the brief asks, prior labels were not trusted here: every row was judged on evidence gathered in this run.
- Comparable figure under the prior rule (PASS and prior FULLY): 39 rows.
- The other 66 PASS rows were PARTIAL or DEFECTIVE in the old matrix. Their blocking defects have since been fixed and re-tested: AM-08, AM-05, AM-20, AM-19 (store parts), AM-25, AM-09 (catalog loaders), NEW-A01, NEW-B01 and NEW-B02. Each shows its evidence in §2.
- In this ID set, the prior audit counted roughly 38 VERIFIED rows out of 170.

**Top open defects in this domain:**
- **P1, new (NEW-BLA-01/02):** the FX-confirmation path sets the EGP price of EGP-only items to 0, both on price lists and in the catalog.
- **P1:** AM-14, the landed cost of an EGP-PO shipment line comes out as 495 against a correct 20; a per-charge manual allocation is dropped.
- **P1:** AM-15, an unlinked supplier overpayment is accepted and the invoice can then be paid twice.
- **P1:** AM-42, a purchase invoice in another currency and at another price than its PO is accepted.
- **P2:** AM-44 (catalog/spare sync), AM-37 (shortage counts), AM-49 (shipment status), AM-60 (PO marked received without a goods receipt), AM-32 residual (a counted line is skipped silently) and AM-59 (fast-moving counts cancelled invoices).

## 2. Row table (every row)

Severity is given only for rows that did not pass. Probe names refer to `probes/`; `rerun bl-a pNN` and `rerun bl-b pNN` are the prior audit's probes, re-run on this snapshot (`probes/rerun-prior-*`).

| # | Requirement ID | Ref | Requirement | Result | Sev | Evidence (probe: expected vs actual) | Note / business impact |
|---|---|---|---|---|---|---|---|
| 1 | TA-03-00 | §3 intro | Integrated items & spare-parts module | PARTIAL | P2 | p10_catalog AM-44 checks | Integrated module works; Items->Spares sync still lossy (AM-44: dup PN, OEM clear not propagated, engine converted to spare). |
| 2 | TA-03-01-01 | 3.1 | Item code | PASS |  | p10 TA-03-01-01 (create+edit, case-insensitive dup refused) |  |
| 3 | TA-03-01-02 | 3.1 | Arabic name | PASS |  | p10 validateItemForm requires nameAr | Form/import validation; store createItem itself does not validate names. |
| 4 | TA-03-01-03 | 3.1 | English name | PASS |  | p10 validateItemForm requires nameEn | same note |
| 5 | TA-03-01-04 | 3.1 | Manufacturer | PASS |  | p10 validateItemForm requires manufacturer |  |
| 6 | TA-03-01-05 | 3.1 | Country of origin | PASS |  | p10 validateItemForm requires countryCode; origin falls back to code |  |
| 7 | TA-03-01-06 | 3.1 | OEM Number | FAIL | P2 | p10 AM-44: OEM cleared on item, spare keeps "129470-35150" | Item/spare OEM diverge after edit (search by OEM returns stale part). |
| 8 | TA-03-01-07 | 3.1 | Part Number | FAIL | P2 | p10 AM-44: Items edit creates duplicate spare PN 6LY2-12345 | Spare PN uniqueness bypassable through Items. |
| 9 | TA-03-01-08 | 3.1 | Linked engine type | PARTIAL | P3 | code: relatedEngineType free text | Not linked to engine records (AMB-04 open). |
| 10 | TA-03-01-09 | 3.1 | Item image | PASS |  | unit item-images.test.ts (962/962 suite) | Image type/size validated; backup of images is CR-BK-01 (not scored here). |
| 11 | TA-03-01-10 | 3.1 | Unit of measure | PASS |  | p10 validateItemForm (unit required); store default PCS |  |
| 12 | TA-03-01-11 | 3.1 | Minimum stock | PASS |  | p10 minStock required, negative rejected |  |
| 13 | TA-03-01-12 | 3.1 | Cost price | PARTIAL | P3 | p10: form rejects -5; store createItem accepts costUsd -5 | UI/CSV paths validate; store does not. |
| 14 | TA-03-01-13 | 3.1 | Selling price | FAIL | P2 | p10: spare sellEgp 1552->3104, sellUsd stays 32 (expected 64) | Spare edit leaves stale USD sell price (D-ITM-07). |
| 15 | TA-03-01-14 | 3.1 | Item status | PASS |  | p10 status persisted |  |
| 16 | TA-03-02-01 | 3.2 | Search by item name | PASS |  | p10 EN+AR name search |  |
| 17 | TA-03-02-02 | 3.2 | Search by item code | PASS |  | p10 code search |  |
| 18 | TA-03-02-03 | 3.2 | Search by Part Number | PASS |  | p10 PN search |  |
| 19 | TA-03-02-04 | 3.2 | Search by OEM Number | PASS |  | p10 OEM search (item filter + topbar use same filter) | Prior audit excluded it for AM-45 (xref codes); OEM search itself works. |
| 20 | TA-03-02-05 | 3.2 | Search by Serial Number | PARTIAL | P3 | p10: engine serial (linked engine) found; no per-unit serial store for spares | AMB-05 open. |
| 21 | TA-03-02-06 | 3.2 | Search by Barcode | FAIL | P2 | p10: duplicate barcode accepted; scan of 6220000000022 returns 2 items | isBarcodeTaken() exists but has no caller. |
| 22 | TA-03-02-07 | 3.2 | Search mechanism suitable for target data volume | NOT TESTED |  | not measured here (CR-SCALE-01; perf workstream) | Prior: storage cannot hold 100k catalog. |
| 23 | TA-04-01 | §4 intro | Independent marine engines module | PASS |  | p10/p15 engine create/update/link |  |
| 24 | TA-04-02a | §4 fields | Manufacturer | PASS |  | p10 validateMarineEngineForm |  |
| 25 | TA-04-02b | §4 fields | Model | PASS |  | p10 validateMarineEngineForm |  |
| 26 | TA-04-02c | §4 fields | Year of manufacture | PASS |  | p10 year 1900 and current+2 rejected |  |
| 27 | TA-04-02d | §4 fields | Horsepower | PASS |  | p10 hp 0 rejected |  |
| 28 | TA-04-02e | §4 fields | Serial Number | PASS |  | p10 dup serial refused create+edit (case-insensitive) |  |
| 29 | TA-04-02f | §4 fields | Country of origin | PASS |  | p10 country required |  |
| 30 | TA-04-02g | §4 fields | Basic engine data | PARTIAL | P3 | code review | "Basic engine data" undefined (AMB-07); notes/spec only. |
| 31 | TA-04-03 | §4 link | Compatible spare parts for an engine | FAIL | P2 | p10: verifying spare Y unlinks direct link X that has a pending evidence record | Silent loss of a compatibility link. |
| 32 | TA-04-04 | §4 link | Alternative parts (via engine) | PASS |  | p15 alternativePartsForEngine | Directed links only; reverse view is CD-08 (not assumed). |
| 33 | TA-04-05 | §4 link | Parts linked to a specific model | PASS |  | p15 modelPartsForEngine (6LY3 siblings, not 4JH) |  |
| 34 | TA-04-06 | §4 link | Sales history linked to engine when available | PASS |  | p15 relatedSalesForEngine (cancelled excluded) | Uses currently compatible spares (AMB-09). |
| 35 | TA-32-01 | §32 intro | Cross Reference capability for spare parts | PARTIAL | P2 | p10 xref checks; AM-45 | Typed refs, alternatives, directory search work; topbar product search ignores xref numbers. |
| 36 | TA-32-02a..e | §32 Cross Reference | Link a part to multiple OEM / Part / Manufacturer PN / Alternative PN / Compatible PN (5 b | PASS |  | p10: 5 typed kinds, duplicate + blank refused |  |
| 37 | TA-32-03a | §32 Alternatives | Original part | PASS |  | p10 alt link original stored |  |
| 38 | TA-32-03b | §32 Alternatives | Alternative part | PASS |  | p10 alt link stored; self/dup refused | Directed; reverse display is CD-08. |
| 39 | TA-32-03c | §32 Alternatives | Manufacturer | PASS |  | p10 typed ref manufacturer stored |  |
| 40 | TA-32-03d | §32 Alternatives | Part number | PASS |  | p10 alternative part number via linked part |  |
| 41 | TA-32-03e | §32 Alternatives | Compatibility degree when needed | PASS |  | p10 degree "high" stored |  |
| 42 | TA-32-03f | §32 Alternatives | User notes | PASS |  | p10 notes stored |  |
| 43 | TA-32-04 | §32 closing | When searching a part, user sees its alternatives/compatibles | PARTIAL | P2 | p10: directory + spare search find xref; topbar search 0 hits (AM-45) |  |
| 44 | TA-05-01 | §5 إدارة المخازن والمخزون (l.179) | Manage several warehouses independently | PASS |  | p20 per-warehouse balances; delete with stock refused | No per-warehouse access control (CR-AUTH-01). |
| 45 | TA-05-02 | §5 أمثلة للمخازن (l.181-186) | Example warehouses: main / new parts / used parts / complete engines | PASS |  | seed INITIAL_WAREHOUSES: WH-MAIN/NEW/USED/ENG |  |
| 46 | TA-05-03 | §5 عمليات المخزون (l.192) | Add stock | PASS |  | p20 opening/receive; qty 0 refused |  |
| 47 | TA-05-04 | §5 (l.193) | Goods receiving | PASS |  | p20 partial GR 6+4, over-receipt refused, reversal -> PO approved/0 |  |
| 48 | TA-05-05 | §5 (l.194) | Stock issue | PASS |  | p20 issue; over-issue refused |  |
| 49 | TA-05-06 | §5 (l.195) | Transfer stock between warehouses | PASS |  | p20 transfer W1->W2; same-warehouse refused |  |
| 50 | TA-05-07 | §5 (l.196) | Stock adjustment | PASS |  | p20 + rerun bl-b p01: adjustments stamped in/out, Σ=balance |  |
| 51 | TA-05-08 | §5 (l.197) | Periodic stocktaking | FAIL | P2 | p20: variance posted at count (-1, post-count transfer kept) PASS; counted line with no balance row skipped, session "applied", stock 0 | AM-32 fixed; skipped-line residual open. |
| 52 | TA-05-09 | §5 (l.198) | Surprise stocktaking | FAIL | P2 | same as TA-05-08 (same engine, surprise label) |  |
| 53 | TA-05-10 | §5 (l.199) | Track item movement | PASS |  | p20 Σ signed movements = balance (10/6/38); no unknown direction |  |
| 54 | TA-05-11 | §5 (l.200) | Current balance for each warehouse | PASS |  | p20 balances U@W1 10, E@W1 38 |  |
| 55 | TA-05-12 | §5 تقارير (l.206) | Quantity of each item | PASS |  | p20 consolidated U = 16 |  |
| 56 | TA-05-13 | §5 تقارير (l.207) | Current inventory value | BLOCKED |  | p20 valuation 27,400 -> 28,040 at FX 52; null with no FX (mechanics OK) | DEC-TA2-COST-01 open (cost basis). |
| 57 | TA-05-14 | §5 تقارير (l.208) | Shortage (low-stock) items | FAIL | P2 | rerun bl-b p11: dashboard 0, /low-stock 2 lines, hub 1 on same data | AM-37; per-warehouse vs company rule = CD-07. |
| 58 | TA-05-15 | §5 تقارير (l.209) | Slow-moving / stagnant items | PARTIAL | P3 | p20 slow-moving with now+40d | Threshold default 30 not client-set; zero-qty rows listed. |
| 59 | TA-05-16 | §5 تقارير (l.210) | Best-selling items | PASS |  | p25 best-selling net A=3,B=3, cancelled excluded |  |
| 60 | TA-05-17 | §5 تقارير (l.211) | Fast-moving items | FAIL | P2 | p25 + rerun bl-a p06: cancelled invoice issue 40 still counted | AM-59. |
| 61 | TA-05-18 | §5 تقارير (l.212) | Stock movement report | PASS |  | p20 movement report balanceAfter 38, no null rows; hub 0/27/11/16 |  |
| 62 | TA-05-19 | §5 تقارير (l.213) | Transfers between warehouses | PASS |  | p20 transfer report 2 complete pairs |  |
| 63 | TA-03-01-11 | §3.1 (l.130) | Minimum stock (item attribute) | FAIL | P2 | rerun bl-b p11 (three shortage counts) | Company-wide min vs per-warehouse rows (CD-07); views disagree. |
| 64 | AUD-INV-11-01 | §11 تقارير المخزون (l.421) | Current inventory value (reports section) | BLOCKED |  | as TA-05-13 | DEC-TA2-COST-01. |
| 65 | AUD-INV-11-02 | §11 (l.422) | Shortage items | FAIL | P2 | as TA-05-14 | AM-37. |
| 66 | AUD-INV-11-03 | §11 (l.423) | Stagnant items | PARTIAL | P3 | as TA-05-15 |  |
| 67 | AUD-INV-11-04 | §11 (l.424) | Fast-moving items | FAIL | P2 | as TA-05-17 | AM-59. |
| 68 | AUD-INV-11-05 | §11 (l.425) | Stock movement | PASS |  | as TA-05-18 |  |
| 69 | AUD-INV-11-06 | §11 (l.426) | Warehouse balances (أرصدة المخازن) | PASS |  | p20 + rerun bl-b p01 hub per-warehouse in/out/qty correct |  |
| 70 | TA-06-01-01 | 6.1 | PO number | PASS |  | p30 PO numbers distinct |  |
| 71 | TA-06-01-02 | 6.1 | Supplier | PARTIAL | P3 | p30 inactive refused on create; p31 submit + PI post on now-inactive supplier accepted | Own rule applied inconsistently. |
| 72 | TA-06-01-03 | 6.1 | Purchase date | PASS |  | p30/p20 orderDate stored |  |
| 73 | TA-06-01-04 | 6.1 | Currency | PASS |  | p30 FX snapshot 50 (USD PO 02-01) / 52 (EGP PO 02-20) |  |
| 74 | TA-06-01-05 | 6.1 | Items | PASS |  | p30 duplicate line refused |  |
| 75 | TA-06-01-06 | 6.1 | Quantities | PASS |  | p30 qty 0 refused; over-receipt refused |  |
| 76 | TA-06-01-07 | 6.1 | Purchase prices | PARTIAL | P1 | p30 price stored/GR snapshot 25; rerun bl-a p02: EGP PI at 999 against USD PO at 20 accepted | AM-42. |
| 77 | TA-06-01-08 | 6.1 | PO total | PASS |  | p30 total 117.5 / 6,000 |  |
| 78 | TA-06-01-09 | 6.1 | PO status | FAIL | P2 | p30: approved -> received with no GR accepted | AM-60. Partial/received auto-status and cancel guard pass (p20/p30). |
| 79 | TA-06-02-01 | 6.2 | Container number | PASS |  | p40 container stored |  |
| 80 | TA-06-02-02 | 6.2 | Shipping company | PASS |  | p40 shipping company stored |  |
| 81 | TA-06-02-03 | 6.2 | Loading port | PASS |  | p40 loading port stored |  |
| 82 | TA-06-02-04 | 6.2 | Arrival port | PASS |  | p40 arrival port stored |  |
| 83 | TA-06-02-05 | 6.2 | Ship date | PASS |  | p40 ship date stored |  |
| 84 | TA-06-02-06 | 6.2 | Expected arrival | PASS |  | p40 ETA stored; ETA<ship refused |  |
| 85 | TA-06-02-07 | 6.2 | Shipment status | FAIL | P2 | p40: created directly as closed; cleared with arrival 1y before ETA | AM-49 (workflow also DEC-TA2-CSM-WF). |
| 86 | AUD-IMP-01 (TA-06-03-01) | 6.3 | Goods value | FAIL | P1 | rerun bl-a p04: EGP-PO line 485 EGP + 10 USD charge -> landed 495 (expected 20) | AM-14: shipment lines have no currency. |
| 87 | AUD-IMP-02 (TA-06-03-01) | 6.3 | Freight | PASS |  | p40 freight by weight 100/250/50 |  |
| 88 | AUD-IMP-03 (TA-06-03-01) | 6.3 | Insurance | PASS |  | p40 insurance by value 25/50/25 |  |
| 89 | AUD-IMP-04 (TA-06-03-01) | 6.3 | Customs | PASS |  | p40 customs 26,000 EGP @52 = 500 USD |  |
| 90 | AUD-IMP-05 (TA-06-03-01) | 6.3 | Administrative expenses | PASS |  | rerun bl-a p04 AM-43 (admin 30+20) |  |
| 91 | AUD-IMP-06 (TA-06-03-01) | 6.3 | Other import-related expenses | PASS |  | code: kind "other" |  |
| 92 | TA-06-03-02 | 6.3 | Allocate costs to items to reach final item cost | FAIL | P1 | p40 + rerun bl-a p04 (AM-14 line currency; AM-33 past profit 90->80) | Basis itself DEC-TA2-COST-01. |
| 93 | TA-33-01 | 33 | Multiple allocation methods | PARTIAL | P1 | p40 per-charge weight/value/qty OK; per-charge manual -> value | AM-14. |
| 94 | TA-33-02 | 33 | By value | PARTIAL | P1 | p40 value 76.7857/274.2857/43.0357 OK; EGP line unit costs mixed raw (AM-14) |  |
| 95 | TA-33-03 | 33 | By quantity | PASS |  | p40 quantity split 142.857/71.429/285.714 |  |
| 96 | TA-33-04 | 33 | By weight when weight exists | PASS |  | p40 weight split; zero weight refused |  |
| 97 | TA-33-05 | 33 | Manual by authorized user | PARTIAL | P3 | p40 manual 70/10/10 OK; 99.995 vs 100 accepted (0.01 tolerance) | AM-60; "authorized user" is CR-AUTH-01. |
| 98 | TA-33-06 | 33 | Choose method per additional cost | FAIL | P1 | p40: per-charge manual 70/10/10 + qty 30 -> 40/40/40 (expected 80/20/20) | AM-14. |
| 99 | TA-33-07 | 33 | Show cost value before allocation | PASS |  | p40 total charges 1,000 before allocation; preview non-mutating |  |
| 100 | AUD-IMP-07 (TA-33-07) | 33 | Show cost to be loaded per item | PARTIAL | P1 | p40 per-item landed OK for USD lines; EGP lines wrong (AM-14) |  |
| 101 | AUD-IMP-08 (TA-33-08) | 33 | Review before approval | PARTIAL | P3 | p40: store approves without submit-for-review | UI gates on pending_review (code, not browser-verified). |
| 102 | AUD-IMP-09 (TA-33-08) | 33 | Approve allocation | PASS |  | p40 approve idempotent (same allocatedAt) | Approver authority = CR-AUTH-01. |
| 103 | AUD-IMP-10 (TA-33-08) | 33 | Update final item cost | FAIL | P1 | p40 lastLandedCostUsd 76.7857, costUsd stays 10; bl-a p04 past profit 90->80 | Basis = DEC-TA2-COST-01; profit restatement independent. |
| 104 | AUD-IMP-11 (TA-33-08) | 33 | Keep allocation record/history | PARTIAL | P3 | p40 snapshot/totals/history kept; shipment qty editable after allocation | AM-60. |
| 105 | AUD-SUP-01 (TA-07-02) | 7 بيانات المورد | Name | PASS |  | p30 validateSupplierForm |  |
| 106 | AUD-SUP-02 (TA-07-02) | same | Country | PASS |  | p30 validateSupplierForm |  |
| 107 | AUD-SUP-03 (TA-07-02) | same | Phone | PASS |  | p30 bad phone rejected |  |
| 108 | AUD-SUP-04 (TA-07-02) | same | Email | PASS |  | p30 bad email rejected |  |
| 109 | AUD-SUP-05 (TA-07-02) | same | WhatsApp | PARTIAL | P3 | p30 WhatsApp "abc" accepted | AM-61. |
| 110 | AUD-SUP-06 (TA-07-02) | same | Bank account | FAIL | P3 | p30 IBAN "NOT-AN-IBAN" accepted; bank currency hard-coded USD (suppliers-store fromForm) | AM-61. |
| 111 | AUD-SUP-07 (TA-07-02) | same | Other basic data | PASS |  | code uniqueness (suppliers-store duplicate-code) | paymentTerms not used for due dates (CD-04). |
| 112 | TA-07-03 | 7 سجل المورد | Purchase orders | PASS |  | p35 open POs 2 / USD 200 / EGP 2,000 |  |
| 113 | TA-07-04 | same | Purchases | FAIL | P3 | p30: voided PI listed as "received" purchase | supplier-live-ledger.ts:listLiveSupplierPurchases. |
| 114 | TA-07-05 | same | Payments | PASS |  | p30 payments listed (USD + EGP) |  |
| 115 | TA-07-06 | same | Current balance | FAIL | P1 | p30 AP 70/3,850 OK; rerun bl-a p02 AM-15 double payment accepted; master totals raw 4,950 | AM-15 (policy CD-03; double-pay is a defect either way). |
| 116 | TA-07-07 | same | Account statement | PASS |  | p30/p35 statement per currency 70/3,850 and 100/500 |  |
| 117 | TA-07-08 | same | Transaction log | FAIL | P3 | supplier-activity.ts uses listLiveSupplierPurchases (void shown as received) | Same root as TA-07-04. |
| 118 | AUD-SUP-08 (TA-10-04-01) | 10.4 | Payments | FAIL | P1 | rerun bl-a p02 AM-15: unlinked 1,000 vs 100 payable accepted; second payment of 100 accepted |  |
| 119 | AUD-SUP-09 (TA-10-04-01) | 10.4 | Amounts due | FAIL | P1 | p30: EGP PI own outstanding 4,850 vs AP 3,850 |  |
| 120 | TA-27-01 | §27 | Multi-currency USD/EGP item pricing | PARTIAL | P1 | p50 (NEW-BLA-01/02) | Multi-currency pricing works for USD-priced items; EGP-only items zeroed by FX paths. |
| 121 | TA-27-02 | §27 data | Purchase cost USD | PASS |  | p50 costUsd used (A 100 USD) |  |
| 122 | TA-27-03 | §27 data | Purchase cost local currency when needed | FAIL | P2 | code profitability-math.ts:resolveUnitCostEstimate reads costUsd only | NEW-B04 still open (EGP cost ignored by COGS); margin rule now uses costEgp (p50 Z 2,900). |
| 123 | TA-27-04 | §27 data | Sell price USD | PASS |  | p50 sellUsd kept 140 |  |
| 124 | TA-27-05 | §27 data | Target margin % | PASS |  | p50 item margin 40/60 used by margin rule |  |
| 125 | TA-27-06 | §27 data | Sell price EGP | FAIL | P1 | p50 NEW-BLA-02: FX sync sets EGP-only item sellEgp 3,000 -> 0 |  |
| 126 | TA-27-07 | §27 data | FX used in price calculation | PARTIAL | P3 | code items-store fromForm default 48.5; free-typed in form | Not bound to approved FX on manual edit. |
| 127 | TA-27-08 | §27 data | Last price update date | PASS |  | p50 priceUpdatedAt set on sync |  |
| 128 | TA-27-09 | §27 data | FX source/type | FAIL | P3 | p50: synced row exchangeRateSource = "manual" | AM-47. |
| 129 | TA-27-10 | §27 calc | EGP = USD × approved FX (automatic) | FAIL | P1 | p50 A 140x52 = 7,280 OK; item with sellUsd 0 -> sellEgp 0 (NEW-BLA-02) |  |
| 130 | TA-27-11 | §27 calc | Price from margin % per item/category settings | PARTIAL | P3 | p50 item margin source works (7,280/4,160/2,900) | No category-level margin setting. |
| 131 | TA-27-12 | §27 calc | Keep FX used at last pricing (trace reason/date) | PASS |  | p50 line FX 50->52 in history; item exchangeRate 52 |  |
| 132 | TA-28-02 | §28 | Show current approved USD rate | PASS |  | p50 current = 52; future 2099 rate not current |  |
| 133 | TA-28-03 | §28 | Update USD rate | FAIL | P3 | p50: effective date 2026-13-45 accepted | Rate 0 refused. |
| 134 | TA-28-04 | §28 | Record update date/time & user | PASS |  | p50 user + ISO datetime stamped | Real identity = CR-AUTH-01. |
| 135 | TA-28-05 | §28 | Keep previous FX history | PASS |  | p50 history [52,50]; used rate locked |  |
| 136 | TA-28-06 | §28 | Know rate used at each repricing | PASS |  | p50 history previousFx 50 / newFx 52 + reason |  |
| 137 | TA-28-07 | §28 | Approved FX is basis for auto pricing | PASS |  | p50 fx_linked and margin rules use approved 52 |  |
| 138 | TA-29-01 | §29 | Reprice on FX update | FAIL | P1 | p50 NEW-BLA-01: FX-confirmation apply writes EGP price 0 for EGP-only item |  |
| 139 | TA-29-02 | §29 | Recalculate EGP sell prices | FAIL | P1 | p50 A 7,280 / B 4,160 OK; Z 3,000 -> 0 |  |
| 140 | TA-29-03 | §29 | Keep USD sell when needed | PASS |  | p50 sellUsd 140 untouched |  |
| 141 | TA-29-04 | §29 | Keep item's defined margin | PASS |  | p50 marginSource=item keeps item margin |  |
| 142 | TA-29-05 | §29 | Select items to reprice | PASS |  | p50 itemIds [A] applied only |  |
| 143 | TA-29-06 | §29 | Preview before commit | PASS |  | p50 preview non-mutating |  |
| 144 | TA-29-07 | §29 | Commit only after confirmation by authorized user | OUT_OF_SCOPE |  | — | CR-AUTH-01 (authorized-user confirmation). |
| 145 | AUD-PRC-01 | §29 / §35 | Re-applying the same repricing must not duplicate effects or history | PARTIAL | P3 | p50: re-apply with same itemIds adds a history row (9->10); default UI selection avoids it; rerun bl-a p04 AM-60 re-apply w/o itemIds adds none |  |
| 146 | AUD-PRC-02 | §30 exclusions applied to §29 | Auto reprice honours "protected from auto update" | FAIL | P2 | p50: margin_on_cost reprices FX-protected item C | Only fx_linked honours excludeFromFxReprice. |
| 147 | TA-30-01 | §30 | Bulk price update tools | PARTIAL | P3 | p50 bulk jobs on price-list rows (scopes, exclusions, stale guard all pass) | Catalog item sellUsd/sellEgp (§27 item prices) cannot be bulk-updated; only price-list lines. |
| 148 | TA-30-02 | §30 | Raise prices by % | PASS |  | p50 +10%: 154/110/66 |  |
| 149 | AUD-PRC-03 | §30 | Lower prices by % | PASS |  | p50 -5% brand: 133/1,235 |  |
| 150 | AUD-PRC-04 | §30 | Specify required % | PASS |  | p50 0% and -100% refused |  |
| 151 | AUD-PRC-05 | §30 | Preview old vs new before approval | PASS |  | p50 stale preview refused, refresh then apply |  |
| 152 | AUD-PRC-06 | §30 | Approve change collectively | PASS |  | p50 apply once; second apply refused | Authorization = CR-AUTH-01. |
| 153 | TA-30-03 | §30 category | Update by category | PASS |  | p50 category filters -> A,B,Z |  |
| 154 | AUD-PRC-07 | §30 category | Update a selected set of items | PASS |  | p50 selected items; empty selection refused |  |
| 155 | AUD-PRC-08 | §30 category | Update by product type | PASS |  | p50 item_type marine_engine -> C only |  |
| 156 | TA-30-04 | §30 brand | Update by brand / manufacturer | PASS |  | p50 brand Yanmar (case-insensitive) |  |
| 157 | TA-30-05 | §30 exclusions | Manually excluded items | PASS |  | p50 manual exclusion reason "manual" |  |
| 158 | TA-30-06 | §30 exclusions | Items protected from automatic update | FAIL | P2 | p50 margin rule ignores protection flag | Single flag serves "protected" and "FX-unaffected". |
| 159 | TA-30-07 | §30 exclusions | Items unaffected by FX change | PASS |  | p50 fx_linked skip "excluded"; bulk "flagged" |  |
| 160 | TA-31-01 | §31 | Complete historical log of pricing changes | FAIL | P2 | p50: catalog price edit not in central log; item history capped at 50 (rerun bl-b p04 AM-47) | Two separate histories. |
| 161 | TA-31-02a | §31 | Old price | PARTIAL | P3 | p50 price-list history old 7,000; catalog history has no old price |  |
| 162 | TA-31-02b | §31 | New price | PASS |  | p50 new price in both histories |  |
| 163 | TA-31-02c | §31 | % change | PARTIAL | P3 | p50 no stored % field; derivable only for price-list rows |  |
| 164 | TA-31-02d | §31 | Old FX | PARTIAL | P3 | p50 price-list old FX 50 correct (AM-19 fixed); catalog history has no old FX |  |
| 165 | TA-31-02e | §31 | New FX | PASS |  | p50 new FX 52 |  |
| 166 | TA-31-03a | §31 | Date & time | PARTIAL | P3 | p50 catalog manual edit stamped date-only |  |
| 167 | TA-31-03b | §31 | User | PARTIAL | P3 | p50 catalog history has no user |  |
| 168 | TA-31-03c | §31 | Reason when recorded | PARTIAL | P3 | bulk reason kept; catalog manual edit fixed text, no reason input |  |
| 169 | TA-31-03d | §31 | Affected items | PASS |  | p50 itemId/itemCode on rows |  |
| 170 | TA-31-04a | §31 | Change type | PASS |  | p50 source/summary per row |  |
| 171 | TA-31-04b | §31 | Source manual / auto / bulk | PARTIAL | P3 | p50 auto/bulk sources OK; catalog FX sync labelled manual |  |
| 172 | AUD-PRC-09 | §31 | Exchange-rate history (§36 "Exchange Rate History") | PASS |  | p50 FX history + lock |  |
| 173 | AUD-RPT-01 | §11 sales | Invoice summary by status | PASS |  | rerun bl-a p03: sales-invoice summary netSalesUsd 200 / outstanding 200 (USD-eq) |  |

## 3. Defect status (re-tested in this run)

| ID | Status | Sev now | Evidence (expected → actual) |
|---|---|---|---|
| AM-05 dashboard inventory value | **FIXED_AND_VERIFIED** | closed | p20: 27,400 EGP at FX 50 and 28,040 at FX 52, hand-computed (16×20×FX + 38×300); no FX → null. Rerun bl-b p03: 1,856,920 = hub value |
| AM-08 signed ledger / balance replay | **FIXED_AND_VERIFIED** | closed | p20: Σ signed movements = balance (10/6/38); no movement without a direction; movement report balanceAfter 38 with no null rows; hub opening/in/out/closing 0/27/11/16 and 0/60/22/38. Rerun bl-b p01: opening 0, in/out 41/14 |
| NEW-B02 GR reversal read as an increase | **FIXED_AND_VERIFIED** | closed | Rerun bl-b p01: reversal signed −3 and shown as a decrease; p20: after reversing the E GR, the PO is back to approved with 0 received |
| AM-32 stocktake posts counted − live | **FIXED_AND_VERIFIED** (main) / **STILL_OPEN** (residual) | P2 | p20: snapshot 5, count 4, 2 more transferred in after the count → posts −1, final 6 ✔. Residual: an item counted 7 with no balance row is `skipped/unavailable-baseline`, the session still shows `applied`, and stock stays 0 (p20 AM-32b, rerun bl-b p02) |
| AM-09 quarantine (catalog/supplier loaders) | **FIXED_AND_VERIFIED** (items, spare parts, suppliers, item-suppliers, engines) | closed here | p70: 10/10, a corrupt payload is copied to quarantine. Fiscal and supplier-audit loaders are not in this domain |
| AM-25 catalog CSV import | **FIXED_AND_VERIFIED** | closed | Rerun bl-b p10: header reordering maps cost 12 / sell 99 correctly; an update keeps description, barcode and margin; status=ACTIVEX is rejected |
| AM-19 FX fallbacks / history | **FIXED_AND_VERIFIED** (store); future-dated UI path **FIXED_NOT_VERIFIED** | closed / P3 | p50: price-history old/new FX 50→52 (rerun bl-b p04: 48.5→52); dashboard value null without FX. A future 2099 rate does not become current; `use-rate-editor.tsx` opens the reprice dialog only for the current rate (code reading, no browser run) |
| AM-20 bulk repricing | **FIXED_AND_VERIFIED** | closed | p50: empty item scope refused (`incomplete-scope`); stale preview refused, then refresh + apply gives 110 from 100; item margin used (`marginSource=item`); blank margin refused (rerun bl-b p04). The legacy `previewBulkPriceUpdate([])` still means "all lines", but it has no UI caller |
| NEW-B01 zero-cost margin reprice | **FIXED_AND_VERIFIED** | closed | p50 and rerun bl-b p04b: skipped as `missing_cost` |
| AM-06 EGP margin from USD cost | FIXED_AND_VERIFIED (still) | closed | Rerun bl-b p04: 1,301,012.50 |
| NEW-A01 PI void not atomic | **FIXED_AND_VERIFIED** | closed | Rerun bl-a p02: refused void leaves the settlement posted; cash 830, outstanding 30 |
| BP-01 / AM-42 PO cancel guard | **FIXED_AND_VERIFIED** | closed | p30: a partly received PO is refused with `has-receipts`; rerun bl-a p02: PO behind a posted PI refused |
| AM-42 other controls | **STILL_OPEN** | P1 | Rerun bl-a p02: EGP PI at 999 against a USD PO at 20 accepted; duplicate supplier invoice `INV-1` accepted; shipment line for an item not on the PO, qty 500 against 10, accepted |
| AM-14 landed-cost currency / manual | **STILL_OPEN** | P1 | Rerun bl-a p04: EGP-PO line → landed 495 (expected 20); lines carry no currency. p40: per-charge manual 70/10/10 + quantity 30 → 40/40/40 (expected 80/20/20) |
| AM-33 landed-cost basis | BLOCKED (basis, DEC-TA2-COST-01) + **STILL_OPEN** (restatement) | P1 | p40: costUsd stays 10 while landed is 76.7857. Rerun bl-a p04: profit on an earlier sale goes from 90 to 80 after a later allocation |
| AM-15 supplier overpayment | **STILL_OPEN** (policy CD-03) | P1 | Rerun bl-a p02: unlinked 1,000 against a 100 payable accepted; the invoice still shows 100 open; a second linked 100 is accepted. p30: EGP PI outstanding 4,850 against AP 3,850 |
| AM-04 supplier master totals | **STILL_OPEN** (latent) | P3 | p30 / rerun bl-a p02 and p03: `supplier.totalPurchases` = 4,950 (100 USD + 4,850 EGP added together); `exportSuppliersCsv` totalPurchasesUSD = 4,950. Screens use the hub, which splits or converts correctly |
| AM-35 cached supplier totals after rollback | **STILL_OPEN** | P3 | Rerun bl-a p02: after the retry, master purchases 0 and balance −100; derived AP correct |
| AM-37 shortage rule | **STILL_OPEN** (rule = CD-07) | P2 | Rerun bl-b p11: dashboard 0, /low-stock 2 lines, hub 1 on the same data |
| AM-44 catalog ↔ spare rules | **STILL_OPEN** | P2 | p10 and rerun bl-b p14: duplicate spare PN via Items; cleared OEM not propagated; wizard converts a marine_engine into spare_part |
| AM-45 cross-reference search | **STILL_OPEN** (bidirectional = CD-08) | P2 | p10 and rerun bl-b p15: topbar search finds 0 hits for `XR-mpn-2`, `VP-D4-IMP`, `FLT-CAT` |
| AM-47 item price history | **STILL_OPEN** | P2 | p50: catalog edit missing from the central log; 60 syncs keep 50 rows; FX sync stamped `manual`; no user |
| AM-49 shipment status / dates | **STILL_OPEN** | P2 | p40: created directly as `closed`; `cleared` with arrival a year before the ETA (DEC-TA2-CSM-WF governs the workflow, not date validity) |
| AM-59 operationId / fast-moving | **STILL_OPEN** | P2 (fast-moving) / P3 | p20: a reused operationId returns another item's movement; p25: fast-moving counts 40 from a cancelled invoice |
| AM-60 store gaps | **PARTLY FIXED** | P2/P3 | Fixed: re-applying a rule without itemIds adds no history row (rerun bl-a p04). Open: PO approved→received with no GR (p30); shipment editable after allocation (p40); 0.01 tolerance accepts 99.995 (p40); store approves without review (p40); re-apply with the same itemIds adds a history row (p50) |
| AM-61 supplier bank / validation | **STILL_OPEN** | P3 | p30: WhatsApp `abc` and IBAN `NOT-AN-IBAN` accepted; bank currency hard-coded USD |
| AM-43 admin charge kind | FIXED_AND_VERIFIED (still) | closed | Rerun bl-a p04: 30 + 20 + 50 = 100 |
| NEW-B04 EGP catalog cost ignored by COGS | **STILL_OPEN** | P2 | `profitability-math.ts:resolveUnitCostEstimate` reads `costUsd` only and treats `costUsd = 0` as a known zero cost. Code reading; profit-report probes belong to the other workstream |
| Supplier active-status re-check | **STILL_OPEN** | P3 | p31: submitting a PO and posting a PI for a supplier made inactive after PO creation are accepted, although the store refuses PO/PI creation for inactive suppliers |
| D-ITM-07 spare edit stale USD sell | **STILL_OPEN** | P2 | p10: sellEgp 1,552 → 3,104 while sellUsd stays 32 (expected 64 at 48.5) |
| Engine evidence verify unlinks a direct link | **STILL_OPEN** | P2 | p10: verifying Y removes direct link X because X has a pending evidence record |
| Duplicate barcode | **STILL_OPEN** | P2 | p10: a second item with barcode 6220000000022 is accepted; `isBarcodeTaken` has no caller |

## 4. New defects (this run)

| ID | Sev | Defect | Reproduction (expected → actual) | Code |
|---|---|---|---|---|
| NEW-BLA-01 | **P1** | An fx_linked EGP rule reprices items with no USD sell (EGP-only items) to **0 EGP**. The line has status `change` (−100 %), so it is selected by default on the rule page and written by the FX-confirmation dialog, which applies all `change` lines | p50: Z sellUsd 0, EGP list price 3,000 → proposed 0; `applyAutoReprice(rule)` writes 0 (expected skip `no_usd_sell`) | `automatic-repricing-store.ts:evaluateLine` (fx_linked branch, no `sellUsd > 0` guard); `reprice-confirm-dialog.tsx:66` |
| NEW-BLA-02 | **P1** | The catalog FX sync sets `sellEgp = sellUsd × FX` for every active item, including items with sellUsd 0, which wipes their EGP price. The FX-confirmation dialog calls it for **all** items | p50: Z sellEgp 3,000 → 0 after `syncCatalogSellEgpFromApprovedFx({egpPerUsd:52})` | `items-store.ts:syncCatalogSellEgpFromApprovedFx`; `reprice-confirm-dialog.tsx:68` |
| NEW-BLA-03 | P3 | The exchange-rate effective date accepts impossible calendar dates (regex check only) | p50: `2026-13-45` accepted (expected `invalid-date`) | `exchange-rates-store.ts:assertDate` |
| NEW-BLA-04 | P3 | Voided purchase invoices are shown as "received" purchases in the supplier purchases list and the supplier activity feed; drafts appear as pending | p30: voided PI status `received` | `suppliers/supplier-live-ledger.ts:listLiveSupplierPurchases`; `suppliers/supplier-activity.ts:180` |

**Business impact of NEW-BLA-01/02:**
- A routine FX update confirmation silently sets the EGP selling price of every EGP-priced item (oils, local supplies) to 0, both on the EGP price list and on the catalog card.
- The next invoice built from those prices would sell at zero.
- Price history records the change, so it can be traced, but nothing blocks it.

## 5. Annex 02 (reported separately; CR-ANNEX-02 unsigned, not in the denominator)

| Area | Check | Result | DEC | Evidence |
|---|---|---|---|---|
| Approvals: selling-price change | A manual +50 % price-list change is held as pending; the price stays 100 | PASS (behaviour) | DEC-TA2-APW-OPS | p60 |
| Approvals: segregation of duties | The requester approves their own price-change request | FAIL → **BLOCKED** (approver rules not decided) | DEC-TA2-APW-OPS / CR-AUTH-01 | p60; rerun bl-b p16 |
| Approvals: bulk / auto bypass | A bulk +50 % job writes 150 with no approval request; auto reprice also bypasses the gate (it skips only lines already pending) | FAIL → **BLOCKED** (which operations are gated is undecided) | DEC-TA2-APW-OPS | p60; code `bulk-price-updates-store.ts:applyBulkPriceUpdate` |
| Approvals: purchase invoice threshold | The store posts an unapproved invoice (prior BP-03) | NOT RE-TESTED here (journey workstream) | DEC-TA2-APW-OPS | — |
| Cost visibility (CVP) | Persona `sales` (item_cost=false): the items CSV still exports costUsd/costEgp/targetMarginPct; the stocktake CSV exports `estimatedVarianceUsd`; `omitCostColumnsForExport` has no callers; any persona can call `setRoleCostVisibility` | STILL_OPEN (AM-23) → **BLOCKED** for authority | DEC-TA2-CVP-AUTH / CVP-CASH; server enforcement CR-AUTH-01 | rerun bl-b p09; grep |
| Containers (CSM) | Shipment created directly as `closed`; `cleared` with arrival before the ETA; delayed list works; illegal jump in_transit→draft refused | FAIL on date and initial-status validity; workflow **BLOCKED** | DEC-TA2-CSM-WF/MAP/MULTI/VOL/TRACE | p40 |
| Item documents (IDA) | `evil.svg`, `payload.exe` (empty MIME) and `x.html` (image/x-anything) accepted | STILL_OPEN (AM-48) → **BLOCKED** for categories/limits | DEC-TA2-IDA-CAT / LIMIT / PERSIST | rerun bl-b p13 |
| Alerts (low stock) | A dismissed alert stays hidden on a new stock-out episode | STILL_OPEN (AM-48) | DEC-TA2-SAN-THR | rerun bl-b p13 |

## 6. Probes (all in `probes/`, each with its `.out` file)

| Probe | Scope | Result |
|---|---|---|
| `p10_catalog.ts` | items, search, spares, engines, cross reference | 30/38 |
| `p15_engine_links.ts` | engine ↔ spare views (alternatives, model, sales) | 4/4 |
| `p20_inventory.ts` | mixed USD/EGP; partial GR; GR reversal; transfer; issue; adjustment; surprise stocktake with a post-count transfer; valuation at FX 50, FX 52 and no FX; movement, transfer, fast and slow reports; guards | 26/28 |
| `p25_best_fast.ts` | best-selling net of returns; fast-moving with a cancelled invoice | 1/2 |
| `p30_purchasing.ts` | PO fields, FX snapshot, status, partial GR, cancel guard, PO→PI, mixed-currency AP and statement, supplier fields | 21/27 |
| `p31_supplier_inactive.ts` | inactive-supplier re-check | 1/3 |
| `p35_supplier_hub.ts` | open POs per currency; per-currency statement | 2/2 |
| `p40_import.ts` | shipment fields and status; weight + value + quantity mix with an EGP customs charge; manual; approval; history | 16/23 |
| `p50_pricing.ts` | FX screen, fx_linked and item-margin repricing, bulk scopes and exclusions, history fields, catalog history | 28/39 |
| `p60_annex02.ts` | price-change approvals, self-approval, bulk bypass | 2/4 |
| `p70_am09_catalog_quarantine.ts` | AM-09 loaders | 10/10 |
| `rerun-prior-bl-a/` | prior p02 (36/45), p03 (21/27), p04 (9/19), p06 (1/3), harness path adapted only | — |
| `rerun-prior-bl-b/` | prior p01, p02, p03, p04 (patched to continue past now-refused calls), p04b, p09, p10, p11, p13, p14, p15, p16, p17 | — |
| `unit-tests-summary.txt` | full unit suite in the clone | 962/962 |

Limits:
- Store-level only, with no browser run. UI-only guards (import-cost approve button, rate-editor flow) were checked by code reading and are labelled as such.
- Nothing here verifies backend auth, server authorization or database integrity.
