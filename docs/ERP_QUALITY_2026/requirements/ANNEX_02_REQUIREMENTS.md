# Technical Annex 02 — Business Requirements Map 

> **Draft working file** for the ERP quality pass. Source: `docs/TECHNICAL_ANNEX_02.md` (read in full, 1,269 lines), the `TA2-*` rows in `docs/REQUIREMENTS_TRACEABILITY.md` §8, and `docs/TECHNICAL_ANNEX_COMPLIANCE_MATRIX.md`. Decision status comes from `docs/ANNEX_02_DECISION_REGISTER.md`. A secondary per-ID status comes from `docs/FINAL_ANNEX_01_02_COMPLETION_MATRIX.md`, which traceability §8.2 names as authoritative per ID.
> **No status has been upgraded.** Statuses are copied from the docs. Nothing in this file is `VERIFIED`. No source document marks any `TA2-*` ID as VERIFIED.
> Generated 2026-12-12. The annex was not modified.

## 0. Adoption / status statement (quoted from the annex)

- Header, Status: "**Scope-definition reference for the next implementation phase** — pending written commercial / client approval before it binds delivery schedule or fee."
- §0, Commercial adoption: "**Pending** — do not treat as schedule/fee-binding until written approval (`CR-ANNEX-02`)"
- §0.1: "Implementing Annex 02 modules without written approval is a **Change Request** against the Annex 01 commercial envelope"
- §20: "Client written approval / CR-ANNEX-02 | **Pending** — not marked approved"
- §21.5: "Incomplete client decisions in §16 block “exact” acceptance for the affected metrics."
- Traceability §8 adds: FE implementation was authorized by the project owner on 2026-12-07, but "**commercial** binding of `CR-ANNEX-02` still PENDING" and "implementation ≠ commercial approval".
- Decision register: "All `DEC-TA2-*` rows remain **OPEN**".

## 1. Open decisions (`DEC-TA2-*`) — all OPEN per `ANNEX_02_DECISION_REGISTER.md`

The blocking level comes from annex §16. "Blocks" lists the requirement IDs in this map that cite the decision, either in the annex text or in the annex rule for that section. For example, §2.6 applies `DEC-TA2-COST-01` to every profitability calculation. The interim FE default comes from the decision register.

| Decision | Question | Annex blocking level | Blocks (IDs in this map) | Register interim default |
|---|---|---|---|---|
| `DEC-TA2-COST-01` | Inventory valuation / cost basis: last landed vs WAC vs FIFO vs specific ID? | Yes for exact profit | TA2-PFI-01-01, TA2-PFI-01-03, TA2-PFI-01-05, TA2-PFI-02-01, TA2-PFI-03-01, TA2-PFI-AC-05, TA2-FYC-01-01, TA2-FYC-01-08, TA2-PIC-04-04, TA2-CSM-05-01, TA2-PFD-01-01…03, TA2-PFD-02-01…04, TA2-PFD-03-06, TA2-PFD-AC-05 | Interim estimate (last landed → catalog); label Estimate |
| `DEC-TA2-PFI-RET` | How do returns affect COGS and revenue? | Medium | TA2-PFI-01-05, TA2-PFI-02-05 | Reverse sellable COGS |
| `DEC-TA2-PFI-DISC` | How are discounts treated in margin math? | Medium | TA2-PFI-01-05, TA2-PFI-02-05 | Net line revenue |
| `DEC-TA2-PFI-SUP` | Supplier attribution method A (lot) / B (document link) / C (proportional)? | Yes | TA2-PFI-03-01…03, TA2-PFI-AC-03, TA2-PFD-02-02, TA2-PFD-AC-02 | Estimate + honesty label only |
| `DEC-TA2-PFI-DIM` | Add project / other dimensions to profitability filters? | Low | TA2-PFI-02-03 | No project dimension |
| `DEC-TA2-FY-CLOSE` | Fiscal-year closing / posting policy (soft warn / hard block / adjustment-only)? | Yes | TA2-FY-09…10, TA2-FYC-03 | Soft UI + snapshot |
| `DEC-TA2-FY-PERIOD` | Allow period override, or document date only? | Medium | TA2-FY-04, TA2-FY-10 | Document-date association |
| `DEC-TA2-FY-REOPEN` | Reopen / correction policy for closed years? | Medium | TA2-FYC-03 | Reopen blocked by default |
| `DEC-TA2-GL-01` | Is a full double-entry GL in scope? | Yes if statutory GL claimed | TA2-FYC-01-06, TA2-FYC-01-08, TA2-FYC-AC-05 | Operational snapshot only |
| `DEC-TA2-PIC-OWN` | Ownership rule: auto-recalc from capital / manual schedule / hybrid with approval? | Yes | TA2-PIC-03-01…05, TA2-PIC-04-01…03, TA2-PIC-04-05…08, TA2-PIC-07-03, TA2-PIC-AC-01, TA2-PIC-AC-04 | Register: manual schedule — CONFLICT: traceability says default `capital_pro_rata` (option a) |
| `DEC-TA2-PIC-WD` | Partner withdrawal classification (draw / advance / capital reduction / distribution)? | Yes | TA2-CFM-02-05, TA2-FYC-01-07, TA2-PIC-05-01…05, TA2-PIC-06, TA2-PIC-07-06, TA2-PIC-AC-05 | Classification required; never auto-OpEx |
| `DEC-TA2-CSM-WF` | Container status workflow: fixed or configurable? | Medium | TA2-CSM-02-01, TA2-CSM-02-03…04, TA2-CSM-06-01, TA2-CSM-AC-02 | Interim map over Annex 01 statuses |
| `DEC-TA2-CSM-MAP` | Map or extend current shipment statuses to the 9-step set? | Medium | TA2-CSM-02-01 | Compatibility mapping in code |
| `DEC-TA2-CSM-MULTI` | Allow multi-supplier containers? | Medium | TA2-CSM-01-03, TA2-CSM-03-05 | Single supplierId |
| `DEC-TA2-CSM-VOL` | Allow volume as a landed-cost allocation method? | Low | TA2-CSM-04-03 | Annex 01 methods only |
| `DEC-TA2-CSM-TRACE` | Container→sales traceability (lot layers or none)? | Yes | TA2-CSM-05-01…02, TA2-CSM-06-06, TA2-CSM-AC-05, TA2-PFD-02-04, TA2-PFD-AC-02 | Profit unavailable unless honest link |
| `DEC-TA2-APW-OPS` | Approval operation catalog, thresholds and authority mapping? | Medium | TA2-PIC-05-02, TA2-APW-01-01…07, TA2-APW-AC-01, TA2-CVP-02-06 | Illustrative seed rules; FE-local |
| `DEC-TA2-IDA-CAT` | Extra attachment categories beyond the four mandated? | Low | TA2-IDA-01-05, TA2-IDA-AC-04 | Four mandated categories only |
| `DEC-TA2-IDA-LIMIT` | Allowed file types / sizes / retention? | Medium | TA2-IDA-02-04 | Existing FE limits |
| `DEC-TA2-IDA-PERSIST` | Attachment persistence: browser vs object store? | Medium | TA2-PIC-01-09, TA2-CSM-01-14, TA2-IDA-02-05, TA2-IDA-02-08, TA2-IDA-AC-03 | Browser-local + honesty |
| `DEC-TA2-SAN-THR` | Alert threshold defaults (days overdue, days before due)? | Medium | TA2-SAN-01-02…04, TA2-SAN-02-05, TA2-SAN-AC-05 | Interim defaults in code |
| `DEC-TA2-XIE-FMT` | Import/export file format: CSV, xlsx, or both? | Medium | TA2-XIE-01-01, TA2-XIE-AC-01 | CSV first |
| `DEC-TA2-XIE-DUP` | Import duplicate handling: skip / update / reject? | Yes for import UAT | TA2-XIE-02-06, TA2-XIE-AC-04 | Explicit user choice at commit |
| `DEC-TA2-XIE-ENT` | Import entities beyond the catalog? | Low | TA2-XIE-03-03 | Items (+ spare parts) minimum |
| `DEC-TA2-SPH-MAN` | Allow manual supplier price observations? | Low | TA2-SPH-01-06, TA2-SPH-02-03 | Docs-derived only |
| `DEC-TA2-CVP-AUTH` | Who may grant financial-view permissions? | Yes for production AuthZ | TA2-CVP-02-06, TA2-CVP-AC-05 | FE masking only |
| `DEC-TA2-CVP-CASH` | Is cash/bank detail a restricted class? | Low | TA2-CVP-01-05 | Optional class in prefs |
| `DEC-TA2-PFI-DIST` | Rules for approving distributable profit? | Yes for distributions | TA2-PIC-04-01…08, TA2-PIC-07-04, TA2-PIC-AC-02 | Explicit distributable amount only |

Total: **28** open decisions.

## 2. Summary

- **Requirement IDs mapped:** 309. This matches the annex §18 master index. Field enumerations and acceptance (`-AC-`) statements each get their own ID row.
- Functional / field IDs: 243 · acceptance IDs: 66.
- **IDs blocked (fully or for exact acceptance) by ≥1 open DEC-TA2-\*:** 100 of 309.
- **IDs with an explicit BACKEND_DEPENDENCY slice:** 18. These are: TA2-PFI-03-03, TA2-FY-09, TA2-FYC-01-11, TA2-FYC-02-06, TA2-CSM-01-14, TA2-CSM-05-01, TA2-APW-04, TA2-IDA-02-08, TA2-SAN-02-06…08, TA2-XIE-02-03, TA2-XIE-02-09, TA2-SPH-02-07…08, TA2-CVP-02-01, TA2-CVP-02-07, TA2-PFD-03-08.
- **Status source conflict (recorded, not resolved):** Traceability §8.2 per-ID rows are the primary status in this map and are mostly conservative. Several are seed rows that §8.2's own banner calls "stale". Traceability §8.1 rolls every capability up to `IMPLEMENTED_FE`. `FINAL_ANNEX_01_02_COMPLETION_MATRIX.md` gives 241 PASS / 52 PARTIAL / 9 BLOCKED over 302 rows, and has no rows for FY-10, FYC-03, PIC-06 or APW-02…05. Examples: FY-01…08 and CVP-01/02 are `NOT_IMPLEMENTED` in §8.2 but PASS in the FINAL matrix. Both statuses are shown. Neither counts as VERIFIED.

### 2.1 Count per module × traceability §8.2 status (primary)

| Module | §8.1 capability status | IDs | NOT_IMPLEMENTED | PARTIALLY_IMPLEMENTED | IMPLEMENTED_FE | IMPLEMENTED_FE label / BLOCKED server | BLOCKED (design) | Blocked by DEC |
|---|---|---|---|---|---|---|---|---|
| 01 Profitability & Financial Intelligence (`TA2-PFI-*`) | IMPLEMENTED_FE (estimate) | 19 | 9 | 6 | 2 | 0 | 2 | 11 |
| 02 Cash Flow Management (`TA2-CFM-*`) | IMPLEMENTED_FE | 24 | 0 | 0 | 24 | 0 | 0 | 1 |
| 03 Fiscal Year Management (`TA2-FY-*`) | IMPLEMENTED_FE | 14 | 14 | 0 | 0 | 0 | 0 | 3 |
| 04 Fiscal Year Closing & Opening Balances (`TA2-FYC-*`) | IMPLEMENTED_FE (ops snapshot) | 23 | 23 | 0 | 0 | 0 | 0 | 6 |
| 05 Partners & Investors Capital (`TA2-PIC-*`) | IMPLEMENTED_FE | 53 | 0 | 53 | 0 | 0 | 0 | 27 |
| 06 Container & Shipment Management (`TA2-CSM-*`) | IMPLEMENTED_FE (ops) | 46 | 10 | 34 | 0 | 0 | 2 | 13 |
| 07 Approval Workflow (`TA2-APW-*`) | IMPLEMENTED_FE (local) | 16 | 0 | 12 | 3 | 1 | 0 | 8 |
| 08 Item Documents & Attachments (`TA2-IDA-*`) | IMPLEMENTED_FE (browser) | 18 | 10 | 8 | 0 | 0 | 0 | 6 |
| 09 Smart Alerts & Notifications (`TA2-SAN-*`) | IMPLEMENTED_FE (in-app) | 17 | 2 | 6 | 9 | 0 | 0 | 5 |
| 10 Excel Import & Export (`TA2-XIE-*`) | IMPLEMENTED_FE (CSV) | 21 | 13 | 8 | 0 | 0 | 0 | 5 |
| 11 Supplier Price History (`TA2-SPH-*`) | IMPLEMENTED_FE | 21 | 2 | 6 | 13 | 0 | 0 | 2 |
| 12 Cost Visibility & Financial Permissions (`TA2-CVP-*`) | IMPLEMENTED_FE (mask) | 17 | 17 | 0 | 0 | 0 | 0 | 3 |
| 13 Profitability Dashboard (`TA2-PFD-*`) | IMPLEMENTED_FE | 20 | 20 | 0 | 0 | 0 | 0 | 10 |
| **Total** | | **309** | **120** | **133** | **51** | **1** | **4** | **100** |

