# CR-PURCHASE-RETURN-01 — Purchase Return to Supplier (Inventory + AP)

> **Status:** SUPERSEDED BY [`CR-ANNEX-03`](./CR-ANNEX-03.md) Module 02 (Annex 03 `TA3-PRT-*`) — FE start authorized by project owner 2026-12-12  
> **Date:** 2026-12-07  
> **Blocks Annex 100%:** No — purchase-to-supplier returns are **not** specified in Technical Annex 01 §9.3 or Annex 02. Annex-mandated returns are **sales returns**.

---

## 1. Business justification

Operators may need to return goods to a supplier after goods receipt. That workflow is absent from the annex purchasing scope (supplier file lists PO / purchases / payments / balance — not returns). Implementing it without a signed CR would invent financial and stock policy.

## 2. Annex Requirement IDs affected

| ID / area | Current | Notes |
|-----------|---------|-------|
| Annex 01 §9.3 Sales returns | PASS (FE) | Unrelated; keep intact |
| Annex 01 Acceptance “تسجيل المرتجعات” | Sales returns | Context is sales cycle |
| Supplier history § إدارة الموردين | No return line | Adding returns needs CR |

## 3. Proposed FE scope (if approved)

1. Purchase return document linked to GR (and optionally PI).  
2. Eligible qty ≤ received − previously returned.  
3. `issueStock` with `referenceType: purchase-return` + stable `operationId`.  
4. Explicit AP / supplier-credit rule (DEC required — do not invent).  
5. UI under purchasing navigation + Import/Export honesty.

## 4. Decisions required before build

- AP credit vs cash refund vs PI credit note.  
- Whether returns require posted PI.  
- Multi-warehouse eligibility.  
- Partial returns and restock quarantine (N/A for vendor return).

## 5. Until approved

Keep status **OUT_OF_ANNEX**. Do not claim FE gap for Annex 01/02 closure.
