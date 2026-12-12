# Data Integrity: independent assessment (workstream `di`), 2026-12-12

- **Code under test:** a clone of the frozen snapshot `scratchpad/live`, taken at 11:58 EET. No repo source was edited.
- **Probes and raw outputs:** [`probes/`](probes/). Run them from the clone root with `npx tsx audit/<probe>.ts`.
  - p01, p03, p09 and p10 have `.sh` runners.
  - p09 and p10 use `file-storage.ts`, so each process behaves like a separate page load.
- **Method:** the 31 invariants and the denominator are the same as in `docs/RE_AUDIT_2026-12-12/DATA_INTEGRITY_RE_AUDIT.md`. The previous probes were re-run, adapted where APIs changed, and widened where the brief asked. Expected values were worked out by hand before each run. Only PASS counts toward the score.
- **Existing suites:** cross-tab, demo-*, held-tab, storage-* (including the new `storage-quarantine-custom-loaders`) and browser-backup pass 68/68 (`probes/existing-suites.txt`). None of them catches the failures below.
- **Scope:** browser localStorage and IndexedDB only (frontend). Nothing here verifies a server, a database, server-side authorization or a server backup.

## 1. Score

| Measure | Previous (re-audit, same day) | Now |
|---|---|---|
| Invariants (the same 31) | 14 PASS / 17 FAIL | **15 PASS** / 14 FAIL / 2 PARTIAL |
| **Strict score** | 14/31 = 45.2 % | **15/31 = 48.4 %** |
| Additional invariants (reported separately) | — | **3/5 PASS** |
| Combined (31 + 5) | — | 18/36 = 50.0 % |

PARTIAL earns no credit. Counting the two PARTIALs (F4, F10) as passes would give 17/31.

Status of the previously reported defects:
- **FIXED:**
  - AM-09 (the core and Annex-01 loaders)
  - AM-38 (within a single tab)
  - F2 (a partly invalid record)
- **STILL_OPEN:**
  - AM-11, AM-12, AM-13, AM-52, AM-59
  - AM-36 (per-key validation; the disclaimer part is fixed)
  - DI-N1 (narrowed), DI-N2 to DI-N9
- **REGRESSED:** none.

## 2. The 31 invariants