### 2.2 Count per secondary status (`FINAL_ANNEX_01_02_COMPLETION_MATRIX.md`)

| Final status | IDs |
|---|---|
| BLOCKED | 9 |
| PARTIAL | 52 |
| PASS | 241 |
| no row | 7 |

### 2.3 Cross-module dependency chain (annex §15, condensed)

FY (03) → FY close/open (04) → opening cash (02) / capital (05) / inventory · Sales + costs → Profitability (01) → Dashboard (13) · Receipts/payments → Cash flow (02) · Import shipments/costs + trace → Containers (06) → Profitability (01/06/13) · Partners (05) → CF classes (02) + equity snapshot (04) + CVP (12) · Approvals (07) → pricing, PI thresholds, distributions, FY close, withdrawals, permission grants · Attachments (08) → items (+ partners/containers) · Alerts (09) → stock mins, AR aging, dues, container ETA · Excel (10) → catalog load + CVP masking · Supplier prices (11) → purchasing docs + CVP · CVP (12) → all financial surfaces · CR-AUTH-01 → real approvals / visibility / closed-year control · CR-SCALE-01 → durability + 5k import · CR-MSG-01 → external alert push only.

### 2.4 Ambiguities recorded

- `AMBIGUOUS:` "Other attributable costs (only if supported and approved)" (PFI-02-01): the annex names no approval mechanism.
- `AMBIGUOUS:` "Other applicable assets/liabilities (when modeled)" (FYC-01-06): nothing defines when they count as modeled. No CoA exists (DEC-TA2-GL-01).
- `AMBIGUOUS:` "unless an explicitly documented alternative arrangement exists" (PIC-03-02): the annex does not say where that document lives or who approves it.
- `AMBIGUOUS:` "Approval status if applicable (Module 07)" (PIC-05-02): it is not stated which withdrawals need approval (DEC-TA2-APW-OPS).
- `AMBIGUOUS:` "Annual partner performance statement" (PIC-07-08): content is not defined.
- `AMBIGUOUS:` "Workflow configurability or documented fixed process per client ops" (CSM-02-04): either option satisfies it (DEC-TA2-CSM-WF).
- `AMBIGUOUS:` "preview (where safe)" (IDA-02-02): safe file types are not listed (DEC-TA2-IDA-LIMIT).
- `AMBIGUOUS:` "approximately 5,000 items" (XIE-02-03): no time or performance target.
- `AMBIGUOUS:` "Excel and/or CSV" (XIE-01-01): the format is open (DEC-TA2-XIE-FMT).
- `AMBIGUOUS:` FYC routes. No dedicated close/opening page was found under `src/app/(erp)`. The map assumes this lives on `/fiscal-years/[id]`.
- `AMBIGUOUS:` supplier profitability route (PFI-03). No `/reports/profit/suppliers/[id]` exists. A supplier table is referenced in `profit-reports-hub`.
- Conflict: the DEC-TA2-PIC-OWN interim default is "manual schedule" in the decision register but `capital_pro_rata` in traceability §8.2 (PIC-03).

## 3. Requirement map

Column legend: **Phrase** = short original wording (≤12 words). **Status (trace)** = quoted from `REQUIREMENTS_TRACEABILITY.md` §8.2. **Final** = `FINAL_ANNEX_01_02_COMPLETION_MATRIX.md`. Module-wide context (objective, screens, upstream, downstream, transitions, outputs, permissions) is given once per module. Per-row cells only add detail.

### 01 Profitability & Financial Intelligence — `TA2-PFI-*` (annex §2)

- **Business objective:** Show real profitability and its source; never confuse revenue, cash, markup, margin
- **Screens (found under `src/app/(erp)`):** `/reports/profit`, `/reports/profit/items/[id]`, `/reports/profit/customers/[id]`, `/reports/profit/categories/[id]`, `/reports/profit/brands/[id]`, `/reports/profit/periods/[key]`; tabs on `/spare-parts/[id]`, `/customers/[id]`, `/sales-invoices/[id]`
- **Upstream:** Posted SI/SR, cost basis (catalog / last landed), FX rates, import cost allocation (CSM-04)
- **Downstream:** PFD dashboard, PIC-04 company-profit estimate, FYC-01-08
- **Status transitions:** None (report); only posted documents count
- **Reports / outputs:** Per-item / per-customer profitability tables + export
- **Permissions / approval:** View gated by CVP `profitability` / `item_cost` (FE mask only; server → CR-AUTH-01)
- **Capability status (trace §8.1):** IMPLEMENTED_FE (estimate)

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-PFI-01-01` | Gross profit amount per item for date range | ↑ module | ↑ | Pick range; view item profit | P = S − C over posted SI − SR in range | ↑ | ↑ | ↑ | ↑ | ↑ | C=100,S=140 → P=40 | `DEC-TA2-COST-01` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PFI-01-02` | Gross margin % and markup % per item | ↑ module | ↑ | Read both metrics | Margin = P÷S×100; Markup = P÷C×100; never label markup as margin | ↑ | ↑ | ↑ | ↑ | ↑ | 28.57% margin and 40% markup, distinct labels | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PFI-01-03` | Use the approved cost basis | ↑ module | ↑ | — | State cost field used; label Estimate until valuation approved; block net profit if costs missing | ↑ | ↑ | ↑ | ↑ | ↑ | Cost field named; estimate label shown | `DEC-TA2-COST-01` | BLOCKED (design) | PARTIAL |
| `TA2-PFI-01-04` | Filter by item, category/brand, warehouse, date range | ↑ module | ↑ | Filter report | Warehouse filter only if stock dimension used | ↑ | ↑ | ↑ | ↑ | ↑ | Filters narrow totals consistently | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFI-01-05` | Show qty sold, returns, net revenue, COGS, profit, % | ↑ module | ↑ | Read columns | Net qty = sold − returned; net revenue net of discounts (interim) | ↑ | ↑ | ↑ | ↑ | ↑ | Columns reconcile to posted docs | `DEC-TA2-COST-01`, `DEC-TA2-PFI-RET`, `DEC-TA2-PFI-DISC` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PFI-01-06` | Drill-down to contributing sales/return documents | ↑ module | ↑ | Click row → SI/SR record | Navigate by stable record ID | ↑ | ↑ | ↑ | ↑ | ↑ | Row opens contributing SI/SR | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PFI-02-01` | Customer profitability report with listed fields | ↑ module | ↑ | Open customer profitability | Sales, returns, discounts, COGS, other costs (if approved), gross, net (only if complete), margin, AR, range | ↑ | ↑ | ↑ | ↑ | ↑ | 500,000 sales / 120,000 profit pattern reproducible | `DEC-TA2-COST-01` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PFI-02-02` | Do not treat customer revenue as profit | ↑ module | ↑ | — | Revenue and profit on separate lines | ↑ | ↑ | ↑ | ↑ | ↑ | UI distinguishes revenue vs profit | — | IMPLEMENTED_FE | PASS |
| `TA2-PFI-02-03` | Filter by customer, item, other dimensions | ↑ module | ↑ | Filter | Project dimension not in Annex 01 | ↑ | ↑ | ↑ | ↑ | ↑ | Filters work; no invented project dim | `DEC-TA2-PFI-DIM` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-PFI-02-04` | Display AR outstanding separately from profit | ↑ module | ↑ | Read AR panel | AR from projection; never summed into profit | ↑ | ↑ | ↑ | ↑ | ↑ | AR shown apart from profit | — | IMPLEMENTED_FE | PASS |
| `TA2-PFI-02-05` | Define treatment of returns, discounts, customer expenses | ↑ module | ↑ | — | Default: returns reduce revenue + reverse COGS; discounts reduce net sales; customer expenses excluded → net N/A | ↑ | ↑ | ↑ | ↑ | ↑ | Rule documented and applied | `DEC-TA2-PFI-RET`, `DEC-TA2-PFI-DISC` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PFI-03-01` | Supplier-associated profitability via explicit inventory→sales trace | ↑ module | `/reports/profit` (supplier table in `profit-reports-hub`) — AMBIGUOUS: no dedicated supplier profit route found | View supplier profitability | Method A lot / B document link / C proportional — labeled | ↑ | ↑ | ↑ | ↑ | ↑ | Never 'exact' under method C; price comparison alone insufficient | `DEC-TA2-PFI-SUP`, `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-PFI-03-02` | Document behavior for mixed stock from multiple suppliers | ↑ module | ↑ | — | Mixed-stock rule per chosen method | ↑ | ↑ | ↑ | ↑ | ↑ | Behavior documented | `DEC-TA2-PFI-SUP` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-PFI-03-03` | No fabricated exact supplier profitability | ↑ module | ↑ | — | Expose limitation when lot trace missing (lot model = data-model CR, BACKEND_DEPENDENCY) | ↑ | ↑ | ↑ | ↑ | ↑ | Limitation shown | `DEC-TA2-PFI-SUP` | BLOCKED (design) | PARTIAL |
| `TA2-PFI-AC-01` | Margin and markup both available, correctly labeled | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Margin and markup both available, correctly labeled | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFI-AC-02` | Customer & item profitability: date range + drill-down | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Customer & item profitability: date range + drill-down | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFI-AC-03` | Supplier profitability uses documented attribution method | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Supplier profitability uses documented attribution method | `DEC-TA2-PFI-SUP` | NOT_IMPLEMENTED | PASS |
| `TA2-PFI-AC-04` | Outstanding balances separate from profit | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Outstanding balances separate from profit | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFI-AC-05` | No false net profit when costs incomplete | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | No false net profit when costs incomplete | `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PASS |

### 02 Cash Flow Management — `TA2-CFM-*` (annex §3)

