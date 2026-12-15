# CR-LOCAL-DB-01 — Offline on-premise install with local database + legacy data migration

> **Status:** APPROVED by project owner in session 2026-12-15 (client wants the system offline on his PC) — **IN PROGRESS**
> **Date:** 2026-12-15
> **Overrides:** AGENTS.md rule 18 ("frontend only") for this scope only, on explicit owner request.

## 1. Business justification

The client (AZZAM MARINE) wants the new ERP to run **offline on his own PC** and to carry over all data from his current system (Quick Systems, SQL Server database `account`). Browser localStorage is unfit for this: ~5–10 MB quota (legacy DB backup is 85 MB) and data is lost if browser data is cleared.

## 2. Delivered (phase 1 — persistence)

| Part | File |
|------|------|
| SQLite key/value store (Node 22 built-in `node:sqlite`, WAL, `synchronous=FULL`, atomic batches) | `src/lib/server/local-db.ts` |
| API, enabled only with `AZZAM_LOCAL_DB=1` (404 otherwise — hosted demo exposes nothing) | `src/app/api/kv/route.ts` |
| In-memory Storage mirror; ordered write-through, retry until saved, unsaved-write leave warning, cross-tab sync | `src/lib/local-db-storage.ts` |
| Gate: loads DB before any store hydrates; never falls back to localStorage | `src/providers/local-db-gate.tsx`, `src/app/layout.tsx` |
| Hook point: `getRawLocalStorage()` returns the mirror in on-premise mode | `src/lib/storage-workspace.ts` |
| Health reports mode | `src/app/api/health/route.ts` |

Env: `AZZAM_LOCAL_DB=1`, optional `AZZAM_DB_PATH` (default `data/azzam.db`). Bind the server to `127.0.0.1` only — the API has no auth.

**Verification (2026-12-15):** `src/lib/local-db-storage.test.ts` (order, retry, atomic batch); full suite 1187 tests, build OK; browser: customer created → row in SQLite → `localStorage.clear()` + reload → customer still listed, no console errors.

## 3. Delivered (phase 2 — files, backup, legacy import, Windows package)

| Part | File |
|------|------|
| Item images, item documents and supplier documents stored in SQLite (`blob` table) instead of IndexedDB in on-premise mode | `src/app/api/blob/route.ts`, `src/lib/local-db-storage.ts`, `src/lib/items/item-images.ts`, `src/lib/item-documents-store.ts`, `src/lib/suppliers/supplier-documents.ts` |
| Daily automatic backup (`VACUUM INTO`, consistent while in use), newest 30 kept, in `data/backups/` (`AZZAM_BACKUP_DIR` overrides) | `src/lib/server/local-db.ts` |
| Read-only export from the client's SQL Server (bcp, UTF-16) | `scripts/legacy/export-qs.bat` |
| Export → JSON; row count checked against SQL Server for all 61 tables | `scripts/legacy/parse-export.mjs` |
| Import through the app's own store functions into a fresh DB (refuses a non-empty DB) | `scripts/legacy/import-to-local-db.ts` |
| Windows bundle: standalone server + portable `node.exe` + `Azzam.vbs` / `install.bat` (server + watchdog autostart at sign-in, silent app-window launcher, desktop + Start menu shortcut), bound to 127.0.0.1:3456 | `scripts/offline/package-windows.sh`, `scripts/offline/windows/*`, `next.config.ts` (`AZZAM_STANDALONE=1`) |

**Legacy import (export of 2026-12-15):** 3 warehouses; 3,214 items (code `ITM-<legacy serial>`, legacy code as part number, group as sub-category/manufacturer, EGP sell price, legacy average cost); 820 opening-stock lines worth EGP 3,675,950.87; 328 customers; 87 suppliers; 2 cashboxes (Matariya EGP 2,729,926.71, same method that reproduces the legacy equity snapshot of 2026-04-10 exactly); 5 salespeople.

**Verification (2026-12-15):** 61/61 tables row-count equal to SQL Server; full suite 1188/1188; blob PUT/GET/DELETE round trip; backup written on first open; packaged server started from `dist/azzam-offline` served dashboard/items/customers from the imported DB (cash EGP 2,729,927, inventory EGP 3,676,271).

**Party opening balances (2026-12-15):** `src/lib/party-openings-store.ts` — one dated opening per customer/supplier + currency (TA3 D-05 "رصيد افتتاحي"), included in AR/AP balances (`customer-ar.ts`, `accounts-payable.ts`), statements and aging (paid first by later receipts/payments). The import posts the legacy balances there (34 customers owe EGP 175,884.13; EGP 83,506 owed to 15 suppliers). Test: `party-openings-store.test.ts`.

## 4. Not covered / known limits

- Customer/supplier opening balances are entered by the legacy import only; there is no screen to edit them yet.
- Transaction history (35k invoice lines, 13.9k cash movements, expenses, returns) stays in the JSON export; it is not loaded as ERP documents.
- Legacy user accounts are not imported (the legacy table stores passwords in plain text).
- Single PC, single user. Not multi-user; no server-side validation or authz (CR-AUTH-01, CR-SCALE-01 still apply).
- Backups sit on the same disk; copying `data/backups/` off the PC is still manual.

## 5. Remaining

1. Install `dist/azzam-offline` on the client PC and verify there.
2. Re-export and re-import at cutover (the client keeps using Quick Systems until then).

Raw legacy backup and export: `data/legacy/` (git-ignored, client financial data — never commit).
