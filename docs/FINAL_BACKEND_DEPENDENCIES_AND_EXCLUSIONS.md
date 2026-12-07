# Backend dependencies and exclusions

> **Date:** 2026-12-07  
> **Rule:** These items stay out of the frontend PASS denominator. They are not incomplete UI work.

## Architecture change requests (pending)

| CR | What remains outside FE |
|----|-------------------------|
| CR-AUTH-01 | Login, session revoke, server RBAC, KPI permission enforcement, approval authorization, cost-visibility enforcement |
| CR-MSG-01 | Quotation WhatsApp/email send; alert push (SMS/WA/email) |
| CR-HW-01 | Barcode scanner, invoice printer, barcode printer drivers |
| CR-BK-01 | Automatic host/cloud backup jobs and protected backup storage |
| CR-SCALE-01 | >100k items, >20 concurrent users, search SLA, shared multi-user state |
| CR-DOC-01 | Durable multi-user attachment storage |
| CR-GL-01 | Statutory double-entry general ledger |
| CR-ANNEX-02 | Commercial client sign-off (implementation was owner-authorized; signature not in repo) |

## Annex 01 non-PASS (do not elevate)

**PARTIAL (5)** — FE shells exist; annex PASS needs server evidence:

- `TA-01-02`, `TA-02-01-03`, `TA-02-01-05`, `TA-01-15`, `TA-SEC-06`

**BLOCKED (26)** — AUTH / MSG / HW / BK / SCALE and related acceptance/deliverable IDs. Authoritative list: `BP_BL_UI_CATEGORY_ID_REGISTRY.md` and `ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md`.

## Annex 02 BLOCKED (9)

- `TA2-FYC-01-11`, `TA2-IDA-02-08`, `TA2-SAN-02-07`, `TA2-SAN-02-08`, `TA2-SAN-AC-04`, `TA2-XIE-02-09`, `TA2-SPH-02-08`, `TA2-CVP-02-07`, `TA2-CVP-AC-03`

## Open business decisions

All `DEC-TA2-*` in `ANNEX_02_DECISION_REGISTER.md` remain **OPEN**. Interim FE behavior is labeled (estimate COGS, soft fiscal close, manual ownership, explicit import duplicate choice). Those slices are PARTIAL for exact contractual acceptance and are included in the FE-deliverable 293 only where the annex allows an honest interim.

## Honesty boundaries

- Browser localStorage/IndexedDB ≠ multi-user database.
- Cost masking ≠ security.
- Approvals UI ≠ server authorization.
- Gross profit estimate ≠ net profit and ≠ approved WAC/FIFO.
- Cash-flow statement ≠ AR/AP outstanding.
- Fiscal snapshot ≠ statutory close.
