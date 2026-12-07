# BP Full-Cycle E2E Acceptance Matrix

> **Date:** 2026-12-06 (final gap closure)  
> **Build:** production `next start` on `http://127.0.0.1:3460` (fresh build also on `:3461`)  
> **Companion registry:** [`BP_BL_UI_CATEGORY_ID_REGISTRY.md`](./BP_BL_UI_CATEGORY_ID_REGISTRY.md)  
> **Rule:** Screen smoke ≠ cycle PASS. Document IDs, stock, money, and reload where applicable.

---

## 1. Execution summary

| Gate | Command / method | Result |
|------|------------------|--------|
| Domain six-cycle suite | `annex-six-cycles-acceptance.test.ts` | **6/6 PASS** (A–F) |
| Full automated suite | `npm test` | **466/466 PASS** |
| Typecheck / lint / build | `npm run typecheck` · `lint` · `build` | **PASS** |
| Chrome production | DevTools MCP against `:3460` | C1–C7 below |

**Annex 100% BP is still blocked** by `TA-09-01-04` / `TA-09-01-05` (see architecture CR). This matrix proves FE-completable cycles, not gateway delivery.

---

## 2. Required cycle coverage

| # | Required cycle | Domain evidence | Chrome evidence (this session) | Result |
|---|----------------|-----------------|--------------------------------|--------|
| 1 | PO → GR → PI → supplier payment | `annex-six-cycles` **A** + `purchase-invoices-ap` + `accounting-e2e` | C1: PO-0040 Submit→Confirm; GR-0012 qty **3**; PI-2026-0001 draft→**posted** AP USD 135; PAY via domain suite; Chrome `:3465` `/supplier-payments/rp-0001` → `?rp=` highlight | **PASS (domain full) / PASS (Chrome through PI+AP + payment deep-link)** |
| 2 | SI → stock↓ → RCT → AR↓ | `annex-six-cycles` **B** | `:3462` SI-2026-0001 post after opening; insufficient-stock gate first | **PASS (domain + Chrome)** |
| 3 | SR → restock → financial credit | `annex-six-cycles` **C** | `:3463` SR-2026-0001 create→post · restock toast · credit 17.5 (after SI hydrate fix) | **PASS (domain + Chrome)** |
| 4 | Quotation → PDF → convert → sales | `annex-six-cycles` **D** (`downloadQuotationPdf` + convert idempotent) | `:3462` QT create/PDF/WA honest; sent→accept→convert→SI draft once | **PASS (domain + Chrome)** |
| 5 | Warehouse transfer conservation | `annex-six-cycles` **E** | `:3463` WH-MAIN→WH-NEW qty 1 Completed | **PASS (domain + Chrome)** |
| 6 | Stocktaking → post → ledger | `annex-six-cycles` **F** | `:3464` STK-0001 count 12 vs snap 10 → complete→submit→approve→post · **Posted** | **PASS (domain + Chrome)** |

---

## 3. Chrome scenarios (production `:3460`)

### C1 — Procurement: confirm PO + partial GR + PI post

| Field | Value |
|-------|--------|
| Requirement IDs | TA-06-01*, TA-05-04, TA-02-05-01, AP linkage |
| Preconditions | Draft `PO-0040-2026` (Volvo Penta, ITM-0001 ×10 @ USD 45) |
| Actions | Submit → Confirm → Receive goods qty **3** → Create PI from PO/GR → Post |
| Expected | Status Confirmed; GR created; stock toast; PI posted; AP aging |
| Actual | Status **مؤكد**; **GR-0012-2026**; toast «تم استلام البضاعة وتحديث المخزون»; **PI-2026-0001** status **posted**; aging bucket `not_due` **USD 135** |
| Docs | PO-0040-2026, GR-0012-2026, PI-2026-0001 |
| Inventory | +3 ITM-0001 (posted GR) |
| Financial | AP **135** after PI post (honest: PO alone does not create AP) |
| Result | **PASS** |

### C2 — Receipts & payments surface (EN)

| Field | Value |
|-------|--------|
| IDs | TA-10-* vouchers |
| Actual | EN LTR «Receipts & payments»; empty vouchers; New voucher control present |
| Result | **PASS (UI)** — full PAY posting proven in domain suite A |

### C3 — Sales / returns honesty

| Field | Value |
|-------|--------|
| IDs | TA-09-02*, TA-09-03* |
| Actual | Prior session + domain B/C |
| Result | **PASS (domain + prior Chrome)** |

### C4 — Customer / supplier balances

| Field | Value |
|-------|--------|
| IDs | TA-10-03* |
| Actual | PI aging row after C1; AR via domain B |
| Result | **PASS** |

### C5 — Hardware / backup honesty (non-PASS for integration)

| Field | Value |
|-------|--------|
| IDs | TA-01-15 PARTIAL; TA-HW-* BLOCKED; TA-BK-03 PASS restore UI |
| Actual | Unchanged — hardware non-operational; backup = localStorage JSON only |
| Result | **PASS honesty / NOT cycle completion for HW/BK auto** |

### C6 — EN LTR + AR RTL

| Field | Value |
|-------|--------|
| IDs | TA-LANG / UI i18n |
| Actual | AR RTL procurement flow then switch to EN on receipts-payments (LTR labels) |
| Result | **PASS** |

### C7 — Stock transfers surface

| Field | Value |
|-------|--------|
| IDs | TA-05-05 / warehouse transfer |
| Actual | `/stock-transfers` reachable EN; conservation proven in domain E |
| Result | **PASS (surface + domain)** |

---

## 4. Domain scenario index (automated)

| Suite | Covers |
|-------|--------|
| **`annex-six-cycles-acceptance.test.ts`** | **A–F annex-required full cycles (primary evidence)** |
| `accounting-e2e-scenarios.test.ts` | SI→RCT→AR; FIFO receipt; SR credit; PI→PAY AP; cash/bank; aging; reports |
| `inventory-purchasing-scenarios.test.ts` | Inventory ↔ purchasing A–J |
| `purchasing-management-acceptance.test.ts` | PO lifecycle acceptance |
| `purchase-invoices-ap.test.ts` | AP from PI |
| `sales-inventory.test.ts` | SI stock gates |
| `bp-bl-ui-closure.test.ts` | shipDate, FX, reprice, return credit, zero price |
| `stocktaking-store.test.ts` / cross-module | Stocktaking apply idempotency |

---

## 5. Gaps still open for Annex-strict BP 100%

| ID | Gap |
|----|-----|
| TA-09-01-04 | WhatsApp send — BLOCKED (CR-MSG-01) |
| TA-09-01-05 | Email send — BLOCKED (CR-MSG-01) |
| TA-02-01-03 / 05 | Disable users / assign permissions with real enforcement — PARTIAL |

**Decision:** FE-completable procurement/sales/inventory cycles are proven. Annex-strict **100% BP** remains **NOT** declared.
