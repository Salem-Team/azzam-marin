# Browser QA — detailed post-acceptance pass

**Server:** `http://127.0.0.1:3475` · app `0.7.2`  
**Date:** 2026-12-07

## Full-process walk

- Script: `scripts/full-process-chrome-walk.mjs`
- Result: `FULL_PROCESS_CHROME_WALK_RESULT.json` → **`ok: true`**, 27 steps
- Fixed prior fatal: Supplier combobox strict-mode collision (filter vs create dialog)

## Surfaces

| URL | HTTP | Notes |
|---|---|---|
| `/sales-returns` | 200 | Local hint visible; create gated on eligible SI |
| `/stock-adjustments?mode=opening` | 200 | Preview after warehouse select |
| `/purchase-returns` | **404** | OUT_OF_ANNEX |

Screenshots: `sales-returns.png`, `opening-reconcile-preview.png`.

## Not executed

- Live production destructive posts
- Bulk opening auto-migration
