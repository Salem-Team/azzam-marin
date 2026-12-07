# الملحق رقم (2) — Technical Annex 02

# Financial Intelligence, Partners Capital, Import & Container Management, Approvals & Advanced Operations

> **Document ID:** `TECHNICAL_ANNEX_02`  
> **Status:** **Scope-definition reference for the next implementation phase** — pending written commercial / client approval before it binds delivery schedule or fee.  
> **Authority:** Defines **additional** functional and technical requirements beyond الملحق رقم (1).  
> **Does not replace:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) (Annex 01 remains the original contractual source and is **unchanged** by this document).  
> **Architecture in force:** Frontend-only Next.js + browser persistence, unless an explicitly approved Change Request (e.g. CR-SCALE-01, CR-AUTH-01) changes it.  
> **Language:** English technical specification (bilingual UI/runtime rules from the design system still apply). Arabic headings retained for annex numbering continuity.  
> **Related:** [`REQUIREMENTS_TRACEABILITY.md`](./REQUIREMENTS_TRACEABILITY.md) · [`PROJECT_COMPLIANCE_RULES.md`](./PROJECT_COMPLIANCE_RULES.md) · [`ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md`](./ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md) · [`change-requests/`](./change-requests/)  
> **Traceability prefix:** `TA2-*` (never collide with Annex 01 `TA-*`)

---

## 0. Document control

| Field | Value |
|-------|--------|
| Project | AZZAM MARINE ERP |
| Annex | Technical Annex 02 |
| Created | 2026-12-07 |
| Purpose | Formal incorporation of Financial Intelligence, Cash Flow, Fiscal Year, Partners Capital, Container Management, Approval Workflow, Item Documents, Smart Alerts, Excel Import/Export, Supplier Price History, Cost Visibility permissions, and Profitability Dashboard requirements |
| Implementation in this task | **None** — documentation and scope definition only |
| Completeness correction | **2026-12-07** — Modules 09–13 added; Module 08 truncation note removed; coverage matrix added |
| Supersedes | Nothing in Annex 01 |
| Commercial adoption | **Pending** — do not treat as schedule/fee-binding until written approval (`CR-ANNEX-02`) |

### 0.1 Relationship to Annex 01

| Topic | Rule |
|-------|------|
| Annex 01 | Retains original contractual authority; do not rewrite or silently amend it |
| Annex 02 | Additional business scope for the next phase |
| Overlap | Where Annex 02 extends a capability already named in Annex 01 (e.g. profit reports, shipment/container fields, import cost allocation, item photo), Annex 02 **refines acceptance and depth** without deleting Annex 01 meaning |
| Conflicts | If Annex 02 and Annex 01 conflict, record the conflict explicitly; do not silently pick an interpretation — escalate for client confirmation |
| Out-of-scope absorption | Implementing Annex 02 modules without written approval is a **Change Request** against the Annex 01 commercial envelope |

### 0.2 Architecture and honesty rules (mandatory)

1. Do **not** claim that a frontend UI provides actual backend security, multi-user synchronization, permanent durable document storage, or server-enforced financial controls.
2. Do **not** introduce or authorize backend development **implicitly**. Backend-dependent capabilities must be labeled and tied to an approved CR when required.
3. Classify every requirement using this vocabulary:
   - **Frontend-compatible** — honest browser-local workflow under current architecture.
   - **Partially frontend-compatible** — UI/calculations possible; durability, scale, multi-user, or enforcement incomplete.
   - **Backend / Change Request dependent** — requires approved architecture CR (persistence, AuthZ, object storage, GL, etc.).
   - **Awaiting client decision** — blocked on an explicit `DEC-TA2-*` confirmation; do not invent the policy.
4. Cash flow ≠ net profit. Sales revenue ≠ profit. Markup ≠ gross margin. Partner ownership % ≠ sales share.
5. Do **not** invent a complete double-entry general ledger, inventory valuation engine (WAC/FIFO/specific identification), or lot/batch traceability model if Annex 01 / approved accounting policy does not already define one — document the **decision required**.

### 0.3 Current baseline relevant to Annex 02 (inspection summary)

| Area | Annex 01 / current FE posture | Implication for Annex 02 |
|------|-------------------------------|---------------------------|
| Profit reports | Annex 01 § تقارير الأرباح; FE has honesty-limited gross estimates (`dashboard-metrics`, `/reports/profit`) | Module 01 deepens dimensionality; net profit still depends on complete cost capture |
| Inventory valuation | Catalog / landed-cost fields × qty estimates; **no** formal WAC/FIFO/lot engine | Cost-basis decision required (`DEC-TA2-COST-01`) |
| Cash / bank | Annex 01 §10; FE receipts/payments/transfers exist | Module 02 builds cash-flow statements from posted cash movements |
| Fiscal year | **Not** defined in Annex 01 | Module 03–04 are new |
| Partners / capital | **Not** defined in Annex 01 | Module 05 is new |
| Containers / shipments | Annex 01 §6.2 + §33 allocation; FE import shipments exist with limited statuses | Module 06 extends lifecycle, costs, profitability, reports |
| Approvals | Pricing / sensitive ops implied; no configurable approval engine; FE stocktaking “approval” is local only | Module 07 is new; server enforcement needs CR-AUTH-01 |
| Item attachments | Annex 01 item photo; FE item/spare attachments are browser-local | Module 08 extends categories; durable storage needs CR |

---

## 1. Scope of Technical Annex 02

Annex 02 covers **13 capability areas** organized as formal modules:

| # | Capability / Module | Trace prefix |
|---|---------------------|--------------|
| 01 | Profitability & Financial Intelligence | `TA2-PFI-*` |
| 02 | Cash Flow Management | `TA2-CFM-*` |
| 03 | Fiscal Year Management | `TA2-FY-*` |
| 04 | Fiscal Year Closing & Opening Balances | `TA2-FYC-*` |
| 05 | Partners & Investors Capital Management | `TA2-PIC-*` |
| 06 | Container & Shipment Management | `TA2-CSM-*` |
| 07 | Approval Workflow Management | `TA2-APW-*` |
| 08 | Item Documents & Attachments Management | `TA2-IDA-*` |
| 09 | Smart Alerts & Notifications | `TA2-SAN-*` |
| 10 | Excel Import & Export | `TA2-XIE-*` |
| 11 | Supplier Price History | `TA2-SPH-*` |
| 12 | Cost Visibility & Financial Permissions | `TA2-CVP-*` |
| 13 | Profitability Dashboard | `TA2-PFD-*` |

---

## 2. MODULE 01 — Profitability & Financial Intelligence

**Purpose:** Enable management to understand **actual profitability** and **where profits originate**, without confusing revenue, cash, markup, or margin.

### 2.1 Business principles

| Principle | Rule |
|-----------|------|
| Revenue ≠ profit | Customer sales totals are not customer profit |
| Cash ≠ profit | Collections affect cash flow (Module 02), not automatically accounting profit |
| Gross vs net | Gross profit requires attributable COGS; net profit requires all approved attributable costs |
| Margin vs markup | **Must not** label markup as profit margin (see formulas) |

### 2.2 Profitability formulas (normative)

Given:

- \(C\) = approved unit / attributable cost (cost basis — see §2.6)
- \(S\) = selling price / attributable sales revenue (net of returns/discounts as defined)
- \(P = S - C\) = gross profit **amount**

Then:

| Metric | Formula | Example (C=100, S=140) |
|--------|---------|-------------------------|
| Gross profit amount | \(P = S - C\) | 40 EGP |
| **Gross profit margin** (on selling price) | \(P \div S \times 100\) | **28.57%** |
| **Markup** (on cost) | \(P \div C \times 100\) | **40%** |

**Client example note:** The client narrative describing “40% profit” matches **markup on cost**, not gross margin on selling price. The system **must** display both metrics with correct labels and must **never** present markup as “profit margin”.

### 2.3 Profit per item / product — `TA2-PFI-01`

#### Requirements

| ID | Requirement |
|----|-------------|
| TA2-PFI-01-01 | Calculate gross profit amount per item for a selected date range |
| TA2-PFI-01-02 | Calculate gross profit margin % and markup % per item using §2.2 formulas |
| TA2-PFI-01-03 | Use the **approved cost basis** (see §2.6) and relevant posted sales / return / cost data |
| TA2-PFI-01-04 | Support filtering by item, category/brand (where catalog supports), warehouse (if stock dimension is used), and date range |
| TA2-PFI-01-05 | Show quantities sold, returns, net quantity, net revenue, attributable COGS, gross profit, margin %, markup % |
| TA2-PFI-01-06 | Drill-down from item profit row to contributing sales / return documents |

#### Inputs / outputs

