# Production release verification

**Date:** 2026-12-07  
**Package version:** `0.7.1`  
**Git commits in this pass (to be pushed with deploy):** stock-identity consumers + low-stock unify + party idempotency + submit locks + acceptance docs

## Pre-deploy local

| Check | Result |
|---|---|
| Tests | 516/516 PASS |
| Typecheck | PASS |
| Lint | PASS |
| Build | PASS |
| Local Chrome `:3472` | PASS for ITM-0001 / transfer / low-stock |

## Deploy target

| Field | Value |
|---|---|
| Host | `rootk-prev-vps` |
| Path | `/var/www/azzam-marin` |
| Domain | `https://azzam.rootk-eg.com` |
| PM2 | `azzam-marine-web` :3050 |
| Script | `./scripts/deploy-rootk.sh` |

## Live verification policy

- No experimental stock transfers, payments, or destructive posts against customer browser data.
- Route smoke + health + presence of stock-identity strings in built assets.
- Local PASS ≠ Production PASS until this build is on the VPS.

## Live checklist (fill after deploy)

| Check | Result |
|---|---|
| `/api/health` | _pending deploy_ |
| `/` HTTP | _pending deploy_ |
| `/items/ITM-0001` HTTP | _pending deploy_ |
| `/stock-transfers` HTTP | _pending deploy_ |
| Built asset contains `catalogNotWarehouse` / company low-stock | _pending deploy_ |
| Rollback | Redeploy previous git SHA via same script |

## Known exclusions on production

- Browser-local persistence only.
- Approvals ≠ server RBAC.
- Gross profit estimate ≠ statutory net profit.
- Catalog seed is not warehouse stock.
