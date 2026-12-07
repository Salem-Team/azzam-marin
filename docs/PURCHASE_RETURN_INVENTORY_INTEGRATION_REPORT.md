# Purchase return inventory integration report

**Date:** 2026-12-07  
**Question:** Is “purchase return → inventory deduction” a Frontend-deliverable Annex gap?

## Verdict

**OUT_OF_ANNEX.** Technical Annex 01 and Technical Annex 02 do **not** define a purchase-to-supplier return module.

| Source | What it requires |
|---|---|
| Annex 01 §9.3 | **Sales returns** — record return, restock by condition, update customer account |
| Annex 01 Acceptance “تسجيل المرتجعات” | After sales invoices in the acceptance list — sales returns |
| Annex 01 Supplier file | POs, purchases, payments, balance, statement — **no returns** |
| Annex 02 | Sales return treatment in profitability — **not** vendor returns |
| Navigation | `/sales-returns` exists; **no** `/purchase-returns` (HTTP **404** on `:3474`) |

## What was mislabeled previously

Earlier acceptance notes listed “Purchase return stock deduction — Not implemented” as an open FE gap. That overstated annex scope. Closing Annex FE deliverables does **not** require inventing vendor returns.

## Annex-required return path (implemented)

| Step | Implementation | Tests |
|---|---|---|
| Create draft vs posted SI | `createSalesReturn` + eligibility | `sales-return-domain` |
| Eligible qty | `eligibleReturnQty` = sold − posted returned | domain + inventory |
| Restock sellable | `receiveStock` + `operationId` | domain + sweep |
| Damaged / quarantine | No ledger increase | `sales-inventory` |
| Financial credit | Derived amount on post | store + activity |
| Idempotent post | Early return if already posted | domain + sweep |
| Invalid qty / missing docs | Throws — no silent stock change | domain |
| Draft / cancel / reject | No stock | domain |
| Partial then partial | Eligible shrinks correctly | domain |
| UI submit lock | Create/post | directory |
| Chrome | `/sales-returns` loads | `sales-returns.png` |

## If the client needs vendor returns

See `docs/change-requests/CR-PURCHASE-RETURN-01.md` (PENDING). Do not implement stock or AP effects without signed policy.

## Evidence

- Code: `src/lib/sales-returns-store.ts`, `src/components/sales/sales-returns-directory.tsx`  
- Tests: `sales-return-domain.test.ts`, `procurement-to-sales-return-journey.test.ts`, `posting-idempotency-sweep.test.ts` within `npm test` **533/533**  
- CR: `docs/change-requests/CR-PURCHASE-RETURN-01.md`  
- HTTP: `docs/_qa-artifacts/post-acceptance-gap-closure/http-probe.txt` (`purchase-returns:404`)  
- Chrome walk: `FULL_PROCESS_CHROME_WALK_RESULT.json` (`ok=true`)