| Inputs | Outputs |
|--------|---------|
| Posted sales invoices & returns in range | Per-item profitability table / export |
| Approved cost basis values | Totals and % metrics |
| Catalog identity (code, name EN/AR) | Drill-down document list |

#### Acceptance criteria

1. For cost 100 and sell 140, margin shows ~28.57% and markup shows 40%, distinctly labeled.
2. Credit sales still count toward revenue/profit when invoiced (cash timing is Module 02).
3. Returns reduce revenue and reverse attributable COGS per policy (`DEC-TA2-PFI-RET`).
4. Items without an approved cost show **unavailable / incomplete cost** — do not invent profit.

### 2.4 Profitability by customer — `TA2-PFI-02`

#### Required report fields

- Customer name and code  
- Total sales  
- Sales returns  
- Discounts  
- Attributable COGS  
- Other attributable costs (only if supported and approved)  
- Gross profit  
- Net profit (**only** where all required costs are available; otherwise mark incomplete)  
- Profit margin  
- Outstanding balances (**separate** from profitability)  
- Date range  

#### Requirements

| ID | Requirement |
|----|-------------|
| TA2-PFI-02-01 | Provide customer profitability report with the fields above |
| TA2-PFI-02-02 | Do not treat customer revenue as customer profit |
| TA2-PFI-02-03 | Allow filter by customer, item, and other supported dimensions (project if/when a project dimension exists — currently **not** in Annex 01; see `DEC-TA2-PFI-DIM`) |
| TA2-PFI-02-04 | Display AR outstanding separately from profit metrics |
| TA2-PFI-02-05 | Define treatment of returns, discounts, and customer-specific expenses |

#### Treatment rules (default pending client confirmation)

| Element | Default treatment pending `DEC-TA2-PFI-RET` / `DEC-TA2-PFI-DISC` |
|---------|------------------------------------------------------------------|
| Sales returns | Reduce sales revenue; reverse attributable COGS for returned qty |
| Line/header discounts | Reduce net sales revenue before margin |
| Customer-specific expenses | Include in **net** profit only if explicitly captured and approved as attributable; otherwise exclude and label net as N/A |
| Outstanding balances | From AR projection; never mixed into profit totals |

#### Acceptance criteria

1. Example pattern “sales 500,000 / attributable profit 120,000” is reproducible from posted docs + cost basis.
2. UI copy distinguishes Gross vs Net and hides false precision when costs are incomplete.

### 2.5 Profitability by supplier — `TA2-PFI-03`

#### Purpose

Analyze profitability **associated with goods purchased from each supplier** (realized sell-through), **not** by merely ranking purchase prices.

#### Required information

- Supplier  
- Items supplied  
- Purchase quantities  
- Historical purchase costs  
- Sales revenue attributable to supplied goods  
- COGS  
- Allocated import / landed costs where applicable  
- Gross profit & margin  
- Returns and adjustments  

#### Distinctions (mandatory)

| Concept | Meaning |
|---------|---------|
| Supplier purchase price | Price paid / ordered from supplier |
| Product cost | Approved cost basis after landing/allocation rules |
| Product selling price | Price on sales documents |
| Realized supplier-associated profitability | Profit from sales of goods **traced** to that supplier’s supply |

#### Traceability method & limitation

| ID | Requirement |
|----|-------------|
| TA2-PFI-03-01 | Produce supplier-associated profitability using an explicit inventory→sales trace method |
| TA2-PFI-03-02 | Document behavior for **mixed stock** from multiple suppliers |
| TA2-PFI-03-03 | If exact lot/supplier traceability is unsupported by the inventory model, do **not** fabricate exact profitability — expose limitation and require design decision |

**Current model limitation (baseline):** The FE inventory ledger does **not** implement supplier-lot / specific-identification layers. Exact “this unit came from Supplier Yalume” sell-through is **not** guaranteed.

**Allowed interim methods (must be labeled; client chooses via `DEC-TA2-PFI-SUP`):**

| Method | Description | Honesty label |
|--------|-------------|---------------|
| A. Specific identification / lot | Track receipt lot → sale consumption | Exact (requires data-model CR) |
| B. Document linkage | Attribute sales only when PO/shipment/supplier link exists on the stock movement | Partial exactness |
| C. Proportional attribution | Attribute COGS/sales by share of receipts in period | Approximate — must be labeled |

#### Acceptance criteria

1. System never claims “exact supplier profit” under method C.
2. Purchase price comparison alone is insufficient for the report.

### 2.6 Cost-basis decision — `DEC-TA2-COST-01`

Annex 01 requires landed / final item cost via import allocation (§6.3, §33) and profit reports using recorded data, but **does not** mandate WAC, FIFO, LIFO, or specific identification as the perpetual valuation method.

| Option | Description | Status |
|--------|-------------|--------|
| Catalog / last purchase / last landed cost | Present FE practice for estimates | Available as estimate; not full accounting valuation |
| Weighted average cost (WAC) | Moving average after receipts/landed updates | **Not implemented** — requires design + likely backend |
| FIFO layers | Consume oldest receipt costs | **Not implemented** |
| Specific identification | Lot/container/supplier layers | **Not implemented** |

**Annex 02 rule:** Until `DEC-TA2-COST-01` is approved, profitability modules must:

1. State which cost field is used.  
2. Mark reports as **estimate** if using catalog/last-landed without a formal valuation engine.  
3. Block “net profit” claims when required cost components are missing.

### 2.7 Module 01 — architecture capability matrix

| Capability | FE under current architecture | Backend / CR dependency |
|------------|-------------------------------|-------------------------|
| Gross profit screens from posted SI/SR + cost fields | Yes (demo/local) | Durable multi-user reporting → CR-SCALE-01 |
| Exact supplier lot profitability | No (model gap) | Inventory lot model + persistence CR |
| Auditable immutable profit statements | No | Server ledger + AuthZ |
| Project dimension | Not in Annex 01 | Client confirmation `DEC-TA2-PFI-DIM` |

### 2.8 Module 01 — acceptance summary

| ID | Statement |
|----|-----------|
| TA2-PFI-AC-01 | Margin and markup are both available and correctly labeled |
| TA2-PFI-AC-02 | Customer & item profitability support date range + drill-down |
| TA2-PFI-AC-03 | Supplier profitability uses a documented attribution method with honesty labels |
| TA2-PFI-AC-04 | Outstanding balances are separate from profit |
| TA2-PFI-AC-05 | No false net-profit when costs incomplete |

---

## 3. MODULE 02 — Cash Flow Management

**Purpose:** Show how much money came in, went out, and what remains — **distinct from net profit**.

### 3.1 Formula (normative)

\[
\text{Closing Cash Balance} = \text{Opening Cash Balance} + \text{Total Cash Inflows} - \text{Total Cash Outflows}
\]

### 3.2 Cash inflows — `TA2-CFM-01`

| ID | Inflow type |
|----|-------------|
| TA2-CFM-01-01 | Customer collections (posted receipts) |
| TA2-CFM-01-02 | Cash sales (only the cash portion actually collected) |
| TA2-CFM-01-03 | Other recorded receipts |
| TA2-CFM-01-04 | Other supported financial inflows (explicitly classified) |

**Rule:** Credit sales are **not** cash inflows until collection is recorded.

### 3.3 Cash outflows — `TA2-CFM-02`

| ID | Outflow type |
|----|-------------|
| TA2-CFM-02-01 | Supplier payments |
| TA2-CFM-02-02 | Operating expenses (when recorded as cash/bank payments) |
| TA2-CFM-02-03 | Import and shipping payments |
| TA2-CFM-02-04 | Other recorded payments |
| TA2-CFM-02-05 | Other supported financial outflows |

**Rule:** Unpaid supplier invoices are **not** cash outflows until payment is recorded.

### 3.4 Cash position — `TA2-CFM-03`

| ID | Requirement |
|----|-------------|
| TA2-CFM-03-01 | Opening cash balance for the period |
| TA2-CFM-03-02 | Total inflows / total outflows |
| TA2-CFM-03-03 | Closing cash balance per formula |
| TA2-CFM-03-04 | Daily / monthly / annual cash-flow views |
| TA2-CFM-03-05 | Cash account / bank account breakdown where multi-account is supported |
| TA2-CFM-03-06 | Date filtering |
| TA2-CFM-03-07 | Transaction drill-down |

### 3.5 Internal transfers — `TA2-CFM-04`

| ID | Requirement |
|----|-------------|
| TA2-CFM-04-01 | Transfers between company cash/bank accounts must **not** be counted as external income or expense |
| TA2-CFM-04-02 | On consolidated company cash view, internal transfers net to zero |
| TA2-CFM-04-03 | On single-account view, transfer in/out appear as movements but are classified as **transfer**, not operating inflow/outflow |

### 3.6 Dependencies

