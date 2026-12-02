# Frontend Finalization Baseline — AZZAM MARINE ERP

> **Captured:** 2026-12-02 (frontend-only completion pass)  
> **Checkout:** `main` @ `b99cb53` + uncommitted frontend closure set  
> **Authority:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) (**not** modified)  
> **Architecture:** **Frontend only** — browser `localStorage` stores; no product database / Prisma / server RBAC.

---

## 1. Git / environment

| Item | Value |
|------|--------|
| Branch | `main` → `origin/main` |
| HEAD | `b99cb53` |
| Working tree | Dirty (frontend modules + UI + docs); preserved |
| Security worktree | `azzam-marin-security-nextjs` @ `efc50fc` (`security/nextjs-patch-2026-12`) — upgrade applied **in place** on main checkout |
| Next.js | **16.4.5** |
| React | 19.3.0 |
| npm audit | **0** vulnerabilities (after Prisma removal + `cross-spawn` override + Playwright 1.57.0) |

---

## 2. Architecture (authoritative)

| Layer | Status |
|-------|--------|
| Database / Prisma | **Out of scope** (`prisma/` folder is leftover archive only) |
| Product API / server mutations | **Not used** — `/api/*` returns honest `501 frontend-only` where present |
| Persistence | Browser `localStorage` via `browser-entity-store` + `src/lib/*-store.ts` |
| Permissions | Frontend UI only — **not** a security boundary |
| Design tokens | `--am-*` in `globals.css` + `design-tokens.ts` |
| Brand navy | `#07182F` |
| Logo | `public/brand/azzam-marine-logo.png` |

---

## 3. Routes

| Metric | Count |
|--------|--------|
| `page.tsx` routes | **55** |
| `ModulePlaceholder` in `src/app` | **0** |
| Placeholder component still exists | `src/components/layout/module-placeholder.tsx` (unused by routes) |

Completed former placeholders (browser-local modules): quotations, price lists/history/bulk/auto-repricing, import shipments/costs, finance overview, cashboxes, bank accounts, receipts/payments, customer/supplier balances, financial/profit/purchasing-import reports, settings (company, numbering, languages, users, hardware, backup).

---

## 4. Frontend stores

| Metric | Approx. |
|--------|---------|
| `*store*.ts` files | **43** |
| Files referencing `localStorage` / storage keys | **72** |

Inventory ledger remains source of truth via `inventory-stock-store` (no second ledger).

---

## 5. Automated quality (this pass)

| Check | Result |
|-------|--------|
| `npm test` | **309 / 309 PASS** |
| `npm run typecheck` | **PASS** |
| `npm run lint` | **PASS** (0 errors) |
| `npm run build` | **PASS** (Next 16.4.5) |
| `npm audit` | **0** vulnerabilities |

---

## 6. Known frontend limitations (honest)

- No multi-user sync; data is per-browser.
- No server ACID / idempotency across devices.
- UI role/permission screens are **not** authorization.
- Import CSV on some modules still shows honest “unavailable” where a full parser/preview path is not wired.
- Full Chart of Accounts / GL posting pack remains partial vs annex accounting depth (browser cash/bank/AR/AP/receipts exist).
- Warehouse annex: prior scored **19 PASS / 6 PARTIAL / 0 BLOCKED** on 25 IDs (88% weighted) — backend durability items stay PARTIAL as frontend-only.

---

## 7. Mock / demo data policy

- Dashboard KPIs use `dashboard-metrics.ts` over real browser stores (posted sales, catalog-cost profit estimate, ledger inventory value, open POs, customer balances).
- When FX or source data is missing, metrics return `null` / unavailable — not fabricated operational figures.
- Seed/demo catalog rows remain labeled as demo where applicable.
