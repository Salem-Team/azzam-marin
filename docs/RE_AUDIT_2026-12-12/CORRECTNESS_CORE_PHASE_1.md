# Correctness core — phase 1 (2026-12-12)

Frontend-only fixes for the P0 defects found by the re-audit (see [README.md](README.md)). The work sits as uncommitted changes in the working tree, next to the other developer's in-progress work. Nothing was committed or pushed.

Each fix has a new test. Every new test was also run against a copy of the code from before the fixes, where it fails.

## Fixed

| Defect | Was | Now | Test |
|---|---|---|---|
| Working tree did not typecheck or build | The audit's probe scripts under `docs/` were compiled with the app (TS2451/TS2554), and an earlier type error broke the build | `docs/` is excluded from `tsconfig.json` and ESLint. Tests, typecheck, lint (0 errors) and production build all pass | gates below |
| Stale test | `customer-ar.test.ts` expected the old `/sales-returns?sr=` link after sales returns moved to record pages | Expects `/sales-returns/sr-1`, the route that `record-routes.ts` now produces | `customer-ar.test.ts` |
| **AM-08 / NEW-02** stock history ≠ balances | Adjustments carried no sign. The direction was guessed from reason text, so a goods-receipt reversal counted as an increase (opening −6, Σ movements 28 vs balance 22) | `receiveStock` / `issueStock` / transfers stamp `direction: "in" \| "out"` on every movement. `movementDirection()` reads the stamp, then definite legacy signals only: `goods-receipt-reversal`, `-up` / `-down` refs and signed `diff=`. Every replay uses it: inventory hub ledger, movements hub, overview, adjustment report and strict replay. The strict replay no longer skips signed adjustments | `stock-movement-direction.test.ts` |
| **AM-05** dashboard inventory value | Summed only EGP-cost items (6,920 vs 1,856,920), or showed USD as EGP when there was no rate | KPI uses the inventory report basis: qty × catalog cost, USD cost at today's stored rate. It equals the `/reports/inventory` total. Shows "—" when a costed line has no rate. The basis text says how many lines were excluded | `dashboard-inventory-value.test.ts` |
| **AM-09 / DI-N1** silent loss of unreadable data | Items, spare parts, suppliers, item–supplier links, supplier audit and fiscal closes replaced unreadable or newer payloads with no copy kept | All six keep a quarantine copy (`azzam-marine:quarantine:v1:*`) before anything can overwrite the payload. Saves are refused if the copy could not be written | `storage-quarantine-custom-loaders.test.ts` |
| **AM-07** fiscal-year close date | The closing date was a label only. The snapshot used the click time; FY2099 and a 2020 date for FY2027 were accepted | The closing date must be a real day inside the year and not in the future (`closing-date-invalid` / `-outside-year` / `-future`, EN/AR messages). The default is the year end, or today while the year runs. Stock quantity and value are rolled back to the closing date using each movement's sign, at that day's FX. The snapshot stores `asOfDate` | `fiscal-close-date.test.ts` |
| **AM-25** catalog CSV import | Columns mapped by position: swapped headers swapped cost and sell. "Update" blanked description, barcode and margin. Unknown status or type values were silently defaulted | Columns are mapped by header name; extra columns such as the app's own export are ignored. Update changes only filled-in columns and is validated on the merged record. Unknown `status` / `itemType` / `mainCategory` values reject the row | `catalog-import-header-mapping.test.ts` |
| Import dialog duplicate policy | Pre-selected "skip", against the DEC-TA2-XIE-DUP interim. Clicking a policy re-ran the preview with the previous policy | No default: the user must choose before the preview and Commit appear. The preview uses the clicked policy | (UI) |
| **B1 / AM-42 (part)** PO cancel with posted GR / PI | A partially received PO with a posted invoice could be cancelled, orphaning stock and payables | Cancelling is refused while goods are received on the order (`has-receipts`) or a draft or posted invoice references it (`has-invoices`). The Cancel action is hidden in the list and on the record page, and the refusal message is in EN and AR | `purchase-order-cancel-guard.test.ts` |

## Deliberately not changed

These need a decision. Changing them would mean inventing business rules.

- **Invoice open amount vs customer balance (B5).** Invoice screens count only receipts linked to the invoice. The customer balance and aging also apply unlinked receipts, oldest invoice first. Either rule is defensible, but the two must agree. Neither the annex nor the decision register settles it. **Client decision needed: how are unlinked receipts allocated?** Until it is decided, an invoice can still show an open amount while the customer balance is 0.
- **Hard fiscal-close controls.** Blocking a close because the year has not ended, or because the prior year is open, is `DEC-TA2-FY-CLOSE` (OPEN). Those checks stay warnings. Closing-date validity is enforced because a snapshot cannot be taken as of a date outside the year or in the future.
- **Back-dated money balances.** Cash, bank, AR and AP are still captured at the moment of closing; the treasury stores have no as-of query. A back-dated close is therefore marked **partial**, and the dialog says so.
- **Legacy unsigned adjustments** written before this change, with free-text reasons only, still use the old wording heuristic for display. The strict replay and the fiscal as-of rollback refuse to guess: they show "—" or mark the snapshot partial.