- Annex 01 cashbox, banks, receipts, payments (`TA-10-*`, `TA-02-04-*`)  
- Import payment recording (purchasing / import costs)  
- Partner contributions / withdrawals (Module 05) — classify per policy so owner draws are not mislabeled as operating expense (`DEC-TA2-PIC-WD`)

### 3.7 Architecture capability matrix

| Capability | FE | Backend |
|------------|----|---------|
| Cash-flow report from posted FE movements | Yes | Multi-user durable CF statements → CR-SCALE-01 |
| Bank reconciliation feeds | Partial / not contracted here | External bank feeds = separate CR |
| Immutable period lock for cash | No (without fiscal close + AuthZ) | Modules 03–04 + CR-AUTH-01 |

### 3.8 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-CFM-AC-01 | Closing balance matches opening + in − out |
| TA2-CFM-AC-02 | Credit sales excluded from inflows until collected |
| TA2-CFM-AC-03 | Unpaid AP excluded from outflows until paid |
| TA2-CFM-AC-04 | Internal transfers not treated as P&L cash income/expense |
| TA2-CFM-AC-05 | UI states cash flow ≠ net profit |

---

## 4. MODULE 03 — Fiscal Year Management

**Purpose:** Define and manage the company’s financial years. Dates are **configurable**; January–December is illustrative only.

### 4.1 Requirements — `TA2-FY-*`

| ID | Requirement |
|----|-------------|
| TA2-FY-01 | Create fiscal year with start and end dates |
| TA2-FY-02 | Display current fiscal year |
| TA2-FY-03 | View previous fiscal years |
| TA2-FY-04 | Associate supported transactions with their financial period |
| TA2-FY-05 | Prevent invalid definitions (end &lt; start) |
| TA2-FY-06 | Prevent overlapping fiscal-year date ranges |
| TA2-FY-07 | Report sales, purchases, expenses, and profitability by fiscal year |
| TA2-FY-08 | Identify open vs closed fiscal years |
| TA2-FY-09 | Control operations after year closure per approved accounting policy (`DEC-TA2-FY-CLOSE`) |

### 4.2 Transactions outside the selected fiscal year — `TA2-FY-10`

| Behavior option | Description | Default pending confirmation |
|-----------------|-------------|------------------------------|
| Soft warn | Allow view/filter; warn when posting outside current open FY | Candidate default for FE |
| Hard block | Reject posts into closed FY / non-open FY | Preferred after close policy approved |
| Adjustment-only | Closed FY accepts only designated adjustment docs | Requires policy |

**Rule:** Do not silently re-period transactions. Period association is by document date unless an explicit period-override policy is approved (`DEC-TA2-FY-PERIOD`).

### 4.3 Architecture capability matrix

| Capability | FE | Backend |
|------------|----|---------|
| FY master + overlap validation in browser | Yes | Durable FY calendar → CR-SCALE-01 |
| Hard enforcement of closed-year posting | UI-only without AuthZ | CR-AUTH-01 + server validations |
| Company-wide FY reports | Yes from local docs | Concurrent multi-user → backend |

### 4.4 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-FY-AC-01 | Configurable non-calendar FY supported |
| TA2-FY-AC-02 | Overlaps rejected |
| TA2-FY-AC-03 | Open/closed state visible |
| TA2-FY-AC-04 | Reports filterable by FY |

---

## 5. MODULE 04 — Fiscal Year Closing & Opening Balances

**Business scenario (illustrative):** At end of 2027 — inventory 3,000,000 EGP; bank 500,000 EGP; receivables 800,000 EGP — closing balances become 2028 opening balances after approved close.

### 5.1 Closing snapshot — `TA2-FYC-01`

Required closing information:

| ID | Element |
|----|---------|
| TA2-FYC-01-01 | Closing inventory quantities and valuation (per approved cost basis) |
| TA2-FYC-01-02 | Cash balances |
| TA2-FYC-01-03 | Bank balances |
| TA2-FYC-01-04 | Customer receivables |
| TA2-FYC-01-05 | Supplier payables |
| TA2-FYC-01-06 | Other applicable assets/liabilities (when modeled) |
| TA2-FYC-01-07 | Capital and equity balances where supported (Module 05) |
| TA2-FYC-01-08 | Closing profit/loss information (within recorded data limits) |
| TA2-FYC-01-09 | Reconciliation status |
| TA2-FYC-01-10 | Closing date |
| TA2-FYC-01-11 | Closing user / operator (session actor; server identity only with CR-AUTH-01) |

### 5.2 Opening balances — `TA2-FYC-02`

| ID | Requirement |
|----|-------------|
| TA2-FYC-02-01 | Create opening balances for the new fiscal year |
| TA2-FYC-02-02 | Link opening balances to previous FY closing snapshot |
| TA2-FYC-02-03 | Verify opening values match approved closing values |
| TA2-FYC-02-04 | Maintain historical visibility of the previous year |
| TA2-FYC-02-05 | Prevent accidental duplicate opening balances |
| TA2-FYC-02-06 | Preserve auditability of close/open operations |

### 5.3 Process controls — `TA2-FYC-03`

Documented process (normative checklist):

1. **Pre-closing validation** — pending drafts, unposted docs, incomplete allocations, unbalanced checks flagged.  
2. **Reconciliation requirements** — inventory qty vs valuation basis; AR/AP vs subledgers; cash/bank vs account masters.  
3. **Closing confirmation** — explicit user confirmation; snapshot frozen.  
4. **Unposted / pending transactions** — must be posted, voided, or explicitly carried per `DEC-TA2-FY-CLOSE`.  
5. **Stock quantities & valuation** — snapshot qty + valuation method used; do not invent GL inventory accounts unless CoA exists.  
6. **Receivables & payables** — snapshot outstanding by party/currency.  
7. **Duplicate closing prevention** — one approved close per FY.  
8. **Reopening / correction policy** — only via approved reopen workflow (`DEC-TA2-FY-REOPEN`); preserve prior snapshot history.

### 5.4 Accounting-scope honesty

Annex 01 provides operational finance (cash, bank, AR, AP, expenses related to import) **without** a full double-entry CoA/GL. Therefore Annex 02:

- Defines **operational closing snapshots** and opening carry-forward for supported balances.  
- Does **not** invent a full double-entry year-end close.  
- Marks formal GL close, retained-earnings posting, and statutory statements as **backend / accounting-policy dependent** (`DEC-TA2-GL-01`).

### 5.5 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-FYC-AC-01 | Close produces immutable snapshot (FE: append-only local record; BE: durable) |
| TA2-FYC-AC-02 | Opening matches closing or variance is explicitly approved |
| TA2-FYC-AC-03 | Duplicate close/open blocked |
| TA2-FYC-AC-04 | Prior year remains historically visible |
| TA2-FYC-AC-05 | Limitations without GL are disclosed in UI/docs |

---

## 6. MODULE 05 — Partners & Investors Capital Management

**Central principle:** Partner profit allocation is based on the **approved ownership / capital-sharing arrangement**, **not** directly on sales revenue.

### 6.1 Partner profile — `TA2-PIC-01`

| ID | Field / capability |
|----|-------------------|
| TA2-PIC-01-01 | Partner ID |
| TA2-PIC-01-02 | Full name |
| TA2-PIC-01-03 | Phone |
| TA2-PIC-01-04 | Email (optional) |
| TA2-PIC-01-05 | Address (optional) |
| TA2-PIC-01-06 | Entry date |
| TA2-PIC-01-07 | Status |
| TA2-PIC-01-08 | Notes |
| TA2-PIC-01-09 | Supporting documents (subject to Module 08 / attachment capabilities) |

### 6.2 Capital contributions — `TA2-PIC-02`

Each contribution is an independent historical record:

| ID | Field |
|----|-------|
| TA2-PIC-02-01 | Partner |
| TA2-PIC-02-02 | Contribution amount |
| TA2-PIC-02-03 | Contribution date |
| TA2-PIC-02-04 | Payment method |
| TA2-PIC-02-05 | Related cash/bank account where supported |
| TA2-PIC-02-06 | Reference number |
| TA2-PIC-02-07 | Notes |
| TA2-PIC-02-08 | Transaction status |

| ID | Control |
|----|---------|
| TA2-PIC-02-09 | Support multiple contributions per partner |
| TA2-PIC-02-10 | Do **not** overwrite historical contributions when capital changes |
| TA2-PIC-02-11 | Cash impact posts to cash flow as financing inflow (not operating revenue) when linked |

### 6.3 Ownership percentages — `TA2-PIC-03`

Illustrative example:

| Partner | Capital | Ownership |
|---------|---------|-----------|
| A | 2,000,000 | 80% |
| B | 500,000 | 20% |
| Total | 2,500,000 | 100% |