- **Business objective:** Show money in / out / remaining, distinct from net profit
- **Screens (found under `src/app/(erp)`):** `/reports/financial/cash-flow`, `/reports/financial/cash-movement`, `/reports/financial/bank-movement`, `/receipts-payments`
- **Upstream:** Posted receipts/payments/transfers, cashboxes, bank accounts, partner contributions/withdrawals (PIC), FY (filters)
- **Downstream:** FYC-01-02/03 cash & bank snapshot; PIC statements
- **Status transitions:** Only posted vouchers count; credit sales / unpaid AP excluded until settled
- **Reports / outputs:** Cash-flow statement (daily/monthly/annual), by-account table, transaction list
- **Permissions / approval:** Optional restricted class CVP-01-05 (DEC-TA2-CVP-CASH)
- **Capability status (trace §8.1):** IMPLEMENTED_FE

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-CFM-01-01` | Customer collections (posted receipts) | ↑ module | ↑ | Read inflow class | Credit sales not inflow until collected | ↑ | ↑ | ↑ | ↑ | ↑ | Inflow class totals match posted receipts | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-01-02` | Cash sales — collected cash portion only | ↑ module | ↑ | Read inflow class | Credit sales not inflow until collected | ↑ | ↑ | ↑ | ↑ | ↑ | Inflow class totals match posted receipts | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-01-03` | Other recorded receipts | ↑ module | ↑ | Read inflow class | Credit sales not inflow until collected | ↑ | ↑ | ↑ | ↑ | ↑ | Inflow class totals match posted receipts | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-01-04` | Other supported financial inflows (classified) | ↑ module | ↑ | Read inflow class | Credit sales not inflow until collected | ↑ | ↑ | ↑ | ↑ | ↑ | Inflow class totals match posted receipts | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-02-01` | Supplier payments | ↑ module | ↑ | Read outflow class | Unpaid invoices not outflow until paid | ↑ | ↑ | ↑ | ↑ | ↑ | Outflow class totals match posted payments | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-02-02` | Operating expenses paid by cash/bank | ↑ module | ↑ | Read outflow class | Unpaid invoices not outflow until paid | ↑ | ↑ | ↑ | ↑ | ↑ | Outflow class totals match posted payments | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-02-03` | Import and shipping payments | ↑ module | ↑ | Read outflow class | Unpaid invoices not outflow until paid | ↑ | ↑ | ↑ | ↑ | ↑ | Outflow class totals match posted payments | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-02-04` | Other recorded payments | ↑ module | ↑ | Read outflow class | Unpaid invoices not outflow until paid | ↑ | ↑ | ↑ | ↑ | ↑ | Outflow class totals match posted payments | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-02-05` | Other supported financial outflows | ↑ module | ↑ | Read outflow class | Unpaid invoices not outflow until paid; partner draws classified per policy | ↑ | ↑ | ↑ | ↑ | ↑ | Outflow class totals match posted payments | `DEC-TA2-PIC-WD` | IMPLEMENTED_FE | PASS |
| `TA2-CFM-03-01` | Opening cash balance for the period | ↑ module | ↑ | View / filter / drill | Live balance − movements on/after period start | ↑ | ↑ | ↑ | ↑ | ↑ | Closing = open + in − out | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-03-02` | Total inflows / total outflows | ↑ module | ↑ | View / filter / drill | Sum of classified movements | ↑ | ↑ | ↑ | ↑ | ↑ | Closing = open + in − out | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-03-03` | Closing cash balance per formula | ↑ module | ↑ | View / filter / drill | Closing = Opening + In − Out | ↑ | ↑ | ↑ | ↑ | ↑ | Closing = open + in − out | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-03-04` | Daily / monthly / annual cash-flow views | ↑ module | ↑ | View / filter / drill | Granularity switch | ↑ | ↑ | ↑ | ↑ | ↑ | Closing = open + in − out | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-03-05` | Cash / bank account breakdown | ↑ module | ↑ | View / filter / drill | Per-account where multi-account | ↑ | ↑ | ↑ | ↑ | ↑ | Closing = open + in − out | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-03-06` | Date filtering | ↑ module | ↑ | View / filter / drill | DateRangeFilter + FY filter | ↑ | ↑ | ↑ | ↑ | ↑ | Closing = open + in − out | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-03-07` | Transaction drill-down | ↑ module | ↑ | View / filter / drill | Row → voucher record | ↑ | ↑ | ↑ | ↑ | ↑ | Closing = open + in − out | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-04-01` | Internal transfers not external income/expense | ↑ module | ↑ | Read transfer class | Transfers excluded from operating in/out | ↑ | ↑ | ↑ | ↑ | ↑ | Transfer shown as transfer, nets to zero | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-04-02` | Consolidated view: transfers net to zero | ↑ module | ↑ | Read transfer class | Transfers excluded from operating in/out | ↑ | ↑ | ↑ | ↑ | ↑ | Transfer shown as transfer, nets to zero | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-04-03` | Single-account view: transfer classified as transfer | ↑ module | ↑ | Read transfer class | Transfers excluded from operating in/out | ↑ | ↑ | ↑ | ↑ | ↑ | Transfer shown as transfer, nets to zero | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-AC-01` | Closing = opening + in − out | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Closing = opening + in − out | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-AC-02` | Credit sales excluded until collected | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Credit sales excluded until collected | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-AC-03` | Unpaid AP excluded until paid | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Unpaid AP excluded until paid | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-AC-04` | Internal transfers not P&L cash income/expense | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Internal transfers not P&L cash income/expense | — | IMPLEMENTED_FE | PASS |
| `TA2-CFM-AC-05` | UI states cash flow ≠ net profit | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | UI states cash flow ≠ net profit | — | IMPLEMENTED_FE | PASS |

### 03 Fiscal Year Management — `TA2-FY-*` (annex §4)

- **Business objective:** Define and manage configurable financial years
- **Screens (found under `src/app/(erp)`):** `/fiscal-years`, `/fiscal-years/[id]`
- **Upstream:** Document dates of supported transactions
- **Downstream:** FY filters on reports (CFM, PFD-01-03), FYC close/open, PIC-04 allocation period, APW (FY close op)
- **Status transitions:** open → closed (reopen per DEC-TA2-FY-REOPEN, blocked by default)
- **Reports / outputs:** FY list, current FY, FY-filtered reports
- **Permissions / approval:** FY close may need approval (DEC-TA2-APW-OPS); hard close enforcement → CR-AUTH-01 (BACKEND_DEPENDENCY)
- **Capability status (trace §8.1):** IMPLEMENTED_FE

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-FY-01` | Create fiscal year with start and end dates | ↑ module | ↑ | Create FY | Start/end dates; non-calendar allowed | ↑ | ↑ | ↑ | ↑ | ↑ | Create fiscal year with start and end dates | — | NOT_IMPLEMENTED | PASS |
| `TA2-FY-02` | Display current fiscal year | ↑ module | ↑ | View current FY | Current = FY containing today | ↑ | ↑ | ↑ | ↑ | ↑ | Display current fiscal year | — | NOT_IMPLEMENTED | PASS |
| `TA2-FY-03` | View previous fiscal years | ↑ module | ↑ | Browse FY history | — | ↑ | ↑ | ↑ | ↑ | ↑ | View previous fiscal years | — | NOT_IMPLEMENTED | PASS |
| `TA2-FY-04` | Associate transactions with their financial period | ↑ module | ↑ | — | By document date (no silent re-period) | ↑ | ↑ | ↑ | ↑ | ↑ | Associate transactions with their financial period | `DEC-TA2-FY-PERIOD` | NOT_IMPLEMENTED | PASS |
| `TA2-FY-05` | Prevent invalid definitions (end < start) | ↑ module | ↑ | Save FY | Reject end < start | ↑ | ↑ | ↑ | ↑ | ↑ | Prevent invalid definitions (end < start) | — | NOT_IMPLEMENTED | PASS |
| `TA2-FY-06` | Prevent overlapping fiscal-year ranges | ↑ module | ↑ | Save FY | Reject overlap with any FY | ↑ | ↑ | ↑ | ↑ | ↑ | Prevent overlapping fiscal-year ranges | — | NOT_IMPLEMENTED | PASS |
| `TA2-FY-07` | Report sales, purchases, expenses, profitability by FY | ↑ module | ↑ | Filter reports by FY | FY range as period filter | ↑ | ↑ | ↑ | ↑ | ↑ | Report sales, purchases, expenses, profitability by FY | — | NOT_IMPLEMENTED | PASS |
| `TA2-FY-08` | Identify open vs closed fiscal years | ↑ module | ↑ | Read FY state | State badge | ↑ | ↑ | ↑ | ↑ | ↑ | Identify open vs closed fiscal years | — | NOT_IMPLEMENTED | PASS |
| `TA2-FY-09` | Control operations after closure per policy | ↑ module | ↑ | Post into closed FY | Soft warn / hard block / adjustment-only — policy open; hard block needs server (BACKEND_DEPENDENCY) | ↑ | ↑ | ↑ | ↑ | ↑ | Control operations after closure per policy | `DEC-TA2-FY-CLOSE` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-FY-10` | Handle transactions outside selected FY | ↑ module | ↑ | Post outside open FY | Candidate default: soft warn; no silent re-period | ↑ | ↑ | ↑ | ↑ | ↑ | Handle transactions outside selected FY | `DEC-TA2-FY-PERIOD`, `DEC-TA2-FY-CLOSE` | NOT_IMPLEMENTED | no row |
| `TA2-FY-AC-01` | Configurable non-calendar FY supported | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Configurable non-calendar FY supported | — | NOT_IMPLEMENTED | PASS |
| `TA2-FY-AC-02` | Overlaps rejected | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Overlaps rejected | — | NOT_IMPLEMENTED | PASS |
| `TA2-FY-AC-03` | Open/closed state visible | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Open/closed state visible | — | NOT_IMPLEMENTED | PASS |
| `TA2-FY-AC-04` | Reports filterable by FY | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Reports filterable by FY | — | NOT_IMPLEMENTED | PASS |

### 04 Fiscal Year Closing & Opening Balances — `TA2-FYC-*` (annex §5)

