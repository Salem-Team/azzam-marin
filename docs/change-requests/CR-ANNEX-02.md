# CR-ANNEX-02 — Adopt Technical Annex 02 (Additional Scope)

> **Commercial / contractual status:** PENDING WRITTEN CLIENT APPROVAL  
> **Implementation authorization (project owner, in-chat 2026-12-07):** **GRANTED** — FE implementation of Annex 02 Modules 01–13 may proceed under current frontend-only architecture  
> **Date:** 2026-12-07  
> **Spec:** [`../TECHNICAL_ANNEX_02.md`](../TECHNICAL_ANNEX_02.md)  
> **Does not modify:** [`../TECHNICAL_ANNEX.md`](../TECHNICAL_ANNEX.md) (Annex 01)  
> **Decision register:** [`../ANNEX_02_DECISION_REGISTER.md`](../ANNEX_02_DECISION_REGISTER.md)

---

## 1. Business justification

The client requested additional capabilities beyond Annex 01 delivery (**13 capability areas**):

1. Profitability & Financial Intelligence (item / customer / supplier)  
2. Cash Flow Management  
3. Fiscal Year Management  
4. Fiscal Year Closing & Opening Balances  
5. Partners & Investors Capital Management  
6. Container & Shipment Management (extended)  
7. Approval Workflow Management  
8. Item Documents & Attachments Management  
9. Smart Alerts & Notifications  
10. Excel Import & Export (including ~5,000-item use case)  
11. Supplier Price History  
12. Cost Visibility & Financial Permissions  
13. Profitability Dashboard  

Technical Annex 02 formally defines these requirements, formulas, acceptance criteria, FE vs backend limits, and open decisions.

---

## 2. Authorization split (mandatory honesty)

| Layer | Meaning | Status |
|-------|---------|--------|
| **A. Project-owner implementation authorization** | Permission to write FE code / nav / tests for Annex 02 under FE-only rules | **Granted in conversation 2026-12-07** |
| **B. Commercial / contractual CR sign-off** | Fee, timeline, and client-binding scope adoption | **PENDING** — no client signature artifact in-repo |
| **C. `DEC-TA2-*` decisions** | Exact financial / ops policies | **OPEN** — see Decision Register; interim labeled behavior only |
| **D. Architecture CRs** | AUTH / SCALE / DOC / GL / MSG / HW / BK | **PENDING** |

Agents must **not** claim (B) or invent (C). FE delivery may be described as **implemented under owner authorization**, not as commercially signed.

---

## 3. Scope impact

| Area | Impact |
|------|--------|
| Annex 01 | Unchanged; retains original authority |
| Delivery schedule | Material extension — commercial agreement still required for binding delivery |
| Architecture | Many `TA2-*` items are FE-demonstrable; exact financial / approval / document durability needs CR-SCALE-01, CR-AUTH-01, and likely CR-DOC-01 / CR-INV-TRACE-01 / CR-GL-01 |
| Navigation / UX | Annex 02 leaves added under owner implementation authorization |

---

## 4. Approval checklist

- [x] Project owner authorized FE implementation start (in-chat)  
- [ ] Client accepts Annex 02 as next-phase functional/technical reference (commercial)  
- [ ] Commercial fee / timeline impact agreed  
- [ ] Priority decisions from Annex 02 §16 confirmed (at least `DEC-TA2-COST-01`, `DEC-TA2-PIC-OWN`, `DEC-TA2-FY-CLOSE`)  
- [ ] Architecture CRs sequenced for backend-dependent acceptance  
- [ ] Attachment persistence / optional categories (`DEC-TA2-IDA-PERSIST`, `DEC-TA2-IDA-CAT`) confirmed  
- [ ] Excel duplicate handling (`DEC-TA2-XIE-DUP`) and alert thresholds (`DEC-TA2-SAN-THR`) confirmed  
- [ ] Financial permission grant authority (`DEC-TA2-CVP-AUTH`) confirmed  

---

## 5. Explicit non-actions until commercial / architecture gates

- No claim that FE approval UI satisfies server AuthZ  
- No fabricated exact supplier/container profitability without chosen traceability method  
- No durable multi-user / object-storage claims without CR-SCALE-01 / CR-DOC-01  
- No rewrite of Annex 01 contractual text  

---

## 6. Related documents

- [`TECHNICAL_ANNEX_02.md`](../TECHNICAL_ANNEX_02.md)  
- [`ANNEX_02_DECISION_REGISTER.md`](../ANNEX_02_DECISION_REGISTER.md)  
- [`ANNEX_02_IMPLEMENTATION_EXECUTION_REPORT.md`](../ANNEX_02_IMPLEMENTATION_EXECUTION_REPORT.md)  
- [`REQUIREMENTS_TRACEABILITY.md`](../REQUIREMENTS_TRACEABILITY.md) §8  
- [`ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md`](../ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md)  
- Existing: CR-AUTH-01, CR-SCALE-01, CR-BK-01, CR-MSG-01, CR-HW-01  