| # | Invariant | Probe | Expected | Actual | Result | Sev | vs prior |
|---|---|---|---|---|---|---|---|
| V1 | No raw-storage bypass | storage-bypass-audit.test + grep | Raw access only in sanctioned files | Test passes. Raw access only in storage-workspace.ts and preferences.ts; other hits are comments or `in globalThis` checks | PASS | — | unchanged |
| V2 | Hubs and overviews read only through stores; no mock imports | p17 | 0 mock imports in src/lib hubs and overviews | 0 | PASS | — | unchanged |
| V3 | No demo documents in the real workspace | p03 | 0 SI / shipments / stock / PO / QT, both fresh and after emptying | all 0 | PASS | — | unchanged |
| V4 | Real/demo isolation across page loads | p09 | Real keys byte-identical | `realKeysChanged: []` at every step; 0 demo keys left after exit | PASS | — | unchanged |
| V5 | Spare-part and supplier-link isolation | p09 | Demo sees no real spare part or link | false / false | PASS | — | unchanged |
| V6 | Shared-loader stores quarantine unreadable data | p01 (23 stores × garbage and v2) | Payload preserved | 46/46 preserved | PASS | — | unchanged |
| V7 | A held tab cannot write | held-tab-write-block.test | Passes | Passes | PASS | — | unchanged |
| V8 | IndexedDB is separate per workspace | bypass test (`workspaceDbName`) + storage-workspace.test | Passes | Passes | PASS | — | unchanged |
| V9 | Serialization round trip | p10 | 0 changed records | 36 records in 5 stores, 0 changed | PASS | — | unchanged |
| V10 | Backup CSV value round trip | p05 | No changed keys | None changed (extra keys survive; see F13) | PASS | — | unchanged |
| V11 | Backup apply rolls back when quota is exceeded | browser-backup.test | Passes | Passes | PASS | — | unchanged |
| V12 | Duplicate-code guards | p11 | Five entities rejected | All rejected (duplicate supplier names are still accepted; P3 note) | PASS | — | unchanged |
| V13 | Sales-invoice cross-tab reload | p07 | Invoice from tab B visible | true | PASS | — | unchanged |
| V14 | No runtime `__…ForTests` calls | grep | 0 | 0 (smart-alerts.ts:605 is inside a ForTests function) | PASS | — | unchanged |
| F1 | Unreadable or newer data is never overwritten in custom stores (DI-N1) | p01, p02, p13 | Original kept | **Fixed:** items, spare parts, suppliers, item-suppliers, supplier-audit, fiscal-close. **Still destroyed on the next save, with no copy:** approval-requests (v2 replaced by arq-0001), partner-contributions, partners-meta, tx-feedback-history. Code reading shows the same pattern in partners `loadSimple` (ownership, withdrawals, distributions), item-documents `loadMeta`, supplier-documents and users sync-meta | FAIL | P1 (was P0; every Annex-01 store passes) | STILL_OPEN (narrowed) |
| F2 | A partly invalid record is preserved | p12 | Quarantined | items 1, customers 1 | PASS | — | **FIXED** |
| F3 | No demo master data in the real workspace; delete-all stays deleted (DI-N2) | p03 | Empty and stays empty | Fresh real workspace: 19 items, 7 spare parts, 5 engines, 22 suppliers, 2 customers, 4 warehouses, 2 cashboxes, 2 banks, 3 FX rates, 2 price lists, 17 brands. Come back after delete-all: suppliers, customers, warehouses, cashboxes, banks, FX rates, price lists, brands | FAIL | P2 | STILL_OPEN |
| F4 | Versioning and migration safety | p01 v2, p02 | v2 kept; a migration path exists | v2 now kept in 23 stores, but wiped in the F1 residual stores. All stores are v1; there is no migration code | PARTIAL | P2 | improved |
| F5 | Cross-tab lost update (AM-11) | p07 + bridge | Record from tab B survives | The customer and quotation created in tab B are lost. Still only 6 stores reload | FAIL | P1 | STILL_OPEN |
| F6 | IDs are never reused (AM-12) | p04 | No reuse | item-022, qt-0004, cus-0003/CUS-003 and wh-0005 are reused. A quotation line then shows an unrelated item, and activity rows are attributed to the wrong record (`generatePrefixedId` starts at size+1) | FAIL | P1 | STILL_OPEN |
| F7 | Item delete checks references | p04 | Refused | Delete succeeds for an item on a quotation, an item linked to an engine record and an item linked to a spare part; the engine and spare-part records are left orphaned | FAIL | P1 | STILL_OPEN |
| F8 | Supplier delete checks references (DI-N6) | p04 | Refused, or links removed | Delete succeeds; the link is still present | FAIL | P2 | STILL_OPEN |
| F9 | Barcode uniqueness (AM-13) | p04 | Rejected | Accepted (item-020, item-021) | FAIL | P2 | STILL_OPEN |
| F10 | Document-number uniqueness (AM-38) | p04, p07 | No two live documents share a number | **Single tab: fixed.** The next number is QT-2026-0004; SI/SR/PI/QT use max+1, and RCT/PAY/SHP are collision-checked. **Across tabs: not fixed.** Both tabs issue QT-2026-0001. The number of a deleted top draft is issued again | PARTIAL | P2 | FIXED (single tab) |
| F11 | Write failures are surfaced (AM-52) | p06, p14 | Error raised; memory matches storage | Quotation delete under quota reports "OK" but the record is still stored. removeSupplier reports the delete despite storage-quota. The activity row is dropped. addSupplier and recordSupplierAudit fail silently | FAIL | P1 | STILL_OPEN |
| F12 | Multi-store posting is atomic (AM-52) | p06 | All or nothing | Case A: the stock write fails, the invoice is stored as posted, and stored qty is 10 (memory says 6). Case B: the invoice write fails, the invoice is stored as draft, and stock is issued anyway | FAIL | P1 | STILL_OPEN |
| F13 | Restore reproduces the backup state (DI-N3) | p05 | Keys == backup | brands, approval-rules and a quarantine key survive the restore, although the UI says data is replaced | FAIL | P2 | STILL_OPEN |
| F14 | Restore is not undone by the next write (DI-N4) | p05 + backup-hub.tsx:257 | Restored log intact | The restore is logged before the reload, so rows created after the backup come back | FAIL | P2 | STILL_OPEN |
| F15 | Per-key backup validation (AM-36) | p05 | Non-JSON business data rejected | `"NOT JSON AT ALL"` is accepted and applied. The disclaimer is now rendered (`sx.bk.honesty`) | FAIL | P2 | STILL_OPEN (disclaimer fixed) |
| F16 | Audit coverage with actor and ISO timestamp (17a, DI-N7) | p08, p08b | Every mutation logged | Logged rows carry the actor and an ISO timestamp. No row is written by updateSparePart, item-supplier link create/update/remove, updateItem, voidPurchaseInvoice, setStocktakingLineReviewNote or createAnnexExampleRules. Static count: 187 mutating exports, 118 log, 69 do not. The log is capped at 500 rows, and a failed write drops the row | FAIL | P2 | STILL_OPEN |
| F17 | Unsaved-changes guard on unload (DI-N9) | grep | beforeunload present | 0 hits | FAIL | P3 | STILL_OPEN |

