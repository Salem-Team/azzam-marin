# Frontend Data Architecture — AZZAM MARINE ERP

> **Mode:** Browser-local only. Not a multi-user server of truth.

## Pattern

1. Domain stores under `src/lib/*-store.ts` (and `src/lib/settings/*`).
2. Shared helpers in `src/lib/browser-entity-store.ts` (`loadJsonRecords` / `saveJsonRecords`, IDs, ISO timestamps).
3. Persistence key convention: `azzam-marine:<domain>:v1`.
4. React subscriptions via `useSyncExternalStore`.
5. Activity: `logClientActivity` + `currentActivityActor` (session actor + ISO time).

## Inventory invariant

- Ledger (`inventory-stock-store`) is the stock source of truth when movements exist.
- Mutations only through validated stock operations (receive/issue/adjust/transfer/stocktaking apply).
- Sales posting / returns integrate once via inventory helpers; drafts do not move stock.

## Finance / pricing / import

- Cashboxes, banks, receipts/payments, balances: browser stores + posting guards (no silent edit of posted vouchers).
- Price lists + append-only price history; bulk/auto reprice write history.
- Import shipments + cost allocation (idempotent `allocatedAt`); original `unitCost` preserved.

## Explicit non-goals

- No Prisma / SQL product persistence.
- No server RBAC.
- No cross-browser sync.
