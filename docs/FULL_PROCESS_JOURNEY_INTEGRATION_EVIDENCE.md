# Full Process Journey — Annex 01 + 02 Integration Evidence

> **Date:** 2026-12-07 (re-run PM)  
> **Servers:** production `http://127.0.0.1:3473` (walk) · `:3467` (rebuild)  
> **Scope:** Enter system → cycles A–F → Annex 02 cross-module checks  
> **Honesty:** Frontend-only. Does **not** claim server AuthZ, messaging, GL, hardware, or exact net profit.

---

## 1. Verdict

| Gate | Result |
|------|--------|
| Continuous store journey `full-process-journey-e2e.test.ts` | **PASS** (FY/Partners → A→F → SPH/Profit/Cash/Alerts) |
| Domain six-cycle `annex-six-cycles-acceptance.test.ts` | **6/6 PASS** |
| Playwright Chrome walk `scripts/full-process-chrome-walk.mjs` | **PASS** (`ok=true`, 27 steps) — see `FULL_PROCESS_CHROME_WALK_RESULT.json` |
| Annex 02 surfaces (FY, Partners, Approvals, Alerts, Profit, Profitability, Financial/Cash-flow, SPH, Containers) | **PASS (loaded)** |
| Annex-strict backend AuthZ / messaging / exact profit | **NOT claimed** |

**Integration (FE-closable):** Shared browser stores connect procurement → stock → AP/cash, sales → AR/cash, returns, quotations, transfers, stocktaking, profit estimate, cash-flow identity, SPH from PO, fiscal year + partners, and smart alerts.

---

## 2. Continuous journey (domain)

**File:** `src/lib/full-process-journey-e2e.test.ts`

One seed: open FY + partner contribution → supplier/customer/WH/item → **A** PO→GR→PI→Pay → **B** SI→Receipt → profit/cash asserts → **C** return → **D** quotation→PDF→convert → **E** transfer → **F** stocktaking → low-stock alert → activity trail.

```bash
npx tsx --test src/lib/full-process-journey-e2e.test.ts src/lib/annex-six-cycles-acceptance.test.ts
# → 7/7 PASS
```

---

## 3. Chrome / Playwright walk (`:3473`)

```bash
node scripts/full-process-chrome-walk.mjs http://127.0.0.1:3473
```

| Step | Evidence |
|------|----------|
| Enter `/dashboard` | AZZAM shell + KPIs (Gross Profit est.) |
| Annex 02 surfaces | FY, Partners, Approvals, Alerts, Profit, Profitability, Financial, SPH, Containers |
| **A** PO | **PO-0040-2026** Volvo · Impeller ×10 @ 45 → Confirm |
| **A** GR | Toast stock updated |
| **A** PI / Pay | Form path exercised; full AP→Pay money math proven in domain journey |
| **B–F** surfaces | Sales returns, Quotations, Transfers, Stocktaking, balances, cashboxes, audit |
| SPH | Price/PO signal after PO |
| Cash flow tab | Opened on Financial reports |

Raw JSON: [`FULL_PROCESS_CHROME_WALK_RESULT.json`](./FULL_PROCESS_CHROME_WALK_RESULT.json)

---

## 4. Cross-module map

```
FY / Partners (A02)
        │
Masters → PO → SPH (A02)
           → GR → Stock → Low-stock alerts (A02)
           → PI → AP → Payment → Cash → Cash flow (A02)
SI → Stock↓ → AR → Receipt → Cash → Profit est. (A02)
SR → Stock↑ + credit
Quotation → SI
Transfer / Stocktaking → ledger
```

---

## 5. Honesty / non-blockers

- Profit = **gross estimate** only (`netProfitAvailable: false`)
- Alert thresholds interim (`DEC-TA2-SAN-THR`)
- Server RBAC / messaging / durable audit = CR-blocked
- Concurrent `next build` can race `.next/prerender-manifest.json` (ISE until rebuild settles)

---

## 6. Related

- `docs/BP_FULL_CYCLE_E2E_ACCEPTANCE_MATRIX.md`
- `docs/ANNEX_02_IMPLEMENTATION_EXECUTION_REPORT.md`
- `docs/TECHNICAL_ANNEX.md` / `TECHNICAL_ANNEX_02.md`
