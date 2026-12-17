# Phase 0 — Regression matrix (PH0-01 … PH0-24)

Version tested: `azzam-marin@0.7.33`, HEAD `fea0ef7` plus uncommitted Phase 0 working tree (2026-12-11). Production build (`next build` + `next start -p 3499`). Node v22.23.1, npm 10.9.8.

Status vocabulary: PASS / FAIL / NOT RUN / NOT VERIFIED / BLOCKED BY CLIENT DECISION / OUT OF APPROVED SCOPE.
"Unit" = automated test under `src/lib/*.test.ts` (runs in `npm test` and CI). "Browser" = manual run on the production build, recorded in `PHASE_0_BROWSER_EVIDENCE.md` (section in brackets).

| ID | Check | Status | Unit evidence | Browser evidence |
|---|---|---|---|---|
| PH0-01 | Fresh browser has no fabricated data | PASS | `demo-workspace-lifecycle.test.ts` › PH0-01 (0 invoices, shipments, stock rows/movements; every cashbox/bank 0) | [B1] cleared storage → KPIs liquidity/sales/inventory/profit 0, shipments 0; no invoice/shipment/stock keys; no banner |
| PH0-02 | Demo load is explicit and labelled | PASS | lifecycle › PH0-02 (enter locks the page until reload) | [B4] confirm dialog before entering; banner "Demo workspace…" + "Exit demo" on every page, both tabs, desktop and mobile |
| PH0-03 | Duplicate load rejected | PASS | lifecycle › PH0-03 (second `ensureDemoPackInstalled()` returns false, count unchanged); `enterDemoWorkspace()` throws `already-demo` | [B4] "Open demo workspace" button absent inside demo; [B7] second entry shows exactly 37 invoices (not 74) |
| PH0-04 | No contamination of real data | PASS | lifecycle › PH0-04 (real keys byte-identical after a demo receipt is posted); `demo-isolation-reports.test.ts` (full demo workspace in storage, real stores see 0 demo records) | [B4][B5] snapshot of 13 real keys: only `client-activity:v1` changed (the intended "Opened demo workspace" audit entry); tab B in demo does not show real SI-2026-0001 |
| PH0-05 | Purge removes only demo data | PASS | lifecycle › PH0-05 (exit report: 1 real receipt kept, demo keys 0, real keys byte-identical); `demo-legacy-cleanup.test.ts` (legacy cleanup keeps real invoice, receipt, cash, stock with history) | [B5] exit preview "37 demo invoices / 11 shipments to discard, 2 real invoices kept"; afterwards 0 demo keys, real business keys byte-identical, real dashboard back to 0 |
| PH0-06 | Real receipt referencing demo invoice → purge refused | PASS | `demo-legacy-refusals.test.ts` › PH0-06 (`linked-documents`, storage unchanged) | NOT RUN (legacy UI needs pre-0.7.33 data; in the workspace model a real receipt cannot reference a demo invoice — separate key spaces) |
| PH0-07 | Real return referencing demo invoice → refused | PASS | refusals › PH0-07 (`linked-documents`, storage unchanged) | NOT RUN (same reason as PH0-06) |
| PH0-08 | Real cashbox unaffected | PASS | lifecycle (real USD 100 receipt balance identical after exit); refusals › PH0-08 (real payment funded by demo opening → `cash-consumed`); cleanup (cb-main = 100, others 0, no `-open` movements) | [B5] cash keys byte-identical after exit; dashboard liquidity 0 |
| PH0-09 | Stock reconciles | PASS | lifecycle › PH0-09 (demo balances = Σ movements); cleanup (rows with real history kept, movement-less demo rows removed) | [B4] demo inventory value 263,729 shown only in demo; real inventory value 0 after exit. Residual risk R-5 |
| PH0-10 | KPIs real-only | PASS | `demo-isolation-reports.test.ts` › PH0-10 (liquidity 0, shipments 0, total sales = exactly the one real USD 80 invoice × stored FX) | [B1][B5] real dashboard 0 before and after the demo; [B4] demo KPIs only inside demo |
| PH0-11 | Financial reports not contaminated | PASS | reports › PH0-11 (`buildProfitReport`, `buildProfitByCustomer` contain no demo invoice) | NOT RUN separately (covered by KPI checks) |
| PH0-12 | Customer statements real-only | PASS | reports › PH0-12 (`buildCustomerDerivedStatement` for every customer, `listArAgingRows`) | NOT RUN |
| PH0-13 | Supplier statements real-only | PASS | reports › PH0-13 (`buildSupplierBalanceRows` 0 outstanding). Note: the demo pack contains no supplier documents, so this check is weak | NOT RUN |
| PH0-14 | No unresolved design token | PASS | `design-tokens.test.ts` (every `var(--am-*)` defined in CSS or set inline; `--am-interaction` absent) | [B6] 0 white-on-transparent buttons on 11 pages |
| PH0-15 | Affected buttons visible and functional | PASS | — | [B6] Save (company, numbering, hardware), Add user, Import-costs approve/post, purchase invoice create, transfer confirm render blue; [B6] company Save → "Company profile saved." |
| PH0-16 | Light mode | PASS | — | [B6] light/AR: buttons rgb(8,102,198), contrast 5.64:1 |
| PH0-17 | Dark mode | PASS (with design-system contrast note R-6) | — | [B6] dark/EN: buttons rgb(59,130,246), settings card rgb(18,31,51) (was transparent). White on #3b82f6 = 3.68:1 |
| PH0-18 | Same-tab second save | PASS | `stale-form-record-scope.test.ts` › PH0-18; `stale-form-tracker.test.ts` | [B3-A] SI-2026-0002 saved twice in tab A, no conflict |
| PH0-19 | Cross-tab conflict detected | PASS | record-scope › PH0-19 | [B3-B] tab B shows banner + "Load latest version"; Save blocked with an actionable message; storage keeps tab A's version |
| PH0-20 | Unrelated edits — no false conflict | PASS (sales invoices). Purchase-invoice create: see R-3 | record-scope › PH0-20 + new-record case | [B3-C] tab A saved SI-0002 while tab B edited SI-0001: no banner, tab B text intact |
| PH0-21 | Reload recovery | PASS | record-scope › PH0-21 | [B3-D] "Load latest version" → tab B re-applies edit and saves; tab A reload shows "REAL-1 A-saved B-redo" |
| PH0-22 | Backup/restore without silent data loss | PASS (unit); browser file restore NOT RUN | `storage-workspace.test.ts` › backup: export excludes demo/flag/signal keys; export and restore refused in demo; failed restore rolls every key back; successful restore ignores control keys | [B4] Export/Import disabled in demo with a note. File-picker restore not driven in the browser |
| PH0-23 | CI configuration | PASS (local); remote run NOT VERIFIED — blocked by GitHub billing lock (run 48814681864, 2 attempts) | `ci-config.test.ts` (push to main + PR, `npm ci`, test, typecheck, lint, build, no `continue-on-error`, no `|| true`, no secrets, Node 22); clean-directory `npm ci` exit 0 | Workflow not run on GitHub — nothing pushed (push not authorized) |
| PH0-24 | Production build | PASS | `npm run verify` exit 0; final `npm run build` exit 0 | All browser checks on the production server |

