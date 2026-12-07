# Cross-module integration audit

**Date:** 2026-12-07  
**Architecture:** Browser stores — no server ACID claim  
**Suite:** `npm test` **533/533** · Chrome walk **ok=true**

## Map

```
PO ──GR──► inventory receive
PI post ──► AP (no stock)
SI post ──► issueStock
SR post ──► receiveStock (sellable) + AR credit derived
RP ──► treasury + party scalars
Transfer / adjust / stocktaking / opening ──► inventory-stock-store
Vendor purchase return ──► OUT_OF_ANNEX (CR-PURCHASE-RETURN-01)
```

## Stock identity

Operational qty = ledger else 0. Catalog seed informational.

## Returns

| Path | Annex? | Status |
|---|---|---|
| Sales return | Yes §9.3 | PASS |
| Purchase-to-supplier | No | OUT_OF_ANNEX (404) |

## Opening

Preview + confirm only. Never auto-posts all seeds.

## Idempotency (local)

| Operation | Mechanism | Status |
|---|---|---|
| Inventory / transfer | operationId | PASS |
| GR | clientRequestId | PASS |
| SI / SR / PI | status + op ids | PASS |
| Opening | `opening:wh:item` | PASS |
| UI locks | GR/SI/PI/RP/SR | PASS |

Frontend locks ≠ distributed idempotency.
