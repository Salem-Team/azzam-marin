# Data Integrity Re-Audit

> AZZAM MARINE ERP · independent re-audit · 2026-12-12 · read-only
> Browser-local storage only (localStorage plus IndexedDB). This is not a database, a server backup or disaster recovery.
> Full findings: [`evidence/DI-findings.md`](evidence/DI-findings.md). Probes `p01`–`p12`: [`evidence/probes-di/`](evidence/probes-di/).

## 1. Result

| Measure | Value |
|---|---|
| Integrity invariants tested | 31 |
| Verified | **14** |
| Failed | **17** |
| **Strict completion** | **14 / 31 = 45.2 %** |
| Prior score (2026-12-11 audit, weighted judgement) | **15 / 100** |
| Prior defect IDs re-tested (AM-01, 09, 11, 12, 13, 36, 38, 52, 53) | FIXED_AND_VERIFIED 2 · STILL_OPEN 7 · REGRESSED 0 |
| Data-loss scenarios reproduced | **7** |
| Existing tests | 858/858 pass on the working tree; the 7 storage, backup and isolation suites pass 37/37. None of them catches the failures below |

**Verdict: NOT ACCEPTED.** Real/demo isolation is now correct. The most serious remaining defect is new evidence against the AM-09 fix: corrupt or newer-version catalog payloads are silently replaced, with no quarantine copy.

**On comparing these numbers.** The prior 15/100 was a weighted judgement that was dominated by AM-01 (fabricated posted documents in real stores). AM-01 is now fixed for documents, which is the main reason the integrity position improved. The 45.2 % is an invariant count with a different denominator, so the two figures are not directly comparable. On the 9 prior IDs alone, 2 are closed, 0 regressed and 7 remain open.

## 2. Verified invariants (14)

| # | Invariant | Evidence |
|---|---|---|
| 1 | No raw storage bypass, including the new uncommitted files | `storage-bypass-audit.test.ts` 3/3; grep finds raw localStorage only in the 2 sanctioned files |
| 2 | New hubs and overviews read only through stores; no mock imports | code scan |
| 3 | No demo **documents** in real sales invoices, shipments or stock (fresh or emptied) — **AM-01 fixed** | p03: 0 / 0 / 0 rows |
| 4 | Real/demo isolation across page loads, including new stores | p09: real keys byte-identical through enter → demo writes → reload → exit |
| 5 | Spare-part and supplier-link isolation (Phase 0 scenario re-run) | p09 |
| 6 | Shared-loader stores quarantine unreadable payloads | p01 (loader stores) |
| 7 | A held tab cannot write after another tab restores | existing tests |
| 8 | IndexedDB separated per workspace | code + test |
| 9 | Serialization round trip | p10: 36 records across 5 stores byte-identical after reload and re-save |
| 10 | Backup CSV value round trip | p05 |
| 11 | Backup apply rolls back on a quota failure | existing test |
| 12 | Duplicate-code guards (supplier, warehouse, customer, item, spare part) | p11 |
| 13 | Sales-invoice cross-tab reload | p07 |
| 14 | No runtime calls to `__…ForTests` helpers — **AM-53 fixed** | grep |

**Browser confirmation (built-in Claude browser, production build of `8f140f9`).** "Open demo workspace" → 13 `demo-ws:` keys, demo banner shown. A sales invoice was created, posted and cancelled in demo. "Exit demo workspace" → 0 demo keys, and the real workspace still holds the same 27 keys as before. The exit dialog lists the discarded and kept counts per document type.

## 3. Failed invariants (17)

