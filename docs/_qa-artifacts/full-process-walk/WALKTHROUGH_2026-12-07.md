# Full process walk — live revalidation

**Date:** 2026-12-07  
**Server:** `http://127.0.0.1:3473` (v0.7.1)  
**Actor:** أحمد عزام · مدير النظام  
**Annex:** TECHNICAL_ANNEX.md + TECHNICAL_ANNEX_02.md (FE-deliverable lens)

## Automated

| Suite | Result |
|-------|--------|
| `full-process-journey-e2e.test.ts` | PASS (masters → A–F → FY/Partners/SPH/Profit/Cash/Alerts) |
| `annex-six-cycles-acceptance.test.ts` | **6/6 PASS** |

## Chrome continuous session (this walk)

| Step | Evidence | Result |
|------|----------|--------|
| Enter | `/login` → not found (honest); `/dashboard` shell + KPIs + DateRange | PASS |
| PO draft | Volvo Penta · Main WH · ITM-IMP-IP ×10 @ USD 45 · **PO-0040-2026** Draft · toast «تم الحفظ.» | PASS |
| Submit → Confirm | Pending → **مؤكد** · Receive CTA | PASS |
| GR | **GR-0012-2026** qty 10 · toast «تم استلام البضاعة وتحديث المخزون.» | PASS |
| PI post | **PI-2026-0001** posted · AP aging `not_due` **USD ٤٥٠** | PASS |
| PO after GR+PI | Status **مكتمل** · receipt **100% (10/10)** · supplier balance **USD ٤٥٠** · linked GR 1 / PI 1 | PASS |
| SPH (A02) | ITM-IMP-IP · Volvo · USD ٤٥ from **أمر شراء** + **فاتورة مورد** | PASS |
| Item stock | `/items/ITM-IMP-IP` · available **10** · catalog **0** (ledger after GR) | PASS |
| Route smoke | 27 critical leaves return AZZAM shell, no Application error | **27/27** |

## Domain (not re-clicked end-to-end in this tab; covered by journey test)

Sales SI→AR→receipt, sales return restock, quotation→SI, transfer conservation, stocktaking apply, cash-flow identity, profit estimate (`netProfitAvailable: false`), fiscal year + partners capital, smart low-stock alerts.

## Honesty / exclusions

- Frontend-only browser stores — not server AuthZ / GL / messaging / hardware
- Contractual overall ≠ 100% (CR + DEC + OUT_OF_ANNEX purchase-to-supplier return)
- Annex 01 FE closable 307/307 · Annex 02 FE 293/293 interim (DEC OPEN)

## Screenshots

- `01-dashboard.png`
- `02-gr-stock-updated.png`
- `03-pi-posted-ap.png`
- `04-sph-from-po-pi.png`
