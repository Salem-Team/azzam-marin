# AZZAM MARINE ERP: Independent Post-Update Re-Audit (2026-12-12)

> Read-only assessment. No source, annex or governance file was changed. The only files added are in this folder.
> Reports: [Business Logic](BUSINESS_LOGIC_RE_AUDIT.md) · [Business Process](BUSINESS_PROCESS_RE_AUDIT.md) · [UI/UX](UI_UX_RE_AUDIT.md) · [Data Integrity](DATA_INTEGRITY_RE_AUDIT.md) · evidence in [`evidence/`](evidence/).

## 1. Baseline

| Item | Value |
|---|---|
| Branch | `phase-0-hardening` |
| HEAD | `8f140f96926b4675959dcb1a662ba73ffcf48c3c` (Merge … release 0.7.37) |
| PR #1 head (`gh pr view 1`) | `8f140f9`, OPEN, not merged |
| `git fetch` | Failed locally (`git: 'remote-https' is not a git command`). The remote state is taken from `gh`; `origin/phase-0-hardening` cached = `8f140f9` |
| Prior comprehensive audit baseline | `a25ed08` (0.7.30), 2026-12-11 |
| Commits since then | 24 (`cc3616a` … `8f140f9`), all authored "Salem Team". Key ones: `814620e`/`a1ec214` Phase 0 isolation · `3ec0dd0` AM-09 quarantine · `b09bdea` AM-02/03 · `5a754ba` partial supplier payment · `7e21fe4`/`3d191bd` partners · `0bda821` AM-06 + image stale-write · `9aa890d` 0.7.37 dashboard-style modules |
| Commits since the last BL/BP/UI acceptance reports (`07e0cc6`/`5027c83`, 22:15–22:21) | `9aa890d` and `8f140f9` (0.7.37 modules and record pages) |
| Uncommitted changes | **165 paths**: 75 tracked files modified or deleted (5,425+ / 15,179−), plus new untracked routes, components, hubs and tests. This is a "dashboard-style modules" refactor of warehouses, stock movements, transfers, adjustments, low stock, cross-reference, import costs, audit log, supplier prices and reports. **Owner:** not attributable from git (uncommitted, single shared author identity). Another developer in this checkout was editing at 02:08 on 2026-12-12, with a dev server running on :3456. Preserved untouched |
| How the moving tree was handled | Frozen copy at 02:11 (`evidence/gates/snapshot-time.txt`, content hash `bd51c636…`). Store probes ran on that copy, which includes the uncommitted work. The browser audit ran on the production build of the PR head, because the working tree does not build |

## 2. Automated gates (run in this audit)

| Gate | PR head `8f140f9` | Working tree (frozen copy) |
|---|---|---|
| Unit / domain / financial / inventory / persistence / integration tests (`npm test`, 145 vs 170 files) | **743 / 743 pass**, 0 fail, 0 skipped | **858 / 858 pass**, 0 fail, 0 skipped |
| TypeScript | **Pass** | **FAIL**: `hardware-settings-workspace.tsx(21,59)` TS2345 |
| ESLint | 0 errors, 5 warnings | **2 errors** (`goods-receipt-form-dialog.tsx:238,428` react-hooks/purity), 5 warnings |
| Production build | **Pass** | **FAIL** (type check) |
| Remote CI (`.github/workflows/ci.yml`) | Exists; the last 3 runs failed within 3–4 s and did not execute (GitHub billing lock, per prior reports) | — |
| Automated business-journey tests in the repo | None. This audit's journey scripts are audit evidence only (`evidence/journeys/`) | None |
| Automated browser E2E / responsive / AR-EN UI tests in npm or CI | None. Ad hoc scripts exist in `scripts/` but are not wired into npm or CI. This audit's sweep (1,081 loads) is evidence only | None |
| Backup/restore tests | Unit tests pass | Pass |

Logs: `evidence/gates/`. **None of the 5 open P0 defects is caught by any existing test.**

## 3. Previous audit vs current state

