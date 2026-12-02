# Master Completion Plan — AZZAM MARINE ERP

> **Baseline:** [`FINALIZATION_BASELINE.md`](./FINALIZATION_BASELINE.md)  
> **Annex:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) (authoritative; do not modify)  
> **Date:** 2026-12-02

---

## Strategy

1. **Preserve** existing ledger SoT, sales↔stock, warehouses, GR, stocktaking, design system.  
2. **Upgrade** Next.js 16.4.2 → ≥16.4.5 in the dirty main tree (no discard).  
3. **Replace** all 22 `ModulePlaceholder` routes with real domain modules using the established `browser-entity-store` pattern **and** wire them to a new server persistence layer where mutations are critical.  
4. **Introduce** SQLite + Prisma + Route Handlers + cookie sessions + server RBAC (real, not UI-only).  
5. **Keep honest status:** browser-local demo vs DB-backed; never mark PASS without evidence.

---

## Phase B — Security

| Task | Action | Verify |
|------|--------|--------|
| Next.js | Install `next@16.4.5` (or newer patch if still flagged) + align `eslint-config-next` | `npm test`, lint, typecheck, build, `npm audit` |
| cross-spawn / playwright / minimatch | `npm audit fix` (no `--force`); bump playwright ≥1.55.1 | audit report |

---

## Phase C — UI/UX

| Task | Priority |
|------|----------|
| Remove hardcoded `white` mixes that break dark mode | P0 |
| Dashboard: period-aware KPIs from real stores (or unavailable) | P0 |
| Truncation tooltips on dense tables | P1 |
| EN/AR + responsive smoke on new modules | P0 |

---

## Phase D — Placeholder modules (22)

### Sales — Quotations (`TA-01-09`, sales §)

| ID area | Behavior | Status target |
|---------|----------|---------------|
| Quotations CRUD | customer, lines, qty, price, discount, validity, totals | PASS (FE) → server later |
| Status | draft / sent / accepted / rejected / expired | PASS |
| Convert | accepted → sales invoice once | PASS |
| History / activity | logClientActivity | PASS |

### Pricing (`TA` pricing / FX sections)

| Route | Behavior |
|-------|----------|
| `/price-lists` | Lists + item prices + currency + effective dates |
| `/price-history` | Append-only history from list/item changes |
| `/bulk-price-updates` | Preview + apply with history rows |
| `/automatic-repricing` | Rule config + dry-run/apply using FX store |
| Existing `/exchange-rates` | Keep; reuse as FX SoT |

### Import (`TA` §6 / §33)

| Route | Behavior |
|-------|----------|
| `/import-shipments` | Shipment master, supplier, PO link, dates, status, docs meta |
| `/import-costs` | Charges + allocation by value/qty/weight; no duplicate apply; link to GR |

### Finance (`TA` § cash/bank/AR/AP)

| Route | Behavior |
|-------|----------|
| `/finance` | Overview KPIs from cash/bank/AR/AP stores |
| `/cashboxes` | Cash accounts + movements |
| `/bank-accounts` | Bank accounts + movements |
| `/receipts-payments` | Receipts/payments posting to cash/bank + customer/supplier balances |
| `/customer-balances` | Derived from customers + receipts/invoices |
| `/supplier-balances` | Derived from suppliers + payments/POs |

### Reports

| Route | Behavior |
|-------|----------|
| `/reports/purchasing-import` | PO/GR/shipment summaries from real stores |
| `/reports/profit` | Gross estimate from posted sales − COGS estimate (honest method label) |
| `/reports/financial` | Cash/bank/AR/AP snapshots |

### Settings

| Route | Behavior |
|-------|----------|
| `/settings/company` | Company profile persist |
| `/settings/document-numbering` | Sequence prefixes |
| `/settings/languages` | Explains shell language switch + preference |
| `/settings/users` | Users/roles UI backed by **server** users table when available |
| `/settings/hardware` | Honest unsupported / config stub with annex hardware note |
| `/settings/backup` | Export/import JSON backup of browser stores + DB dump path when server exists |

---

## Phase E — Backend / DB / RBAC

| Component | Choice | Notes |
|-----------|--------|-------|
| DB | **SQLite** file `data/azzam-marine.db` | No external paid service; Prisma migrations |
| ORM | Prisma | Schema mirrors domain IDs |
| API | Next.js Route Handlers under `src/app/api/**` | Zod-like validation (manual or zod) |
| Auth | HttpOnly session cookie + password hash (scrypt) | Login/logout |
| RBAC | Server capability checks on mutations | FE hide remains UX only |
| Migration | Import browser localStorage JSON → DB | Idempotent by entity id |

**Critical transactional APIs (priority):** auth, warehouses, stock post, GR post, sales post/return, stocktaking apply, journal post, payment post.

---

## Phase F–G — Workflows & reports

- Quotation → invoice → stock issue  
- Import shipment → costs allocate → GR receive  
- Receipts/payments → AR/AP  
- Dashboard + reports from real aggregates  
- Import/Export: real CSV paths where stores exist; honest unavailable otherwise  

---

## Phase H–I — QA & docs

- Expand unit tests per new store  
- Lint / typecheck / build / audit  
- Browser QA checklist  
- Update matrix, traceability, FINAL_*, BACKEND_*, RBAC_*, DATABASE_MIGRATION_*, FINAL_TEST_REPORT  
- Recalculate warehouse 25-ID score **and** whole-product matrix without changing denominators  

---

## Scoring rules (unchanged)

- Warehouse: 25 IDs; PASS=1, PARTIAL=0.5, BLOCKED=0  
- Whole product: use existing matrix row set; never inflate by dropping IDs  
- Separate claims: Frontend / Annex / Backend / Production  

---

## Explicit non-claims until verified

- Production multi-user readiness  
- FIFO/WAC unless cost layers implemented  
- Hardware device integration  
- Paid external APIs