- **Business objective:** Freeze year-end operational balances and carry them as next-year opening balances
- **Screens (found under `src/app/(erp)`):** `/fiscal-years/[id]` — AMBIGUOUS: no dedicated close/opening route; assumed on FY record
- **Upstream:** FY (03), inventory ledger + cost basis, cashbox/bank balances, AR/AP subledgers, partner capital (PIC)
- **Downstream:** Next-FY opening balances → CFM opening cash, partner statement opening, inventory opening
- **Status transitions:** open → pre-close validation → closed (snapshot frozen) → opening created in next FY; reopen per DEC-TA2-FY-REOPEN
- **Reports / outputs:** Closing snapshot record; opening-balance record; reconciliation status
- **Permissions / approval:** Closing confirmation by user; FY close approval op (DEC-TA2-APW-OPS); server identity → CR-AUTH-01
- **Capability status (trace §8.1):** IMPLEMENTED_FE (ops snapshot)

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-FYC-01-01` | Closing inventory quantities and valuation | ↑ module | ↑ | Close FY | Snapshot element captured at close | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-02` | Cash balances | ↑ module | ↑ | Close FY | Snapshot element captured at close | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-03` | Bank balances | ↑ module | ↑ | Close FY | Snapshot element captured at close | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-04` | Customer receivables | ↑ module | ↑ | Close FY | Snapshot element captured at close | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-05` | Supplier payables | ↑ module | ↑ | Close FY | Snapshot element captured at close | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-06` | Other assets/liabilities (when modeled) | ↑ module | ↑ | Close FY | Snapshot element captured at close; AMBIGUOUS: 'when modeled' | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | `DEC-TA2-GL-01` | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-07` | Capital and equity balances (Module 05) | ↑ module | ↑ | Close FY | Snapshot element captured at close | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | `DEC-TA2-PIC-WD` | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-08` | Closing profit/loss information | ↑ module | ↑ | Close FY | Snapshot element captured at close | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | `DEC-TA2-COST-01`, `DEC-TA2-GL-01` | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-09` | Reconciliation status | ↑ module | ↑ | Close FY | Snapshot element captured at close | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-10` | Closing date | ↑ module | ↑ | Close FY | Snapshot element captured at close | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-11` | Closing user / operator | ↑ module | ↑ | Close FY | Session actor only; server identity is BACKEND_DEPENDENCY (CR-AUTH-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Element present in frozen snapshot | — | NOT_IMPLEMENTED | BLOCKED |
| `TA2-FYC-02-01` | Create opening balances for the new FY | ↑ module | ↑ | Create / verify opening | — | ↑ | ↑ | ↑ | ↑ | ↑ | Create opening balances for the new FY | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-02-02` | Link opening balances to previous FY closing | ↑ module | ↑ | Create / verify opening | — | ↑ | ↑ | ↑ | ↑ | ↑ | Link opening balances to previous FY closing | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-02-03` | Verify opening values match approved closing | ↑ module | ↑ | Create / verify opening | Opening = closing, else explicitly approved variance | ↑ | ↑ | ↑ | ↑ | ↑ | Verify opening values match approved closing | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-02-04` | Maintain historical visibility of previous year | ↑ module | ↑ | Create / verify opening | — | ↑ | ↑ | ↑ | ↑ | ↑ | Maintain historical visibility of previous year | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-02-05` | Prevent accidental duplicate opening balances | ↑ module | ↑ | Create / verify opening | One opening per FY | ↑ | ↑ | ↑ | ↑ | ↑ | Prevent accidental duplicate opening balances | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-02-06` | Preserve auditability of close/open operations | ↑ module | ↑ | Create / verify opening | Append-only local record; durable audit is BACKEND_DEPENDENCY | ↑ | ↑ | ↑ | ↑ | ↑ | Preserve auditability of close/open operations | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-03` | Pre-close validation, reconciliation, confirmation, duplicate-prevention, reopen policy | ↑ module | ↑ | Run checklist; confirm close | Flag drafts/unposted/incomplete allocations; reconcile qty/valuation, AR/AP, cash/bank; one close per FY; reopen only via approved workflow | ↑ | ↑ | ↑ | ↑ | ↑ | Checklist enforced before close | `DEC-TA2-FY-CLOSE`, `DEC-TA2-FY-REOPEN` | NOT_IMPLEMENTED | no row |
| `TA2-FYC-AC-01` | Close produces immutable snapshot (FE append-only; BE durable) | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Close produces immutable snapshot (FE append-only; BE durable) | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-AC-02` | Opening matches closing or variance approved | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Opening matches closing or variance approved | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-AC-03` | Duplicate close/open blocked | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Duplicate close/open blocked | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-AC-04` | Prior year historically visible | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Prior year historically visible | — | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-AC-05` | Limitations without GL disclosed | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Limitations without GL disclosed | `DEC-TA2-GL-01` | NOT_IMPLEMENTED | PARTIAL |

### 05 Partners & Investors Capital — `TA2-PIC-*` (annex §6)

- **Business objective:** Track partner capital, ownership, profit allocation, withdrawals; allocation by ownership not sales
- **Screens (found under `src/app/(erp)`):** `/partners`, `/partners/[id]`
- **Upstream:** Treasury accounts (cashbox/bank), FX rates, FY (03), profit estimate (PFI), APW approvals
- **Downstream:** CFM financing classes, FYC-01-07 equity snapshot, CVP-01-04
- **Status transitions:** Contribution/withdrawal status; distribution: draft → approved (one per allocation)
- **Reports / outputs:** Partner statement, partner reports (§6.7)
- **Permissions / approval:** Partner figures gated by CVP-01-04; distribution/withdrawal approval via APW (FE-local; server → CR-AUTH-01)
- **Capability status (trace §8.1):** IMPLEMENTED_FE

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-PIC-01-01` | Partner ID | ↑ module | ↑ | Create / edit partner | Auto code | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-02` | Full name | ↑ module | ↑ | Create / edit partner | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-03` | Phone | ↑ module | ↑ | Create / edit partner | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-04` | Email (optional) | ↑ module | ↑ | Create / edit partner | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-05` | Address (optional) | ↑ module | ↑ | Create / edit partner | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-06` | Entry date | ↑ module | ↑ | Create / edit partner | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-07` | Status | ↑ module | ↑ | Create / edit partner | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-08` | Notes | ↑ module | ↑ | Create / edit partner | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-09` | Supporting documents | ↑ module | ↑ | Create / edit partner | Subject to Module 08 attachment limits | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | `DEC-TA2-IDA-PERSIST` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-01` | Partner | ↑ module | ↑ | Record contribution | Contribution field | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-02` | Contribution amount | ↑ module | ↑ | Record contribution | Contribution field | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-03` | Contribution date | ↑ module | ↑ | Record contribution | Contribution field | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-04` | Payment method | ↑ module | ↑ | Record contribution | Contribution field | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-05` | Related cash/bank account | ↑ module | ↑ | Record contribution | Currency-matched account | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-06` | Reference number | ↑ module | ↑ | Record contribution | Contribution field | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-07` | Notes | ↑ module | ↑ | Record contribution | Contribution field | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-08` | Transaction status | ↑ module | ↑ | Record contribution | Contribution field | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-09` | Multiple contributions per partner | ↑ module | ↑ | Record contribution | Contribution field | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-10` | Do not overwrite historical contributions | ↑ module | ↑ | Record contribution | Append-only | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-11` | Cash impact posts as financing inflow | ↑ module | ↑ | Record contribution | Financing inflow, not operating revenue | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-03-01` | Calculate ownership from approved capital-sharing method | ↑ module | ↑ | Set / review ownership | Auto pro-rata / manual schedule / hybrid | ↑ | ↑ | ↑ | ↑ | ↑ | A 2,000,000 / B 500,000 → 80/20 under pro-rata | `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-03-02` | Total ownership must equal 100% | ↑ module | ↑ | Set / review ownership | 100% gate unless documented alternative | ↑ | ↑ | ↑ | ↑ | ↑ | A 2,000,000 / B 500,000 → 80/20 under pro-rata | `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-03-03` | Preserve historical ownership records | ↑ module | ↑ | Set / review ownership | Dated history | ↑ | ↑ | ↑ | ↑ | ↑ | A 2,000,000 / B 500,000 → 80/20 under pro-rata | `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-03-04` | Record effective date of every ownership change | ↑ module | ↑ | Set / review ownership | Effective date required | ↑ | ↑ | ↑ | ↑ | ↑ | A 2,000,000 / B 500,000 → 80/20 under pro-rata | `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-03-05` | Do not assume contributions auto-change ownership | ↑ module | ↑ | Set / review ownership | Ownership effect needs approved rule | ↑ | ↑ | ↑ | ↑ | ↑ | A 2,000,000 / B 500,000 → 80/20 under pro-rata | `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-04-01` | Select FY or approved distribution period | ↑ module | ↑ | Approve distributable; allocate | Allocated = Approved distributable × ownership % | ↑ | ↑ | ↑ | ↑ | ↑ | 1,000,000 → A 800,000 / B 200,000 | `DEC-TA2-PFI-DIST`, `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-04-02` | Determine ownership % as of effective policy date | ↑ module | ↑ | Approve distributable; allocate | Allocated = Approved distributable × ownership % | ↑ | ↑ | ↑ | ↑ | ↑ | 1,000,000 → A 800,000 / B 200,000 | `DEC-TA2-PFI-DIST`, `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-04-03` | Calculate each partner's allocated profit | ↑ module | ↑ | Approve distributable; allocate | Allocated = Approved distributable × ownership % | ↑ | ↑ | ↑ | ↑ | ↑ | 1,000,000 → A 800,000 / B 200,000 | `DEC-TA2-PFI-DIST`, `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-04-04` | Show company profit separately from distributable profit | ↑ module | ↑ | Approve distributable; allocate | Allocated = Approved distributable × ownership % | ↑ | ↑ | ↑ | ↑ | ↑ | 1,000,000 → A 800,000 / B 200,000 | `DEC-TA2-PFI-DIST`, `DEC-TA2-COST-01` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-04-05` | Record approved distributions | ↑ module | ↑ | Approve distributable; allocate | Allocated = Approved distributable × ownership % | ↑ | ↑ | ↑ | ↑ | ↑ | 1,000,000 → A 800,000 / B 200,000 | `DEC-TA2-PFI-DIST`, `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-04-06` | Preserve distribution history | ↑ module | ↑ | Approve distributable; allocate | Allocated = Approved distributable × ownership % | ↑ | ↑ | ↑ | ↑ | ↑ | 1,000,000 → A 800,000 / B 200,000 | `DEC-TA2-PFI-DIST`, `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-04-07` | Prevent duplicate distribution for same allocation | ↑ module | ↑ | Approve distributable; allocate | Allocated = Approved distributable × ownership % | ↑ | ↑ | ↑ | ↑ | ↑ | 1,000,000 → A 800,000 / B 200,000 | `DEC-TA2-PFI-DIST`, `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-04-08` | Do not auto-distribute all accounting profit | ↑ module | ↑ | Approve distributable; allocate | Allocated = Approved distributable × ownership % | ↑ | ↑ | ↑ | ↑ | ↑ | 1,000,000 → A 800,000 / B 200,000 | `DEC-TA2-PFI-DIST`, `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-05-01` | Partner, date, amount, method, account, reference, notes | ↑ module | ↑ | Record withdrawal | Class: current-account draw / advance / capital reduction / distribution | ↑ | ↑ | ↑ | ↑ | ↑ | Withdrawals classified; never auto OpEx | `DEC-TA2-PIC-WD` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-05-02` | Approval status if applicable (Module 07) | ↑ module | ↑ | Record withdrawal | Class: current-account draw / advance / capital reduction / distribution | ↑ | ↑ | ↑ | ↑ | ↑ | Withdrawals classified; never auto OpEx | `DEC-TA2-PIC-WD`, `DEC-TA2-APW-OPS` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-05-03` | Track withdrawals independently from allocations | ↑ module | ↑ | Record withdrawal | Class: current-account draw / advance / capital reduction / distribution | ↑ | ↑ | ↑ | ↑ | ↑ | Withdrawals classified; never auto OpEx | `DEC-TA2-PIC-WD` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-05-04` | Do not treat withdrawal as operating expense | ↑ module | ↑ | Record withdrawal | Class: current-account draw / advance / capital reduction / distribution | ↑ | ↑ | ↑ | ↑ | ↑ | Withdrawals classified; never auto OpEx | `DEC-TA2-PIC-WD` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-05-05` | Classify withdrawal per policy | ↑ module | ↑ | Record withdrawal | Class: current-account draw / advance / capital reduction / distribution | ↑ | ↑ | ↑ | ↑ | ↑ | Withdrawals classified; never auto OpEx | `DEC-TA2-PIC-WD` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-06` | Partner statement: opening, capital, ownership, allocated, distributed, withdrawals, closing | ↑ module | ↑ | Open statement; filter; drill | Outstanding due = entitlement − distributed − classified offsets | ↑ | ↑ | ↑ | ↑ | ↑ | Statement separates capital / entitlement / distributed / withdrawn | `DEC-TA2-PIC-WD` | PARTIALLY_IMPLEMENTED | no row |
| `TA2-PIC-07-01` | Total company capital | ↑ module | ↑ | View report / export | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-02` | Capital by partner | ↑ module | ↑ | View report / export | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-03` | Ownership percentages | ↑ module | ↑ | View report / export | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-07-04` | Profit allocation by partner | ↑ module | ↑ | View report / export | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | `DEC-TA2-PFI-DIST` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-05` | Withdrawals by partner | ↑ module | ↑ | View report / export | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-06` | Partner balances | ↑ module | ↑ | View report / export | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | `DEC-TA2-PIC-WD` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-07` | Historical capital changes | ↑ module | ↑ | View report / export | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-08` | Annual partner performance statement | ↑ module | ↑ | View report / export | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-AC-01` | Allocation uses ownership %, not sales share | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Allocation uses ownership %, not sales share | `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-AC-02` | Distributable profit explicitly approved | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Distributable profit explicitly approved | `DEC-TA2-PFI-DIST` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-AC-03` | Contribution history append-only | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Contribution history append-only | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-AC-04` | Ownership changes dated and historical | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Ownership changes dated and historical | `DEC-TA2-PIC-OWN` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-PIC-AC-05` | Withdrawals classified; not auto OpEx | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Withdrawals classified; not auto OpEx | `DEC-TA2-PIC-WD` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-AC-06` | Statement distinguishes capital/entitlement/distributed/withdrawn | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Statement distinguishes capital/entitlement/distributed/withdrawn | — | PARTIALLY_IMPLEMENTED | PASS |

### 06 Container & Shipment Management — `TA2-CSM-*` (annex §7)

