# Data Integrity Acceptance Report

> Master Completion Program, pass 2 update (2026-12-11). Browser-local storage only: this is not a centralized database, not a cloud backup and not disaster recovery.

**Acceptance status: NOT ACCEPTED.** Integrity is better than at the audit, but cross-tab reload for about 34 stores, atomic multi-store posting (AM-52), the ledger model (AM-08) and per-key backup validation (AM-36) remain open.

## Additional pass 2 finding — fixed in commit `0bda821`, browser verification pending

| Finding | Root cause | Fix | Evidence |
|---|---|---|---|
| Codex P2 (`item-images.ts`): a held stale tab could overwrite or delete an item image in IndexedDB after workspace switch/restore; the UI could report success for a same-marker replacement | IndexedDB writes bypassed the page-stale guard used by localStorage | `putItemImageBlob` now returns `workspace-stale` before opening IndexedDB; `removeItemImageBlob` becomes a no-op for stale pages. Upload UI shows a bilingual stale-tab message. | `item-images.test.ts`: two tests assert zero IndexedDB opens for stale upload and deletion. Full `npm run verify`: 662/662; typecheck, lint and build pass. Browser check not run.

## Fixed in earlier pass

| ID | Defect (reproduced) | Root cause | Fix | Evidence |
|---|---|---|---|---|
| Codex P1 (PR #1, `cross-tab-store-bridge.tsx`) | A tab held open (editor in use) while another tab restored a backup could still save, writing pre-restore data over the restore | Storage was blocked only on a workspace-flag change; a restore changes only the reload signal | `getWorkspaceStorage()` returns null once the reload signal differs from the value the page booted with (`isPageStorageStale`). The tab that restores records its own signal and stays writable until it reloads. The held-tab alert now names both causes | `held-tab-write-block.test.ts` (4 tests); fail on old code |
| Codex P2 (`browser-backup.ts`) | A failed import could leave keys changed: rollback ran in write order, so an earlier large key could not fit back after later keys used the quota | Forward-order, single-pass rollback that swallowed failures | `rollbackBackupWrites`: reverse write order, retried while each pass makes progress; returns any key it could not restore | Quota-limited storage test reproduces the forward-order failure; `applyBrowserBackup` all-or-nothing test |
| Codex P1 (`inventory-stock-store.ts`) | Legacy seeded balance + real movement: cleanup kept the seeded 80 units as real stock and cleared the warning flag | Rows with real history were kept whole; consumption checks only counted `demo-opening` movements | The known seeded quantity is subtracted from rows with real history. Cleanup refuses (`stock-consumed`), changes nothing and keeps the marker when real issues used seeded stock | `demo-legacy-cleanup.test.ts` (now expects 5, the real qty; the old assertion of 85 encoded the defect), `demo-legacy-seed-stock.test.ts` |
| AM-09 | Truncated, newer-version or partly invalid stored data read as empty, and the next save destroyed it (33 stores using the shared loader plus the stock ledger) | `loadJsonRecords` and the stock parser returned empty on any read problem | Before any overwrite, the original payload is copied verbatim to `azzam-marine:quarantine:v1:*` (workspace-scoped, included in Export). If the copy cannot be written, saves to that key are refused (`stored-data-unreadable`). `/settings/backup` lists quarantined data | `storage-quarantine.test.ts` (5), `storage-quarantine-stock.test.ts` |

## Verified earlier (Phase 0, still green)

- Real/demo workspace isolation, including spare parts and supplier links (`demo-spare-supplier-isolation.test.ts`, browser B8).
- No raw storage bypass (`storage-bypass-audit.test.ts`).
- Per-record stale-form guard; backup excludes demo keys; restore reloads every tab.

## Limitations (cannot be guaranteed in a frontend-only architecture)

- Any user with browser access can edit or delete localStorage directly. The application cannot prevent this.
- Two browsers or devices never share data. There is no conflict resolution beyond the same browser.
- Quota and private-mode limits depend on the browser.
- Quarantine copies use quota. There is no automatic purge, so reviewing them is a manual step.
- IndexedDB documents and images are not in the backup file.

## Open

AM-08 ledger replay, AM-11 cross-tab reload for remaining stores (RT-09), AM-52 atomic multi-store posting and surfacing silent write failures (the stock `persist()` still swallows errors), AM-36 per-key backup validation, AM-38 count+1 numbering, AM-12 item ID reuse.
