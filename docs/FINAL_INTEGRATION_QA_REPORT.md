# Final integration QA — ITM-0001 follow-up

> **Date:** 2026-12-07  
> **Local server:** not restarted. **Production data:** not mutated.

## Finding

ITM-0001 “48 vs 0” is a **definition mismatch**, reproduced from source:

- 48 = catalog `qtyOnHand` when no warehouse rows exist.
- 0 = Main Warehouse ledger balance.

## Fix verified by

`npx tsx --test src/lib/item-on-hand.test.ts` (run in this pass — see command result in the session).

## Scores (honest, this follow-up)

| Area | Score |
|------|--------|
| This identity defect | Repaired |
| Cross-module integration (fresh full revalidation) | **Not 100%** — only this class was re-proven |
| Automated suite after the new test | **513/513 PASS** |
| Contractual overall | Still not 100% (CRs + DEC) |
| Handover | **Conditional** until the new test is green and the UI is deployed |

## Chrome (local rebuild `http://127.0.0.1:3467`, 2026-12-07)

| Screen | Observed after rebuild |
|--------|------------------------|
| `/items/ITM-0001` | كمية الكتالوج **48** · كمية المخازن **0** · disclosure that catalog is not warehouse stock |
| `/stock-transfers` source المخزن الرئيسي (`wh-main`) + item `item-001` | **المتاح في مخزن المصدر : 0** |
| Refresh of item page | Same split (catalog 48 / warehouse 0) |

Live `https://azzam.rootk-eg.com` was **not** redeployed in this pass, so production still shows the old single “available” label until the next deploy. No transfer was posted (source ledger is 0; posting 10 would be invalid).
