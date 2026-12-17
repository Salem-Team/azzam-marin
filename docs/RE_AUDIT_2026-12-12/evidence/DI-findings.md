# Data Integrity Re-verification — AZZAM MARINE ERP (frozen snapshot)

- Code under test: `/private/tmp/claude-501/s/427329593722/scratchpad/snap` (snapshot 2026-12-12 02:11 EET, branch `phase-0-hardening` + uncommitted work). Code was read-only. No project file was edited.
- Probes and raw outputs: `/private/tmp/claude-501/s/427329593722/scratchpad/audit/probes-di/` (`pNN-*.ts` + `pNN-out.txt`). Run with `cd snap && npx tsx <probe>` (p01/p03 via their `.sh` runners; p09/p10 use `file-storage.ts` so separate processes act as successive page loads).
- Prior reports were treated as claims only. Every status below comes from a probe I ran, or from code reading where marked "(code)".
- Context: the full suite (`test.log`, 858/858 pass) and the 7 suites most relevant here (storage-bypass, demo-spare-supplier-isolation, demo-workspace-lifecycle, storage-quarantine, held-tab-write-block, browser-backup, storage-workspace, cross-tab-sync: 37/37) pass. The defects below are therefore **not covered by the existing tests**.

## 1. Summary table

| Item | Status | Sev | Evidence (probe) | Location |
|---|---|---|---|---|
| AM-01 demo documents injected into operational stores | FIXED_AND_VERIFIED (documents) | — | p03: fresh and emptied real workspace → 0 sales invoices, 0 shipments, 0 stock rows. p09: demo pack (37 SI, 10 stock rows) lives only under `demo-ws:`; real keys byte-identical through enter → demo writes → reload → exit | `demo-data.ts` ensureDemoPackInstalled; `storage-workspace.ts` |
| AM-01 residual: master/reference demo seeds in the REAL workspace, re-seeded after delete-all | FAILED (new DI-N2) | P2 | p03: real keys get 19 items, 7 spares, 5 engines, 22 suppliers, 2 customers (one "Seed demo customer", totals 12,500/8,000), 4 warehouses, 2 cashboxes, 2 banks, 3 FX rates, 2 price lists, 17 brands. After the user deletes every supplier, customer, warehouse, cashbox, bank, FX rate or price list, the next load brings the demo set back | `customers-store.ts` applyStored (`stored?.length`); `warehouses-store.ts`, `cashboxes-store.ts`, `bank-accounts-store.ts`, `exchange-rates-store.ts`, `price-lists-store.ts` same pattern; `supplier-persist.ts` loadSuppliersFromStorage (`records.length > 0 ? records : null`); `brands-store.ts` ensureHydrated |
| AM-09 unreadable/newer data silently overwritten | STILL_OPEN (partly fixed) | P0 | p01: loader-based stores keep a quarantine copy (customers, warehouses, engines, sales invoices, POs, stock, partners, quotations, cashboxes). **Items, spare parts, suppliers and item-supplier links overwrite the payload at load, with no copy.** p02: supplier audit and fiscal closes destroy it on the next save. p12: a partly invalid items record is dropped with no copy | `items/item-persist.ts` loadItemsFromStorage + `items-store.ts` applyStoredCatalog; `spare-parts/spare-part-persist.ts`; `suppliers/supplier-persist.ts`; `item-suppliers/item-supplier-persist.ts`; `suppliers/supplier-audit.ts` loadAll; `fiscal-close-store.ts` loadArray/saveArray |
| AM-11 cross-tab overwrite | STILL_OPEN | P1 | 44 modules persist business data. 6 reload on storage events (stock, goods receipts, POs, purchase invoices, sales invoices, receipts/payments) and 38 do not. p07: a customer created in tab B is lost when tab A saves. Same for quotations, and both tabs issue `QT-2026-0001`. Sales invoices recover through the bridge reload | `providers/cross-tab-store-bridge.tsx` RELOADERS |
| AM-12 ID reuse, orphan links, deleting referenced items | STILL_OPEN | P1 | p04: an item used by a draft quotation can be deleted. The next new item gets the same id (`item-022`), so the quotation line now shows "Unrelated new item". An engine's or spare's spine item can be deleted, leaving the engine or spare orphaned. IDs are reused for quotations (`qt-0004`), customers (`cus-0003`/`CUS-003`) and warehouses (`wh-0005`/`WH-005`). The old customer's activity rows now attach to the new customer | `browser-entity-store.ts` generatePrefixedId (`set.size + 1`); `items-store.ts` generateItemId (`length + 1`), deleteItem (checks stock history only) |
| AM-13 barcode uniqueness | STILL_OPEN | P2 | p04: two items saved with barcode `6299999000011`. `isBarcodeTaken` has no caller outside its test | `items-store.ts` createItem/updateItem |
| AM-36 backup disclaimer + per-key validation | STILL_OPEN | P2 (P3 disclaimer) | (code) `set.backup.hint`/`set.backup.browserOnly` are defined in i18n but never rendered. The confirm body only says it overwrites localStorage keys. p05: a backup with `sales-invoices:v1 = "NOT JSON AT ALL"` and an invalid customers record validates and is applied | `settings/browser-backup.ts` validatePayloadShape; `components/settings/backup-restore-workspace.tsx` |
| AM-38 count+1 numbering | STILL_OPEN | P2 | p04: create QT-1..3, delete draft QT-1, next = `QT-2026-0003`, a duplicate. Sales invoices, sales returns and purchase invoices use the same count+1 (latent; p07 shows the cross-tab duplicate). Only PO and goods receipt use `allocateDocumentNumber` | `quotations-store.ts`, `sales-invoices-store.ts`, `sales-returns-store.ts`, `purchase-invoices-store.ts` nextNumber |
| AM-52 write/quota failure, atomic posting | STILL_OPEN | P1 | p06 A: stock write fails during posting → stored invoice `posted`, stored stock 10 (unchanged), no error. B: invoice write fails → stored `draft`, stock issued, UI says posted. C: quotation delete on quota → gone from memory, still in storage. D: `removeSupplier` reports "delete" while storage still has the supplier. E: activity row silently dropped | `sales-invoices-store.ts` persist (result ignored); `inventory-stock-store.ts` persist (`catch {}`); `quotations-store.ts` persist; `suppliers-store.ts` removeSupplier |
| AM-53 runtime calls to `__…ForTests` | FIXED_AND_VERIFIED | — | grep: no call outside tests/test-support. The only reference is an alias re-export (`subscribe as __subscribeTransactionFeedbackForTests`), not a reset | `transaction-feedback-store.ts:159` |
| Storage-bypass audit vs new uncommitted files | VERIFIED | — | `storage-bypass-audit.test.ts` 3/3 pass. Independent grep: raw `localStorage` only in `storage-workspace.ts` and `preferences.ts`. `getRawLocalStorage` is used only in `demo-data.ts` and `browser-backup.ts` (sanctioned). New `inventory/`, `purchasing/`, `audit/`, `warehouses/`, `settings/` hubs and `*-hub.ts`/`*-overview.ts` read only through stores; none import `@/config/mock-*` | — |
| Real/demo isolation (spare parts + supplier links, re-run) | VERIFIED | — | p09 + existing test: demo does not see real customer, quotation, brand, spare `REAL-PN-1`, supplier link `REAL-SIC`, fiscal year or activity. Real keys unchanged after demo writes and after exit. 0 demo keys left | `storage-workspace.ts` |
| Tenant separation | OUT_OF_SCOPE | — | No tenant/company concept anywhere (grep `tenant|companyId|orgId` = 0). The only partition is real/demo per browser profile | — |
| Legacy data / migrations / versioning | FAILED (partial) | P1 | Every store is `version: 1`. No migration path. Newer versions are quarantined only in loader stores. In items, spares, suppliers and links a v2 payload is replaced by the demo seed (p01 `v2`). Legacy demo cleanup tests pass. Preferences have a legacy migration | see AM-09 |
| Serialization round trip | VERIFIED | — | p10: after reload plus forced full re-serialization, 36 records in customers, items, quotations, warehouses and spares are byte-identical (unicode, quotes, backslash, newline, float edge values) | — |
| Corrupt storage | FAILED | P0 | see AM-09 rows (p01, p02, p12) | — |
| Backup → mutate → restore round trip | FAILED | P2 | p05: CSV values round-trip byte-identical for every exported key (VERIFIED). But keys created after the backup survive the restore (`brands:v1`, `approval-rules:v1`, new quarantine entries), so restored state ≠ backup. The restored activity log is overwritten right away by the in-memory pre-restore log (post-backup rows "Created brand AfterBrand", "Created customer CUS-004" come back). IndexedDB images/documents are not in the backup at all (code) | `browser-backup.ts` applyBrowserBackup; `backup-restore-workspace.tsx` applyImport (logs before reload) |
| Concurrent writes / lost updates | FAILED | P1 | p07 (see AM-11) | — |
| Duplicate records | VERIFIED (codes) | P3 note | p11: duplicate code rejected for supplier, warehouse, customer, item (case-insensitive), and spare part (part no. + manufacturer). Duplicate supplier *names* are accepted. p06 C2: after a failed delete the in-memory id `qt-0001` is re-issued while the stale stored `qt-0001` still exists | — |
| Referential integrity on delete | FAILED | P1/P2 | p04: deleting an item ignores quotations and spare/engine spines. Deleting a supplier leaves its item-supplier price link (`linkStillPresent: true`). Customers (UI path `deleteCustomerIfUnused`) and warehouses with stock are guarded (code) | `items-store.ts` deleteItem; `suppliers-store.ts` supplierHasHistory (POs + AP only); `warehouses-store.ts` deleteWarehouse (stock only) |
| Storage quota errors | FAILED | P1 | p06 (see AM-52) | — |
| Unsaved-changes guards | FAILED (partial) | P3 | 17 dialogs/drawers have dirty/discard handling. A workspace switch or restore holds editing tabs. **No `beforeunload` anywhere**, so tab close or refresh drops unsaved input silently. The cross-tab stale-form guard is on only 5 forms | `hooks/use-stale-form-guard.ts`; `workspace-switch-guard.ts` |
| Audit history (actor + ISO, rule 17a) | FAILED (partial) | P2 | Rows that are written carry actor + ISO (`client-activity-store.ts` normalize/stampFromActor). p08 static scan: 175 exported mutating store functions, 110 log directly. Gaps confirmed by hand with no log in the store or the UI: `voidPurchaseInvoice`, `updateSparePart`, `deleteSparePart`, item-supplier link create/update/remove, `setStocktakingLineReviewNote`, `createAnnexExampleRules`. Item master edits go only to the item's embedded activity, not the audit log. The log is capped at 500 rows, and a failed write drops the row silently (p06 E) | `p08-filtered.txt` |