| ID | Requirement |
|----|-------------|
| TA2-PIC-03-01 | Calculate ownership from the **approved capital-sharing method** |
| TA2-PIC-03-02 | Total ownership must equal 100%, unless an explicitly documented alternative arrangement exists |
| TA2-PIC-03-03 | Preserve historical ownership records |
| TA2-PIC-03-04 | Record effective date of every ownership change |
| TA2-PIC-03-05 | **Do not assume** every future contribution automatically changes ownership — ownership effect requires approved rule/agreement (`DEC-TA2-PIC-OWN`) |

**Decision `DEC-TA2-PIC-OWN`:** Choose among (a) auto-recalc from cumulative capital, (b) manual ownership schedule, (c) hybrid with approval gate.

### 6.4 Profit allocation — `TA2-PIC-04`

\[
\text{Partner Allocated Profit} = \text{Approved Distributable Profit} \times \text{Applicable Ownership \%}
\]

Example: distributable 1,000,000 → A 800,000 / B 200,000.

| ID | Requirement |
|----|-------------|
| TA2-PIC-04-01 | Select FY or approved distribution period |
| TA2-PIC-04-02 | Determine applicable ownership % as of effective policy date |
| TA2-PIC-04-03 | Calculate each partner’s allocated profit |
| TA2-PIC-04-04 | Display total company profit **separately** from distributable profit |
| TA2-PIC-04-05 | Record approved distributions |
| TA2-PIC-04-06 | Preserve distribution history |
| TA2-PIC-04-07 | Prevent duplicate distribution for the same approved profit allocation |
| TA2-PIC-04-08 | Do **not** auto-distribute all accounting profit — distributable amount must be explicitly approved and may differ due to retained earnings, losses, reserves, or adjustments |

### 6.5 Partner withdrawals — `TA2-PIC-05`

| ID | Field / rule |
|----|--------------|
| TA2-PIC-05-01 | Partner, date, amount, method, account, reference, notes |
| TA2-PIC-05-02 | Approval status if applicable (Module 07) |
| TA2-PIC-05-03 | Track withdrawals independently from profit allocations |
| TA2-PIC-05-04 | Do **not** automatically treat withdrawal as operating expense |
| TA2-PIC-05-05 | Classify each withdrawal per policy (`DEC-TA2-PIC-WD`): current-account draw / advance against future profit / capital reduction / distribution of approved profit |

### 6.6 Partner statement — `TA2-PIC-06`

Each partner statement displays:

- Opening balance  
- Capital contributions  
- Ownership percentage  
- Allocated profit  
- Approved profit distributions  
- Withdrawals  
- Adjustments  
- Closing partner balance  

With date filtering and drill-down.

**Mandatory distinctions:**

| Concept | Meaning |
|---------|---------|
| Capital balance | Contributed / reduced capital |
| Accumulated profit entitlement | Allocated but not necessarily paid |
| Amount already distributed | Paid distributions |
| Withdrawals | Draws per classification |
| Outstanding due to partner | Entitlement − distributed − classified offsets |

### 6.7 Partner reports — `TA2-PIC-07`

| ID | Report |
|----|--------|
| TA2-PIC-07-01 | Total company capital |
| TA2-PIC-07-02 | Capital by partner |
| TA2-PIC-07-03 | Ownership percentages |
| TA2-PIC-07-04 | Profit allocation by partner |
| TA2-PIC-07-05 | Withdrawals by partner |
| TA2-PIC-07-06 | Partner balances |
| TA2-PIC-07-07 | Historical capital changes |
| TA2-PIC-07-08 | Annual partner performance statement |

### 6.8 Architecture capability matrix

| Capability | FE | Backend |
|------------|----|---------|
| Partner CRUD + contribution ledger | Yes | Durable multi-user equity ledger → CR-SCALE-01 |
| Ownership history | Yes | Legal/audit grade → backend + AuthZ |
| Distribution approval enforcement | UI workflow only | Module 07 + CR-AUTH-01 |
| Document attachments on partner | Per Module 08 limits | Object storage CR |

### 6.9 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-PIC-AC-01 | Allocation uses ownership %, not sales share |
| TA2-PIC-AC-02 | Distributable profit is explicitly approved |
| TA2-PIC-AC-03 | Contribution history is append-only |
| TA2-PIC-AC-04 | Ownership changes are dated and historical |
| TA2-PIC-AC-05 | Withdrawals classified; not auto OpEx |
| TA2-PIC-AC-06 | Partner statement distinguishes capital / entitlement / distributed / withdrawn |

---

## 7. MODULE 06 — Container & Shipment Management

**Purpose:** Track imported containers, contents, costs, status, and profitability.

**Relation to Annex 01:** Extends §6.2 (shipment/container tracking) and §6.3 / §33 (import cost allocation). Does not delete Annex 01 fields.

### 7.1 Container profile — `TA2-CSM-01`

| ID | Field |
|----|-------|
| TA2-CSM-01-01 | Container ID |
| TA2-CSM-01-02 | Container number |
| TA2-CSM-01-03 | Supplier |
| TA2-CSM-01-04 | Purchase order / shipment reference |
| TA2-CSM-01-05 | Shipping company |
| TA2-CSM-01-06 | Origin |
| TA2-CSM-01-07 | Destination |
| TA2-CSM-01-08 | Departure date |
| TA2-CSM-01-09 | Expected arrival date |
| TA2-CSM-01-10 | Actual arrival date |
| TA2-CSM-01-11 | Customs status |
| TA2-CSM-01-12 | Container status |
| TA2-CSM-01-13 | Notes |
| TA2-CSM-01-14 | Related documents |

### 7.2 Container status workflow — `TA2-CSM-02`

Default status set (configurable per `DEC-TA2-CSM-WF`):

1. At Factory  
2. Preparing for Shipment  
3. Shipped / In Transit  
4. At Port  
5. In Customs  
6. Customs Clearance Completed  
7. Arrived  
8. Received in Warehouse  
9. Closed  

| ID | Requirement |
|----|-------------|
| TA2-CSM-02-01 | Support the status set above (or approved configured equivalent) |
| TA2-CSM-02-02 | Maintain status history with dates and notes |
| TA2-CSM-02-03 | Reject invalid status transitions |
| TA2-CSM-02-04 | Workflow configurability or documented fixed process per client ops |

**Baseline note:** Current FE `ImportShipmentStatus` is a shorter set (`draft`, `in_transit`, `arrived`, `cleared`, `closed`, `cancelled`). Annex 02 requires an explicit mapping or upgrade plan (`DEC-TA2-CSM-MAP`).

### 7.3 Container contents — `TA2-CSM-03`

| ID | Field |
|----|-------|
| TA2-CSM-03-01 | Items, codes, descriptions |
| TA2-CSM-03-02 | Quantities, units |
| TA2-CSM-03-03 | Purchase prices & currency |
| TA2-CSM-03-04 | PO references |
| TA2-CSM-03-05 | Supplier |
| TA2-CSM-03-06 | Expected vs received quantities |
| TA2-CSM-03-07 | Damaged / missing quantities if applicable |

**Multi-supplier containers:** Supported only if the approved purchasing model permits (`DEC-TA2-CSM-MULTI`). Current FE shipment model is primarily single-`supplierId` per shipment.

### 7.4 Container cost management — `TA2-CSM-04`

Cost types (aligned with Annex 01 import costs):

- Purchase value  
- International shipping  
- Insurance  
- Customs duties  
- Customs clearance  
- Port charges  
- Local transport  
- Other approved import expenses  

Displays: total container cost; cost per item; allocated landed cost; cost per unit.

| ID | Requirement |
|----|-------------|
| TA2-CSM-04-01 | Record container-related costs by type |
| TA2-CSM-04-02 | Allocate shared costs using an **explicit** method |
| TA2-CSM-04-03 | Allowed methods (reuse Annex 01 §33): quantity, weight, value, manual — plus volume **if** weight/volume data policy approved (`DEC-TA2-CSM-VOL`) |
| TA2-CSM-04-04 | Do **not** invent a new default allocation method; prefer shipment/charge method selection already in Annex 01 §33 |

### 7.5 Container profitability — `TA2-CSM-05`

Management needs:

- Profit per container  
- Total container cost  
- Sales revenue attributable to its goods  
- COGS  
- Gross profit & margin  
- Remaining inventory from that container  

| ID | Requirement |
|----|-------------|
| TA2-CSM-05-01 | Compute container profitability only with documented inventory↔container↔sales traceability |
| TA2-CSM-05-02 | If inventory model lacks container/lot linkage, document data-model decision (`DEC-TA2-CSM-TRACE`) — do not fabricate |

### 7.6 Container reports — `TA2-CSM-06`

