# CR-ANNEX-03 — Adopt Technical Annex 03 (Legacy Parity Gaps)

> **Commercial / contractual status:** PENDING WRITTEN CLIENT APPROVAL  
> **Implementation authorization (project owner, in-chat 2026-12-12):** **GRANTED for Module 01 (expenses) and Module 02 (purchase returns)**. The owner answered "Yes, start" to "start closing the gaps, beginning with expenses and purchase returns". Other modules are not yet authorized.  
> **Date:** 2026-12-12  
> **Spec:** [`../TECHNICAL_ANNEX_03.md`](../TECHNICAL_ANNEX_03.md)  
> **Does not modify:** Annex 01 or Annex 02

---

## 1. Business justification

The client runs Quick Systems today. A walkthrough of that program (2026-12-12) found 10 capability areas the ERP lacks and 11 behaviours that differ. Replacing the legacy program without them would remove daily functions the client uses (expenses, purchase returns, cheques, discounts, cash in/out, net profit).

## 2. Relationship to other CRs

| CR | Relationship |
|----|--------------|
| CR-PURCHASE-RETURN-01 | Formalized by Annex 03 Module 02. Its open decisions move to `DEC-TA3-PRT-*` with stated defaults |
| CR-HW-01 | Module 09 device integration stays there |
| CR-FX-MULTI-01 | Module 06 conversion and difference D-03 depend on it |

## 3. Requirement IDs

`TA3-EXP-*`, `TA3-PRT-*`, `TA3-SDS-*`, `TA3-GTM-*`, `TA3-CHQ-*`, `TA3-TFX-*`, `TA3-SLP-*`, `TA3-NWS-*`, `TA3-POS-*`, `TA3-DJR-*`.

## 4. Checklist

- [x] Annex 03 drafted from observed legacy behaviour
- [x] Project owner authorized FE start for Modules 01–02 (in-chat)
- [ ] Client written approval (scope / schedule / fee)
- [ ] Answers to `DEC-TA3-*` (defaults applied until then and labelled in UI/docs)
