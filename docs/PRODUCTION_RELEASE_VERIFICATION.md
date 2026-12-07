# Production release verification

**Date:** 2026-12-07  
**Package version:** `0.7.1`  
**Git HEAD deployed:** `28f8998` — Harden cross-module stock and posting integrity for final system acceptance.

## Pre-deploy local

| Check | Result |
|---|---|
| Tests | 516/516 PASS |
| Typecheck | PASS |
| Lint | PASS |
| Build | PASS |
| Local Chrome `:3472` | PASS for ITM-0001 / transfer / low-stock |

## Deploy

| Field | Value |
|---|---|
| Host | `rootk-prev-vps` |
| Path | `/var/www/azzam-marin` |
| Domain | `https://azzam.rootk-eg.com` |
| PM2 | `azzam-marine-web` :3050 |
| Script | `./scripts/deploy-rootk.sh` |
| Deploy result | **SUCCESS** (`remote deploy done`) |

## Live verification (non-destructive)

| Check | Result |
|---|---|
| `/api/health` | `{"ok":true,"mode":"frontend-only","persistence":"browser-localStorage"}` |
| `/` HTTP | **200** |
| `/items/ITM-0001` HTTP | **200** |
| `/stock-transfers` HTTP | **200** |
| `/low-stock` HTTP | **200** |
| Built assets include company low-stock / catalog disclosure strings | **Yes** (`.next` grep hits) |
| Destructive stock/payment tests on customer data | **Not run** |

## Rollback

Redeploy previous git SHA with the same `./scripts/deploy-rootk.sh` after checkout.

## Known exclusions on production

- Browser-local persistence only.
- Approvals ≠ server RBAC.
- Gross profit estimate ≠ statutory net profit.
- Catalog seed is not warehouse stock.
- Opening balances from catalog seed remain **WAITING_FOR_DATA_CONFIRMATION**.
