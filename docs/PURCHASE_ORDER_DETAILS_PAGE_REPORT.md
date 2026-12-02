# Purchase Order Details Page — Implementation Report

**Date:** 2026-12-02 (premium deepen pass)  
**Route:** `/purchase-orders/[id]`  
**Primary UI:** `src/components/purchasing/purchase-order-details-view.tsx`

## Verdict

| Area | Status |
| --- | --- |
| Routing / refresh / invalid ID / back nav | **PASS** |
| Design-system reuse (PageFrame, tabs, KPI grid, badges) | **PASS** |
| Financial summary (PO total ≠ payable) | **PASS** |
| Lines + catalog links + receive status | **PASS** |
| Landed cost columns (allocated / lastLanded when related) | **PASS** |
| Goods receipt history / progress (read-only) | **PASS** |
| Import shipment + charge breakdown (read-only) | **PASS** |
| Purchase invoices + paid/outstanding (posted only) | **PASS** |
| Three-way match via `buildPurchaseMatchLines` / `evaluateInvoiceMatch` | **PASS** |
| Finance navigation links | **PASS** |
| Activity from client activity feed | **PASS** |
| Attachments | **PARTIAL** — honest unavailable (no FE attachment store) |
| Discount / tax / payment terms | **PARTIAL** — not in PO model (not invented) |
| Print | **PARTIAL** — export CSV only |
| Hydration #418 (clock TZ SSR/client) | **PASS** — `PRODUCT_DISPLAY_TIMEZONE` |
| WAC / GL / server audit / durable files | **BLOCKED** — out of FE scope |

## What changed (this pass)

1. **Items tab** — PO unit price vs shipment `allocatedUnitCost` vs catalog `lastLandedCostUsd` (only when `lastLandedShipmentId` is linked to this PO’s shipments). Original PO prices never overwritten.
2. **Import tab** — container/vessel/BOL/seal, goods value, charge kinds (freight/customs/insurance/other), allocation / catalog-apply timestamps.
3. **Finance tab** — linked invoices with paid/outstanding for **posted** invoices; per-invoice match badge; three-way match table from existing helpers; links to PI / supplier balances / supplier profile.
4. **Matching helper** — `buildPurchaseMatchLines` now fills `lastInvoiceUnitPrice` / `priceVariance` and can surface `price_mismatch`.
5. **Hydration** — `formatTime` / `formatDateTime` / non-bare `formatIsoDate` use `Africa/Cairo`; bare dates use UTC noon. Preserves `ar-EG` Eastern digits; no blanket `suppressHydrationWarning`.

## Architecture boundaries (preserved)

- Viewing the page does not create/post GR, PI, payments, import allocations, or stock moves.
- PO remains a commitment; AP only from posted PI via existing stores.
- Compatibility / engines not mutated from this page.
- Frontend-only localStorage stores; no server ACID / RBAC / GL claims.

## Tests & gates

```text
npx tsx --test src/lib/format.test.ts                         → 5/5 PASS
npx tsx --test src/lib/purchase-invoice-matching.test.ts      → 2/2 PASS
npx tsx --test src/lib/purchasing-cross-module.test.ts        → 6/6 PASS
npx tsx --test src/lib/purchase-invoices-ap.test.ts           → 1/1 PASS
npx tsx --test src/lib/import-landed-cost.test.ts             → 3/3 PASS
npm run lint                                                  → PASS (0 errors)
npm run typecheck                                             → PASS
npm run build                                                 → PASS
```

## Browser QA (`:3477` production build)

Seeded live store PO `po-qa-premium` / `PO-2026-9001` (partial GR + posted PI + import shipment/costs):

| Check | Result |
| --- | --- |
| AR RTL overview + KPIs (USD ٢٥٠ / received ١٠٠ / 40%) | **PASS** |
| Finance: PI paid/outstanding + price-mismatch badge + three-way match | **PASS** |
| Import: vessel/BOL/charges freight+customs + allocation time | **PASS** |
| EN LTR switch (Yanmar, USD 250, tabs) | **PASS** |
| Invalid id not-found | **PASS** |
| Legacy mock `PO-2025-0032` read-only fallback | **PASS** |
| Hard reload — no visible #418 / hydration mismatch text | **PASS** |
| Viewing page does not invent stock/AP mutations | **PASS** |

## Hydration investigation

| Finding | Detail |
| --- | --- |
| Prior Items #418 | Preference cookie vs localStorage race — already fixed in preference-store / hydrator |
| Additional root cause | Clock formatters used host TZ → SSR UTC ≠ client local → text mismatch (#418) |
| Fix | Fixed product TZ `Africa/Cairo` in `src/lib/format.ts` (+ bare-date UTC noon) |
| Digit shaping | Intentionally kept `ar-EG` Eastern digits; not forced to `latn` |
| Verify | Unit test asserts TZ-stable clock output; AR PO details reload showed no hydration mismatch text |

## Traceability

Supports TA-06-01 PO detail presentation, TA-06-03 landed-cost visibility, TA-10-04 AP navigation honesty; does not expand annex tax/discount/attachment/GL scope.
