# AZZAM MARINE ERP — UX Excellence Phase 2 Report

**Date:** 2026-12-08  
**App baseline:** `0.7.4` (footer verified on `http://127.0.0.1:3475`)  
**Architecture:** Frontend-only · browser-local stores  
**Mission:** Persistent transaction feedback · Sales post next-actions · Purchase Invoice wizard · Multi-tab local safety  

**Evidence root:** `docs/_qa-artifacts/ux-excellence-phase-2/`  
**Machine summary:** `docs/_qa-artifacts/ux-excellence-phase-2/test-summary.json`  
**Chrome log:** `docs/_qa-artifacts/ux-excellence-phase-2/chrome-evidence.json`  

Technical annex files (`TECHNICAL_ANNEX.md`, `TECHNICAL_ANNEX_02.md`) were **not** modified. No DEC/CR rules were invented as approved.

---

## 1. Executive Summary

Phase 2 delivered a **shared sticky transaction-feedback pattern**, wired **Sales Invoice post next-actions** (including receipt deep-link), upgraded the **Purchase Invoice create flow to a 4-step wizard**, and added **browser-profile cross-tab sync** (`BroadcastChannel` + `storage` + store reloaders) with **stale-form guards** on SI/PI create dialogs.

Chrome UI verification (Playwright against the production build on `:3475`, plus DevTools MCP on the live shell) confirmed:

| Check | Result |
|-------|--------|
| Sticky GR success still visible after 4.5s | **PASS** |
| Sticky PI create feedback after 4.5s | **PASS** |
| Sticky SI post + “Record customer receipt” action | **PASS** |
| Receipt dialog opens from SI next-action | **PASS** |
| Cross-tab `entity-write` BroadcastChannel delivery | **PASS** |
| Full unit suite | **550/550 PASS** |
| typecheck / lint / build | **PASS** (1 pre-existing PI hook warning) |

**Verdict (split):**

| Dimension | Assessment |
|-----------|------------|
| UX implementation readiness | **READY** for everyday employee guidance on GR / SI / PI |
| Frontend functional readiness | **READY** within existing stores & idempotency |
| Multi-tab safety (browser-local) | **IMPROVED** — awareness + reload + stale save block; **not ACID** |
| Contractual acceptance | **NOT CLAIMED** — annex DEC/CR items unchanged |
| Production readiness | **NOT FULL PRODUCTION** — no backend, no multi-user server guarantees |

---

## 2. Starting Application Baseline

| Item | Value |
|------|--------|
| Version | `0.7.4` (continued from Phase 1 integration UX baseline `0.7.3` / walk `walk-1796737320692`) |
| Prior Chrome walk | 58/58 successful steps (procurement → sales → returns) |
| Prior domain regressions | 20/20 |
| Persistence | `localStorage` entity stores + operationId / submit locks |
| Known good domain | PO → GR → `receiveStock` once; PI does **not** re-post inventory |

Starting discovery confirmed: short-lived toasts (~3.2s) were still the primary success channel for many posts; SI lacked a sticky next-actions panel comparable to GR; PI create was flat; cross-tab overwrites were possible without warning.

---

## 3. Existing Architecture Findings

### Notifications

- Shared toast (`ToastProvider`) auto-dismisses; optional `persistent` / `durationMs` existed but critical ERP posts still relied on ephemeral success.
- No single sticky “transaction result” host before Phase 2.

### Sales Invoice

- `postSalesInvoice` already issued stock via inventory ledger with idempotency.
- Post success was toast-only; employees had to navigate manually to receipts / movements.

### Purchase Invoice

- Matching / remaining-invoiceable qty logic already existed (`buildPurchaseMatchLines`).
- Create UX was a single dialog without step guidance; `?po=` deep-link existed from Phase 1.

### Persistence / multi-tab

- Stores write JSON to `localStorage`.
- `storage` events fire **only across tabs**, not same-tab.
- No prior BroadcastChannel bus; last-write-wins was possible if two tabs saved stale snapshots.
- Stock posting already used `operationId` / client request idempotency (must not be replaced with fake ACID).