| Workstream | Previous score (actual report) | Current score | Change | Evidence |
|---|---:|---:|---|---|
| Business Logic | 30/100 (A1) · 33/100 (A2), weighted judgement, 2026-12-11. Same-rule strict on the prior matrix: **53/343 = 15.5 %** | **48/342 = 14.0 %** strict | −1.5 pts strict (stricter treatment of 8 rows with known-open defects; +3 rows from real fixes; **no code regression**). Weighted indicator 48.4 % → 47.7 % | [BL report](BUSINESS_LOGIC_RE_AUDIT.md) |
| Business Process | 42/100 (A1) · 38/100 (A2) weighted; master pass 1: **0/7 journeys re-verified** | **1/6 journeys = 16.7 %** · rows 4/269 = 1.5 % | +1 journey (B4 Returns) | [BP report](BUSINESS_PROCESS_RE_AUDIT.md) |
| UI/UX | 68/100 weighted; same-rule prior 53/339 = 15.6 % (no rendered evidence required) | **22/338 = 6.5 %** strict · route pass **59/84 = 70.2 %** | Not directly comparable (the strict rule now needs rendered evidence). Layout clearly improved: 0 overflow on 1,081 loads; AM-10/30/46/50 fixed | [UI report](UI_UX_RE_AUDIT.md) |
| Data Integrity | 15/100 weighted | **14/31 invariants = 45.2 %** | Different denominator. On the 9 prior IDs: 2 fixed, 7 open, 0 regressed. AM-01 (main driver of the 15) fixed for documents | [DI report](DATA_INTEGRITY_RE_AUDIT.md) |
| QA & Regression | 35/100 weighted (5 failing tests, no CI) | **10/15 gates = 66.7 %** on PR head · 7/15 = 46.7 % on working tree | Tests green, CI defined but not executing; working tree is red | §2 |
| Program overall (pass 2 report) | 52/441 = 11.8 % Annex 01 in-scope "VERIFIED" | See per-workstream rows | The prior 52 counted FULLY rows without browser evidence; not re-used | `COMPREHENSIVE_ERP_AUDIT/MASTER_ERP_COMPLETION_REPORT.md` |

**Why the denominators differ.** The prior workstream scores were 0–100 judgements anchored on defects. Here each workstream is a strict count over its own Annex 01 rows (those with a non-empty BL, BP or FE status in the 787-row master matrix), journeys, invariants or gates. Same-rule figures for the prior matrix are given so the change can be read on one denominator.

### Previous P0/P1 defects: current status (full tables in the workstream reports)

| ID | Previous finding | Current status | Reproduction now | Fix commit | Remaining risk |
|---|---|---|---|---|---|
| AM-01 | Demo docs injected as real | FIXED_AND_VERIFIED (documents) | 0 demo invoices, shipments or stock in a fresh real workspace; browser enter/exit keeps real keys | `814620e`, `a1ec214` | DI-N2 demo **master** data still seeded into real (P2) |
| AM-02 | Cancel after return double-restocks | FIXED_AND_VERIFIED (refusal; CD-01) | refused, stock unchanged | `b09bdea` | Policy pending CD-01 |
| AM-03 | Credit cancel orphans receipts | FIXED_AND_VERIFIED (refusal; CD-01) | refused while linked | `b09bdea` | — |
| AM-04 | USD + EGP summed | STILL_OPEN → P2 | screens fixed; supplier totals and CSV still mixed | `9aa890d` (partial) | exported numbers |
| AM-05 | Inventory value drops USD items | **STILL_OPEN P0** | 6,920 vs 1,856,920; dashboard EGP 263,729 | — | KPI ~95 % low |
| AM-06 | EGP margin uses USD cost | FIXED_AND_VERIFIED (store) | 1,301,012.50 ✔ | `0bda821` | NEW-B01 zero price (P1) |
| AM-07 | FY close at click time | **STILL_OPEN P0** | future FY closes; later receipts in snapshot | — | wrong openings |
| AM-08 | Ledger ≠ balances | **STILL_OPEN P0** | Σ movements 28 vs balance 22 | — | audit trail |
| AM-09 | Unreadable data overwritten | **STILL_OPEN P0** (partial fix) | catalog stores reseed with no copy | `3ec0dd0` (partial) | data loss |
| AM-10 | Second save fails | FIXED_AND_VERIFIED (browser) | "Draft updated" | Phase 0 | — |
| AM-11 | Cross-tab overwrite | STILL_OPEN P1 | 6/44 modules reload | — | lost records |
| AM-12…AM-28, AM-32, AM-33 | (see BL/DI reports) | 1 fixed (AM-29, not verified), the rest STILL_OPEN; AM-22/24/27/28 partly improved | — | — | — |
| AM-25 | Excel import by position | **STILL_OPEN, raised to P0** | swapped headers import silently | — | catalog corruption |
| AM-30 | KPI truncation | FIXED_AND_VERIFIED (dashboard) | 0 truncations; class persists on `/reports/financial` (UI-N02) | `cc3616a`, `fea0ef7` | — |
| AM-31 | No CI; red release | STILL_OPEN P1 | CI defined but not executing; working tree fails typecheck/build/lint | `814620e` (CI file) | unbuildable tree |

