# Final integration QA report

**Date:** 2026-12-07  
**Local server:** `http://127.0.0.1:3472` (fresh build; existing 3467/3470/3471 left running)  
**Live:** `https://azzam.rootk-eg.com` — see `PRODUCTION_RELEASE_VERIFICATION.md`

## Quality gates (this pass)

| Gate | Result |
|---|---|
| `npm test` | **516 pass, 0 fail** |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm run build` | PASS (log in evidence folder) |

## Browser QA (Arabic, dark)

| Check | Result |
|---|---|
| `/items/ITM-0001` available | **0 L** |
| Catalog disclosure | **48 L** not warehouse stock |
| `/stock-transfers` Main + ITM-0001 | Available in source **0 L** |
| `/low-stock` all warehouses | ITM-0001 listed **بدون رصيد مخزن** / out |
| Invalid transfer posted | No (list empty) |
| Console crash on these routes | None observed |

Evidence: `docs/_qa-artifacts/final-system-acceptance/`

## Resolved defects this pass

1. Low-stock company view vs dashboard mismatch.
2. Spare low-stock KPI excluding out.
3. Supplier/customer party double-apply risk.
4. Missing submit locks on GR/SI/PI/RP.
5. `mock-products` seed-as-stock latent path.
6. Quotation→invoice journey stopped at draft (now posts and asserts stock).

## Remaining issues

- Seed catalog + minStock with empty ledger produces many out-of-stock alerts (correct under ledger rule; opening balances need client confirmation).
- Purchase return stock path absent.
- DEC/CR contractual slices remain open.
- Performance at 100k items not measured.

## Status split

| Layer | Status |
|---|---|
| Stock identity UI + domain | PASS |
| Low-stock unification | PASS |
| Cross-module stock posting | PASS (tested journeys) |
| Party posting idempotency | PASS |
| Browser QA (local fresh build) | PASS |
| Contractual overall | Not complete |
