# Autonomous E2E QA — Defects Register

**Date:** 2026-12-08 · App `0.7.3` · Base `http://127.0.0.1:3479`

## Summary

| Severity | Open | Fixed this pass | False positive / expected |
|----------|-----:|----------------:|--------------------------:|
| P0 | 0 | 0 | — |
| P1 | 0 | 0 | — |
| P2 | 0 | 0 | — |
| P3 | 0 | 0 | — |
| N/A probe | — | — | 2 |

No authorized application defects requiring code remediation were confirmed during this autonomous revalidation of `0.7.3`.

---

## Observations (not product defects)

### QA-PROBE-01 — Suppliers route sweep false positive

| Field | Detail |
|-------|--------|
| Severity | N/A (test harness) |
| Module | QA route sweep script |
| Reproduction | `scripts/autonomous-route-console-sweep.mjs` locator `main, [class*='am-page']` |
| Expected | Probe completes |
| Actual | Playwright strict-mode violation (3 elements) |
| Root cause | Over-broad locator — not UI failure |
| Fix | Re-probe with `body` text; corrected assessment JSON |
| Chrome re-verify | Suppliers KPI **Total Purchases USD 0**; no `450,320` / `PO-2025-*` |

### QA-404-01 — Intentional purchase-returns 404

| Field | Detail |
|-------|--------|
| Severity | N/A |
| Module | Purchase returns |
| Expected | OUT_OF_ANNEX / 404 |
| Actual | HTTP 404 + console resource 404 |
| Disposition | Documented; `CR-PURCHASE-RETURN-01` |

---

## Prior remediations already in `0.7.3` (regression-confirmed)

| Topic | Regression evidence |
|-------|---------------------|
| Duplicate SI/SR/GR/PI lines | `duplicate-line-integrity.test.ts` PASS |
| Partial GR ≠ shipment arrived | `import-shipment-partial-arrival.test.ts` PASS |
| Supplier live totals (no seed money) | Chrome suppliers page + probe |
| Profit USD normalization | Domain profit tests + honesty UI |
| Opening-balance funding integrity | Walk A.fund.* + funding tests |

---

## Escalations (not defects to “fix” in FE)

- All `DEC-TA2-*` **OPEN**
- `CR-AUTH-01` AuthN **NOT_RUN**
- `CR-ANNEX-02` commercial sign-off pending