## 2. Data-loss scenarios reproduced

1. **Item catalog replaced by the demo catalog (p01).** A real `azzam-marine:items:v1` that is truncated, or written by a newer build (`version: 2`), is overwritten on first load by the 19 demo items. No quarantine copy is kept. The same happens to spare parts (7 demo), suppliers (22 demo) and item-supplier links (→ `[]`). Restoring a backup carries such payloads unvalidated (p05), so this is reachable from the UI.
2. **Supplier audit trail and fiscal-close records destroyed on the next save (p02).** No copy is kept.
3. **Partly invalid item record dropped (p12).** The next item save removes it with no copy. The customers store, using the shared loader, keeps a copy.
4. **Lost update across tabs (p07).** A customer and a quotation created in another tab are erased by this tab's next save.
5. **Restored activity log overwritten (p05).** `applyImport` calls `logClientActivity` before `signalAllTabsReload()`/`reload()`. The hydrated in-memory log of the pre-restore session is written over the restored log.
6. **Silent write failures (p06).** These leave memory and storage disagreeing:
   - A posted invoice is saved with no stock issue, so stored inventory is overstated.
   - A posted invoice stays a draft in storage after stock was issued.
   - A deleted quotation or supplier comes back on reload.
   - An activity row is dropped.

## 3. New defects (not in the prior register, or not covered by the prior fix)

