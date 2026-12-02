# Master Frontend Completion Plan

> Frontend-only. Annex IDs unchanged. Status vocabulary: PASS / PARTIAL / BLOCKED / NOT FOUND.

## Priority map (executed)

| Domain | Plan | Outcome |
|--------|------|---------|
| Security deps | Next 16.4.5 + overrides; no force majors | Done — audit **0** |
| Placeholders | Replace all feasible `ModulePlaceholder` routes | **0** app placeholders |
| Dashboard | Real store KPIs + period bounds | `dashboard-metrics.ts` |
| Sales | Quotations + invoices + returns + stock once | Stores + tests |
| Purchasing / import | Shipments + landed cost preview + reports | Browser-local |
| Pricing | Lists / history / bulk / auto | Browser-local |
| Finance UI | Cash/bank/receipts/balances/snapshots | Browser-local; full GL PARTIAL |
| Settings | Company, numbering, users UI, backup export | Browser-local |
| Design | Tokens, dark-mode mixes, shared components | Ongoing consistency |
| Backend | **Do not build** | Scaffold neutralized |

## Backend-dependent annex items

Remain **PARTIAL** / out of product scope: durable multi-user DB, server RBAC, ACID posting, hardware integrations, true backup/restore to server.