## 4. Final scoring dashboard

| Workstream | Verified | Total approved in-scope | Completion |
|---|---:|---:|---:|
| Business Logic (Annex 01 BL rows) | 48 | 342 | **14.0 %** |
| Business Process (Annex 01 journeys) | 1 | 6 | **16.7 %** (rows: 4 / 269 = 1.5 %) |
| UI/UX (Annex 01 FE rows) | 22 | 338 | **6.5 %** (route indicator 59 / 84 = 70.2 %) |
| Data Integrity (invariants) | 14 | 31 | **45.2 %** |
| QA & Regression (gates, PR head) | 10 | 15 | **66.7 %** (working tree 7 / 15 = 46.7 %) |

The QA gates counted as verified on the PR head:
1. Unit tests
2. Domain tests
3. Financial tests
4. Inventory tests
5. Persistence tests
6. Integration tests
7. Backup tests
8. Typecheck
9. Lint
10. Build

Not verified: journey automation, browser E2E, responsive automation, AR/EN UI automation, and remote CI execution.

### Reported separately (not in any denominator)

| Category | Count / detail |
|---|---|
| Pending client decisions | CD-01 … CD-10 and **28 `DEC-TA2-*`**, all open. Matrix rows blocked by a decision: Annex 01: 4 (incl. TA-09-03-05 / CD-05), Annex 02: 41 |
| Blocked technical dependencies / unapproved CRs | CR-AUTH-01 (login, RBAC, server authorization), CR-SCALE-01 (DB, backend, APIs, multi-user), CR-BK-01 (server backup), CR-HW-01 (devices), CR-MSG-01 (WhatsApp/email), CR-FX-MULTI-01 |
| Out of scope | Annex 01: 34 rows (CR-blocked / N/A). **Annex 02: all 309 rows are outside the approved denominator** while CR-ANNEX-02 is unsigned. Annex 02 defects were still re-tested (AM-07, 22–28, 48, 49, 57) |
| Unverified features | Every route added in the uncommitted tree (21) — not buildable. 12 record routes without demo data. All forms other than sales invoice. Bulk price apply. Users/persona (AM-56) |
| **Open defects** | **P0: 5** (AM-05, AM-07, AM-08, AM-09/DI-N1, AM-25) · **P1: 27** · **P2: 33** · **P3: 16** |
| Fixed and verified since the audit | 10 (AM-01 docs, AM-02, AM-03, AM-06, AM-10, AM-30 dashboard, AM-43, AM-46, AM-50, AM-53) |
| Regressed | 0 |

## 5. Prioritized remediation backlog

| Rank | Item | Defects | Sev |
|---|---|---|---|
| 1 | Make the working tree build again and get CI executing (billing) before any new feature | AM-31 (TS2345, 2 lint errors) | P1 |
| 2 | Signed stock ledger: balance = Σ movements; opening movements; GR reversal sign; stocktake posts the approved variance | AM-08, NEW-B02, AM-32 | P0/P1 |
| 3 | Valuation and FX: one helper; missing-rate state; USD items valued; supplier totals per currency; returns at original rate | AM-05, AM-19, AM-04 rest, NEW-B03/B04 | P0/P1 |
| 4 | No silent data loss: quarantine for all custom loaders; atomic multi-store posting; surfaced write errors; cross-tab reload | AM-09/DI-N1, AM-52, AM-11 | P0/P1 |
| 5 | Fiscal close as of the approved date, past years only, in order; cash-flow opening ≠ inflow | AM-07, AM-26, AM-27 | P0/P1 |
| 6 | Excel import by header, partial update, reject invalid rows | AM-25 | P0 |
| 7 | Receivable single source (invoice vs AR); PO cancel guard with posted GR/PI; atomic PI void | BP-02, BP-01/AM-42, NEW-A01 | P1 |
| 8 | Landed-cost line currency and manual shares (basis waits for DEC-TA2-COST-01) | AM-14, AM-33 | P1 |
| 9 | Repricing safety, profit definition, cost-unknown state | AM-20, NEW-B01, AM-17, AM-28 | P1 |
| 10 | UI correctness: money precision, hydration errors, truncated money, focus trap | UI-N01/N02/N03, AM-51 | P2 |

