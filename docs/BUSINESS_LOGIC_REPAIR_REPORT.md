# Business logic repair report

**Date:** 2026-12-07 (detailed test pass)  
**Suite:** `npm test` **533/533**

## Rules (authoritative)

| Value | Rule |
|---|---|
| On-hand / available | Ledger sum else **0** |
| Catalog qty | Reference / opening suggestion only |
| Sales return eligible | Sold − posted returned |
| Sales return stock | Sellable → `receiveStock` once; damaged/quarantine → no ↑ |
| Opening from catalog | Preview; confirm posts once per wh+item |
| Vendor purchase return | OUT_OF_ANNEX — no stock/AP invention |

## Closed / hardened

| Item | Notes |
|---|---|
| PO Supplier a11y collision | Filter label ≠ create dialog label |
| Chrome full-process walk | Now `ok=true` |
| Journey GR→SI→SR | `procurement-to-sales-return-journey.test.ts` |
| Opening before/after | Preview does not mutate |
| Transfer idempotency | sweep test |
| SR honesty copy | `sr.localHint` EN/AR |

## Open

DEC-TA2-* OPEN · opening auto-migrate WAITING · CR-PURCHASE-RETURN-01 PENDING
