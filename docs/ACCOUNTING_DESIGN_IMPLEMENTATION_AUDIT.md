# Accounting Design Implementation Audit

> **Date:** 2026-12-04  
> **Reference:** User-supplied AZZAM MARINE accounting dashboard concept image  
> **Design authority:** `docs/design-system/` (Precision Marine Enterprise) — **overrides** pixel-level reference details  
> **Functional authority:** `TECHNICAL_ANNEX.md` §2.4 / §10 / financial reports / dashboard KPIs  
> **Prior FE work:** `ACCOUNTING_FINANCE_COMPLETE_GAP_AUDIT.md`

---

## 1. Existing routes (live)

| Route | Role | Status |
|-------|------|--------|
| `/finance` | Financial overview | Thin KPIs + links — **upgrade to premium dashboard** |
| `/cashboxes` | Cash accounts + statements | Implemented |
| `/bank-accounts` | Banks + transfers | Implemented |
| `/receipts-payments` | Receipts & payments | Implemented |
| `/customer-balances` | AR + aging | Implemented |
| `/supplier-balances` | AP + aging | Implemented |
| `/reports/financial` | Annex financial reports | Implemented |
| `/exchange-rates` | FX (pricing group) | Implemented — link from finance actions |
| `/purchase-invoices` | AP source docs | Implemented |

## 2. Reference → project mapping

| Reference element | Project translation | Data SoT |
|-------------------|---------------------|----------|
| Navy shell + light workspace | Existing ERP shell — **do not fork shell** | layout |
| Financial KPI strip | `.am-kpi-grid` + `PageSurface` / card pattern | `finance-balances`, period sales/purchases |
| Revenue vs expenses chart | Sales vs purchases trend (honest labels) | `buildSalesTrendMonths` |
| Balance distribution donut | Cash/bank distribution via `DonutChartPanel` | cashboxes + banks (+ FX when available) |
| Quick actions | Links to **existing** workflows only | routes above |
| Recent transactions | Posted vouchers + finance activity | RP store / client-activity |
| Top accounts | Active cashboxes + bank accounts | stores |
| Liquidity / turnover widgets | Only ratios from real AR/AP aging | `listArAgingRows` / `listApAgingRows` |
| CoA / Journal / GL / Periods nav | **Not in annex** — **do not add dead routes** | OUT_OF_SCOPE |
| Hardcoded EGP millions in image | **Never hardcode** | — |

## 3. Design-system constraints

- Reuse `--am-*`, `.am-kpi-grid`, `.am-ops-grid`, `DashboardCard`, `DonutChartPanel`, `DateRangeFilter`, Lucide.
- Content discipline: no filler subtitles; keep FE-local honesty concise.
- Charts: `AM_CHART_PALETTE` only.
- Dense finance lists already have Import/Export + DateRangeFilter.

## 4. Implementation plan

1. Add `finance-dashboard.ts` selectors (period KPIs, distribution, recent rows, top accounts, indicators).  
2. Rebuild `/finance` overview UI to reference structure with real data.  
3. Extend i18n keys EN/AR.  
4. Light polish on overview empty states; no CoA/GL invention.  
5. Tests + browser QA + completion report.

## 5. Explicit non-goals

- Chart of Accounts UI  
- Journal entry posting engine  
- General ledger running balances from double-entry  
- Trial Balance / Balance Sheet / Income Statement as formal statements  
- Fabricated trend % when prior period has no data  