| ID | Report |
|----|--------|
| TA2-CSM-06-01 | Containers by status |
| TA2-CSM-06-02 | Expected arrivals |
| TA2-CSM-06-03 | Delayed shipments |
| TA2-CSM-06-04 | Total import costs |
| TA2-CSM-06-05 | Cost by container |
| TA2-CSM-06-06 | Container profitability |
| TA2-CSM-06-07 | Item quantities by container |
| TA2-CSM-06-08 | Supplier shipments |
| TA2-CSM-06-09 | Received vs expected quantities |

### 7.7 Architecture capability matrix

| Capability | FE | Backend |
|------------|----|---------|
| Richer container profile + status history | Yes (extend import shipments) | Durable ops → CR-SCALE-01 |
| Cost allocation | Yes (existing import-costs patterns) | GL posting → `DEC-TA2-GL-01` |
| Exact container sell-through profit | Limited without lot layers | Inventory traceability CR |
| Related documents | Per Module 08 | Object storage |

### 7.8 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-CSM-AC-01 | Profile fields capturable |
| TA2-CSM-AC-02 | Invalid status transitions blocked |
| TA2-CSM-AC-03 | Contents expected/received variance visible |
| TA2-CSM-AC-04 | Costs allocate via Annex 01 methods |
| TA2-CSM-AC-05 | Profitability honesty respects traceability limits |
| TA2-CSM-AC-06 | Operational reports listed in §7.6 available |

---

## 8. MODULE 07 — Approval Workflow Management

**Purpose:** Configurable approval rules for sensitive business operations.

### 8.1 Examples (illustrative)

- Discount above 10% → manager approval  
- Purchase invoice above 100,000 EGP → owner approval  
- Selling-price modification → approval  

### 8.2 Approval rules — `TA2-APW-01`

| ID | Rule attribute |
|----|----------------|
| TA2-APW-01-01 | Rule ID |
| TA2-APW-01-02 | Operation type |
| TA2-APW-01-03 | Threshold or condition |
| TA2-APW-01-04 | Required approval role |
| TA2-APW-01-05 | Approval sequence (if multi-step) |
| TA2-APW-01-06 | Effective date |
| TA2-APW-01-07 | Active / inactive |

Supported operations should be derived from Annex 01 + Annex 02 processes (pricing, PO/PI, discounts, stock adjustments, distributions, FY close, etc.) — catalog finalized under `DEC-TA2-APW-OPS`.

### 8.3 Approval statuses — `TA2-APW-02`

Consistent workflow:

- Draft  
- Pending Approval  
- Approved  
- Rejected  
- Cancelled  

Where appropriate:

- Returned for Modification  
- Resubmitted  

### 8.4 Approval records — `TA2-APW-03`

Every request retains: requester; operation; original value; proposed value; reason; request date; approver; decision; decision date; rejection reason; related transaction.

### 8.5 Enforcement honesty — `TA2-APW-04` (critical)

| Layer | What it means |
|-------|----------------|
| Frontend workflow / UI restrictions | Can guide users; store gated transitions; demo personas |
| Server-enforced authorization | Mutating APIs reject unauthorized actions; auditable |

**Under current frontend-only architecture:**

- The system may implement an **honest local approval workflow** only where project rules allow.  
- Browser-side controls are **not** tamper-proof against direct data modification.  
- Claiming contractual security / RBAC satisfaction via UI approvals alone is **forbidden**.  
- Backend enforcement is a **separate dependency** on **CR-AUTH-01** (and typically CR-SCALE-01).

### 8.6 Approval reports — `TA2-APW-05`

- Pending approvals  
- Approved operations  
- Rejected operations  
- Approval history  
- Approval duration  
- Transactions exceeding defined thresholds  

### 8.7 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-APW-AC-01 | Rules configurable with threshold + role + effective date |
| TA2-APW-AC-02 | Status model consistent across operations |
| TA2-APW-AC-03 | Full approval record retained |
| TA2-APW-AC-04 | UI clearly labels FE-local vs server-enforced |
| TA2-APW-AC-05 | Reports in §8.6 available for recorded requests |

---

## 9. MODULE 08 — Item Documents & Attachments Management

**Purpose:** Associate relevant files and images with each inventory item.

### 9.1 Document categories — `TA2-IDA-01`

| ID | Category | Classification |
|----|----------|----------------|
| TA2-IDA-01-01 | Item photos (extends Annex 01 صورة الصنف) | Partially frontend-compatible |
| TA2-IDA-01-02 | Product catalogues in PDF | Partially frontend-compatible |
| TA2-IDA-01-03 | Product certificates | Partially frontend-compatible |
| TA2-IDA-01-04 | Supplier invoices (item-related document copies) | Partially frontend-compatible |
| TA2-IDA-01-05 | Optional extra categories only after client confirmation (`DEC-TA2-IDA-CAT`) | Awaiting client decision |

### 9.2 Functional requirements — `TA2-IDA-02`

| ID | Requirement | Classification |
|----|-------------|----------------|
| TA2-IDA-02-01 | Upload / attach files to an item record by category | Partially frontend-compatible |
| TA2-IDA-02-02 | List, preview (where safe), download, and remove subject to visibility rules (Module 12 where applicable) | Partially frontend-compatible |
| TA2-IDA-02-03 | Capture metadata: file name, type, size, category, uploaded-by, uploaded-at (ISO) | Frontend-compatible |
| TA2-IDA-02-04 | Enforce allowed file types and size limits (`DEC-TA2-IDA-LIMIT`) | Awaiting client decision + FE limits |
| TA2-IDA-02-05 | Do **not** claim permanent cloud/object storage under FE-only localStorage/IndexedDB demos | Frontend-compatible (honesty) |
| TA2-IDA-02-06 | Activity logging for attach/remove via shared activity helpers (FE-local until server audit) | Partially frontend-compatible |
| TA2-IDA-02-07 | Support multiple attachments per category | Partially frontend-compatible |
| TA2-IDA-02-08 | Durable multi-user / multi-device persistence of binaries | Backend / CR dependent (`CR-DOC-01`, CR-SCALE-01) |

### 9.3 Architecture capability matrix

| Capability | Classification | Notes |
|------------|----------------|-------|
| Browser-local attachments (existing item/spare patterns) | Partially frontend-compatible | Quota / device-local only |
| Durable multi-user document store | Backend / CR dependent | Object storage + AuthZ |
| Attachment persistence policy | Awaiting client decision | `DEC-TA2-IDA-PERSIST` |

### 9.4 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-IDA-AC-01 | Item photos, PDF catalogues, certificates, and supplier invoices are supported categories |
| TA2-IDA-AC-02 | Metadata + actor/time stamped on every attach/remove |
| TA2-IDA-AC-03 | FE build remains honest about storage durability |
| TA2-IDA-AC-04 | Optional extra categories closed via `DEC-TA2-IDA-CAT` before final UAT |
| TA2-IDA-AC-05 | Persistence limitation disclosed until `CR-DOC-01` |

---

## 10. MODULE 09 — Smart Alerts & Notifications

**Purpose:** Proactively notify operational and financial users about conditions that require attention.

### 10.1 Alert types — `TA2-SAN-01`

| ID | Alert | Trigger basis | Classification |
|----|-------|---------------|----------------|
| TA2-SAN-01-01 | Low stock | On-hand ≤ item minimum / reorder threshold | Partially frontend-compatible (FE already has low-stock signals) |
| TA2-SAN-01-02 | Overdue customer balances | AR outstanding past due date / aging bucket | Partially frontend-compatible |
| TA2-SAN-01-03 | Due invoices | Sales or purchase invoices approaching or at due date | Partially frontend-compatible |
| TA2-SAN-01-04 | Container arrival | Expected / actual arrival dates and status transitions (Module 06) | Partially frontend-compatible |

### 10.2 Alert behavior — `TA2-SAN-02`

| ID | Requirement | Classification |
|----|-------------|----------------|
| TA2-SAN-02-01 | Present alerts in an in-app notification center / alert list | Frontend-compatible |
| TA2-SAN-02-02 | Each alert shows entity reference, severity, created-at (ISO), and deep-link to the record | Frontend-compatible |
| TA2-SAN-02-03 | Support acknowledge / dismiss without deleting underlying business data | Frontend-compatible |
| TA2-SAN-02-04 | Recalculate or refresh alerts from live operational data (not static mock-only) | Partially frontend-compatible |
| TA2-SAN-02-05 | Configurable thresholds where applicable (e.g. days-before-due, overdue days) — defaults require `DEC-TA2-SAN-THR` | Awaiting client decision |
| TA2-SAN-02-06 | Optional role-based alert visibility (who sees which alert class) | Backend / CR dependent for enforcement (`CR-AUTH-01`); FE filter only until then |
| TA2-SAN-02-07 | Push email/SMS/WhatsApp delivery of alerts | Backend / CR dependent (related to CR-MSG-01 patterns; separate enablement) |
| TA2-SAN-02-08 | Multi-user real-time shared alert state | Backend / CR dependent (CR-SCALE-01) |

