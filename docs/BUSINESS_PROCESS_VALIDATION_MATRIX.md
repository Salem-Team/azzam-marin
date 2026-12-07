# Business process validation — quantity identity

> **Date:** 2026-12-07

| Step | Expected | Actual before fix | After fix |
|------|----------|-------------------|-----------|
| Item with catalog qty and no ledger rows | Catalog ≠ warehouse available | Both labeled available (48 vs 0) | Separate labels; warehouse 0; catalog 48 |
| Transfer from Main Warehouse | Source qty = ledger for that warehouse | 0 (correct number, misleading label) | 0, labeled “in source warehouse” |
| Transfer 10 when source is 0 | Rejected by existing qty validation | Unchanged | Unchanged |
| Posted receipt then transfer | Source decreases, destination increases, total conserved | Covered by cycle E tests | Not re-broken |

Cycles A–F domain suites were not invalidated. This matrix records the display identity defect only.
