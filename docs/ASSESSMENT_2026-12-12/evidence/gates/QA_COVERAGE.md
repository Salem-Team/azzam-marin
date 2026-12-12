# QA coverage (supporting dimension)

Snapshot: frozen copy taken 11:58 EET on 2026-12-12 (`snapshot-time.txt`). HEAD is `8f140f9`, plus all uncommitted work in the tree (127 tracked files changed, plus untracked files). The logs are in this folder.

| # | Gate | Result | Evidence |
|---|---|---|---|
| 1 | Unit tests | PASS | `test.log`: 962/962 pass, 0 fail, 0 skipped, from 181 `*.test.ts` files |
| 2 | Domain tests (stores) | PASS | same run |
| 3 | Financial tests | PASS | same run (including today's `finance-guards-batch2`, `partners-fy-batch2`, `fiscal-close-date`) |
| 4 | Inventory tests | PASS | same run (`stock-movement-direction`, the stocktaking suites) |
| 5 | Persistence tests | PASS | same run (`storage-quarantine-custom-loaders`) |
| 6 | Integration tests | PASS | same run (`*-cross-module`, `inventory-purchasing-scenarios`) |
| 7 | Backup tests | PASS | same run |
| 8 | Typecheck | PASS | `tsc.log` EXIT 0 |
| 9 | Lint | PASS (0 errors, 4 warnings) | `lint.log` |
| 10 | Production build | PASS | `build.log` EXIT 0 |
| 11 | Automated business-journey suite in the repo (npm/CI) | FAIL | none. The journey scripts exist only as audit evidence |
| 12 | Automated browser E2E in npm/CI | FAIL | `scripts/*.mjs` are ad hoc and are not wired into `package.json` or `ci.yml` |
| 13 | Automated responsive tests | FAIL | none in the repo |
| 14 | Automated AR/EN (RTL/LTR) UI tests | FAIL | none in the repo |
| 15 | Remote CI actually executing | FAIL | `gh run list`: the last 3 runs failed after 3–4 s on 2026-12-11, without running any step. Prior reports attribute this to a GitHub billing lock. There are no runs since |

**QA coverage: 10 / 15 = 66.7 %.** This is the same 15-gate list as the previous audit. The previous audit scored 10/15 on the PR head and 7/15 on the working tree. The working tree now passes all 10 local gates.

Test coverage is not requirement completion. The 962 tests cover store logic. No test exercises a rendered screen, and the tests are not mapped one-to-one to annex rows.