---

## 4. Notification Improvements

### Implementation

| Piece | Path |
|-------|------|
| Store | `src/lib/transaction-feedback-store.ts` |
| UI host / banner / history | `src/components/ui/transaction-feedback.tsx` |
| Tests | `src/lib/transaction-feedback-store.test.ts` |

**Behaviors:**

- Sticky success / error remains until dismiss, next-action navigation, or replacement by a newer transaction result.
- Content: bilingual title, reference, detail lines, 12-hour timestamp via shared formatters, actionable links.
- History: recent results persisted locally (non-sensitive summaries).
- Wired publishers: Goods Receipts, Purchase Invoices, Sales Invoices, Receipts & Payments (and related inventory-facing flows as applicable).

### Chrome evidence

- GR sticky text after 4.5s: *“Received 2 of 6… 4 remaining”* — `gr-sticky-final.png`, `chrome-evidence.json` → `finalPass.steps[gr.sticky.final]`.
- PI sticky after create — `pi-sticky-final.png`.
- SI sticky with receipt CTA — `si-post-sticky.png`.

---

## 5. Sales Invoice UX Improvements

After successful post, sticky panel shows invoice number, customer, total, outstanding, inventory-once note, and actions:

1. View invoice  
2. **Record customer receipt** (primary) → `receiptsPaymentsHref({ create: "receipt", salesInvoiceId })`  
3. Customer statement  
4. Stock movements  

Chrome: posting created `SI-2026-0001`, sticky remained, receipt dialog opened (`si-receipt-prefill.png`). Inventory continues to issue **once** via existing post path (no double-issue on refresh).

Partial payments: outstanding is shown from `salesInvoiceReceiptOutstanding`; receipt is **not** auto-created — employee must submit. No new annex payment rules invented.

---

## 6. Purchase Invoice Wizard Improvements

`purchase-invoices-directory.tsx` now uses `WizardStepper` with four steps:

1. **Source** — supplier + PO  
2. **Details** — supplier invoice #, dates, currency  
3. **Lines** — invoiceable remaining quantities from match logic  
4. **Review** — summary + create draft  

- Prefill from `?po=` (Phase 1) still opens at step 2 with supplier/currency seeded.  
- Step validation blocks empty supplier/PO, missing dates, and empty invoiceable lines.  
- Submit lock + stale-form check before create.  
- Creating/posting PI still **does not** call `receiveStock` (inventory remains GR-owned).

Chrome: wizard step chrome visible; create produced sticky success (`pi-wizard-steps.png`, `pi-sticky-final.png`).

---

## 7. Multi-Tab Integrity Improvements

| Piece | Path |
|-------|------|
| Bus | `src/lib/cross-tab-sync.ts` — channel `azzam-marine:entity-sync:v1`, type `entity-write` |
| Bridge UI | `src/providers/cross-tab-store-bridge.tsx` — reload matching stores + sync notice |
| Form guard | `src/hooks/use-stale-form-guard.ts` — wired into SI + PI create dialogs |
| Announce sites | inventory, GR, PO, PI, SI, receipts-payments stores after successful persist |

**Protected / synchronized (same browser profile):**

- Other-tab writes announced; listeners reload in-memory snapshots for mapped keys.  
- Dirty SI/PI forms warn and block save when underlying storage snapshot changed.  
- Critical posts retain existing submit locks + operationId idempotency.

**Not provided (honest limits):**

- Multi-user / multi-device consistency  
- Server transactions / ACID  
- Guaranteed serialization of conflicting writes across processes  
- Headless dual-page probe received BroadcastChannel messages reliably; the bottom **sync banner** was **not** consistently observed in that probe (`multiTabBanner: false`) — reload path remains wired; treat banner as UX nicety, not a safety proof.

---

## 8. Integration and Data Integrity Findings

