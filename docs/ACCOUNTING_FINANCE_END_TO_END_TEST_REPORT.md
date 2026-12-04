# Accounting & Finance — End-to-End Test Report

**Date:** 2026-12-04  
**Suite:** `src/lib/accounting-e2e-scenarios.test.ts` (+ gap-closure + production-readiness + finance integration packs)  
**Full suite:** **437 / 437 pass**

## Scenarios executed (domain logic — real stores)

| ID | Scenario | Result | Evidence |
| --- | --- | --- | --- |
| A | Credit SI → partial + full receipt → AR, cashbox, statement, KPIs | **PASS** | aging 1000→600→0; cash +1000; statement lines |
| B | Unallocated receipt FIFO to oldest invoice | **PASS** | old 50 remaining; new untouched |
| C | Sales return credit → AR; idempotent re-post | **PASS** | outstanding 300; double post no extra credit |
| D/E | Posted PI → AP; partial/full payment; overpayment rejected | **PASS** | AP 800→500→0; create overpayment throws; cash conserved |
| F | Cashbox receipt/payment trail; duplicate post no-op | **PASS** | balance +80 net; movements listed |
| G | Bank receipt/payment + same-currency transfer conservation | **PASS** | totals conserved; same-account transfer rejected |
| H | AR/AP aging as-of ignores future-dated linked settlements | **PASS** | AR/AP as-of before payment = full; after = reduced |
| I | Overview KPIs + reports CSV reconcile | **PASS** | AR 250 / AP 180; CSV non-empty |
| Neg | Bank insufficient-funds via RP; void once; zero amount; currency mismatch | **PASS** | draft preserved; balances restored |
| Prod | Scalar SoT, persist rollback, KPI/CSV, PO derived AP guard | **PASS** | `accounting-production-readiness.test.ts` |

## Related packs re-run

- `erp-financial-integration.test.ts`
- `purchase-invoices-ap.test.ts`
- `finance-reports.test.ts`
- `receipts-payments-store.test.ts`
- `accounting-final-gap-closure.test.ts`
- `accounting-production-readiness.test.ts`

## Financial reconciliation notes

- Currency separation USD/EGP preserved on KPIs.
- Transfer conservation: source −amount, destination +amount, sum unchanged.
- Overpayment blocked at create (linked PI) / post (guards); no treasury move.
- Insufficient bank funds: RP maps to `insufficient-funds`; bank balance unchanged; voucher stays draft.
- Compensating FE rollback on post failure — **not** claimed as server ACID.
- Legacy `customer.balance` / `supplier.balance` may diverge; Finance UI uses derived SoT.

## Browser QA (interactive)

Routes exercised at `http://localhost:3000` with isolated seed (`scripts/seed-finance-browser-qa.ts`):

| Route | Result |
| --- | --- |
| `/finance` | KPIs Cash+banks **650**, AR **450**, AP **400** |
| `/cashboxes` | MAIN **350** (then **450** after UI post) |
| `/bank-accounts` | Live **Transfer** A→B USD 25 → **125 / 175** (conserved 300) |
| `/receipts-payments` | Live **New voucher → Save → Post** RCT-0004 USD 100 vs SI-QA-B |
| `/customer-balances` | Derived AR |
| `/supplier-balances` | Derived AP **400** |
| `/reports/financial` | Cash **450**, Bank **300**, AR **350**, AP **400** after hydrate |

UI combinations: Arabic RTL + dark mode toggled in-session; Dashboard-aligned `finance-ui` chrome unchanged.

Hydration: DateRangeFilter mount-safe; NavigationItem compact deferred; residual DevTools overlay classified shared-shell (not Finance-specific).

See `docs/ACCOUNTING_FINANCE_FINAL_CLOSURE_REPORT.md` for full closure evidence.

## Gates

| Gate | Result |
| --- | --- |
| `npm test` | **437 pass / 0 fail** |
| `npm run typecheck` | **PASS** |
| Lint (finance / layout touchpoints) | **PASS** |
| `npm run build` | **PASS** (exit 0) — re-run after supplier-query SoT fix |

## UI redesign status

Complete per `docs/ACCOUNTING_UI_DESIGN_ALIGNMENT_REPORT.md` — no separate visual system; Dashboard tokens/components reused.