## 3. Additional invariants (reported separately)

| # | Invariant | Probe | Expected | Actual | Result | Sev |
|---|---|---|---|---|---|---|
| N1 | Write is blocked when the quarantine copy cannot be written | p14 | Key unchanged (7 stores) | 7/7 unchanged. An error is raised for items, spare parts, links, fiscal-close and customers. Suppliers and supplier-audit fail silently (counted in F11) | PASS | — |
| N2 | Stock ledger equals balances (`movementDirection`) | p15 | wh1/A 87, B 85, C 100; wh2/A 10, D 15; 0 unsigned | All match, in memory and in storage. 18/18 movements carry a direction | PASS | — |
| N3 | Money stored in minor units; operationId reuse (AM-59) | p16 | 0.30; credit = AR drop; reuse refused | 0.30000000000000004 in both the total and the settlement. Credit 23.33 vs an AR drop of 23.3333. Reusing op-1 returns item A's movement | FAIL | P3 |
| N4 | The 6 loaders fixed today preserve the original at load and after save | p01, p02 | Preserved | Preserved | PASS | — |
| N5 | No seed data substituted for a quarantined real store | p01 | Blocked view plus a notice | The demo seed is shown and written to the key. The only notice is on Settings › Backup and in the console | FAIL | P2 |

## 4. Other observations

- DI-N5: IndexedDB data is not included in the backup.
- DI-N8: directories resolve item names from `CATALOG_ITEMS` before the items store hydrates.
- `executeFiscalClose` adds the close to memory before `saveArray` throws, so memory and storage disagree until the next reload.
- supplier-transaction-record-view.tsx reads mock-supplier-ledger, but nothing imports it (dead code).

## 5. Probe changes

- p01 widened to 23 stores.
- p02 now also covers partners-meta, partner-contributions, approval-requests and tx-feedback.
- New probes: p08b (dynamic audit), p13 (getItem scan), p14 (write-block), p15 (ledger), p16 (AM-59), p17 (mock-import scan).
- All other probes were re-run with path changes only.

*This file was saved by the coordinating session. The worker's write was blocked by the harness, so it returned the content as text.*