| ID | Sev | Defect | Probe | Location |
|---|---|---|---|---|
| DI-N1 | P0 | AM-09 fix never reached the custom-parser stores. Items, spare parts, suppliers and item-supplier links reseed or overwrite on unreadable/newer payloads with no quarantine. Supplier audit and fiscal closes overwrite on the next save. By code reading the same pattern is in item-docs meta, supplier-docs meta, approval requests, partners meta, transaction feedback and users sync-meta (`catch { return [] }`, then unconditional `setItem`) | p01, p02, p12 | listed in AM-09 row |
| DI-N2 | P2 | Demo master/reference data is seeded into the REAL workspace and reappears after the user deletes all records. A corrupt payload in these stores also swaps the real view for demo records (the payload is quarantined, but the key now holds the demo seed) | p03, p01 | see AM-01 residual row |
| DI-N3 | P2 | Restore does not remove keys created after the backup, so the restored state differs from the backup | p05 | `browser-backup.ts` applyBrowserBackup |
| DI-N4 | P2 | Restore → activity-log overwrite (AM-09 pattern still present for the activity log) | p05 | `backup-restore-workspace.tsx` applyImport |
| DI-N5 | P2 | Backup excludes IndexedDB item images and item/supplier documents. Restored metadata points to blobs that are absent on another machine. The disclaimer that might say so is not rendered | (code) | `browser-backup.ts` exportBrowserBackup |
| DI-N6 | P2 | Hard-deleting a supplier leaves orphan item-supplier price links. Spine items of engines and spares are deletable from Items, which orphans the engine or spare | p04 | `suppliers-store.ts` removeSupplier; `items-store.ts` deleteItem |
| DI-N7 | P2 | Financial void (`voidPurchaseInvoice`) and spare-part / item-supplier-link mutations write no activity row | p08 + manual check | `purchase-invoices-store.ts`, `spare-parts-store.ts`, `item-suppliers-store.ts` |
| DI-N8 | P3 | Before the items store hydrates, the spare-parts, engines and cross-reference directories resolve item ids against the demo `CATALOG_ITEMS` | (code) | `spare-parts-directory.tsx:230`, `engines-directory.tsx:164`, `cross-ref-shared.tsx:54` |
| DI-N9 | P3 | No `beforeunload` unsaved-changes guard | (code) | — |

