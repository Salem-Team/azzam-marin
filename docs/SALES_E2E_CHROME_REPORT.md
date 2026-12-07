# Sales E2E — Chrome Report

**Date:** 2026-12-05 · **Context:** `azzam-chrome-qa` · **URL:** `http://localhost:3000`  
**Customer:** `QA-INT-2026-CUS-001` (`cus-0004`)  
**Snapshot:** [`_qa-artifacts/integrated-business-cycle/chrome-session-snapshot.json`](./_qa-artifacts/integrated-business-cycle/chrome-session-snapshot.json)

---

## Annex mapping

| Topic | Annex | Observed FE behavior |
| --- | --- | --- |
| Sales invoice | §9 | Draft → Post issues stock + AR |
| Stock issue | §5 صرف المخزون | Same event as SI post (`issueStock`, idempotent) |
| Customer receipt | §11 | Draft ≠ treasury/AR; post applies |
| Sales return | §9.3 | Restock + credit surplus; cash refund **OUT_OF_SCOPE** |
| Insufficient stock | — | Post blocked; draft retained |

---

## Scenarios

| ID | Scenario | Result | Evidence |
| --- | --- | --- | --- |
| S-01 | SI draft→post + stock issue | **PASS** | SI-2026-0002 5×50=**250**; stock 20→**15**; movement `sales-invoice` |
| S-02 | Partial receipt | **PARTIAL** | Full settle used (250); partial pattern verified prior RCT-0005/0006 |
| S-03 | Full customer settlement | **PASS** | RCT-0009 **250** → cash 290→**540**; AR **0** |
| S-04 | Overpayment / surplus | **PASS** | After return: surplus **USD 100** on customer balances |
| S-05 | Partial sales return | **PASS** | SR-2026-0002 qty **2**; stock 15→**17**; credit **100** |
| X-06 | Insufficient stock | **PASS** | SI-2026-0003 qty 100; toast *Insufficient stock to post*; stock unchanged |

---

## Document chain

`QA-INT-2026-CUS-001 → SI-2026-0002 → stock issue → RCT-0009 → statement/balances`  
`SI-2026-0002 → SR-2026-0002 → receipt movement → credit surplus 100`

---

## Notes

- Return form: Qty must use **Return qty** field (Reason textbox is separate) — automation filled Reason first once; corrected via snapshot `fill`.
- No separate delivery document — issue is on invoice post (approved lifecycle).
