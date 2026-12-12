# Comprehensive Regression Report

> Master Completion Program, pass 2 (2026-12-11). Code committed as `0bda821`, documentation update as `07e0cc6`, both pushed to PR #1; browser verification remains incomplete. Application version tested: `0.7.36`.

## Gates (run locally)

| Gate | Result | Evidence |
|---|---|---|
| Unit, domain and persistence tests (`npm test`) | **662/662 pass** | `npm run verify`, after AM-06 and item-image stale-tab fix |
| TypeScript (`npm run typecheck`) | Pass | same run |
| ESLint | 0 errors, 7 pre-existing warnings | same run |
| Production build | Pass | same run, version `0.7.36` |
| Remote CI (GitHub Actions) | **NOT RUN**: run 48866910064 was blocked before jobs by GitHub billing lock annotation | [Run 48866910064](https://github.com/Salem-Team/azzam-marin/actions/runs/48866910064) |

The first build attempt in the worktree failed because `node_modules` was a symlink, which Turbopack refuses to follow. That was environmental. After a real `npm ci` the build passed with no code change.

## New regression tests in this pass (15)

| File | Tests | Covers | Fails on old code |
|---|---|---|---|
| `held-tab-write-block.test.ts` | 6 | Held tab cannot write after another tab's restore; the restoring tab stays writable; workspace switch still blocks; reverse-order rollback under a quota; all-or-nothing import | Yes (3 tests) |
| `demo-legacy-seed-stock.test.ts` | 1 | Legacy seeded stock consumed by a real issue: cleanup refused, nothing changes, marker kept | Yes |
| `demo-legacy-cleanup.test.ts` (changed) | — | Expected qty for a legacy row with real history changed from 85 (seed kept, the defect) to 5 (real only) | Yes |
| `sales-inventory.test.ts` (+2) | 2 | AM-02 cancel after return refused; AM-03 cancel with an applied receipt refused, allowed after void | Yes (both) |
| `storage-quarantine.test.ts` | 5 | Unparseable, newer-version and partly invalid payloads kept verbatim; no duplicate copies; saves refused when the copy cannot be written | Yes (4 of 5) |
| `storage-quarantine-stock.test.ts` | 1 | Unreadable stock ledger kept before the first movement overwrites it | Yes |
| `pricing-store.test.ts` | +2 | AM-06: convert USD cost before EGP margin; refuse preview/apply with no effective FX and preserve price | Mutation testing was not run for AM-06 |
| `item-images.test.ts` | +2 | Stale tabs refuse blob overwrite and deletion before opening IndexedDB | Actual storage-call boundary asserted; no mutation run |

The mutation check in this pass covered the earlier listed fixes, not AM-06. AM-06 has direct assertions for the conversion and fail-closed behavior, but no mutation run was performed. No existing assertion was weakened. One assertion that encoded the reviewed defect was corrected, as explained above.

## Pass 2 browser evidence (Chrome, isolated production build on port 3499)

- Opened `/automatic-repricing` in Chrome on version `0.7.36`; the page showed no authoring control for an EGP `margin_on_cost` rule or a way to attach the USD-cost engine to that rule. The AM-06 business operation therefore could not be executed through the UI: **NOT RUN**.
- The dry-run control on the existing EGP FX-linked rule was clicked; the visible accessibility tree did not change. This does not verify AM-06. No claim is made about console or network status.
- The newly fixed item-image stale-tab path was not browser-tested after the code change.

## Earlier browser checks (built-in Claude browser, production build on port 3499)

Chrome was not used: the Claude in Chrome extension was not connected earlier in this session.

| Check | Result |
|---|---|
| Truncated `customers:v1` payload → open /customers → original kept verbatim in `quarantine:v1:customers:v1:*`, reason `unparseable` | PASS |
| /settings/backup shows the quarantine warning (EN and AR; RTL correct; time shown as "8:34 pm") | PASS |
| Demo workspace: customer receipt RCT-0001 (USD 100) created and posted through the UI against SI-REF-001 → click Cancel on SI-REF-001 → refused with "Cannot cancel: customer receipts are applied to this invoice. Void those receipts first."; invoice stays Posted | PASS |
| Exit demo → 0 demo keys; test data removed | PASS |
| Held-tab write block during a real backup restore | NOT RUN in the browser (needs a file upload); covered by unit tests |
| Cancel after a posted return (AM-02) in the browser | NOT RUN in the browser; covered by unit test |

## Previously passing scenarios

All Phase 0 tests (PH0-01 to PH0-24 and PH0-P1-01 to PH0-P1-10) are part of the 658 and still pass. Phase 0 browser scenarios A–D were not repeated in this pass.

## Not covered (required by the program, still missing)

Playwright or E2E automation in CI, responsive visual tests at 375/430/768/1024/1280/1440/1600, end-to-end journey tests for procurement, treasury and reporting with independent expected values. See `MASTER_ERP_COMPLETION_REPORT.md` § Next tasks.
