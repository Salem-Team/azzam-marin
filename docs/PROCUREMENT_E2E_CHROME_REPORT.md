# Procurement E2E — Chrome Report

**Date:** 2026-12-05 · **Context:** `azzam-chrome-qa` · **URL:** `http://localhost:3000`  
**Prefix:** `QA-INT-2026-` · **Snapshot:** [`_qa-artifacts/integrated-business-cycle/chrome-session-snapshot.json`](./_qa-artifacts/integrated-business-cycle/chrome-session-snapshot.json)

---

## Annex mapping (Arabic TECHNICAL_ANNEX)

| Topic | Annex | Observed FE behavior |
| --- | --- | --- |
| Purchase orders | §6 / المشتريات | Create draft → Submit → Confirm (`approved`) |
| Goods receipt + stock add | §5 / استلام البضائع | GR create posts `receiveStock` immediately |
| Purchase invoice / AP | §11 / أرصدة الموردين | PI draft ≠ AP; post sets outstanding |
| Supplier payment | §11 / الصندوق | Linked PAY reduces bank + PI outstanding |
| Partial receipt | PO remaining qty | Supported (`partially_received`) |

---

## Scenarios

| ID | Scenario | Result | Evidence |
| --- | --- | --- | --- |
| P-01 | PO create/confirm; no stock/AP | **PASS** | PO-0041-2026 draft→approved; item-003 qty **0**; no PI |
| P-02 | Full GR 20 | **PASS** | GR-0013-2026; stock **20**; PO `received` |
| P-02b | Partial GR 6 of 10 then 4 | **PASS** | PO-0042 / GR-0014 + GR-0015; Coolant **10** |
| P-03 | PI draft→post; no double stock | **PASS** | PI-2026-0002; AP **400**; stock stayed **20** |
| P-04 | Partial supplier payment 200 | **PASS** | PAY-0008 draft then post; BANK-QA-B 450→**250**; AP **200** |
| P-05 | Full settlement | **PASS** | PAY-0010 **200**; PI out **0**; BANK-QA-B **50**; supplier balance **USD 0** |
| P-06 | Unallocated FIFO pay | **PASS*** | Prior accounting audit PAY-0004; UI “No invoice link” + FIFO hint |

\*Carried from `ACCOUNTING_FINANCE_CHROME_E2E_REPORT.md` same context.

---

## Document chain

`SUP-2444 → PO-0041-2026 → GR-0013-2026 → PI-2026-0002 → PAY-0008`

Partial: `PO-0042-2026 → GR-0014 (6) → GR-0015 (4)`

---

## Notes

- Supplier wizard Contact step requires valid phone/email (native setters used after React fill race).
- PO detail header briefly showed raw `supplierId` while list filter showed name — **LOW cosmetic**; balances/statements used correct party.
- Amounts scaled for treasury (not annex hard targets).
