# Full System Defect Register — AZZAM MARINE ERP

**Date:** 2026-12-05 (updated residual closure same day)  
**Context:** Chrome `azzam-chrome-qa` · `http://localhost:3000` · v0.5.0  
**Prefix:** `QA-FULL-2026-` / `QA-RES-2026-` / prior `QA-INT-2026-`

---

## Summary

| Severity | Open | Fixed (full-system + residual) | Accepted / OOS |
| --- | ---: | ---: | ---: |
| P0 | 0 | 0 | 0 |
| P1 | 0 | 0 | 0 |
| P2 | 0 | 5 | 2 |
| P3 | 0 | 2 | 3 |

---

## Fixed — full-system audit

### DEF-FS-001 — Unstable `getServerSnapshot`
- **Status:** **FIXED** (bulk / price-history / document-numbering stores)

### DEF-FS-002 — Dashboard KPI hydration
- **Status:** **FIXED** (`DashboardKpiRow` mount gate)

### DEF-FS-003 — Product categories hydration
- **Status:** **FIXED** (mount gate in chart)

---

## Fixed — residual closure

### DEF-FS-004 — PI `outstandingAmount` vs derived AP FIFO
- **Severity:** P2 (UX)  
- **Root cause:** Linked outstanding ≠ FIFO aging (by design).  
- **Fix:** Breakdown helpers + PI detail labels (linked / FIFO absorbed / AP aging remaining) + supplier balance column/tooltips EN/AR. Values **not** force-merged.  
- **Regression:** `accounts-payable-breakdown.test.ts`  
- **Chrome:** PI-2026-0001 shows 165 / 65 / 100; Yanmar AP aging 100  
- **Status:** **CLOSED**

### DEF-FS-005 — Dashboard hardcoded `changePct`
- **Fix:** Removed fake 12/18/5/20; use `null` when no prior period.  
- **Status:** **CLOSED**

### DEF-FS-006 — Shipments KPI demo set
- **Fix:** `countInTransitImportShipments()` from import-shipments store; shipment card drops fabricated demo.  
- **Chrome:** KPI = 1 after SHP-0001  
- **Status:** **CLOSED**

### DEF-FS-007 — Settings forms locked to SSR defaults on reload
- **Severity:** P2  
- **Routes:** `/settings/company`, `/settings/document-numbering`  
- **Root cause:** `useState(() => store)` captured first-paint SSR snapshot; ignored later LS hydrate.  
- **Fix:** Draft-or-follow-store pattern (`draft ?? store`).  
- **Chrome:** Quotation nextSequence **88** / QT-0088 after reload  
- **Status:** **CLOSED**

---

## Fixed — annex integrity continuation (2026-12-06)

### DEF-FS-008 — Supplier payment deep-link miss
- **Fix:** Legacy route redirects to `?rp=`; list accepts `rp`/`highlight`; widens date period; Save busy guard.
- **Chrome:** `:3465` `/supplier-payments/rp-0001` → highlighted RCT-0001
- **Status:** **CLOSED**

### DEF-FS-009 — Legacy `/purchases/[id]` no-op highlight
- **Fix:** Redirect to `/purchase-invoices/{id}`
- **Status:** **CLOSED**

### DEF-FS-010 — GR / transfer deep-links ignored
- **Fix:** `?gr=` + `?xfer=` highlight (include outside period)
- **Status:** **CLOSED**

### DEF-FS-011 — Zero unit price on QT/PI
- **Fix:** Reject `unitPrice <= 0` (aligned with SI)
- **Status:** **CLOSED** (supersedes NT-14 for QT/PI; SI already gated)

### DEF-FS-012 — PO detail mock theater
- **Fix:** After hydrate, store miss → not-found only
- **Status:** **CLOSED**

### DEF-FS-013 — Import costs Export toast-only (no CSV)
- **Fix:** Real CSV download from filtered/list rows
- **Status:** **CLOSED**

### DEF-FS-014 — Quotation convert no navigation / no open-invoice link
- **Fix:** Navigate to SI highlight after convert; show Open invoice when linked
- **Status:** **CLOSED**

### DEF-FS-015 — Import-cost / transfer / PDF raw or hardcoded strings
- **Fix:** i18n error messages + charge bilingual labels + PDF toast key + transfer same/duplicate keys
- **Status:** **CLOSED**

## Open / residual (non-blocking)

None at P2+. Documented PARTIAL product gaps (not defects):

| ID | Topic | Notes |
| --- | --- | --- |
| NT-02 | Import shipment status transition UI | Create OK; detail lacks transition chrome |

---

## Not defects / out of scope

| ID | Topic | Resolution |
| --- | --- | --- |
| N-01…N-06 | Prior clarifications | Unchanged (see historical full-system register notes) |
| OOS | Server RBAC, CoA/GL, cash refund, hardware server | Annex / FE-only |

---

## Regression evidence (residual)

| Gate | Result |
| --- | --- |
| `npm test` | **447/447** |
| typecheck / lint / build | pass |
| Chrome AP UX + settings reload | pass |
| SoT treasury / stock | 800 / 80 |
