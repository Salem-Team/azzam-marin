# Annex 02 — Decision Register (`DEC-TA2-*`)

> **Date:** 2026-12-07  
> **Source:** [`TECHNICAL_ANNEX_02.md`](./TECHNICAL_ANNEX_02.md) §16  
> **Final delivery matrix:** [`FINAL_ANNEX_01_02_COMPLETION_MATRIX.md`](./FINAL_ANNEX_01_02_COMPLETION_MATRIX.md)  
> **Rule:** Do **not** invent business policies. Implement independent work; gate only the decision-bound slice.  
> **Status refresh:** All `DEC-TA2-*` rows remain **OPEN** — no silent policy selection during final FE completion.

## Authorization context

| Layer | Status |
|-------|--------|
| Project-owner **implementation authorization** (this chat) | **Granted** — Annex 02 FE implementation may proceed |
| Commercial / contractual sign-off on [`CR-ANNEX-02`](./change-requests/CR-ANNEX-02.md) | **Still PENDING** (no client signature recorded in-repo) |
| Architecture CRs (AUTH / SCALE / DOC / GL / MSG / HW / BK) | **PENDING** — unchanged |

---

## Register

| Decision ID | Description | Affected modules | Why it matters | Options (from annex) | Status | Owner approval required | Implementation dependency |
|-------------|-------------|------------------|----------------|----------------------|--------|-------------------------|---------------------------|
| `DEC-TA2-COST-01` | Inventory valuation / cost basis | 01, 04, 13 | Exact profit & close valuation | last landed / WAC / FIFO / specific ID | **OPEN** | Client / accountant | Use interim estimate (last landed → catalog); label Estimate |
| `DEC-TA2-PFI-RET` | Returns effect on COGS/revenue | 01, 13 | Margin correctness | reverse COGS on sellable / variants | **OPEN** (interim: reverse sellable COGS) | Client | Keep interim; do not claim final policy |
| `DEC-TA2-PFI-DISC` | Discount treatment in margin | 01 | Margin math | net of discount / separate | **OPEN** (interim: net line revenue) | Client | — |
| `DEC-TA2-PFI-SUP` | Supplier attribution method | 01, 13 | Exact supplier profit | A/B/C trace methods | **OPEN** | Client | Estimate + honesty label only |
| `DEC-TA2-PFI-DIM` | Project / extra dimensions | 01 | Filters | none / project | **OPEN** | Client | No project dimension until confirmed |
| `DEC-TA2-FY-CLOSE` | FY closing / posting policy | 03, 04 | Hard close controls | soft warn / hard block / adjustment-only | **OPEN** | Client / accountant | Soft UI + snapshot; no fake statutory close |
| `DEC-TA2-FY-PERIOD` | Period override | 03 | Dating edge cases | document date only / override | **OPEN** | Client | Document-date association |
| `DEC-TA2-FY-REOPEN` | Reopen / correction | 04 | Auditability | disallow / controlled reopen | **OPEN** | Client | Reopen blocked by default |
| `DEC-TA2-GL-01` | Full double-entry GL in scope? | 04 | Statutory close | yes / no | **OPEN** | Client | Operational snapshot only; no GL claim |
| `DEC-TA2-PIC-OWN` | Ownership recalc rule | 05 | Partner % | auto / manual / hybrid | **OPEN** | Client | Default FE: manual schedule |
| `DEC-TA2-PIC-WD` | Withdrawal classification | 05, 02 | Cash vs OpEx | draw / advance / capital / distribution | **OPEN** | Client | Classification required; never auto-OpEx |
| `DEC-TA2-PFI-DIST` | Distributable profit approval | 05, 07 | Distributions | explicit approve rules | **OPEN** | Client | Explicit distributable amount only |
| `DEC-TA2-CSM-WF` | Container status workflow | 06 | Ops | fixed / configurable | **OPEN** | Client | Interim map over Annex 01 statuses |
| `DEC-TA2-CSM-MAP` | Map shipment statuses | 06 | Compatibility | map / extend | **OPEN** | Client | Compatibility mapping in code |
| `DEC-TA2-CSM-MULTI` | Multi-supplier containers | 06 | Data model | allow / deny | **OPEN** | Client | Keep single supplierId |
| `DEC-TA2-CSM-VOL` | Volume allocation | 06 | Landed cost | allow volume | **OPEN** | Client | Annex 01 methods only |
| `DEC-TA2-CSM-TRACE` | Container→sales trace | 06, 01, 13 | Exact container profit | lot / none | **OPEN** | Client | Profit unavailable unless honest link |
| `DEC-TA2-APW-OPS` | Approval operation catalog | 07 | Thresholds / roles | catalog finalize | **OPEN** | Client | Seed illustrative rules; FE-local |
| `DEC-TA2-IDA-CAT` | Extra attachment categories | 08 | Scope | confirm extras | **OPEN** | Client | Four mandated categories only |
| `DEC-TA2-IDA-LIMIT` | File types/sizes | 08 | Quotas | limits | **OPEN** | Client | Existing FE limits retained |
| `DEC-TA2-IDA-PERSIST` | Attachment persistence | 08 | Durability | browser vs object store | **OPEN** | Client | Browser-local + honesty; CR-DOC-01 |
| `DEC-TA2-SAN-THR` | Alert threshold defaults | 09 | Noise vs signal | days overdue / before due | **OPEN** | Client | Interim defaults documented in code |
| `DEC-TA2-XIE-FMT` | Export/import format | 10 | CSV vs xlsx | csv / xlsx / both | **OPEN** | Client | CSV path first |
| `DEC-TA2-XIE-DUP` | Duplicate handling | 10 | Import UAT | skip / update / reject | **OPEN** | Client | Explicit user choice required at commit |
| `DEC-TA2-XIE-ENT` | Extra import entities | 10 | Scope | catalog+ / more | **OPEN** | Client | Items (+ spare-parts) minimum |
| `DEC-TA2-SPH-MAN` | Manual supplier price rows | 11 | Data entry | allow / docs-only | **OPEN** | Client | Docs-derived first |
| `DEC-TA2-CVP-AUTH` | Who grants financial view | 12 | AuthZ | admin / approval | **OPEN** | Client | FE masking only; CR-AUTH-01 |
| `DEC-TA2-CVP-CASH` | Cash detail restricted? | 12 | Visibility | yes / no | **OPEN** | Client | Optional class in prefs |

---

## Implementation rule of thumb

- **Independent FE work:** proceed.  
- **Decision-bound exact acceptance:** remain `WAITING_FOR_DECISION` / honesty-labeled estimate.  
- **Backend-bound:** remain `BLOCKED` on architecture CR — never fake PASS.

## Out-of-annex note (2026-12-07)

Purchase-to-supplier inventory returns are **not** an Annex 02 decision and are **not** specified in Annex 01 §9.3.
See `docs/change-requests/CR-PURCHASE-RETURN-01.md` and `docs/PURCHASE_RETURN_INVENTORY_INTEGRATION_REPORT.md`.
Annex-mandated returns remain **sales returns**.

Catalog-seed → opening auto-migration remains **WAITING_FOR_DATA_CONFIRMATION** (preview + confirm only).  
All `DEC-TA2-*` rows above stay **OPEN**. Gap-closure suite evidence: `npm test` **533/533** + Chrome walk `ok=true` (`docs/_qa-artifacts/post-acceptance-gap-closure/`).