- GR → stock once via `receiveStock` + operationId — unchanged and re-exercised.  
- PI create/post — financial document only; no inventory bump in Chrome PI path.  
- SI post → inventory issue once; sticky next-actions do not re-post.  
- Stocktaking JSX parse break (unrelated orphaned ternary) was repaired so `npm run build` could pass; behavior preserved with pagination fragment.

---

## 9. Chrome Test Evidence

**Environment:** production build · `npx next start --hostname 127.0.0.1 --port 3475` · version footer **0.7.4**  
**DevTools MCP:** navigated `/goods-receipts`; shell + version confirmed (`devtools-gr-list.png`). Isolated DevTools profile storage was empty (no GR rows) — sticky transaction proofs were captured via Playwright against the same build/port without wiping user-intended production data on other profiles.

### Test 1 — Persistent notifications

| Flow | Sticky >4.5s | Actions |
|------|--------------|---------|
| Goods Receipt | PASS | PO / PI / stock links present |
| Purchase Invoice | PASS | Sticky after create |
| Sales Invoice | PASS | Receipt / statement / stock links |
| Customer receipt deep-link | PASS (dialog open) | From SI action |
| Supplier payment | Covered by RP publisher wiring; not re-walked end-to-end in this pass |

### Test 2 — Sales next actions

PASS — post → sticky → Record customer receipt → dialog.

### Test 3 — PI wizard

PASS — steps + validation gates + sticky create (eligible PO path).

### Test 4 — Multi-tab

| Scenario | Result |
|----------|--------|
| A Inventory / B announce inventory key | Broadcast **received** |
| Shared localStorage | Same-profile shared |
| Stale snapshot detection API | PASS |
| Concurrent duplicate post | Relies on existing operationId / submit lock (domain tests) |
| Unsaved form + external update | Guard wired on SI/PI; banner/warning UI present when dirty + snapshot change |

Artifacts: `multitab-*.png`, `chrome-evidence.json`.

---

## 10. Automated Test Results

| Gate | Result |
|------|--------|
| `npm test` (full) | **550/550 PASS** |
| `transaction-feedback-store` | Sticky until dismiss; history replace |
| `cross-tab-sync` | Channel / snapshot helpers |
| Domain idempotency / GR / journeys | Included in full suite |

---

## 11. Regression Test Results

- Full suite after Phase 2 changes: **PASS**.  
- typecheck: **PASS**.  
- lint: **PASS** with 1 warning (`openCreateForPo` exhaustive-deps in PI directory).  
- production build: **PASS** (after stocktaking JSX fragment fix).  

No assertions were weakened to force green.

---

## 12. Remaining Limitations

1. Frontend-only — no server audit, authz, or durable multi-user concurrency.  
2. Cross-tab sync is **same browser profile** only.  
3. Sync UI banner visibility not consistently proven in headless dual-page probe.  
4. Not all financial/inventory modules publish sticky feedback yet (transfers/adjustments/returns should follow the same helper when touched).  
5. Exact valuation / approvals / GL remain blocked on open Annex 02 decisions.  
6. Sticky feedback history is local and must not be treated as compliance audit storage.

---

## 13. Open CRs and Decisions

No new DEC/CR items were approved or silently implemented. Refer to `docs/ANNEX_02_DECISION_REGISTER.md` for unresolved `DEC-TA2-*` items. Annex 01/02 text unchanged.

---

## 14. Production Readiness Assessment

| Question | Answer |
|----------|--------|
| Can employees get clearer post-transaction guidance? | **Yes** (GR / SI / PI) |
| Are core stock/finance rules preserved? | **Yes** |
| Is the product multi-user production-safe? | **No** — browser-local only |
| Contractual annex closure? | **No** — UX readiness ≠ annex acceptance |
| Ship FE UX improvements? | **Yes**, with honest limitation copy |

**Final split verdict:** UX + FE functional readiness for Phase 2 scope = **READY**. Multi-tab = **improved within browser-local constraints**. Contractual / full production = **NOT READY** without backend and closed DEC/CRs.
