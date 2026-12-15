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

## 3. Not covered / known limits

- Item images and documents stay in browser IndexedDB (not in SQLite).
- Single PC, single user. Not multi-user, no server-side validation or authz (CR-AUTH-01, CR-SCALE-01 still apply).
- Automatic backup of `data/azzam.db` not yet scheduled (see CR-BK-01).

## 4. Remaining phases

1. Export legacy tables from the client's SQL Server (read-only, `scripts/legacy/export-qs.bat` → `D:\azzam-export`).
2. Map legacy tables → ERP stores and import into the local DB.
3. Install the offline build on the client PC (Node 22 + start script + autostart) and verify.

Raw legacy backup: `data/legacy/` (git-ignored, client financial data — never commit).