## 6. The five most important remaining gaps

1. **Inventory numbers are not auditable.** The ledger and balances diverge (AM-08), USD stock is left out of valuation (AM-05), and a stocktake undoes later sales (AM-32).
2. **Silent data loss is still reproducible** in catalog stores, cross-tab use and failed writes (DI-N1, AM-11, AM-52).
3. **Fiscal close and imports can corrupt books and catalog without warning** (AM-07, AM-25).
4. **Receivables and payables disagree between views.** Invoice open vs AR (BP-02), supplier over-payment (AM-15), a cancellable PO with posted GR/PI (BP-01).
5. **Release hygiene.** The uncommitted tree does not compile; CI does not run; there is no automated journey or browser test. Every reported fix therefore depends on manual verification.

## 7. Recommended next phase (awaiting your instruction)

**"Correctness core" (frontend-only), in this order:** rank 1, then ranks 2 → 7 above.

- Each defect gets a failing regression test first (mutation-checked), then the fix, then a browser journey run on a production build, in EN and AR.
- The journey scripts from this audit could be moved into the repo as the B1–B6 regression suite.
- Client decisions CD-01/03/04/05/07/09 and `DEC-TA2-COST-01` / `DEC-TA2-APW-OPS` should be requested in parallel; ranks 3, 7 and 8 have parts that wait on them.

No implementation was started.

## 8. Final answer: real verified completion after all updates present in the repository

| Workstream | Exact % | Numerator / denominator | Previous score | Change | Remaining blockers | Evidence |
|---|---:|---|---|---|---|---|
| **Business Logic** | **14.0 %** | 48 / 342 | 30/100 weighted (A1); 15.5 % (53/343) on the same strict rule | −1.5 pts strict (measurement), 0 code regressions; 4 P0 fixed-or-closed of 9, 4 P0 still open + AM-25 raised | AM-05, AM-07, AM-08, AM-25, AM-14/15/16/17/19/20/32 | [BUSINESS_LOGIC_RE_AUDIT.md](BUSINESS_LOGIC_RE_AUDIT.md), `evidence/probes-bl-a`, `evidence/probes-bl-b` |
| **Business Process** | **16.7 %** | 1 / 6 journeys (rows: 4 / 269 = 1.5 %) | 42/100 weighted; 0/7 journeys re-verified | +1 journey (Returns) | Stocktake (B2), PO cancel (B1), invoice-vs-AR (B5), seed master data (B3/B6) | [BUSINESS_PROCESS_RE_AUDIT.md](BUSINESS_PROCESS_RE_AUDIT.md), `evidence/journeys` |
| **UI/UX** | **6.5 %** | 22 / 338 (route indicator 59 / 84 = 70.2 %) | 68/100 weighted; 15.6 % same-rule (no render evidence) | Layout improved (0 overflow, mobile cards, AM-10/30/46/50 fixed); strict acceptance is held back by wrong numbers on screen, 6 hydration errors, money precision and truncation, focus trap | UI-N01/N02/N03, AM-17, AM-51, AM-63; working tree unbuildable | [UI_UX_RE_AUDIT.md](UI_UX_RE_AUDIT.md), `evidence/ui` |
| **Data Integrity** | **45.2 %** | 14 / 31 invariants | 15/100 weighted | Better: demo-document isolation fixed and browser-confirmed; 7 of 9 prior IDs still open, 0 regressed | DI-N1 (P0), AM-52, AM-11, AM-12, AM-38, restore fidelity | [DATA_INTEGRITY_RE_AUDIT.md](DATA_INTEGRITY_RE_AUDIT.md), `evidence/probes-di` |

**The project is not close to 100 % on any workstream.** The recent updates made real but narrow progress:
- demo isolation;
- invoice-cancel reversals;
- EGP repricing;
- second save;
- mobile layout;
- dashboard truncation.

The core inventory, valuation, fiscal-close and persistence defects that drove the weak prior results are still present.
