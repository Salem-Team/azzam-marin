# AZZAM MARINE — Exact Dashboard Replication

**Date:** 2026-12-08 (final visual-match correction v2)  
**Authority:** Uploaded reference (`docs/_qa-artifacts/dashboard-reference/reference-uploaded-final.png`)  
**Primary evidence:** `docs/_qa-artifacts/dashboard-reference/final-1440-ar-light.png`  
**Chrome evidence:** `docs/_qa-artifacts/dashboard-reference/chrome-final-1440-ar-light.png`

---

## 1. Original reference analysis (uploaded crop)

Measured from the 1024×576 reference:

| Region | Measure | Notes |
|--------|---------|--------|
| Sidebar | **157px ≈ 15.3%** absolute | Feels ~8–10% vs content; absolute ~157px |
| Banner | ~y55–140 | White luxury yacht + navy branding |
| Mid LTR | Distribution · Trend · Quick | Crop-confirmed |
| Bottom LTR | **Recent · Shipments · Exchange** | Crop-confirmed (overrides conflicting prose in the brief) |

**Note:** The written brief §4 said LEFT=Exchange / RIGHT=Recent. The **uploaded image crop** clearly shows LEFT=Recent (widest table) / RIGHT=Exchange. Image is the authority — implemented accordingly.

---

## 2. Problems corrected vs previous pass

| # | Previous | Correction |
|---|----------|------------|
| 1 | Sidebar 204px (~14%) still felt wide | **160px (~11.1% @1440)** — absolute match to mockup ~157px |
| 2 | Bottom FX left (followed brief prose) | Flipped to match **image**: Recent left · FX right |
| 3 | Mid/bottom relied on page RTL | Forced `dir="ltr"` on panel grids with explicit LTR DOM |
| 4 | Yacht banner | Kept ribbon yacht crop (not cargo) |
| 5 | KPI RTL mirror | Forced `dir="ltr"` — Liquidity leftmost |
| 6 | Sales bars missing | Honest empty silhouette when no posted sales; real `Bar` when data exists |
| 7 | Donut `0.0M` / zero-total fake slice | Zero filter + `formatEgp` under 1M |
| 8 | Shipments empty = no ring | Always show circular gauge (0% when empty) |

---

## 3. Live geometry @ 1440×900 AR light

```json
{
  "sidebar": { "width": 160, "pct": 11.11, "clipped": false },
  "kpiLeftToRight": ["السيولة المتاحة", "إجمالي المبيعات", "قيمة المخزون", "إجمالي الربح (تقديري)", "شحنات قادمة", "نواقص المخزون"],
  "midLeftToRight": ["sales-distribution", "sales-trend", "quick-actions"],
  "botLeftToRight": ["recent-ops", "shipments", "exchange-rates"],
  "overflowX": false
}
```

---

## 4–8. Implementation summary

- **Colors:** unchanged light reference palette (`#F1F6FC` page, `#062B57` sidebar).
- **Sidebar:** 160px rail, 40px logo, 32px nav rows, 14px icons, compact profile/logout.
- **Banner:** yacht ribbon + official logo; height ~132–140px.
- **KPI:** six equal cards; LTR order Liquidity→…→Low Stock.
- **Mid:** Distribution | Trend | Quick (forced LTR).
- **Bottom:** Recent (span 5) | Shipments (span 4) | FX (span 3).
- **Charts:** real stores only; empty states keep reference chrome (bar silhouette / donut empty copy / 0% ring).

---

## 9. Responsive artifacts

| Viewport | File |
|----------|------|
| 1440 | `final-1440-ar-light.png` |
| 1440 Chrome | `chrome-final-1440-ar-light.png` |
| 1366 | `final-1366-ar-light.png` |
| 1920 | `final-1920-ar-light.png` |

---

## 10. Real data

Unchanged — no fabricated USD theater, EUR/GBP FX, or mock transactions.

---

## 11–12. Before → after (this correction)

| Issue | Fix |
|-------|-----|
| Bottom reversed vs image | Recent left / FX right |
| Wide sidebar | 204 → **160px** |
| RTL panel drift | `dir="ltr"` on mid + bottom + KPI |
| Empty shipment chrome | Always render progress ring |

---

## 13. Automated checks

| Check | Result |
|-------|--------|
| ESLint | Pass |
| `npm run typecheck` | Pass |
| `npm run build` | Pass |
| Playwright geometry | Pass |

---

## 14. Remaining honest differences

1. Mockup USD KPI theater vs product **EGP**.
2. Mockup EUR/GBP FX vs annex **USD/EGP only**.
3. Mockup flat 9 leaves vs product nested 8×43 nav (sidebar denser vertically).
4. Sparse empty charts until posted docs / ledger qty exist.
5. Sidebar **~11% @1440** (absolute **160px ≈ mockup 157px**). Brief’s “8–9%” is lower than the measured mockup percentage (~15% of the 1024 asset); absolute width is the calibration used.

---

## Verdict

Panel order, yacht banner, KPI LTR order, slim absolute sidebar, and chart empty/real behavior now track the **uploaded reference image**. Remaining gaps are data honesty / IA density — not reversed panels or cargo-ship banner.