## 4. AM-11 store counts

- Modules persisting workspace data: **44** (`probes-di/writers.txt`, minus non-store files).
- With storage-event reload: **6** (stock, goods receipts, purchase orders, purchase invoices, sales invoices, receipts/payments). These are the only modules calling `announceEntityWrite`.
- Without reload: **38**, including customers, suppliers, items, spare parts, engines, item-supplier links, warehouses, quotations, sales returns, import shipments, import costs, cashboxes, bank accounts, exchange rates, price lists, brands, approvals, partners capital, fiscal years/closes, stocktaking, client activity, audit reviews, the settings stores, documents meta, supplier audit, price history, bulk price updates, auto-reprice and smart alerts.
- Workspace/restore reload signal: all tabs (held if editing). Stale-form guard: 5 forms.

## 5. Invariant counts

- **VERIFIED invariants: 14**
  1. Storage-bypass audit passes, including new files.
  2. New hubs/overviews read only through stores.
  3. No demo documents in real sales, shipments or stock (fresh or emptied).
  4. Real/demo isolation across page loads, new stores included.
  5. Spare/supplier-link isolation re-run.
  6. Loader stores quarantine unreadable payloads.
  7. Held-tab write block (existing test).
  8. IndexedDB is per workspace.
  9. Serialization round trip.
  10. CSV backup value round trip.
  11. Backup apply rolls back on quota (existing test).
  12. Duplicate-code guards (5 entities).
  13. Sales-invoice cross-tab reload.
  14. No runtime `__…ForTests` calls.
- **FAILED invariants: 17**
  1. Custom-parser quarantine (DI-N1).
  2. Partly invalid record preservation.
  3. No demo master seed in real / no resurrection (DI-N2).
  4. Versioning/migration safety.
  5. Cross-tab lost update.
  6. ID non-reuse.
  7. Item delete referential check.
  8. Supplier delete referential check.
  9. Barcode uniqueness.
  10. Document number uniqueness.
  11. Write-failure surfacing.
  12. Atomic posting.
  13. Restore = backup state.
  14. Restore not undone by the next write.
  15. Per-key backup validation.
  16. Audit coverage of all mutations.
  17. Unsaved-changes guard on unload.
- AM ids: FIXED_AND_VERIFIED 2 (AM-01 documents, AM-53); STILL_OPEN 7 (AM-09, AM-11, AM-12, AM-13, AM-36, AM-38, AM-52); REGRESSED 0. AM-09 is open because the fix covers only the shared loader, not because it regressed.
