# Business Requirements Map — AZZAM MARINE ERP

Started 2026-12-13. This map indexes every annex requirement by business process. It does **not** change any annex, and it does not upgrade any status. Statuses are quoted from `docs/REQUIREMENTS_TRACEABILITY.md` (RTM) and `docs/TECHNICAL_ANNEX_COMPLIANCE_MATRIX.md` (CM). Results from this audit are recorded separately, in `MASTER_DEFECT_REGISTER.md` and `TEST_EXECUTION_REPORT.md`.

## Per-annex detail

| Annex | Detail file | IDs | Adoption |
|---|---|---|---|
| 01 (contract) | [requirements/ANNEX_01_REQUIREMENTS.md](requirements/ANNEX_01_REQUIREMENTS.md) | 378 `TA-*` rows (247 functional) | Contract |
| 02 | [requirements/ANNEX_02_REQUIREMENTS.md](requirements/ANNEX_02_REQUIREMENTS.md) | 309 `TA2-*` | **Pending** (`CR-ANNEX-02`). The project owner authorized frontend work on 2026-12-07; RTM notes "implementation ≠ commercial approval" |
| 03 | [requirements/ANNEX_03_REQUIREMENTS.md](requirements/ANNEX_03_REQUIREMENTS.md) | 45 `TA3-*`, plus 11 recorded behaviour differences and 8 open decisions | **Pending** (`CR-ANNEX-03`). Frontend work authorized on 2026-12-12 for Modules 01 (expenses) and 02 (purchase returns) only; Modules 03–10 are pending |

Each detail file gives, per ID: the annex text, the route, upstream and downstream modules, status (RTM and CM), and `BACKEND_DEPENDENCY` / `AMBIGUOUS:` tags.

## Status at a glance (quoted, not re-scored)

- **Annex 01, RTM:** 40 VERIFIED, 89 IMPLEMENTED, 40 IMPLEMENTED_UNVERIFIED, 122 PARTIAL, 77 NOT_IMPLEMENTED, 9 NOT_INSPECTED, 1 BLOCKED.
- **Annex 02, RTM §8.2:** 51 implemented (FE), 133 partial, 120 not implemented, 5 blocked. 100 of the 309 IDs depend on at least one open `DEC-TA2-*` decision. No TA2 ID is marked VERIFIED.
- **Annex 03:**
  - EXP-01…09 are IMPLEMENTED (FE).
  - PRT-01…07 are PARTIALLY_IMPLEMENTED (FE); their defaults are built in but not approved.
  - The remaining 29 TA3 IDs (SDS, GTM, CHQ, TFX, SLP, NWS, POS, DJR) have no implementation.

## Business processes and the requirements behind them

| # | Process | Annex 01 | Annex 02 | Annex 03 | Highest risk |
|---|---|---|---|---|---|
| P1 | Item master and pricing | §3, §4, §27–§31 | XIE, SPH, IDA | — | The meaning of "سعر التكلفة" is undefined (TA-03-01-12). FX repricing rewrites prices in bulk (TA-27-10, TA-29-02) |
| P2 | Purchasing → goods receipt → payables | §6.1, §5 (GR), §7, §10.4 | APW (approval), PFI-SUP | PRT (purchase returns) | Goods receipt quantity cap (TA-05-04). The PI exchange rate is frozen (TA-06-01-04). FIFO allocation for payables (TA-10-04-02) |
| P3 | Import shipment → landed cost | §6.2–§6.3, §33 | CSM (containers), COST-01 | — | Approving landed cost writes the final item cost (TA-06-03-02, TA-33-08) |
| P4 | Sales → receipts → receivables | §8, §9.1–§9.2, §10.3 | PFI | SDS (settlement discount), SLP (salespeople) | Posting moves stock and money together (TA-09-02-04). Overpayment (TA-02-04-01) |
| P5 | Returns | §9.3 | PFI-RET | PRT | Restocking by condition and the credit effect (TA-09-03-02…05) |
| P6 | Warehouse operations | §5 | — | — | Stock never goes negative. Transfers keep the company total unchanged. Stocktaking differences post to the ledger (TA-05-05…08) |
| P7 | Treasury and expenses | §10, §2.4 | CFM (cash flow) | EXP, GTM, CHQ, TFX | Void rollback; cashbox and bank balances |
| P8 | Reports and dashboards | §11, §12 | PFI, CFM, SAN | NWS, DJR | Inventory value uses catalog cost (TA-05-13), but profit uses landed cost (D5) |
| P9 | Fiscal year and closing | — | FY, FYC | — | The closing policy is undecided (DEC-TA2-FY-CLOSE) |
| P10 | Partners' capital | — | PIC, PFD | — | Ownership method and withdrawal classification are undecided |
| P11 | Approvals and audit | §34 | APW, CVP | — | Self-approval. Frontend permission checks are not security (CR-AUTH-01) |
| P12 | Platform | §2, §13–§17 | — | POS | Sign-in, multi-user use, backup and hardware all depend on a backend |

## Cross-annex conflicts (recorded; not resolved here)

1. **Supplier purchase returns.**
   - Annex 03 Module 02 (TA3-PRT) formalizes `CR-PURCHASE-RETURN-01`, and the CR file says it is superseded by CR-ANNEX-03.
   - The older remediation register, the integration report and about 10 QA docs still call it out of scope. Those docs expect `/purchase-returns` to return 404, but the route now exists.
   - The CR capped returns by goods received; Annex 03 caps them by quantity invoiced.
   - CR-ANNEX-03 is not commercially approved, although frontend work on Module 02 is authorized.
   - → `CLIENT_DECISIONS_REQUIRED.md` CDR-01. Until then: no new purchase-return work in this audit, and the defaults already built are kept as they are.
2. **Ownership-method default.** The decision register says "manual schedule"; RTM says `capital_pro_rata`, which is what the code uses. → CDR-02.
3. **The status sources disagree.** RTM and CM differ for §27–§31, §6.2 and §9.3. RTM also contradicts itself: TA-35-01…12 are NOT_IMPLEMENTED while the rows they check are IMPLEMENTED. This audit does not trust either source; a row counts as passing only with test evidence from this audit.
4. **CR-PI-03 vs §6.1.** CR-PI-03 hides the purchase order as a user-facing document, but §6.1 requires one. Owner sign-off is pending.
5. **No sign-in.** `src/app/api/auth/login` returns HTTP 501. Every actor stamp is the demo user until CR-AUTH-01.

## Backend dependencies (documented, not faked)

Sign-in and permission enforcement; multi-user use and 20 concurrent users; 100k items with search under 2 seconds; daily automatic backup; hardware drivers (CR-HW-01); WhatsApp and email sending; server audit trail and IP address; GL posting (DEC-TA2-GL-01); attachment object storage (DEC-TA2-IDA-PERSIST). None of these is counted as passing in this audit.
