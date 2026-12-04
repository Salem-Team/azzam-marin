# Accounting Final Integration Gap Audit

> **Date:** 2026-12-04 · Annex §10 authority · Baseline: **417 tests pass**

## Annex §10 coverage map (summary)

| Annex | Requirement | Status |
|-------|-------------|--------|
| 10.1 | Cashbox movement / receipts / balance / statement | PASS (after I-07 cashbox funds) |
| 10.2 | Banks / movements / same-currency transfers | PARTIAL → bank insufficient-funds gap |
| 10.3 | Customer AR / aging / statements | PARTIAL → settlement id + statement filter |
| 10.4 | Supplier AP / aging / statements | PASS (FIFO unallocated) |
| §11 financial reports | Cash/bank/AR/AP/statements | PASS (as-of bucket semantics PARTIAL) |
| CoA/GL/JE/periods/FS | — | OUT_OF_SCOPE |

## Residual findings (this pass)

| Pri | ID | Finding | Fix |
|-----|-----|---------|-----|
| P0 | F-01 | Void/cancel leaves stale `settlementReceiptId` | Clear on void; re-settle if voucher void |
| P1 | F-02 | Bank payment insufficient-funds not mapped | Map `BankAccountError` → RP error |
| P1 | F-03 | Credit SI missing receive CTA | Row action → `?create=receipt&si=` |
| P2 | F-04 | `?si=` prefills amount 100 | Use receipt outstanding |
| P2 | F-05 | Statement includes cancelled-SI receipts | Shared active-receipt filter |
| P2 | F-06 | Aging as-of ignores doc dates | Filter allocations by `<= asOf` |
| P2 | F-07 | Matrix TA-10-01…03 still MISSING | Sync matrix from evidence |

## Out of scope (confirmed)

CoA, GL, Journal Entries, Accounting Periods, formal FS — not in annex §10.