Totals: 24 checks, 0 FAIL. All 24 pass at the level stated in their row. Qualifications:
- PH0-17: design-system contrast note.
- PH0-20: purchase-invoice create guard is still whole-key.
- PH0-22: the browser file restore was not driven.
- PH0-23: the remote CI run is NOT VERIFIED.
- PH0-06/07/11/12/13: unit-tested only.

## Addendum — Codex P1 finding on PR #1 (spare-part / supplier-link storage)

Browser runs used the built-in Claude browser, because the Claude in Chrome extension was not connected.

| ID | Check | Status | Unit evidence | Browser evidence |
|---|---|---|---|---|
| PH0-P1-01 | Spare-part persistence uses workspace storage | PASS | `storage-bypass-audit.test.ts`; `demo-spare-supplier-isolation.test.ts` | B8: demo spare-part edit landed only in `demo-ws:spare-parts:v1` |
| PH0-P1-02 | Supplier-link persistence uses workspace storage | PASS | same | B8: demo link (id `isl-0001`, same id as the real link) landed only in `demo-ws:item-suppliers:v1` |
| PH0-P1-03 | Real spare parts and links not visible in the demo | PASS | isolation test | B8: real `sp-008` "Spare part not found" in the demo; the demo list shows 7 seed parts and no real part |
| PH0-P1-04 | Real records byte-identical after demo operations and exit | PASS | isolation test (`realSnapshot` deepEqual) | B8: 18 real keys snapshotted; after demo edits, the exit and a blocked save, only `client-activity:v1` changed (enter/exit audit entries) |
| PH0-P1-05 | Demo records discarded on exit | PASS | isolation test | B8: 0 `demo-ws:` keys after exit; tab B after reload shows the original `sp-001` |
| PH0-P1-06 | Reload keeps isolation | PASS | isolation test (demo reload) | B8: the demo edit survives a demo reload; the real workspace shows real data after reload |
| PH0-P1-07 | No other business-data storage bypass | PASS | `storage-bypass-audit.test.ts` (allow-list scan + IndexedDB) | — |
| PH0-P1-08 | Workspace switch does not silently drop unsaved input | PASS (after fix) | `workspace-switch-guard.test.ts` | B8: before the fix, tab B's unsaved edit was lost on auto-reload (FAIL). After the fix, tab B keeps the text, shows the alert, and the save is refused with nothing written; Reload now works. An idle tab still auto-reloads |
| PH0-P1-09 | Backup unaffected | PASS | isolation test (backup holds real values, no demo copies); existing `storage-workspace.test.ts` | — |
| PH0-P1-10 | Legacy records stay safe | PASS | existing `demo-legacy-*.test.ts` unchanged and green | — |

Scenarios A–D (PH0-18 to PH0-21) were not repeated in the browser after this change. The sales-invoice conflict path is untouched: the bridge change only affects the workspace-flag and reload-signal events. Their unit tests are green in the 643/643 run.
