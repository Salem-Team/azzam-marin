# CR-LEGACY-ARCHIVE-01 — Read-only Quick Systems history archive

> **Status:** APPROVED by project owner in session 2026-12-15 ("Yes, import history") — **IMPLEMENTED** (on-premise install only)
> **Date:** 2026-12-15
> **Builds on:** [CR-LOCAL-DB-01](CR-LOCAL-DB-01.md). Not in Annex 01/02/03: legacy transaction history is out of the contractual scope.

## 1. Business justification

At cut-over (CR-LOCAL-DB-01) only master data and current positions moved: items, stock, customer/supplier and cash-box opening balances. The client still needs to look up old invoices and account statements from Quick Systems (2022-12 → 2026-12-15).

## 2. Design decision

History is an **archive for reading, not live data**. The opening balances already contain the effect of every old document, so replaying the history as live transactions would double stock and balances.

- A **separate SQLite file** `legacy-archive.db` next to the live database, opened **read-only** (`node:sqlite` `readOnly: true`). It is never written by the app.
- Kept out of the `/api/kv` mirror, so page loads are not slowed. It also never touches `azzam.db`.
- Shown under Financial reports → *Quick Systems archive* (`/reports/financial/legacy-archive`), plus document and statement record pages. There is no new navigation leaf, so the 8×43 scope is kept.
- `/api/legacy-archive` returns 404 `unavailable` unless `AZZAM_LOCAL_DB=1` and the file exists. The UI says so honestly; the hosted demo shows the card but no data.
- The legacy `users` table (plaintext passwords) is not read.

## 3. Delivered

| Part | File |
|------|------|
| Archive build from the parsed export: invoices, returns, stock adjustments, stock transfers between warehouses, quotes with lines; customer/supplier ledgers; cash-box movements; expenses; item movements; cash-box and partner transfers; net-worth snapshots | `src/lib/server/legacy-archive.ts` (`buildLegacyArchive`), `scripts/legacy/build-archive.ts` |
| Read-only queries: paged + filtered lists with totals over all matches, document with lines, statement with running balance | `src/lib/server/legacy-archive.ts` |
| API | `src/app/api/legacy-archive/route.ts` |
| UI (EN/AR, RTL, mobile cards, date range, search, export of document / statement) | `src/components/reports/financial/legacy-archive-view.tsx`, `src/i18n/legacy-archive.ts`, `src/app/(erp)/reports/financial/legacy-archive/**` |
| Hub card + report pill | `fin-shared.tsx` (`FIN_REPORTS`), `financial-reports-hub-view.tsx` |
| Update package without `azzam.db` (`package-windows.sh <node.exe> - legacy-archive.db`), so an update can never replace live data | `scripts/offline/package-windows.sh` |

Quick Systems reuses ledger/cash ids, so archived rows are numbered in export order. Sales invoices carry no time, because Quick Systems stored junk (`Label36`) in that field.

## 4. Verification (2026-12-15, final export)

- Archive: 15,148 documents (485 stock transfers, 223 opening-stock entries, 12 stock counts among them), 70,395 lines, 13,164 ledger entries, 13,904 cash movements, 787 expenses, 51,329 item movements, 325 transfers (292 cash box + 1 deposit, 30 partner + 2 partner capital), 563 net-worth snapshots.
- It reconciles exactly with the imported opening balances:
  - customers owe EGP 180,334.13
  - owed to suppliers EGP 83,506
  - cash in − out EGP 2,731,126.71
- Invoice 109740 has 8 lines and totals 9,650.
- `src/lib/server/legacy-archive.test.ts` (6 tests); full suite 1197/1197; typecheck clean; no lint errors in `src`/`scripts`.
- The packaged server was started outside the repo on a copy of the client's database. The archive list, document, statement, cash tab and hub card were checked in AR/EN, desktop and mobile.

- Sales invoices and returns carry their cost of goods from Quick Systems' profit table (`bill`, 35,280 rows, one per sales line); the document page shows profit. Total sales cost is EGP 23,888,638 against sales of 30,614,299.

Not archived, on purpose:
- lookup lists whose values are already inside the archived rows: units, colours, sizes, item groups, expense groups, discounts, payment methods, job titles, document types, the partner name.
- `currency` / `currency_date`: exchange rates last set in 2023 (EUR 24, USD 35). Stale, and the live system keeps its own rates.
- `wardeyia`: the user shift log, which has no business data.
- The unnumbered rows of `inventory` (the open working count sheet, i.e. today's stock, already live).
- Empty tables.

## 5. Users and banks (live data, add-only)

These two go into the **live** system, not the archive, because they are master data.
- `scripts/legacy/add-users-banks.ts` is bundled for the client's `node.exe` and run by a one-time `update.bat`.
- It stops the server, writes a `VACUUM INTO` backup, loads the live data, and creates only what is missing through the app's own store functions. It writes back only the keys that changed. Re-running it adds nothing.
- Users: المدير and المطرية become `admin` (all 95 legacy permissions); السويس becomes `sales` (32/95 legacy permissions; the role can be edited).
  - Legacy passwords are not read (they are plain text) and are not needed: the offline install has no login.
  - Emails are placeholders `qs-<legacy id>@azzammarine.local`.
- Banks: 7 accounts `BNK-01…07`, EGP, zero balance. Quick Systems kept bank names only.
- Verified on a copy of the live database: exactly 4 keys changed (users, users sync meta, bank accounts, activity log), none removed, and a second run writes nothing.

## 6. Gaps

- There are no links from live customers or items into their archive history.
- Legacy permission flags (95 per user) are not mapped one-to-one onto annex roles.