### 10.3 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-SAN-AC-01 | Low-stock, overdue AR, due invoices, and container-arrival alerts are defined and generatable from supported data |
| TA2-SAN-AC-02 | Alerts deep-link to the related record |
| TA2-SAN-AC-03 | Acknowledge/dismiss does not erase source transactions |
| TA2-SAN-AC-04 | External push channels are not claimed without messaging CR |
| TA2-SAN-AC-05 | Threshold defaults documented after `DEC-TA2-SAN-THR` |

---

## 11. MODULE 10 — Excel Import & Export

**Purpose:** Support bulk spreadsheet exchange for operational master/transaction datasets, including large catalog loads, while remaining honest about FE scale limits.

**Relation to product rules:** Dense-list Import/Export chrome remains governed by `.cursor/rules/import-export.mdc` and design-system standards. Annex 02 deepens **capability requirements** and the **5,000-item** use case; it does not put Import/Export on detail pages.

### 11.1 Export — `TA2-XIE-01`

| ID | Requirement | Classification |
|----|-------------|----------------|
| TA2-XIE-01-01 | Export current **filtered** list/dataset to spreadsheet (Excel and/or CSV as approved format `DEC-TA2-XIE-FMT`) | Partially frontend-compatible (CSV widely FE-ready; native `.xlsx` may need library) |
| TA2-XIE-01-02 | Export includes only columns/fields approved for the module and the user’s visibility rights (Module 12) | Partially frontend-compatible; server field-level AuthZ → CR-AUTH-01 |
| TA2-XIE-01-03 | Success feedback only after a real file is produced — never fake export success | Frontend-compatible |
| TA2-XIE-01-04 | Support bilingual headers EN/AR where the module already uses bilingual labels | Frontend-compatible |

### 11.2 Import — `TA2-XIE-02`

| ID | Requirement | Classification |
|----|-------------|----------------|
| TA2-XIE-02-01 | Provide template download for supported import entities (at minimum: items / spare-parts catalog) | Frontend-compatible |
| TA2-XIE-02-02 | Parse uploaded spreadsheet, validate rows, and show preview of creates/updates/errors before commit | Frontend-compatible |
| TA2-XIE-02-03 | Support **bulk import of approximately 5,000 items** as an explicit use case | Partially frontend-compatible in browser; durable concurrent multi-user 5k+ → Backend / CR-SCALE-01 |
| TA2-XIE-02-04 | Report row-level validation errors without aborting the entire preview | Frontend-compatible |
| TA2-XIE-02-05 | Commit only after explicit user confirmation | Frontend-compatible |
| TA2-XIE-02-06 | Duplicate handling policy is explicit — skip / update / reject (`DEC-TA2-XIE-DUP`) — do not invent silently | Awaiting client decision |
| TA2-XIE-02-07 | Import must not fake success when unavailable; use honest unavailable dialog until real path exists | Frontend-compatible |
| TA2-XIE-02-08 | Activity log summary for import batch (actor + ISO time + counts) | Partially frontend-compatible |
| TA2-XIE-02-09 | Server-side validated import API for production multi-user | Backend / CR dependent (CR-SCALE-01 + CR-AUTH-01) |

### 11.3 Supported entities (minimum) — `TA2-XIE-03`

| ID | Entity | Notes |
|----|--------|-------|
| TA2-XIE-03-01 | Items / catalog | 5,000-item use case primary target |
| TA2-XIE-03-02 | Spare parts (if separate leaf) | Align field map with catalog model |
| TA2-XIE-03-03 | Additional entities (suppliers, customers, etc.) | Expand only when field maps approved (`DEC-TA2-XIE-ENT`) |

### 11.4 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-XIE-AC-01 | Filtered export produces a real downloadable file |
| TA2-XIE-AC-02 | Import supports template → validate → preview → confirm |
| TA2-XIE-AC-03 | 5,000-item import use case is documented with FE vs backend scale honesty |
| TA2-XIE-AC-04 | Duplicate policy follows `DEC-TA2-XIE-DUP` |
| TA2-XIE-AC-05 | Cost/price columns in export respect Module 12 visibility |

---

## 12. MODULE 11 — Supplier Price History

**Purpose:** Retain and report **purchase / supplier** unit prices over time per item and supplier — distinct from Annex 01 selling-price / FX history (§31).

### 12.1 Data captured — `TA2-SPH-01`

| ID | Field / event | Classification |
|----|---------------|----------------|
| TA2-SPH-01-01 | Item identity (id/code) | Frontend-compatible |
| TA2-SPH-01-02 | Supplier identity | Frontend-compatible |
| TA2-SPH-01-03 | Unit price | Frontend-compatible |
| TA2-SPH-01-04 | Currency | Frontend-compatible |
| TA2-SPH-01-05 | Quantity (when from a document line) | Frontend-compatible |
| TA2-SPH-01-06 | Source document (PO / PI / shipment / manual entry) | Frontend-compatible |
| TA2-SPH-01-07 | Effective / document date | Frontend-compatible |
| TA2-SPH-01-08 | Recorded-by + recorded-at (ISO) | Frontend-compatible |

### 12.2 Behavior — `TA2-SPH-02`

| ID | Requirement | Classification |
|----|-------------|----------------|
| TA2-SPH-02-01 | Append historical rows; do not overwrite prior supplier prices | Frontend-compatible |
| TA2-SPH-02-02 | Auto-capture from posted purchasing documents when price is present | Partially frontend-compatible |
| TA2-SPH-02-03 | Allow authorized manual price observation entry if approved (`DEC-TA2-SPH-MAN`) | Awaiting client decision |
| TA2-SPH-02-04 | Query history by item, by supplier, and by item+supplier | Frontend-compatible |
| TA2-SPH-02-05 | Show trend / last price / min / max / average in range (informational; not a valuation engine) | Frontend-compatible |
| TA2-SPH-02-06 | Distinguish supplier purchase price history from selling price history and from landed cost | Frontend-compatible (honesty) |
| TA2-SPH-02-07 | Visibility of supplier prices subject to Module 12 cost permissions | Partially frontend-compatible; server enforce → CR-AUTH-01 |
| TA2-SPH-02-08 | Durable shared history across users/devices | Backend / CR dependent (CR-SCALE-01) |

### 12.3 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-SPH-AC-01 | Historical supplier prices retained per item and supplier |
| TA2-SPH-AC-02 | Prior rows are not overwritten on new prices |
| TA2-SPH-AC-03 | Filters by item and/or supplier work |
| TA2-SPH-AC-04 | UI does not confuse supplier price history with sell-price/FX history |
| TA2-SPH-AC-05 | Cost-restricted roles cannot view supplier prices when Module 12 denies |

---

## 13. MODULE 12 — Cost Visibility & Financial Permissions

**Purpose:** Restrict who can see purchase costs, landed costs, margins, markups, partner capital figures, and other sensitive financial measures.

### 13.1 Protected data classes — `TA2-CVP-01`

| ID | Data class | Examples |
|----|------------|----------|
| TA2-CVP-01-01 | Item / product cost | Purchase cost, last landed cost, COGS |
| TA2-CVP-01-02 | Profitability metrics | Gross profit amount, margin %, markup %, net profit |
| TA2-CVP-01-03 | Supplier commercial terms | Supplier unit prices, supplier profitability |
| TA2-CVP-01-04 | Partner / capital figures | Contributions, ownership, allocations, withdrawals |
| TA2-CVP-01-05 | Cash position details | Optional finer split of cash/bank balances (`DEC-TA2-CVP-CASH`) |

### 13.2 Permission model — `TA2-CVP-02`

| ID | Requirement | Classification |
|----|-------------|----------------|
| TA2-CVP-02-01 | Define permission keys / roles that grant view of each protected class | Partially frontend-compatible (keys can exist); **server enforcement** Backend / CR-AUTH-01 |
| TA2-CVP-02-02 | Hide or mask cost and profitability fields in UI when the session lacks permission | Partially frontend-compatible |
| TA2-CVP-02-03 | Exclude protected columns from exports/imports previews for unauthorized users | Partially frontend-compatible |
| TA2-CVP-02-04 | Block navigation entry points to profitability reports/dashboard when unauthorized (honest empty/denied state) | Partially frontend-compatible |
| TA2-CVP-02-05 | Do **not** claim browser-side hiding is tamper-proof authorization | Frontend-compatible (honesty) |
| TA2-CVP-02-06 | Approval authority for granting financial-view roles follows Module 07 / admin policy (`DEC-TA2-CVP-AUTH`) | Awaiting client decision + CR-AUTH-01 |
| TA2-CVP-02-07 | API / store mutations and reads must enforce the same rules server-side for production | Backend / CR dependent (CR-AUTH-01, CR-SCALE-01) |