| # | Invariant | Sev | Evidence | Code |
|---|---|---|---|---|
| 1 | Unreadable or newer-version data is never overwritten (custom-parser stores) — **DI-N1 / AM-09 remainder** | **P0** | p01: items, spare parts, suppliers and item–supplier links are reseeded or emptied with no quarantine. p02: supplier audit and fiscal closes are destroyed on the next save. By code reading the same pattern exists in item-docs meta, supplier-docs meta, approval requests, partners meta, transaction feedback and users sync-meta | catalog store loaders (`catch { return [] }`, then an unconditional `setItem`) |
| 2 | A partly invalid record is preserved | P1 | p12: one bad item is dropped with no copy | items loader |
| 3 | No demo master data in the real workspace; deleted data does not come back — **DI-N2** | P2 | p03: real keys get 19 items, 7 spares, 5 engines, 22 suppliers, 2 customers ("Seed demo customer" 12,500/8,000), 4 warehouses, cashboxes, banks, 3 FX rates, price lists, 17 brands. Delete them all and they come back on the next load | `customers-store.ts`, `warehouses-store.ts`, `cashboxes-store.ts`, `bank-accounts-store.ts`, `exchange-rates-store.ts`, `price-lists-store.ts`, `supplier-persist.ts`, `brands-store.ts` |
| 4 | Versioning and migration safety | P1 | All stores are v1 with no migration path; a v2 payload is wiped (see #1) | — |
| 5 | Cross-tab lost update — **AM-11** | P1 | p07: a customer and a quotation created in tab B are lost when tab A saves; both tabs issue `QT-2026-0001`. **6 of 44** persisting modules reload on storage events; 38 do not | `announceEntityWrite` callers |
| 6 | IDs are never reused — **AM-12** | P1 | p04: an item used by a draft quotation is deleted; the next item gets `item-022` and the quotation line shows the unrelated item. Also affects quotations, customers (activity reattaches) and warehouses | `items-store.ts:deleteItem` etc. |
| 7 | Item delete checks references | P1 | p04: engine and spare spine items are deletable, leaving orphans | `items-store.ts:deleteItem` |
| 8 | Supplier delete checks references — DI-N6 | P2 | p04: orphan item–supplier price links | `suppliers-store.ts:removeSupplier` |
| 9 | Barcode uniqueness — **AM-13** | P2 | p04: duplicate barcodes saved; `isBarcodeTaken` has no caller | items store |
| 10 | Document-number uniqueness — **AM-38** | P2 | p04: two `QT-2026-0003`; sales invoices, returns and purchase invoices use the same count + 1 rule | numbering helpers |
| 11 | Write failures are surfaced — **AM-52** | P1 | p06: a quotation or supplier delete reports success while storage still holds the record; an activity row is silently dropped | 18+ stores |
| 12 | Multi-store posting is atomic — **AM-52** | P1 | p06: stock write fails → invoice stored as posted with stock unchanged; invoice write fails → stock issued while the invoice stays draft | `sales-invoices-store.ts` posting path |
| 13 | Restore reproduces the backup state — DI-N3 | P2 | p05: keys created after the backup survive the restore | `browser-backup.ts:applyBrowserBackup` |
| 14 | Restore is not undone by the next write — DI-N4 | P2 | p05: the restored activity log is overwritten by the pre-restore log, because the page logs before reloading | `backup-restore-workspace.tsx:applyImport` |
| 15 | Per-key backup validation — **AM-36** | P2 | p05: a backup holding `"NOT JSON AT ALL"` for sales invoices validates and is applied. The "browser only — not a server backup" text (`set.backup.hint`, `set.backup.browserOnly`) is never rendered; confirmed in the browser: /settings/backup shows only Excel export/import plus the demo controls | `browser-backup.ts` |
| 16 | Every mutation is in the audit history with actor + ISO time (AGENTS.md rule 17a) — DI-N7 | P2 | Rows that are written carry actor and ISO time. Purchase-invoice void, spare-part update/delete and item–supplier link changes write none. Cap of 500 | `purchase-invoices-store.ts`, `spare-parts-store.ts`, `item-suppliers-store.ts` |
| 17 | Unsaved-changes guard on tab close or refresh — DI-N9 | P3 | 17 dialogs handle discard; there is no `beforeunload` guard | — |

Also: DI-N5 (P2): IndexedDB images and documents are not in the backup file. DI-N8 (P3): before the items store loads, the spare-parts, engines and cross-reference directories resolve item names from the demo catalog.

## 4. Data-loss scenarios reproduced

1. Item, spare-part, supplier or item–supplier-link catalogs replaced by seed data or emptied when the stored payload is corrupt or from a newer build. A restore can deliver such a payload, because restore does no per-key validation.
2. Supplier audit trail and fiscal-close records destroyed on the next save.
3. A partly invalid item record dropped on the next save.
4. A customer or quotation created in another tab erased by this tab's save.
5. The restored activity log overwritten immediately after a restore.
6. Silent write failures that leave memory and storage disagreeing: a posted invoice with no stock issued, or stock issued under a draft invoice. A deleted quotation or supplier comes back on reload.
7. An activity row dropped when its write fails.

## 5. Out of scope / limitations

- **Tenant separation:** there is no tenant concept; the only partition is real vs demo per browser. OUT_OF_SCOPE until CR-AUTH-01 / CR-SCALE-01.
- Any user can edit localStorage directly. Two browsers never share data. Quota depends on the browser. These are properties of the approved frontend-only architecture, not defects.
- **Browser used:** the built-in Claude browser (Chromium) and headless Playwright Chromium. Claude in Chrome (connected Chrome) was **not** used.

## 6. Remediation order

1. DI-N1: put every custom-parser store behind the quarantine loader (P0).
2. AM-52: surface write failures and post sales and purchases atomically (one batched commit with rollback).
3. AM-11: storage-event reload for the remaining 38 modules, or a single store layer.
4. AM-12 / AM-38: monotonic IDs and numbers; reference checks before delete.
5. DI-N3 / N4 / AM-36: replace-mode restore, write nothing before reload, per-key validation, render the disclaimer.
6. DI-N2: seed master data only in the demo workspace (needs a product decision for an empty real workspace).
7. DI-N7: activity rows for the remaining mutations.
