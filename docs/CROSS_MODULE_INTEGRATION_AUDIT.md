# Cross-module integration audit

**Date:** 2026-12-07  
**Scope:** Annex 01 + Annex 02 FE stores and selectors  
**Architecture:** Browser localStorage / IndexedDB — no server ACID claim

## Authoritative map

```
PO ──GR──► inventory-stock-store (receive) + PO receivedQty
PI post ──► AP outstanding + supplier scalar (no stock)
SI post ──► issueStock (+ auto RP if cash/bank)
SR post ──► receiveStock (sellable only); AR credit derived
RP post ──► cashbox/bank + party scalars + invoice allocation
Transfer / adjust / stocktaking / opening ──► inventory-stock-store
SPH / profit / AR-AP KPIs / cash-flow ──► derived selectors
FY close / partners ──► snapshot / capital (no treasury post)
```

## Stock identity (ITM-0001 class)

| Field | Question | Source | Result |
|---|---|---|---|
| Catalog qty | Master demo seed | `CatalogItem.qtyOnHand` | 48 L for ITM-0001 |
| Operational on-hand | Company total | `sumStockQtyForItem` else **0** | 0 when no rows |
| Available in warehouse | Source WH | `getStockQty` | 0 for Main + item-001 |
| Reserved | Tracked? | Not tracked | Always 0 (disclosed) |

**Root cause (historical):** details UI used catalog under “available”; transfer used ledger.  
**Fix:** `item-on-hand.ts` operational = ledger else 0; UI separates catalog disclosure.

## Relationship matrix (condensed)

| # | Source → Destination | Operation | Expected | Actual | Status |
|---|---|---|---|---|---|
| 1 | GR → Ledger | receiveStock | WH ↑ | Yes + operationId | PASS |
| 2 | Ledger → Item details | resolveItemOnHand | Operational ≠ seed | Chrome 0 vs 48 | PASS |
| 3 | Ledger → Transfer | availableQtyInWarehouse | Source only | Chrome 0 L | PASS |
| 4 | Ledger → Adjustments | getStockQty | Baseline ledger | Code | PASS |
| 5 | Ledger → Stocktaking | getStockQty | Apply adjust | Tests | PASS |
| 6 | SI → Ledger | issueStock | Deduct | Tests + journey | PASS |
| 7 | SR → Ledger | receiveStock sellable | Restore | Tests | PASS |
| 8 | Transfer → WH A/B | transferStockBatch | Conserve | Tests + prior Chrome | PASS |
| 9 | Ledger → Low stock / alerts | listLowStockRows + buildLowStockReport | Same rule | Unified this pass | PASS |
| 10 | Catalog filters | effectiveItemOnHandQty | Operational | Tests | PASS |
| 11 | PO → GR → PI → AP → RP | Journey A | Chain | Domain e2e | PASS |
| 12 | Customer → QT → SI → AR → RP | Journey B | Chain | Domain e2e + QT post SI | PASS |
| 13 | SI → SR | Journey C | Stock + credit | Domain e2e | PASS |
| 14 | SPH | Derived from PO/PI | History | Tests | PASS |
| 15 | Cash flow vs AR/AP | Separate | Honest | cash-flow excludes transfers/credit until receipt | PASS |
| 16 | Partners → Capital | appendContribution | Capital only | Honesty copy + no cash post | PASS |
| 17 | FY close | Snapshot | Soft | No hard lock (DEC open) | PARTIAL / DEC |
| 18 | Purchase return → stock | Issue | Module missing | **FAIL / gap** | NOT IMPLEMENTED |

## Issues found and repaired this pass

| ID | Severity | Issue | Repair |
|---|---|---|---|
| INT-LS | High | `/low-stock` missed no-ledger items while dashboard listed them | `buildLowStockReport` merges company rows |
| INT-SP | Medium | Spare KPI ignored out-of-stock | Count `onHand < min` for active |
| INT-PAY | High | Supplier payment scalar could double-apply | Idempotent on `paymentIds` |
| INT-RCP | High | Customer receipt scalar lacked voucher id | `receiptIds` + idempotent apply |
| INT-UI | Medium | Submit lock only on stock UI | Locks on GR / SI / PI / RP |
| INT-MOCK | Medium | `mock-products` used seed as current | Operational on-hand |

## Opening balances / customer data

| Question | Finding |
|---|---|
| Is catalog 48 an opening balance? | No evidence it was posted — seed only |
| Auto-migrate seed → ledger? | **WAITING_FOR_DATA_CONFIRMATION** — not done |
| Approved opening path | `postOpeningBalance` / stock adjustments UI |

## Remaining gaps

- Purchase return inventory path absent.
- PI price mismatch still warn-only on post (not hard block).
- Fiscal close does not hard-block dated posts (`DEC-TA2-FY-CLOSE` OPEN).
- Partner contribution still metadata `paymentMethod` without treasury link (honest).
