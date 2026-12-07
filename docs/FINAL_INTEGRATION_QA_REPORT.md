# Final integration QA report

**Date:** 2026-12-07  
**Local:** `http://127.0.0.1:3475`  
**Evidence:** `docs/_qa-artifacts/post-acceptance-gap-closure/`

## Gates

| Gate | Result |
|---|---|
| `npm test` | **533/533 PASS** |
| typecheck | PASS |
| lint | PASS |
| build | PASS |
| Chrome full-process walk | **ok=true** (27 steps) |

## Browser

| Surface / flow | Result | Evidence |
|---|---|---|
| Dashboard + Annex 02 surfaces | Loaded | walk JSON |
| PO → confirm → GR | Posted (toast) | walk A.* |
| PI / pay / SI dialogs | Attempted | walk |
| `/sales-returns` | 200 + local hint | screenshot |
| `/stock-adjustments?mode=opening` | 200 + preview | screenshot |
| `/purchase-returns` | **404** | http-probe |
| Auto opening migrate | Not executed | WAITING |

## Domain suites (new/extended)

- `sales-return-domain.test.ts`
- `procurement-to-sales-return-journey.test.ts`
- `opening-balance-reconciliation.test.ts` (before/after)
- `posting-idempotency-sweep.test.ts` (+ transfer)
- `shared-metric-consistency.test.ts`