### 13.3 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-CVP-AC-01 | Cost and profitability fields are not visible to unauthorized demo/roles in UI paths |
| TA2-CVP-AC-02 | Exports omit protected fields for unauthorized users |
| TA2-CVP-AC-03 | Documentation and UI copy state FE masking ≠ server security until CR-AUTH-01 |
| TA2-CVP-AC-04 | Partner capital screens respect the same visibility model |
| TA2-CVP-AC-05 | Approval authority for financial permissions documented via `DEC-TA2-CVP-AUTH` |

---

## 14. MODULE 13 — Profitability Dashboard

**Purpose:** Provide management with a consolidated profitability cockpit across time and dimensions, consuming Module 01 (and Module 06 for containers) calculations — without confusing revenue, cash, markup, or margin.

### 14.1 Time views — `TA2-PFD-01`

| ID | View | Classification |
|----|------|----------------|
| TA2-PFD-01-01 | Daily profitability summary | Partially frontend-compatible |
| TA2-PFD-01-02 | Monthly profitability summary | Partially frontend-compatible |
| TA2-PFD-01-03 | Annual / fiscal-year profitability summary | Partially frontend-compatible (depends on Module 03) |

### 14.2 Dimension views — `TA2-PFD-02`

| ID | View | Depends on | Classification |
|----|------|------------|----------------|
| TA2-PFD-02-01 | Item profitability | `TA2-PFI-01` | Partially frontend-compatible |
| TA2-PFD-02-02 | Supplier profitability | `TA2-PFI-03` + `DEC-TA2-PFI-SUP` | Awaiting client decision / Partially FE when method chosen |
| TA2-PFD-02-03 | Customer profitability | `TA2-PFI-02` | Partially frontend-compatible |
| TA2-PFD-02-04 | Container profitability | `TA2-CSM-05` + `DEC-TA2-CSM-TRACE` | Awaiting client decision / Partially FE when trace exists |

### 14.3 Dashboard behavior — `TA2-PFD-03`

| ID | Requirement | Classification |
|----|-------------|----------------|
| TA2-PFD-03-01 | Show gross profit amount, gross margin %, and markup % with correct labels (Module 01 formulas) | Frontend-compatible (calc); data completeness Partial |
| TA2-PFD-03-02 | Support date-range / FY filters consistent with shared period controls on dashboard surfaces | Frontend-compatible |
| TA2-PFD-03-03 | KPI cards + drill-down into Module 01/06 reports | Partially frontend-compatible |
| TA2-PFD-03-04 | Respect Module 12 cost/profitability visibility | Partially frontend-compatible; server → CR-AUTH-01 |
| TA2-PFD-03-05 | Do not present cash collections as profit | Frontend-compatible (honesty) |
| TA2-PFD-03-06 | When cost basis incomplete, show honest “incomplete / estimate” states — never silent fake net profit | Frontend-compatible |
| TA2-PFD-03-07 | Charts follow design-system chart rules (container-driven, bilingual) | Frontend-compatible |
| TA2-PFD-03-08 | Multi-user durable dashboard aggregates | Backend / CR dependent (CR-SCALE-01) |

### 14.4 Acceptance summary

| ID | Statement |
|----|-----------|
| TA2-PFD-AC-01 | Daily, monthly, and annual views exist |
| TA2-PFD-AC-02 | Item, supplier, customer, and container dimensions are available subject to data/trace decisions |
| TA2-PFD-AC-03 | Margin and markup both shown and correctly labeled |
| TA2-PFD-AC-04 | Unauthorized users do not see profitability KPIs (Module 12) |
| TA2-PFD-AC-05 | Incomplete cost basis yields honest estimate/blocked net states |

---

## 15. Cross-module dependencies

```text
Fiscal Year (03) ──► FY Close/Open (04) ──► Opening cash (02) / capital (05) / inventory snapshots
Sales + Costs ──► Profitability (01) ──► Profitability Dashboard (13)
Receipts/Payments + Cash/Bank ──► Cash Flow (02)
Import Shipments/Costs + Inventory trace ──► Container Mgmt (06) ──► Profitability (01/06/13)
Partners (05) ──► Cash Flow classification (02) + FY equity snapshot (04) + CVP (12)
Approvals (07) ──► Pricing, PI thresholds, distributions, FY close, withdrawals, financial-permission grants
Attachments (08) ──► Items (+ partners/containers as approved); persistence → CR-DOC-01
Smart Alerts (09) ──► Inventory mins, AR aging, invoice dues, container ETA/status
Excel I/E (10) ──► Catalog bulk load; exports filtered + CVP column masking
Supplier Price History (11) ──► Purchasing docs; CVP cost visibility
Cost Visibility (12) ──► All financial intelligence surfaces (01, 11, 13, partner capital)
AuthZ (CR-AUTH-01) ──► Real approval + cost visibility + closed-year hard controls
Persistence (CR-SCALE-01) ──► Durable multi-user financial intelligence + 5k+ import
Messaging (CR-MSG-01) ──► Optional external alert delivery only
```

---

## 16. Client / accountant confirmation register

| Decision ID | Topic | Why needed | Blocking? |
|-------------|-------|------------|-----------|
| DEC-TA2-COST-01 | Inventory valuation / cost basis (last landed vs WAC vs FIFO vs specific ID) | Profitability, close valuation, dashboard | **Yes** for “exact” profit |
| DEC-TA2-PFI-RET | Returns effect on COGS/revenue | Customer/item profit | Medium |
| DEC-TA2-PFI-DISC | Discount treatment | Margin math | Medium |
| DEC-TA2-PFI-SUP | Supplier attribution method A/B/C (traceability) | Supplier profit + dashboard | **Yes** |
| DEC-TA2-PFI-DIM | Project / other dimensions | Filters | Low |
| DEC-TA2-FY-CLOSE | Fiscal-year closing / posting policy | Module 04 | **Yes** |
| DEC-TA2-FY-PERIOD | Period override policy | Dating edge cases | Medium |
| DEC-TA2-FY-REOPEN | Reopen/correction policy | Auditability | Medium |
| DEC-TA2-GL-01 | Whether full double-entry GL is in scope | Close/P&L formality | **Yes** if statutory GL claimed |
| DEC-TA2-PIC-OWN | Ownership effective-date / recalc rule | Partner % | **Yes** |
| DEC-TA2-PIC-WD | Partner withdrawal classification | Cash + equity | **Yes** |
| DEC-TA2-CSM-WF | Container status workflow | Ops | Medium |
| DEC-TA2-CSM-MAP | Map/extend current shipment statuses | Implementation | Medium |
| DEC-TA2-CSM-MULTI | Multi-supplier containers | Data model | Medium |
| DEC-TA2-CSM-VOL | Volume allocation for landed cost | Cost method | Low |
| DEC-TA2-CSM-TRACE | Container→sales traceability | Container profit + dashboard | **Yes** |
| DEC-TA2-APW-OPS | Approval operation catalog + thresholds / approval authority mapping | Module 07 | Medium |
| DEC-TA2-IDA-CAT | Optional extra attachment categories beyond the four mandated | Module 08 | Low |
| DEC-TA2-IDA-LIMIT | File types/sizes/retention | Module 08 | Medium |
| DEC-TA2-IDA-PERSIST | Attachment persistence (browser vs object store) | Module 08 | Medium |
| DEC-TA2-SAN-THR | Alert threshold defaults (days overdue, days-before-due, etc.) | Module 09 | Medium |
| DEC-TA2-XIE-FMT | Export/import file format (CSV vs xlsx vs both) | Module 10 | Medium |
| DEC-TA2-XIE-DUP | Excel duplicate handling (skip / update / reject) | Module 10 | **Yes** for import UAT |
| DEC-TA2-XIE-ENT | Extra import entities beyond catalog | Module 10 | Low |
| DEC-TA2-SPH-MAN | Allow manual supplier price observations | Module 11 | Low |
| DEC-TA2-CVP-AUTH | Who may grant financial-view permissions (approval authority) | Module 12 | **Yes** for production AuthZ |
| DEC-TA2-CVP-CASH | Whether cash/bank detail is a restricted class | Module 12 | Low |
| DEC-TA2-PFI-DIST | Distributable profit approval rules (links Module 05) | Partner allocation | **Yes** for distributions |

**Landed-cost allocation methods** remain those already approved in Annex 01 §33 (value / quantity / weight / manual). Annex 02 does **not** invent a new default; volume allocation stays `DEC-TA2-CSM-VOL`.

