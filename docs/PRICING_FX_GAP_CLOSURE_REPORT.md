# Pricing / FX Gap Closure Report

**Date:** 2026-12-03  
**Scope:** Phase 3 remaining FE gaps (TA-27…31, TA-35)  
**Prior art:** `TECHNICAL_ANNEX_GAP_CLOSURE_REPORT.md` (earlier pricing/FX pass)

## Closed this pass

| Gap | Change |
|-----|--------|
| `excludeFromFxReprice` UI | Item create/edit wizard checkbox; form ↔ catalog round-trip |
| Spare-parts form bridge | Preserves exclusion when mapping to `ItemFormValues` |

## Already present (re-verified)

- Exchange rates screen + history + activity on add
- Bulk preview/apply with FX exclusion skip
- Automatic reprice dry-run/apply with exclusion skip
- Price history store + CSV export
- Browser backup scans all `azzam-marine:*` keys (includes pricing stores)

## Remaining (honest)

| Gap | Notes |
|-----|--------|
| Price-list ↔ catalog sell price dual SoT | Still two systems; do not invent silent sync |
| FX rate column on every price-history row | `PriceHistoryEntry` has no FX snapshot field yet |
| Auto-reprice immediately on FX add | Not wired — would need explicit confirm UX |
| Per-invoice cashbox/bank picker | Sales settlement uses default active account |

## Tests

`npx tsx --test src/lib/pricing-store.test.ts` — PASS  
`npx tsc --noEmit` — PASS after form field addition