## Gates (live working tree, after the fixes)

| Gate | Result |
|---|---|
| `npm test` | 944 / 944 pass (956 / 956 after batch 2) |
| `tsc --noEmit` | pass |
| `eslint .` | 0 errors, 4 warnings (pre-existing, in the other developer's files) |
| `next build` | pass (production build of a copy of the live tree; the copy keeps the other developer's dev server on :3456 undisturbed) |

## Browser check (built-in Claude browser, production build on localhost:3499, demo workspace)

Not Chrome. The demo workspace was exited afterwards (demo data discarded, real records untouched) and the server stopped.

- **AM-05:** dashboard Inventory Value **EGP 5,089,479** = `/reports/inventory` EGP total **EGP 5,089,479**, both engines included (EGP 2,691,750 + EGP 2,134,000, converted at the stored rate).
- **AM-07:** the close dialog for FY2025 defaults to 2025-12-31, and the picker is limited to 2025-01-01 … 2025-12-31.
  - 2020-05-05 is refused: "The closing date must fall within this fiscal year."
  - The close as of 2025-12-31 stored `closingDate` and `asOfDate` 2025-12-31 and stock qty **0** (all demo stock was received in 2026; the old code recorded the 172 units on hand today), with status `partial`.
  - Arabic view renders.
- **Import dialog:** no duplicate policy pre-selected; Commit disabled. File upload could not be driven from this browser, so header mapping and partial update are covered by unit tests only.
- **PO cancel guard:** not clickable in the demo. Purchase orders are now a retired/legacy list with 0 records, so this is covered by unit tests only.

## Batch 2 (same day)

Same method: a new test per fix, run against the pre-fix snapshot (fails) and the live tree (passes). The shared fixture `src/lib/test-support/finance-fixture.ts` is the audit's BL-A harness, moved into the test tree.

| Defect | Was | Now | Test |
|---|---|---|---|
| **BL-A NEW-01** (P1) refused purchase-invoice void | The cash settlement was voided first, and only then was the void refused for other payments. Cash came back while the invoice stayed posted | The `has-payments` check runs before any side effect, counting the invoice's own settlement as releasable. A refused void changes nothing. An invoice paid only by its own settlement can still be voided | `finance-guards-batch2.test.ts` |
| **AM-61** (latent P1) voucher to the wrong party | A payment to a customer, or a receipt from a supplier, moved cash with no AR/AP effect, so the money vanished | Refused in the store (`unsupported-party`, EN/AR message). Refunds need an agreed flow first | `finance-guards-batch2.test.ts` |
| **BL-A NEW-04** discount above line amount | Stored as entered, while totals capped it | Refused on sales invoices and quotations (`invalid-discount`; message now says the discount must be between 0 and the line amount) | `finance-guards-batch2.test.ts` |
| **AM-38** repeated document numbers | `count + 1`: delete one, and the next number repeats a live one | Highest existing sequence + 1 (`document-sequence.ts`), used by quotations, sales invoices, sales returns and purchase invoices | `finance-guards-batch2.test.ts` |
| **BL-B NEW-01** (P1) repricing with no cost | A cost of 0 (unset) passed `cost == null` and wrote price **0** to the price list | Zero or missing cost is skipped as `missing_cost`; the list price stays | `auto-reprice-zero-cost.test.ts` |
| **UI-N01** money rounded to whole units on documents | 17.50 shown as "USD 18", and 2 × 17.50 as "USD 35" | New `formatMoneyExact`: amounts with cents show 2 decimals, whole amounts stay whole. Used on sales invoice form, record and actions; quotation form and record; purchase invoice create and record; supplier payment and settlement panels; voucher details; sales return form and record. Dashboards and KPI cards keep whole units on purpose (card widths) | `format-money-exact.test.ts` |
| **AM-24** distribution rounding leak | 3 × 33.33% on 100,000 allocated 99,990 | Largest-remainder split to the cent (`allocateByShares`); the parts always add up to the amount | `partners-fy-batch2.test.ts` |
| **AM-27** duplicate FY code; missing opening | The form checked codes but the store accepted `FY2025` twice. A year created after the previous close never got its opening. "Next year" was the first in list order, not the nearest | The store refuses `code-taken` (case-insensitive). Creating a year carries an earlier close forward to it, with one opening per close and per year. "Next year" is the one starting soonest after the closed year | `partners-fy-batch2.test.ts` |

### Tried and reverted

- **AM-32 stocktake after a sale — fixed after a decision (2026-12-12, "variance at count").** A count is taken as of the session snapshot. Posting now adds **physical − snapshot**, on top of the movements since the snapshot, which are reconciled and kept. Before, it set stock to the count, which undid later sales, receipts, returns and transfers. The reconciliation panel's "final adjustment" (`stocktaking-integration.ts`) uses the same rule.
  - Seven existing tests encoded the old rule:
    - `stocktaking-cross-module` scenarios A–E
    - `stocktaking-store` "reconciles legitimate post-snapshot movements"
    - `inventory-purchasing-scenarios` F
  - Their counts and expected results were rewritten for the agreed rule. No assertion was removed, and each still checks that nothing is posted twice.
  - All seven now fail on the pre-fix snapshot.
- **Stocktake lines with no baseline** (an item with no stock row when the count started) are still skipped and counted as done. Making them fail would leave the session stuck with no way to finish it, so this needs a design choice too.

### Known edge (AM-27)

If the year after next is created before the next year, the carry-forward goes to the year after next. One opening per close is enforced, so it is never duplicated.

### Batch 2 gates and browser check

- `npm test`: 956 / 956 pass (also after the AM-32 change).
- `tsc --noEmit`: pass.
- `eslint .`: 0 errors, 4 warnings (the other developer's files).
- `next build` of a scratch copy: EXIT 0.
- Browser check (built-in Claude browser, not Chrome; production build on localhost:3499, demo workspace): on sales invoice `SI-REF-002`, the unit price shows **USD 17.50** and gross profit **USD 402.50**, in both EN and AR (RTL). Before the fix these showed as USD 18 and USD 403. The demo workspace was exited and the server stopped afterwards.
- The other fixes in batch 2 are store-level, so they are covered by unit tests only.

## Files changed in this phase

Config: `tsconfig.json`, `eslint.config.mjs`.

Library:
- `src/lib/inventory-stock-store.ts`
- `src/lib/inventory-operations.ts`
- `src/lib/inventory-reports.ts`
- `src/lib/inventory-reports-hub.ts`
- `src/lib/inventory-overview.ts`
- `src/lib/dashboard-metrics.ts`
- `src/lib/items/item-persist.ts`
- `src/lib/spare-parts/spare-part-persist.ts`
- `src/lib/suppliers/supplier-persist.ts`
- `src/lib/item-suppliers/item-supplier-persist.ts`
- `src/lib/suppliers/supplier-audit.ts`
- `src/lib/fiscal-close-store.ts`
- `src/types/fiscal-close.ts`
- `src/lib/catalog-excel-import.ts`
- `src/lib/purchase-orders-store.ts`

UI and i18n:
- `src/components/finance/fiscal-year-details.tsx`
- `src/components/annex02/catalog-import-dialog.tsx`
- `src/components/purchasing/purchase-orders-directory.tsx`
- `src/components/purchasing/purchase-order-details-view.tsx`
- `src/i18n/fiscal-years-hub.ts`
- `src/i18n/annex02.ts`
- `src/i18n/ops.ts`

Tests (new):
- `stock-movement-direction`
- `dashboard-inventory-value`
- `storage-quarantine-custom-loaders`
- `fiscal-close-date`
- `catalog-import-header-mapping`
- `purchase-order-cancel-guard`

Test updated: `customer-ar.test.ts`.

Batch 2:
- `src/lib/purchase-invoices-store.ts`
- `src/lib/receipts-payments-store.ts`
- `src/lib/sales-invoices-store.ts`
- `src/lib/quotations-store.ts`
- `src/lib/sales-returns-store.ts` (only `nextNumber`)
- `src/lib/document-sequence.ts` (new)
- `src/lib/automatic-repricing-store.ts` (one condition)
- `src/lib/format.ts`
- `src/lib/partners-capital-store.ts`
- `src/lib/fiscal-years-store.ts`
- `src/lib/fiscal-close-store.ts`
- `src/lib/stocktaking-store.ts`, `src/lib/stocktaking-integration.ts` (AM-32), plus the three stocktake test files named above
- `src/i18n/import-finance.ts`, `src/i18n/sales.ts`, `src/i18n/quotations.ts`
- the 12 document components listed in the UI-N01 row
- new tests: `finance-guards-batch2`, `auto-reprice-zero-cost`, `format-money-exact`, `partners-fy-batch2`
- new fixture: `test-support/finance-fixture.ts`

Several of these files also contain the other developer's uncommitted edits (`inventory-reports.ts`, `inventory-reports-hub.ts`, `purchase-orders-store.ts`, `supplier-audit.ts`). Only the lines described above were touched. `docs/REQUIREMENTS_TRACEABILITY.md` and the compliance matrix were not edited, because they carry that developer's uncommitted changes; the status updates are listed here instead.