---

## 17. Change Requests & architecture dependencies

Annex 02 **does not** silently authorize backend work. Where full contractual strength is required:

| Need | Existing / expected CR |
|------|------------------------|
| Durable DB + scale (incl. ~5k import durability / multi-user) | CR-SCALE-01 |
| Server AuthN/AuthZ for approvals, closed periods, cost visibility | CR-AUTH-01 |
| Object storage for attachments | **CR-DOC-01** (recommended; draft after `DEC-TA2-IDA-*`) |
| Lot/container specific identification | **CR-INV-TRACE-01** (after `DEC-TA2-CSM-TRACE` / `DEC-TA2-COST-01`) |
| Full GL / statutory close | **CR-GL-01** (after `DEC-TA2-GL-01`) |
| Optional external alert push (email/WA) | CR-MSG-01 patterns (enablement decision separate) |
| Commercial adoption of Annex 02 scope | **CR-ANNEX-02** (pending — not approved by this documentation pass) |

Commercial binding of Annex 02 modules into delivery schedule/fees requires written approval per Annex 01 scope-change rules and [`PROJECT_COMPLIANCE_RULES.md`](./PROJECT_COMPLIANCE_RULES.md) §9.

---

## 18. Traceability ID index (master list)

### Module 01 — PFI

`TA2-PFI-01-01…06`, `TA2-PFI-02-01…05`, `TA2-PFI-03-01…03`, `TA2-PFI-AC-01…05`

### Module 02 — CFM

`TA2-CFM-01-01…04`, `TA2-CFM-02-01…05`, `TA2-CFM-03-01…07`, `TA2-CFM-04-01…03`, `TA2-CFM-AC-01…05`

### Module 03 — FY

`TA2-FY-01…10`, `TA2-FY-AC-01…04`

### Module 04 — FYC

`TA2-FYC-01-01…11`, `TA2-FYC-02-01…06`, `TA2-FYC-03` (process), `TA2-FYC-AC-01…05`

### Module 05 — PIC

`TA2-PIC-01-01…09`, `TA2-PIC-02-01…11`, `TA2-PIC-03-01…05`, `TA2-PIC-04-01…08`, `TA2-PIC-05-01…05`, `TA2-PIC-06`, `TA2-PIC-07-01…08`, `TA2-PIC-AC-01…06`

### Module 06 — CSM

`TA2-CSM-01-01…14`, `TA2-CSM-02-01…04`, `TA2-CSM-03-01…07`, `TA2-CSM-04-01…04`, `TA2-CSM-05-01…02`, `TA2-CSM-06-01…09`, `TA2-CSM-AC-01…06`

### Module 07 — APW

`TA2-APW-01-01…07`, `TA2-APW-02`, `TA2-APW-03`, `TA2-APW-04`, `TA2-APW-05`, `TA2-APW-AC-01…05`

### Module 08 — IDA

`TA2-IDA-01-01…05`, `TA2-IDA-02-01…08`, `TA2-IDA-AC-01…05`

### Module 09 — SAN

`TA2-SAN-01-01…04`, `TA2-SAN-02-01…08`, `TA2-SAN-AC-01…05`

### Module 10 — XIE

`TA2-XIE-01-01…04`, `TA2-XIE-02-01…09`, `TA2-XIE-03-01…03`, `TA2-XIE-AC-01…05`

### Module 11 — SPH

`TA2-SPH-01-01…08`, `TA2-SPH-02-01…08`, `TA2-SPH-AC-01…05`

### Module 12 — CVP

`TA2-CVP-01-01…05`, `TA2-CVP-02-01…07`, `TA2-CVP-AC-01…05`

### Module 13 — PFD

`TA2-PFD-01-01…03`, `TA2-PFD-02-01…04`, `TA2-PFD-03-01…08`, `TA2-PFD-AC-01…05`

---

## 19. Capability coverage matrix (verification)

| Capability | Present | Detailed | Acceptance Criteria | Traceability ID (primary) | Remaining Gap |
|---|---|---|---|---|---|
| 1. Profitability & Financial Intelligence | Yes §2 | Item/customer/supplier; margin vs markup | `TA2-PFI-AC-01…05` | `TA2-PFI-*` | `DEC-TA2-COST-01`, `DEC-TA2-PFI-SUP` |
| 2. Cash Flow Management | Yes §3 | In/out/open/close; transfers | `TA2-CFM-AC-01…05` | `TA2-CFM-*` | Multi-user durability (CR-SCALE-01) |
| 3. Fiscal Year Management | Yes §4 | Configurable FY; overlap rules | `TA2-FY-AC-01…04` | `TA2-FY-*` | `DEC-TA2-FY-CLOSE` for hard controls |
| 4. FY Closing & Opening Balances | Yes §5 | Snapshot, open link, duplicate prevention | `TA2-FYC-AC-01…05` | `TA2-FYC-*` | `DEC-TA2-FY-CLOSE`, `DEC-TA2-GL-01` |
| 5. Partners & Investors Capital | Yes §6 | Profile, capital, ownership, allocation, withdrawals, statements | `TA2-PIC-AC-01…06` | `TA2-PIC-*` | `DEC-TA2-PIC-OWN`, `DEC-TA2-PIC-WD`, `DEC-TA2-PFI-DIST` |
| 6. Containers & Shipments | Yes §7 | Contents, statuses, costs, landed allocation, profit | `TA2-CSM-AC-01…06` | `TA2-CSM-*` | `DEC-TA2-CSM-TRACE`, status map |
| 7. Approval Workflow | Yes §8 | Rules, thresholds, history, FE vs server | `TA2-APW-AC-01…05` | `TA2-APW-*` | CR-AUTH-01; `DEC-TA2-APW-OPS` |
| 8. Item Documents & Attachments | Yes §9 | Photos, PDF catalogues, certificates, supplier invoices | `TA2-IDA-AC-01…05` | `TA2-IDA-*` | `DEC-TA2-IDA-PERSIST`, CR-DOC-01 |
| 9. Smart Alerts & Notifications | Yes §10 | Low stock, overdue AR, due invoices, container arrival | `TA2-SAN-AC-01…05` | `TA2-SAN-*` | `DEC-TA2-SAN-THR`; push → CR-MSG-01 |
| 10. Excel Import & Export | Yes §11 | Filtered export; bulk import incl. ~5,000 items | `TA2-XIE-AC-01…05` | `TA2-XIE-*` | `DEC-TA2-XIE-DUP`; scale → CR-SCALE-01 |
| 11. Supplier Price History | Yes §12 | History per item and supplier | `TA2-SPH-AC-01…05` | `TA2-SPH-*` | CVP gating; durability CR-SCALE-01 |
| 12. Cost Visibility & Financial Permissions | Yes §13 | Cost/profitability restrictions + honesty | `TA2-CVP-AC-01…05` | `TA2-CVP-*` | `DEC-TA2-CVP-AUTH`; CR-AUTH-01 |
| 13. Profitability Dashboard | Yes §14 | Daily/monthly/annual + item/supplier/customer/container | `TA2-PFD-AC-01…05` | `TA2-PFD-*` | Depends on PFI/CSM decisions + CVP |

**Coverage rule:** Presence requires section detail + acceptance IDs + `TA2-*` IDs — not a module title alone. All 13 rows above meet that bar as of this completeness correction.

---

## 20. Implementation phase posture (documentation only)

| Item | Status as of 2026-12-07 (completeness correction) |
|------|-------------------------|
| Annex 02 authored (Modules 01–08) | **Yes** |
| Annex 02 Modules 09–13 | **Yes** (added this pass) |
| Application source code changed for Annex 02 | **No** |
| Annex 01 modified | **No** (Related link only remains from prior pass; requirement text unchanged) |
| Navigation expanded for new modules | **No** |
| Traceability registry | Updated in [`REQUIREMENTS_TRACEABILITY.md`](./REQUIREMENTS_TRACEABILITY.md) §8 |
| Client written approval / CR-ANNEX-02 | **Pending** — not marked approved |

---

## 21. Governance statement

1. Annex 01 text in [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) remains authoritative and unmodified in meaning.  
2. Annex 02 is the **functional/technical definition** for the listed next-phase capabilities once commercially signed (`CR-ANNEX-02`).  
3. Agents and developers must read Annex 02 before implementing any `TA2-*` requirement.  
4. Status reporting must use the classification vocabulary in §0.2.  
5. Incomplete client decisions in §16 block “exact” acceptance for the affected metrics.  
6. Existing Modules 01–08 requirement IDs are preserved; Modules 09–13 add new prefixes only.

---

**ROOTK SYSTEMS** — Technical Annex 02 (scope definition · completeness correction 2026-12-07)

