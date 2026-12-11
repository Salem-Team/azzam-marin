# Business Logic Acceptance Report

> Master Completion Program, pass 2 (2026-12-11). Frontend-only. AM-06 is implemented in the isolated worktree based on live PR #1 head `0cce285`; changes remain uncommitted. Nothing here is server-side or a General Ledger.

**Acceptance status: NOT ACCEPTED.** P0 business-logic defects remain open (see "Open").

## Scope of this pass

Phase 1 of the roadmap: critical financial and inventory correctness that can be fixed without a client decision, plus the review findings on PR #1. Each defect was reproduced in a test against the old code before it was fixed (mutation check: the new tests fail on the old code and pass on the fix).

## Fixed in this pass

| ID | Area | Defect (reproduced) | Root cause | Fix | Evidence |
|---|---|---|---|---|---|
| AM-02 | Sales / Inventory | Sell 5, return 2, cancel: stock went up by 5 again (102 when only 100 were ever received) | `cancelSalesInvoice` restocked every invoiced line, ignoring posted returns | Cancel is refused while the invoice has posted returns (`cancel-has-returns`); nothing changes | `sales-inventory.test.ts` "AM-02…": stock stays 97, no new movement, invoice stays posted |
| AM-03 | Sales / Treasury / AR | Cancel of a credit invoice left its posted receipts: cash stayed in the cashbox while every AR view dropped them | Cancel voided only the cash-settlement receipt | Cancel is refused while any other posted receipt is applied to the invoice (`cancel-has-receipts`); after the receipt is voided, cancel works and restocks once | `sales-inventory.test.ts` "AM-03…" |
| AM-06 | Pricing | An EGP margin rule used USD cost as if it were EGP when `costEgp` was null | `item.costEgp ?? item.costUsd` mixed currency units | EGP rules prefer stored EGP cost; otherwise USD cost is converted using the latest effective USD→EGP rate. If no usable rate exists, preview and apply throw `missing-cost-fx` before changing prices. The UI shows a bilingual error. | `pricing-store.test.ts`: 18,500 USD × 48.5 × 1.45 = EGP 1,301,012.50; no-rate preview/apply refuse and preserve list price |
| — | UI | The refusals needed clear messages | — | Bilingual messages `si.err.cancel-has-returns` / `si.err.cancel-has-receipts` via the existing invoice-error mapper | `src/i18n/sales.ts` |

**Policy note.** Forbid vs. convert to customer credit is open client decision **CD-01**. Forbid is the safe default named in the roadmap: it cannot double-count stock or AR, and it is reversible once CD-01 is answered. No new business rule was invented.

## Open (not fixed in this pass)

| ID | Severity | Summary | Why open |
|---|---|---|---|
| AM-04 | P0 | USD and EGP amounts are added without conversion in profit, customer and supplier totals, partners | Needs RT-04 (one FX helper used by about 10 reports). Planned next |
| AM-05 | P0 | Inventory value drops USD-only items | Depends on RT-04 |
| AM-06 | P0 | EGP margin pricing used USD cost as EGP | Fixed locally; still requires production-browser verification and full traceability re-audit before acceptance |
| AM-07 | P0 | FY close snapshot taken at click time | RT-10; hard-close policy is DEC-TA2-FY-CLOSE |
| AM-08 | P0 | Stock balances and movements diverge; adjustments unsigned | RT-08 (ledger redesign, high risk) |
| AM-14/33 | P1 | Landed cost currency; cost basis | RT-12; cost basis DEC-TA2-COST-01 / CD-02 |
| AM-15/35 | P1 | Supplier payments uncapped; rollback leaves applied flag | RT-13; CD-03 |
| AM-16 | P1 | AR aging differs from balance; no due dates | RT-14; CD-04 |
| AM-17/28 | P1 | Three profit formulas; unknown cost shows 100% margin | RT-15 |
| AM-21/22/23 | P1 | Audit log gaps; approvals and cost visibility not enforced (FE) | RT-18/20/21 |

## Client decisions required

CD-01 (cancel with returns or receipts), CD-02 (cost basis), CD-03 (supplier advances), CD-04 (credit terms), CD-05 (cash refunds on returns), CD-09 (VAT), plus the 28 open `DEC-TA2-*` decisions. Details are in `REMEDIATION_ROADMAP.md`.

**AM-06 limitation:** this change uses the existing latest-effective-rate lookup for the current date and records the rate/date in the preview reason. It does not persist historical FX stamps or resolve the inventory cost basis. RT-17 and `DEC-TA2-COST-01` remain open; no client decision was closed. Chrome opened `/automatic-repricing`, but there is no UI path to create an EGP margin rule linked to a USD-cost engine; the AM-06 operation is NOT RUN in-browser.