- **Business objective:** Track imported containers: contents, costs, status, profitability
- **Screens (found under `src/app/(erp)`):** `/import-shipments`, `/import-shipments/[id]`, `/containers`, `/containers/[id]`, `/import-costs`, `/import-costs/[id]`, `/goods-receipts`
- **Upstream:** Suppliers, PO/PI, items, FX rates, Annex 01 §6.2/§6.3/§33
- **Downstream:** Landed cost → item cost → PFI; SAN-01-04 alerts; goods receipts → stock; SPH (shipment source)
- **Status transitions:** At Factory → Preparing → Shipped/In Transit → At Port → In Customs → Clearance Completed → Arrived → Received in Warehouse → Closed (FE today: draft / in_transit / arrived / cleared / closed / cancelled)
- **Reports / outputs:** Container reports §7.6
- **Permissions / approval:** No specific approval in annex; GL posting → DEC-TA2-GL-01
- **Capability status (trace §8.1):** IMPLEMENTED_FE (ops)

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-CSM-01-01` | Container ID | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-02` | Container number | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-03` | Supplier | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | `DEC-TA2-CSM-MULTI` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-04` | PO / shipment reference | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-05` | Shipping company | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-06` | Origin | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-07` | Destination | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-08` | Departure date | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-09` | Expected arrival date | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-10` | Actual arrival date | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-11` | Customs status | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-12` | Container status | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-13` | Notes | ↑ module | ↑ | Create / edit container | Profile field | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-14` | Related documents | ↑ module | ↑ | Create / edit container | Profile field; durable docs need object storage (BACKEND_DEPENDENCY) | ↑ | ↑ | ↑ | ↑ | ↑ | Field capturable | `DEC-TA2-IDA-PERSIST` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-02-01` | Support the 9-status set or approved equivalent | ↑ module | ↑ | Change status | Transition guard; history entry (date, note, actor) | ↑ | ↑ | ↑ | ↑ | ↑ | Invalid transitions blocked | `DEC-TA2-CSM-WF`, `DEC-TA2-CSM-MAP` | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-02-02` | Maintain status history with dates and notes | ↑ module | ↑ | Change status | Transition guard; history entry (date, note, actor) | ↑ | ↑ | ↑ | ↑ | ↑ | Invalid transitions blocked | — | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-02-03` | Reject invalid status transitions | ↑ module | ↑ | Change status | Transition guard; history entry (date, note, actor) | ↑ | ↑ | ↑ | ↑ | ↑ | Invalid transitions blocked | `DEC-TA2-CSM-WF` | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-02-04` | Workflow configurable or documented fixed process | ↑ module | ↑ | Change status | Transition guard; history entry (date, note, actor) | ↑ | ↑ | ↑ | ↑ | ↑ | Invalid transitions blocked | `DEC-TA2-CSM-WF` | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-03-01` | Items, codes, descriptions | ↑ module | ↑ | Add lines; receive | Variance = expected − received | ↑ | ↑ | ↑ | ↑ | ↑ | Expected/received variance visible | — | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-02` | Quantities, units | ↑ module | ↑ | Add lines; receive | Variance = expected − received | ↑ | ↑ | ↑ | ↑ | ↑ | Expected/received variance visible | — | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-03` | Purchase prices & currency | ↑ module | ↑ | Add lines; receive | Variance = expected − received | ↑ | ↑ | ↑ | ↑ | ↑ | Expected/received variance visible | — | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-04` | PO references | ↑ module | ↑ | Add lines; receive | Variance = expected − received | ↑ | ↑ | ↑ | ↑ | ↑ | Expected/received variance visible | — | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-05` | Supplier | ↑ module | ↑ | Add lines; receive | Variance = expected − received | ↑ | ↑ | ↑ | ↑ | ↑ | Expected/received variance visible | `DEC-TA2-CSM-MULTI` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-06` | Expected vs received quantities | ↑ module | ↑ | Add lines; receive | Variance = expected − received | ↑ | ↑ | ↑ | ↑ | ↑ | Expected/received variance visible | — | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-07` | Damaged / missing quantities | ↑ module | ↑ | Add lines; receive | Variance = expected − received | ↑ | ↑ | ↑ | ↑ | ↑ | Expected/received variance visible | — | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-04-01` | Record container costs by type | ↑ module | ↑ | Enter costs; choose method | Types: purchase, freight, insurance, duties, clearance, port, local transport, other; totals per container / item / unit | ↑ | ↑ | ↑ | ↑ | ↑ | Costs allocate via Annex 01 §33 methods | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-04-02` | Allocate shared costs with explicit method | ↑ module | ↑ | Enter costs; choose method | Types: purchase, freight, insurance, duties, clearance, port, local transport, other; totals per container / item / unit | ↑ | ↑ | ↑ | ↑ | ↑ | Costs allocate via Annex 01 §33 methods | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-04-03` | Methods: quantity, weight, value, manual (+ volume if approved) | ↑ module | ↑ | Enter costs; choose method | Types: purchase, freight, insurance, duties, clearance, port, local transport, other; totals per container / item / unit | ↑ | ↑ | ↑ | ↑ | ↑ | Costs allocate via Annex 01 §33 methods | `DEC-TA2-CSM-VOL` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-04-04` | Do not invent a new default allocation method | ↑ module | ↑ | Enter costs; choose method | Types: purchase, freight, insurance, duties, clearance, port, local transport, other; totals per container / item / unit | ↑ | ↑ | ↑ | ↑ | ↑ | Costs allocate via Annex 01 §33 methods | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-05-01` | Container profitability only with documented traceability | ↑ module | ↑ | View container profit | Needs inventory↔container↔sales link (lot model = BACKEND_DEPENDENCY, CR-INV-TRACE-01) | ↑ | ↑ | ↑ | ↑ | ↑ | No profit shown without trace | `DEC-TA2-CSM-TRACE`, `DEC-TA2-COST-01` | BLOCKED (design) | PASS |
| `TA2-CSM-05-02` | Document data-model decision; do not fabricate | ↑ module | ↑ | — | Show pending state | ↑ | ↑ | ↑ | ↑ | ↑ | Pending label, never estimate as exact | `DEC-TA2-CSM-TRACE` | BLOCKED (design) | PARTIAL |
| `TA2-CSM-06-01` | Containers by status | ↑ module | ↑ | View report | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | `DEC-TA2-CSM-WF` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-02` | Expected arrivals | ↑ module | ↑ | View report | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-03` | Delayed shipments | ↑ module | ↑ | View report | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-04` | Total import costs | ↑ module | ↑ | View report | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-05` | Cost by container | ↑ module | ↑ | View report | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-06` | Container profitability | ↑ module | ↑ | View report | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | `DEC-TA2-CSM-TRACE` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-07` | Item quantities by container | ↑ module | ↑ | View report | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-08` | Supplier shipments | ↑ module | ↑ | View report | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-09` | Received vs expected quantities | ↑ module | ↑ | View report | — | ↑ | ↑ | ↑ | ↑ | ↑ | Report available | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-AC-01` | Profile fields capturable | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Profile fields capturable | — | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-AC-02` | Invalid status transitions blocked | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Invalid status transitions blocked | `DEC-TA2-CSM-WF` | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-AC-03` | Contents expected/received variance visible | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Contents expected/received variance visible | — | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-AC-04` | Costs allocate via Annex 01 methods | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Costs allocate via Annex 01 methods | — | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-AC-05` | Profitability respects traceability limits | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Profitability respects traceability limits | `DEC-TA2-CSM-TRACE` | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-AC-06` | §7.6 reports available | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | §7.6 reports available | — | NOT_IMPLEMENTED | PASS |

### 07 Approval Workflow — `TA2-APW-*` (annex §8)

- **Business objective:** Configurable approval rules for sensitive operations
- **Screens (found under `src/app/(erp)`):** `/approvals`, `/approvals/[id]`, `/approvals/rules/[id]`
- **Upstream:** Operations: SI discount, PI amount, price changes, distributions, FY close, withdrawals, financial-permission grants
- **Downstream:** Gates posting of SI (discount) / PI (amount); PIC distributions/withdrawals (not wired per trace)
- **Status transitions:** Draft → Pending Approval → Approved / Rejected / Cancelled; Returned for Modification → Resubmitted
- **Reports / outputs:** Approval reports §8.6
- **Permissions / approval:** Required approval role per rule; server enforcement → CR-AUTH-01 (BACKEND_DEPENDENCY)
- **Capability status (trace §8.1):** IMPLEMENTED_FE (local)

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-APW-01-01` | Rule ID | ↑ module | ↑ | Create / edit / deactivate rule | Rule attribute | ↑ | ↑ | ↑ | ↑ | ↑ | Rules configurable with threshold + role + effective date | `DEC-TA2-APW-OPS` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-APW-01-02` | Operation type | ↑ module | ↑ | Create / edit / deactivate rule | Rule attribute | ↑ | ↑ | ↑ | ↑ | ↑ | Rules configurable with threshold + role + effective date | `DEC-TA2-APW-OPS` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-APW-01-03` | Threshold or condition | ↑ module | ↑ | Create / edit / deactivate rule | Rule attribute | ↑ | ↑ | ↑ | ↑ | ↑ | Rules configurable with threshold + role + effective date | `DEC-TA2-APW-OPS` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-APW-01-04` | Required approval role | ↑ module | ↑ | Create / edit / deactivate rule | Rule attribute | ↑ | ↑ | ↑ | ↑ | ↑ | Rules configurable with threshold + role + effective date | `DEC-TA2-APW-OPS` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-APW-01-05` | Approval sequence (multi-step) | ↑ module | ↑ | Create / edit / deactivate rule | Rule attribute | ↑ | ↑ | ↑ | ↑ | ↑ | Rules configurable with threshold + role + effective date | `DEC-TA2-APW-OPS` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-APW-01-06` | Effective date | ↑ module | ↑ | Create / edit / deactivate rule | Rule attribute | ↑ | ↑ | ↑ | ↑ | ↑ | Rules configurable with threshold + role + effective date | `DEC-TA2-APW-OPS` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-APW-01-07` | Active / inactive | ↑ module | ↑ | Create / edit / deactivate rule | Rule attribute | ↑ | ↑ | ↑ | ↑ | ↑ | Rules configurable with threshold + role + effective date | `DEC-TA2-APW-OPS` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-APW-02` | Consistent status model across operations | ↑ module | ↑ | Submit / approve / reject / return / resubmit / cancel | Terminal states locked; reject/return need comment | ↑ | ↑ | ↑ | ↑ | ↑ | Status model consistent | — | IMPLEMENTED (FE) | no row |
| `TA2-APW-03` | Full approval record retained | ↑ module | ↑ | View request record | Requester, operation, original/proposed value, reason, dates, approver, decision, rejection reason, related transaction | ↑ | ↑ | ↑ | ↑ | ↑ | Full record retained | — | IMPLEMENTED (FE) | no row |
| `TA2-APW-04` | Enforcement honesty: FE workflow ≠ server authorization | ↑ module | ↑ | — | Label FE-local; server enforcement is BACKEND_DEPENDENCY (CR-AUTH-01) | ↑ | ↑ | ↑ | ↑ | ↑ | UI labels FE-local vs server-enforced | — | IMPLEMENTED (FE label) / BLOCKED (server) | no row |
| `TA2-APW-05` | Reports: pending, approved, rejected, history, duration, threshold exceedances | ↑ module | ↑ | View / export reports | Duration = decision − request time | ↑ | ↑ | ↑ | ↑ | ↑ | §8.6 reports available | — | IMPLEMENTED (FE) | no row |
| `TA2-APW-AC-01` | Rules configurable with threshold + role + effective date | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Rules configurable with threshold + role + effective date | `DEC-TA2-APW-OPS` | PARTIAL (FE) | PASS |
| `TA2-APW-AC-02` | Status model consistent | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Status model consistent | — | PARTIAL (FE) | PASS |
| `TA2-APW-AC-03` | Full approval record retained | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Full approval record retained | — | PARTIAL (FE) | PASS |
| `TA2-APW-AC-04` | UI labels FE-local vs server-enforced | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | UI labels FE-local vs server-enforced | — | PARTIAL (FE) | PASS |
| `TA2-APW-AC-05` | §8.6 reports available | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | §8.6 reports available | — | PARTIAL (FE) | PASS |

### 08 Item Documents & Attachments — `TA2-IDA-*` (annex §9)

