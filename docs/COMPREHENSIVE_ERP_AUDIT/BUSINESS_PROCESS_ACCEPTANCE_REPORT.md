# Business Process Acceptance Report

> Master Completion Program, pass 1 (2026-12-11).

**Acceptance status: NOT ACCEPTED.** No end-to-end journey (B1–B7) has been fully re-verified with independently calculated expected values since the audit. Journey status is carried from `BUSINESS_PROCESS_AUDIT.md`, with the changes from this pass noted.

| Journey | Status | Blocking defects | Change in this pass |
|---|---|---|---|
| B1 Procurement (supplier → PO → shipment → GR → PI → balance → payment → reports) | PARTIALLY_IMPLEMENTED | AM-14/33 landed cost currency and basis, AM-15/35 supplier payments, AM-42 PO/PI controls, AM-04 mixed currency | None. Another developer has uncommitted purchase-invoice work in the main checkout. It was not touched |
| B2 Inventory (item → warehouse → receive → transfer → issue → count → adjust → reports) | PARTIALLY_IMPLEMENTED | AM-08 ledger divergence, AM-32 stocktaking posting, AM-12/13 item identity | Unreadable ledger is preserved (AM-09) |
| B3 Sales (customer → quotation → invoice → stock → receipt → statement → reports) | PARTIALLY_IMPLEMENTED | AM-16 aging, AM-39 quotation lines, AM-04 | Cancel of a posted invoice with applied receipts is refused (browser-verified in demo) |
| B4 Returns (invoice → eligible qty → partial/full return → restock → credit → statement) | PARTIALLY_IMPLEMENTED | CD-05 cash refund policy, CD-06 damaged stock | Cancel after a posted return no longer restocks twice (unit-verified) |
| B5 Treasury (opening → receipt/payment → movement → statement → reconciliation) | PARTIALLY_IMPLEMENTED | AM-34 account selection, AM-41 retention/dating | None |
| B6 Reporting | PARTIALLY_IMPLEMENTED | AM-04/05/17/18/62 | None |
| B7 Approvals (A2) | NOT_IMPLEMENTED (gates nothing) | AM-22; operation catalog DEC-TA2-APW-OPS; server enforcement CR-AUTH-01 | None |

## Reusable E2E scenario template

Each journey will be recorded with: preconditions · test data · UI steps · expected calculations · expected storage changes · expected stock changes · expected financial changes · expected reports · actual results · evidence. The first journey written in this form is planned for the next pass (B3 sales, then B4 returns), because both now have their reversal defects closed.