- **Business objective:** Attach files/images to each inventory item by category
- **Screens (found under `src/app/(erp)`):** `/items/[itemCode]`, `/spare-parts/[id]` (documents / attachments panels)
- **Upstream:** Item master, session actor, activity log helpers
- **Downstream:** Partner docs (PIC-01-09), container docs (CSM-01-14)
- **Status transitions:** attached → removed (activity logged)
- **Reports / outputs:** Attachment list with metadata
- **Permissions / approval:** Visibility per Module 12 where applicable
- **Capability status (trace §8.1):** IMPLEMENTED_FE (browser)

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-IDA-01-01` | Item photos | ↑ module | ↑ | Attach by category | Category list | ↑ | ↑ | ↑ | ↑ | ↑ | Category supported | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-01-02` | Product catalogues in PDF | ↑ module | ↑ | Attach by category | Category list | ↑ | ↑ | ↑ | ↑ | ↑ | Category supported | — | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-01-03` | Product certificates | ↑ module | ↑ | Attach by category | Category list | ↑ | ↑ | ↑ | ↑ | ↑ | Category supported | — | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-01-04` | Supplier invoices (item-related copies) | ↑ module | ↑ | Attach by category | Category list | ↑ | ↑ | ↑ | ↑ | ↑ | Category supported | — | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-01-05` | Optional extra categories after confirmation | ↑ module | ↑ | Attach by category | Category list | ↑ | ↑ | ↑ | ↑ | ↑ | Category supported | `DEC-TA2-IDA-CAT` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-IDA-02-01` | Upload / attach files by category | ↑ module | ↑ | Upload / preview / download / remove | — | ↑ | ↑ | ↑ | ↑ | ↑ | Upload / attach files by category | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-02-02` | List, preview, download, remove per visibility | ↑ module | ↑ | Upload / preview / download / remove | — | ↑ | ↑ | ↑ | ↑ | ↑ | List, preview, download, remove per visibility | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-02-03` | Metadata: name, type, size, category, uploaded-by, uploaded-at ISO | ↑ module | ↑ | Upload / preview / download / remove | Actor + ISO time stamped | ↑ | ↑ | ↑ | ↑ | ↑ | Metadata: name, type, size, category, uploaded-by, uploaded-at ISO | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-02-04` | Enforce file types and size limits | ↑ module | ↑ | Upload / preview / download / remove | — | ↑ | ↑ | ↑ | ↑ | ↑ | Enforce file types and size limits | `DEC-TA2-IDA-LIMIT` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-IDA-02-05` | Do not claim permanent cloud storage | ↑ module | ↑ | Upload / preview / download / remove | — | ↑ | ↑ | ↑ | ↑ | ↑ | Do not claim permanent cloud storage | `DEC-TA2-IDA-PERSIST` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-02-06` | Activity log for attach/remove | ↑ module | ↑ | Upload / preview / download / remove | Actor + ISO time stamped | ↑ | ↑ | ↑ | ↑ | ↑ | Activity log for attach/remove | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-02-07` | Multiple attachments per category | ↑ module | ↑ | Upload / preview / download / remove | — | ↑ | ↑ | ↑ | ↑ | ↑ | Multiple attachments per category | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-02-08` | Durable multi-user persistence of binaries | ↑ module | ↑ | Upload / preview / download / remove | BACKEND_DEPENDENCY (CR-DOC-01, CR-SCALE-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Durable multi-user persistence of binaries | `DEC-TA2-IDA-PERSIST` | NOT_IMPLEMENTED | BLOCKED |
| `TA2-IDA-AC-01` | Photos, PDF catalogues, certificates, supplier invoices supported | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Photos, PDF catalogues, certificates, supplier invoices supported | — | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-AC-02` | Metadata + actor/time on every attach/remove | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Metadata + actor/time on every attach/remove | — | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-AC-03` | FE honest about storage durability | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | FE honest about storage durability | `DEC-TA2-IDA-PERSIST` | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-AC-04` | Extra categories closed before UAT | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Extra categories closed before UAT | `DEC-TA2-IDA-CAT` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-IDA-AC-05` | Persistence limitation disclosed until CR-DOC-01 | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Persistence limitation disclosed until CR-DOC-01 | — | NOT_IMPLEMENTED | PASS |

### 09 Smart Alerts & Notifications — `TA2-SAN-*` (annex §10)

- **Business objective:** Proactively notify users of conditions needing attention
- **Screens (found under `src/app/(erp)`):** `/alerts`, `/alerts/[key]`, `/alerts/rules/[id]` (+ top-bar bell)
- **Upstream:** Low-stock rows, AR (SI + credit terms), PI due dates, import-shipment ETA/status
- **Downstream:** Deep-links to source records; no data mutation
- **Status transitions:** open → acknowledged / dismissed → resolved / recurred; reopen
- **Reports / outputs:** Notification center list + export
- **Permissions / approval:** Role-based visibility FE filter only; enforcement → CR-AUTH-01
- **Capability status (trace §8.1):** IMPLEMENTED_FE (in-app)

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-SAN-01-01` | Low stock alert | ↑ module | ↑ | Review alert; open record | On-hand ≤ min / reorder threshold | ↑ | ↑ | ↑ | ↑ | ↑ | Generated from supported data | — | IMPLEMENTED_FE | PASS |
| `TA2-SAN-01-02` | Overdue customer balances alert | ↑ module | ↑ | Review alert; open record | AR past due / aging bucket | ↑ | ↑ | ↑ | ↑ | ↑ | Generated from supported data | `DEC-TA2-SAN-THR` | IMPLEMENTED_FE | PASS |
| `TA2-SAN-01-03` | Due invoices alert | ↑ module | ↑ | Review alert; open record | SI/PI approaching or at due date | ↑ | ↑ | ↑ | ↑ | ↑ | Generated from supported data | `DEC-TA2-SAN-THR` | IMPLEMENTED_FE | PASS |
| `TA2-SAN-01-04` | Container arrival alert | ↑ module | ↑ | Review alert; open record | Expected/actual arrival + status (Module 06) | ↑ | ↑ | ↑ | ↑ | ↑ | Generated from supported data | `DEC-TA2-SAN-THR` | IMPLEMENTED_FE | PASS |
| `TA2-SAN-02-01` | In-app notification center / alert list | ↑ module | ↑ | Acknowledge / dismiss / recalc / configure | — | ↑ | ↑ | ↑ | ↑ | ↑ | In-app notification center / alert list | — | IMPLEMENTED_FE | PASS |
| `TA2-SAN-02-02` | Entity ref, severity, created-at ISO, deep-link | ↑ module | ↑ | Acknowledge / dismiss / recalc / configure | Deep-link by record ID | ↑ | ↑ | ↑ | ↑ | ↑ | Entity ref, severity, created-at ISO, deep-link | — | IMPLEMENTED_FE | PASS |
| `TA2-SAN-02-03` | Acknowledge / dismiss without deleting business data | ↑ module | ↑ | Acknowledge / dismiss / recalc / configure | Dismiss reason; actor + ISO time | ↑ | ↑ | ↑ | ↑ | ↑ | Acknowledge / dismiss without deleting business data | — | IMPLEMENTED_FE | PASS |
| `TA2-SAN-02-04` | Recalculate alerts from live data | ↑ module | ↑ | Acknowledge / dismiss / recalc / configure | Not static mock; browser-local | ↑ | ↑ | ↑ | ↑ | ↑ | Recalculate alerts from live data | — | IMPLEMENTED_FE | PASS |
| `TA2-SAN-02-05` | Configurable thresholds | ↑ module | ↑ | Acknowledge / dismiss / recalc / configure | Days-before-due / overdue days | ↑ | ↑ | ↑ | ↑ | ↑ | Configurable thresholds | `DEC-TA2-SAN-THR` | IMPLEMENTED_FE (interim defaults) | PARTIAL |
| `TA2-SAN-02-06` | Role-based alert visibility | ↑ module | ↑ | Acknowledge / dismiss / recalc / configure | FE filter only; enforcement BACKEND_DEPENDENCY (CR-AUTH-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Role-based alert visibility | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SAN-02-07` | Push email/SMS/WhatsApp delivery | ↑ module | ↑ | Acknowledge / dismiss / recalc / configure | BACKEND_DEPENDENCY (CR-MSG-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Push email/SMS/WhatsApp delivery | — | NOT_IMPLEMENTED | BLOCKED |
| `TA2-SAN-02-08` | Multi-user real-time shared alert state | ↑ module | ↑ | Acknowledge / dismiss / recalc / configure | BACKEND_DEPENDENCY (CR-SCALE-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Multi-user real-time shared alert state | — | NOT_IMPLEMENTED | BLOCKED |
| `TA2-SAN-AC-01` | Four alert types generatable from supported data | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Four alert types generatable from supported data | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SAN-AC-02` | Alerts deep-link to record | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Alerts deep-link to record | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SAN-AC-03` | Ack/dismiss does not erase source | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Ack/dismiss does not erase source | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SAN-AC-04` | No external push claimed without messaging CR | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | No external push claimed without messaging CR | — | PARTIALLY_IMPLEMENTED | BLOCKED |
| `TA2-SAN-AC-05` | Threshold defaults documented after decision | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Threshold defaults documented after decision | `DEC-TA2-SAN-THR` | PARTIALLY_IMPLEMENTED | PARTIAL |

### 10 Excel Import & Export — `TA2-XIE-*` (annex §11)

- **Business objective:** Bulk spreadsheet exchange incl. ~5,000-item catalog load, honest about FE scale
- **Screens (found under `src/app/(erp)`):** Dense-list headers: `/items`, `/spare-parts`, `/suppliers`, `/customers`, purchasing & sales lists (never detail pages)
- **Upstream:** Current list filters, CVP visibility, item/spare field maps
- **Downstream:** Catalog creates/updates; activity log
- **Status transitions:** Import: template → upload → validate → preview → confirm → committed
- **Reports / outputs:** Export file; import preview / error report
- **Permissions / approval:** Columns limited by CVP; server field-level AuthZ → CR-AUTH-01
- **Capability status (trace §8.1):** IMPLEMENTED_FE (CSV)

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-XIE-01-01` | Export current filtered dataset (Excel/CSV) | ↑ module | ↑ | Export | Format CSV vs xlsx open | ↑ | ↑ | ↑ | ↑ | ↑ | Filtered export produces real file | `DEC-TA2-XIE-FMT` | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-XIE-01-02` | Export only approved / permitted columns | ↑ module | ↑ | Export | CVP-masked columns | ↑ | ↑ | ↑ | ↑ | ↑ | Filtered export produces real file | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-01-03` | Success only after real file produced | ↑ module | ↑ | Export | No fake success | ↑ | ↑ | ↑ | ↑ | ↑ | Filtered export produces real file | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-01-04` | Bilingual EN/AR headers | ↑ module | ↑ | Export | Where module bilingual | ↑ | ↑ | ↑ | ↑ | ↑ | Filtered export produces real file | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-02-01` | Template download (min. items / spare parts) | ↑ module | ↑ | Download template; upload; confirm | — | ↑ | ↑ | ↑ | ↑ | ↑ | Template → validate → preview → confirm | — | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-02-02` | Parse, validate, preview creates/updates/errors | ↑ module | ↑ | Download template; upload; confirm | Row validation before commit | ↑ | ↑ | ↑ | ↑ | ↑ | Template → validate → preview → confirm | — | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-02-03` | Bulk import ~5,000 items | ↑ module | ↑ | Download template; upload; confirm | Browser OK; durable concurrent 5k+ is BACKEND_DEPENDENCY (CR-SCALE-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Template → validate → preview → confirm | — | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-02-04` | Row-level errors without aborting preview | ↑ module | ↑ | Download template; upload; confirm | — | ↑ | ↑ | ↑ | ↑ | ↑ | Template → validate → preview → confirm | — | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-02-05` | Commit only after explicit confirmation | ↑ module | ↑ | Download template; upload; confirm | — | ↑ | ↑ | ↑ | ↑ | ↑ | Template → validate → preview → confirm | — | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-02-06` | Explicit duplicate policy skip/update/reject | ↑ module | ↑ | Download template; upload; confirm | No silent policy | ↑ | ↑ | ↑ | ↑ | ↑ | Template → validate → preview → confirm | `DEC-TA2-XIE-DUP` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-XIE-02-07` | No fake import success; honest unavailable dialog | ↑ module | ↑ | Download template; upload; confirm | — | ↑ | ↑ | ↑ | ↑ | ↑ | Template → validate → preview → confirm | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-02-08` | Import batch activity log (actor + ISO + counts) | ↑ module | ↑ | Download template; upload; confirm | — | ↑ | ↑ | ↑ | ↑ | ↑ | Template → validate → preview → confirm | — | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-02-09` | Server-validated import API | ↑ module | ↑ | Download template; upload; confirm | BACKEND_DEPENDENCY (CR-SCALE-01 + CR-AUTH-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Template → validate → preview → confirm | — | NOT_IMPLEMENTED | BLOCKED |
| `TA2-XIE-03-01` | Items / catalog entity | ↑ module | ↑ | Import / export entity | Field map aligned with catalog model | ↑ | ↑ | ↑ | ↑ | ↑ | Entity supported | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-03-02` | Spare parts entity | ↑ module | ↑ | Import / export entity | Field map aligned with catalog model | ↑ | ↑ | ↑ | ↑ | ↑ | Entity supported | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-03-03` | Additional entities (suppliers, customers…) | ↑ module | ↑ | Import / export entity | Field map aligned with catalog model | ↑ | ↑ | ↑ | ↑ | ↑ | Entity supported | `DEC-TA2-XIE-ENT` | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-AC-01` | Filtered export produces real file | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Filtered export produces real file | `DEC-TA2-XIE-FMT` | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-AC-02` | Import template → validate → preview → confirm | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Import template → validate → preview → confirm | — | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-AC-03` | 5,000-item use case documented with scale honesty | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | 5,000-item use case documented with scale honesty | — | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-AC-04` | Duplicate policy follows decision | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Duplicate policy follows decision | `DEC-TA2-XIE-DUP` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-XIE-AC-05` | Cost/price export columns respect Module 12 | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Cost/price export columns respect Module 12 | — | NOT_IMPLEMENTED | PASS |

### 11 Supplier Price History — `TA2-SPH-*` (annex §12)

- **Business objective:** Retain/report supplier purchase prices over time per item × supplier
- **Screens (found under `src/app/(erp)`):** `/supplier-purchase-prices`, `/supplier-purchase-prices/[id]`; tabs on `/suppliers/[id]`, `/spare-parts/[id]`
- **Upstream:** Posted PO / PI / import shipments
- **Downstream:** PFI-03 supplier analysis context; supplier scorecards
- **Status transitions:** Captured only from posted docs (draft/cancelled/void excluded)
- **Reports / outputs:** Price history, trend, last/min/max/avg, comparison, export
- **Permissions / approval:** Gated by CVP `supplier_commercial` (FE mask; server → CR-AUTH-01)
- **Capability status (trace §8.1):** IMPLEMENTED_FE

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-SPH-01-01` | Item identity | ↑ module | ↑ | View history row | Captured field | ↑ | ↑ | ↑ | ↑ | ↑ | Field on every history row | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-01-02` | Supplier identity | ↑ module | ↑ | View history row | Captured field | ↑ | ↑ | ↑ | ↑ | ↑ | Field on every history row | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-01-03` | Unit price | ↑ module | ↑ | View history row | Captured field | ↑ | ↑ | ↑ | ↑ | ↑ | Field on every history row | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-01-04` | Currency | ↑ module | ↑ | View history row | Captured field | ↑ | ↑ | ↑ | ↑ | ↑ | Field on every history row | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-01-05` | Quantity (from document line) | ↑ module | ↑ | View history row | Captured field | ↑ | ↑ | ↑ | ↑ | ↑ | Field on every history row | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-01-06` | Source document (PO/PI/shipment/manual) | ↑ module | ↑ | View history row | Captured field | ↑ | ↑ | ↑ | ↑ | ↑ | Field on every history row | `DEC-TA2-SPH-MAN` | IMPLEMENTED_FE | PASS |
| `TA2-SPH-01-07` | Effective / document date | ↑ module | ↑ | View history row | Captured field | ↑ | ↑ | ↑ | ↑ | ↑ | Field on every history row | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-01-08` | Recorded-by + recorded-at ISO | ↑ module | ↑ | View history row | Captured field | ↑ | ↑ | ↑ | ↑ | ↑ | Field on every history row | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-02-01` | Append rows; never overwrite prior prices | ↑ module | ↑ | Filter / query / export | Append-only | ↑ | ↑ | ↑ | ↑ | ↑ | Append rows; never overwrite prior prices | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-02-02` | Auto-capture from posted purchasing documents | ↑ module | ↑ | Filter / query / export | Posted docs only | ↑ | ↑ | ↑ | ↑ | ↑ | Auto-capture from posted purchasing documents | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-02-03` | Manual price observations if approved | ↑ module | ↑ | Filter / query / export | Authorized entry only | ↑ | ↑ | ↑ | ↑ | ↑ | Manual price observations if approved | `DEC-TA2-SPH-MAN` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-SPH-02-04` | Query by item, supplier, item+supplier | ↑ module | ↑ | Filter / query / export | — | ↑ | ↑ | ↑ | ↑ | ↑ | Query by item, supplier, item+supplier | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-02-05` | Trend / last / min / max / average in range | ↑ module | ↑ | Filter / query / export | Informational, not valuation | ↑ | ↑ | ↑ | ↑ | ↑ | Trend / last / min / max / average in range | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-02-06` | Distinguish from selling-price history and landed cost | ↑ module | ↑ | Filter / query / export | ≠ TA-31 sell history | ↑ | ↑ | ↑ | ↑ | ↑ | Distinguish from selling-price history and landed cost | — | IMPLEMENTED_FE | PASS |
| `TA2-SPH-02-07` | Visibility subject to Module 12 | ↑ module | ↑ | Filter / query / export | FE mask; server BACKEND_DEPENDENCY (CR-AUTH-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Visibility subject to Module 12 | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SPH-02-08` | Durable shared history across users/devices | ↑ module | ↑ | Filter / query / export | BACKEND_DEPENDENCY (CR-SCALE-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Durable shared history across users/devices | — | NOT_IMPLEMENTED | BLOCKED |
| `TA2-SPH-AC-01` | History retained per item and supplier | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | History retained per item and supplier | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SPH-AC-02` | Prior rows not overwritten | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Prior rows not overwritten | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SPH-AC-03` | Filters by item and/or supplier work | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Filters by item and/or supplier work | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SPH-AC-04` | No confusion with sell-price/FX history | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | No confusion with sell-price/FX history | — | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SPH-AC-05` | Cost-restricted roles cannot view supplier prices | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Cost-restricted roles cannot view supplier prices | — | PARTIALLY_IMPLEMENTED | PASS |

### 12 Cost Visibility & Financial Permissions — `TA2-CVP-*` (annex §13)

- **Business objective:** Restrict who sees costs, margins, supplier terms, partner capital
- **Screens (found under `src/app/(erp)`):** `/settings/cost-visibility` (+ every financial surface; `/settings/users`)
- **Upstream:** Session user / role (demo personas)
- **Downstream:** All PFI, SPH, PFD, PIC surfaces and exports
- **Status transitions:** Permission granted / revoked
- **Reports / outputs:** Masked UI / denied states; filtered exports
- **Permissions / approval:** Grant authority DEC-TA2-CVP-AUTH; enforcement → CR-AUTH-01 (BACKEND_DEPENDENCY)
- **Capability status (trace §8.1):** IMPLEMENTED_FE (mask)

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-CVP-01-01` | Item / product cost class | ↑ module | ↑ | Configure class | Protected data class | ↑ | ↑ | ↑ | ↑ | ↑ | Class defined and maskable | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-01-02` | Profitability metrics class | ↑ module | ↑ | Configure class | Protected data class | ↑ | ↑ | ↑ | ↑ | ↑ | Class defined and maskable | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-01-03` | Supplier commercial terms class | ↑ module | ↑ | Configure class | Protected data class | ↑ | ↑ | ↑ | ↑ | ↑ | Class defined and maskable | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-01-04` | Partner / capital figures class | ↑ module | ↑ | Configure class | Protected data class | ↑ | ↑ | ↑ | ↑ | ↑ | Class defined and maskable | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-01-05` | Cash position details class (optional) | ↑ module | ↑ | Configure class | Protected data class | ↑ | ↑ | ↑ | ↑ | ↑ | Class defined and maskable | `DEC-TA2-CVP-CASH` | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-02-01` | Define permission keys / roles per class | ↑ module | ↑ | Switch persona / grant view | Keys FE; enforcement BACKEND_DEPENDENCY | ↑ | ↑ | ↑ | ↑ | ↑ | Define permission keys / roles per class | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-02-02` | Hide/mask cost and profit fields without permission | ↑ module | ↑ | Switch persona / grant view | UI mask | ↑ | ↑ | ↑ | ↑ | ↑ | Hide/mask cost and profit fields without permission | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-02-03` | Exclude protected columns from exports / import previews | ↑ module | ↑ | Switch persona / grant view | — | ↑ | ↑ | ↑ | ↑ | ↑ | Exclude protected columns from exports / import previews | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-02-04` | Block nav to profitability reports when unauthorized | ↑ module | ↑ | Switch persona / grant view | Honest denied state | ↑ | ↑ | ↑ | ↑ | ↑ | Block nav to profitability reports when unauthorized | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-02-05` | Do not claim browser hiding is tamper-proof | ↑ module | ↑ | Switch persona / grant view | Honesty copy | ↑ | ↑ | ↑ | ↑ | ↑ | Do not claim browser hiding is tamper-proof | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-02-06` | Grant authority follows Module 07 / admin policy | ↑ module | ↑ | Switch persona / grant view | + CR-AUTH-01 | ↑ | ↑ | ↑ | ↑ | ↑ | Grant authority follows Module 07 / admin policy | `DEC-TA2-CVP-AUTH`, `DEC-TA2-APW-OPS` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-CVP-02-07` | Server-side enforcement of same rules | ↑ module | ↑ | Switch persona / grant view | BACKEND_DEPENDENCY (CR-AUTH-01, CR-SCALE-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Server-side enforcement of same rules | — | NOT_IMPLEMENTED | BLOCKED |
| `TA2-CVP-AC-01` | Cost/profit fields hidden from unauthorized roles in UI | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Cost/profit fields hidden from unauthorized roles in UI | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-AC-02` | Exports omit protected fields for unauthorized | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Exports omit protected fields for unauthorized | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-AC-03` | Docs + UI state FE masking ≠ server security | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Docs + UI state FE masking ≠ server security | — | NOT_IMPLEMENTED | BLOCKED |
| `TA2-CVP-AC-04` | Partner capital screens respect visibility | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Partner capital screens respect visibility | — | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-AC-05` | Approval authority documented via decision | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Approval authority documented via decision | `DEC-TA2-CVP-AUTH` | NOT_IMPLEMENTED | PARTIAL |

### 13 Profitability Dashboard — `TA2-PFD-*` (annex §14)

- **Business objective:** Consolidated profitability cockpit across time and dimensions
- **Screens (found under `src/app/(erp)`):** `/reports/profitability-dashboard`
- **Upstream:** PFI-01/02/03, CSM-05, FY (03), CVP
- **Downstream:** Drill into `/reports/profit/*` and container reports
- **Status transitions:** None (report)
- **Reports / outputs:** KPI cards, charts, dimension tables
- **Permissions / approval:** KPIs hidden from unauthorized users (CVP); server → CR-AUTH-01
- **Capability status (trace §8.1):** IMPLEMENTED_FE

| ID | Phrase | Objective | Screens | Key actions | Fields / rules / calcs | Upstream | Downstream | Status transitions | Reports / outputs | Permissions / approval | Acceptance | Blocking DEC | Status (trace) | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `TA2-PFD-01-01` | Daily profitability summary | ↑ module | ↑ | Switch period view | Gross P, margin, markup per period | ↑ | ↑ | ↑ | ↑ | ↑ | View exists | `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-01-02` | Monthly profitability summary | ↑ module | ↑ | Switch period view | Gross P, margin, markup per period | ↑ | ↑ | ↑ | ↑ | ↑ | View exists | `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-01-03` | Annual / FY profitability summary | ↑ module | ↑ | Switch period view | Gross P, margin, markup per period | ↑ | ↑ | ↑ | ↑ | ↑ | View exists | `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-02-01` | Item profitability dimension | ↑ module | ↑ | Switch dimension | Consumes PFI / CSM-05 calcs | ↑ | ↑ | ↑ | ↑ | ↑ | Dimension available subject to trace decisions | `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-02-02` | Supplier profitability dimension | ↑ module | ↑ | Switch dimension | Consumes PFI / CSM-05 calcs | ↑ | ↑ | ↑ | ↑ | ↑ | Dimension available subject to trace decisions | `DEC-TA2-PFI-SUP`, `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-PFD-02-03` | Customer profitability dimension | ↑ module | ↑ | Switch dimension | Consumes PFI / CSM-05 calcs | ↑ | ↑ | ↑ | ↑ | ↑ | Dimension available subject to trace decisions | `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-02-04` | Container profitability dimension | ↑ module | ↑ | Switch dimension | Consumes PFI / CSM-05 calcs | ↑ | ↑ | ↑ | ↑ | ↑ | Dimension available subject to trace decisions | `DEC-TA2-CSM-TRACE`, `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PARTIAL |
| `TA2-PFD-03-01` | Gross profit, margin %, markup % correctly labeled | ↑ module | ↑ | Filter / drill | — | ↑ | ↑ | ↑ | ↑ | ↑ | Gross profit, margin %, markup % correctly labeled | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-02` | Date-range / FY filters | ↑ module | ↑ | Filter / drill | — | ↑ | ↑ | ↑ | ↑ | ↑ | Date-range / FY filters | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-03` | KPI cards + drill-down | ↑ module | ↑ | Filter / drill | — | ↑ | ↑ | ↑ | ↑ | ↑ | KPI cards + drill-down | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-04` | Respect Module 12 visibility | ↑ module | ↑ | Filter / drill | — | ↑ | ↑ | ↑ | ↑ | ↑ | Respect Module 12 visibility | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-05` | Do not present cash collections as profit | ↑ module | ↑ | Filter / drill | — | ↑ | ↑ | ↑ | ↑ | ↑ | Do not present cash collections as profit | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-06` | Honest incomplete / estimate states when cost incomplete | ↑ module | ↑ | Filter / drill | — | ↑ | ↑ | ↑ | ↑ | ↑ | Honest incomplete / estimate states when cost incomplete | `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-07` | Charts follow design-system rules | ↑ module | ↑ | Filter / drill | — | ↑ | ↑ | ↑ | ↑ | ↑ | Charts follow design-system rules | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-08` | Multi-user durable aggregates | ↑ module | ↑ | Filter / drill | BACKEND_DEPENDENCY (CR-SCALE-01) | ↑ | ↑ | ↑ | ↑ | ↑ | Multi-user durable aggregates | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-AC-01` | Daily, monthly, annual views exist | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Daily, monthly, annual views exist | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-AC-02` | Item/supplier/customer/container dimensions available | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Item/supplier/customer/container dimensions available | `DEC-TA2-PFI-SUP`, `DEC-TA2-CSM-TRACE` | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-AC-03` | Margin and markup shown and labeled | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Margin and markup shown and labeled | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-AC-04` | Unauthorized users do not see KPIs | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Unauthorized users do not see KPIs | — | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-AC-05` | Incomplete cost → honest estimate/blocked net | Acceptance | ↑ | UAT | — | ↑ | ↑ | ↑ | ↑ | ↑ | Incomplete cost → honest estimate/blocked net | `DEC-TA2-COST-01` | NOT_IMPLEMENTED | PASS |

## 4. Not blocked by any decision, still not verified (candidates for next work)

These IDs cite no `DEC-TA2-*`, and traceability §8.2 does not show them as implemented. Any FINAL-matrix PASS is shown for context only. It is not verification.

| ID | Phrase | Status (trace) | Final |
|---|---|---|---|
| `TA2-PFI-01-02` | Gross margin % and markup % per item | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PFI-01-04` | Filter by item, category/brand, warehouse, date range | NOT_IMPLEMENTED | PASS |
| `TA2-PFI-01-06` | Drill-down to contributing sales/return documents | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PFI-AC-01` | Margin and markup both available, correctly labeled | NOT_IMPLEMENTED | PASS |
| `TA2-PFI-AC-02` | Customer & item profitability: date range + drill-down | NOT_IMPLEMENTED | PASS |
| `TA2-PFI-AC-04` | Outstanding balances separate from profit | NOT_IMPLEMENTED | PASS |
| `TA2-FY-01` | Create fiscal year with start and end dates | NOT_IMPLEMENTED | PASS |
| `TA2-FY-02` | Display current fiscal year | NOT_IMPLEMENTED | PASS |
| `TA2-FY-03` | View previous fiscal years | NOT_IMPLEMENTED | PASS |
| `TA2-FY-05` | Prevent invalid definitions (end < start) | NOT_IMPLEMENTED | PASS |
| `TA2-FY-06` | Prevent overlapping fiscal-year ranges | NOT_IMPLEMENTED | PASS |
| `TA2-FY-07` | Report sales, purchases, expenses, profitability by FY | NOT_IMPLEMENTED | PASS |
| `TA2-FY-08` | Identify open vs closed fiscal years | NOT_IMPLEMENTED | PASS |
| `TA2-FY-AC-01` | Configurable non-calendar FY supported | NOT_IMPLEMENTED | PASS |
| `TA2-FY-AC-02` | Overlaps rejected | NOT_IMPLEMENTED | PASS |
| `TA2-FY-AC-03` | Open/closed state visible | NOT_IMPLEMENTED | PASS |
| `TA2-FY-AC-04` | Reports filterable by FY | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-02` | Cash balances | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-03` | Bank balances | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-04` | Customer receivables | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-05` | Supplier payables | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-09` | Reconciliation status | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-01-10` | Closing date | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-02-01` | Create opening balances for the new FY | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-02-02` | Link opening balances to previous FY closing | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-02-03` | Verify opening values match approved closing | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-02-04` | Maintain historical visibility of previous year | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-02-05` | Prevent accidental duplicate opening balances | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-AC-01` | Close produces immutable snapshot (FE append-only; BE durable) | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-AC-02` | Opening matches closing or variance approved | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-AC-03` | Duplicate close/open blocked | NOT_IMPLEMENTED | PASS |
| `TA2-FYC-AC-04` | Prior year historically visible | NOT_IMPLEMENTED | PASS |
| `TA2-PIC-01-01` | Partner ID | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-02` | Full name | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-03` | Phone | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-04` | Email (optional) | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-05` | Address (optional) | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-06` | Entry date | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-07` | Status | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-01-08` | Notes | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-01` | Partner | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-02` | Contribution amount | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-03` | Contribution date | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-04` | Payment method | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-05` | Related cash/bank account | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-06` | Reference number | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-07` | Notes | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-08` | Transaction status | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-09` | Multiple contributions per partner | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-10` | Do not overwrite historical contributions | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-02-11` | Cash impact posts as financing inflow | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-01` | Total company capital | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-02` | Capital by partner | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-05` | Withdrawals by partner | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-07` | Historical capital changes | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-07-08` | Annual partner performance statement | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-AC-03` | Contribution history append-only | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-PIC-AC-06` | Statement distinguishes capital/entitlement/distributed/withdrawn | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-01` | Container ID | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-02` | Container number | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-04` | PO / shipment reference | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-05` | Shipping company | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-06` | Origin | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-07` | Destination | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-08` | Departure date | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-09` | Expected arrival date | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-10` | Actual arrival date | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-11` | Customs status | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-12` | Container status | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-01-13` | Notes | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-02-02` | Maintain status history with dates and notes | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-03-01` | Items, codes, descriptions | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-02` | Quantities, units | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-03` | Purchase prices & currency | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-04` | PO references | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-06` | Expected vs received quantities | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-03-07` | Damaged / missing quantities | PARTIALLY_IMPLEMENTED | PARTIAL |
| `TA2-CSM-04-01` | Record container costs by type | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-04-02` | Allocate shared costs with explicit method | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-04-04` | Do not invent a new default allocation method | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-02` | Expected arrivals | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-03` | Delayed shipments | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-04` | Total import costs | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-05` | Cost by container | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-07` | Item quantities by container | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-08` | Supplier shipments | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-06-09` | Received vs expected quantities | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CSM-AC-01` | Profile fields capturable | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-AC-03` | Contents expected/received variance visible | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-AC-04` | Costs allocate via Annex 01 methods | NOT_IMPLEMENTED | PASS |
| `TA2-CSM-AC-06` | §7.6 reports available | NOT_IMPLEMENTED | PASS |
| `TA2-APW-AC-02` | Status model consistent | PARTIAL (FE) | PASS |
| `TA2-APW-AC-03` | Full approval record retained | PARTIAL (FE) | PASS |
| `TA2-APW-AC-04` | UI labels FE-local vs server-enforced | PARTIAL (FE) | PASS |
| `TA2-APW-AC-05` | §8.6 reports available | PARTIAL (FE) | PASS |
| `TA2-IDA-01-01` | Item photos | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-01-02` | Product catalogues in PDF | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-01-03` | Product certificates | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-01-04` | Supplier invoices (item-related copies) | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-02-01` | Upload / attach files by category | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-02-02` | List, preview, download, remove per visibility | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-02-03` | Metadata: name, type, size, category, uploaded-by, uploaded-at ISO | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-02-06` | Activity log for attach/remove | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-02-07` | Multiple attachments per category | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-IDA-AC-01` | Photos, PDF catalogues, certificates, supplier invoices supported | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-AC-02` | Metadata + actor/time on every attach/remove | NOT_IMPLEMENTED | PASS |
| `TA2-IDA-AC-05` | Persistence limitation disclosed until CR-DOC-01 | NOT_IMPLEMENTED | PASS |
| `TA2-SAN-AC-01` | Four alert types generatable from supported data | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SAN-AC-02` | Alerts deep-link to record | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SAN-AC-03` | Ack/dismiss does not erase source | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SAN-AC-04` | No external push claimed without messaging CR | PARTIALLY_IMPLEMENTED | BLOCKED |
| `TA2-XIE-01-02` | Export only approved / permitted columns | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-01-03` | Success only after real file produced | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-01-04` | Bilingual EN/AR headers | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-02-01` | Template download (min. items / spare parts) | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-02-02` | Parse, validate, preview creates/updates/errors | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-02-04` | Row-level errors without aborting preview | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-02-05` | Commit only after explicit confirmation | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-02-07` | No fake import success; honest unavailable dialog | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-02-08` | Import batch activity log (actor + ISO + counts) | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-03-01` | Items / catalog entity | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-03-02` | Spare parts entity | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-XIE-AC-02` | Import template → validate → preview → confirm | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-AC-03` | 5,000-item use case documented with scale honesty | NOT_IMPLEMENTED | PASS |
| `TA2-XIE-AC-05` | Cost/price export columns respect Module 12 | NOT_IMPLEMENTED | PASS |
| `TA2-SPH-AC-01` | History retained per item and supplier | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SPH-AC-02` | Prior rows not overwritten | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SPH-AC-03` | Filters by item and/or supplier work | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SPH-AC-04` | No confusion with sell-price/FX history | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-SPH-AC-05` | Cost-restricted roles cannot view supplier prices | PARTIALLY_IMPLEMENTED | PASS |
| `TA2-CVP-01-01` | Item / product cost class | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-01-02` | Profitability metrics class | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-01-03` | Supplier commercial terms class | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-01-04` | Partner / capital figures class | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-02-02` | Hide/mask cost and profit fields without permission | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-02-03` | Exclude protected columns from exports / import previews | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-02-04` | Block nav to profitability reports when unauthorized | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-02-05` | Do not claim browser hiding is tamper-proof | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-AC-01` | Cost/profit fields hidden from unauthorized roles in UI | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-AC-02` | Exports omit protected fields for unauthorized | NOT_IMPLEMENTED | PASS |
| `TA2-CVP-AC-03` | Docs + UI state FE masking ≠ server security | NOT_IMPLEMENTED | BLOCKED |
| `TA2-CVP-AC-04` | Partner capital screens respect visibility | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-01` | Gross profit, margin %, markup % correctly labeled | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-02` | Date-range / FY filters | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-03` | KPI cards + drill-down | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-04` | Respect Module 12 visibility | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-05` | Do not present cash collections as profit | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-03-07` | Charts follow design-system rules | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-AC-01` | Daily, monthly, annual views exist | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-AC-03` | Margin and markup shown and labeled | NOT_IMPLEMENTED | PASS |
| `TA2-PFD-AC-04` | Unauthorized users do not see KPIs | NOT_IMPLEMENTED | PASS |

Count: 151.

---
Draft. Not a contractual document. The annex remains authoritative.
