# AZZAM MARINE — Exact Dashboard Replication

**Date:** 2026-12-08  
**Authority:** Uploaded reference mockup (`docs/_qa-artifacts/dashboard-reference/reference-mockup.jpg`)  
**Primary evidence:** `docs/_qa-artifacts/dashboard-reference/exact-1440-ar-light.png`

---

## 1. Original reference analysis

Measured from the 1024×576 reference asset:

| Region | Approx. height (px) | Notes |
|--------|---------------------|--------|
| Header | ~48 | Compact light chrome; search pill; date + icons on opposite end |
| Banner | ~97 | Yacht photo + navy branding wash; rounded |
| KPI strip | ~105 | Six equal white cards |
| Mid panels | ~170 | Distribution \| Trend \| Quick (LTR) |
| Bottom panels | ~156 | Recent \| Shipments \| FX (LTR) |
| Sidebar | ~185 wide (~18%) | Centered mark; flat group leaves; profile + logout |

**Mid LTR (left→right):** Sales Distribution · Sales Trend · Quick Actions  
**Bottom LTR (left→right):** Recent Transactions · Shipment Status · Exchange Rates  

In RTL CSS Grid, column 1 is rightmost → DOM order is the reverse of the LTR visual order.

---

## 2. Existing dashboard problems (before this pass)

1. Panel **headers** were light (white) — reference uses **navy headers**.
2. Quick actions were **2×3** — reference is **3×2**.
3. Bottom row order had FX on the left — reference has FX on the **right**.
4. Sidebar branding was horizontal — reference is **centered stack**.
5. Banner was taller / yacht less dominant than the ribbon mockup.
6. Prior “color-only” pass left composition / chrome mismatches.

---

## 3. Layout measurements (live @ 1440×900 AR light)

```json
{
  "theme": "light",
  "page": "#f1f6fc",
  "midLeftToRight": ["sales-distribution", "sales-trend", "quick-actions"],
  "botLeftToRight": ["recent-ops", "shipments", "exchange-rates"],
  "sidebar": { "width": 240, "clipped": false },
  "overflowX": false,
  "kpiCols": 6,
  "quickCols": 3
}
```

Visual RTL check:

| Slot | Required | Measured |
|------|----------|----------|
| Mid right | Quick Actions | ✓ |
| Mid center | Sales Trend | ✓ |
| Mid left | Sales Distribution | ✓ |
| Bottom right | Exchange Rates | ✓ |
| Bottom center | Shipments | ✓ |
| Bottom left | Recent Ops | ✓ |

---

## 4. Color system

| Role | Hex |
|------|-----|
| Page | `#F1F6FC` |
| Cards | `#FFFFFF` |
| Borders | `#D8E5F3` |
| Text | `#12345A` / `#60758F` |
| Primary / active blue | `#0866C6` / `#0875E1` |
| Sidebar | `#062B57` |
| Success / warning / danger / purple | `#159B68` / `#E99A26` / `#DC4545` / `#7446B8` |

Panel headers: navy gradient (`#062B57` → `#083768` → blue accent).

---

## 5. Sidebar

- Width **240px**, right rail, not clipped.
- Centered official logo + Latin **AZZAM MARINE**.
- Active `#0875E1` → `#1688F5`.
- Profile + logout retained.
- Full nested nav/routes preserved (mockup shows flat groups only — IA difference remains intentional).

---

## 6. Header & banner

- Wider search; breadcrumbs deferred to `xl`.
- Date chip + theme / notifications / user retained.
- Banner ~156–164px; yacht-biased crop; navy branding wash; official logo disk.

---

## 7. KPI layout

- Six white cards, one desktop row.
- Circular icon wells; shortage/shipment values use semantic colors.
- Values from live `buildDashboardKpis` (EGP / honest zeros — not mockup USD theater).

---

## 8. Charts & panel positioning

- `DashboardCard` `headerTone="navy"` on mid + bottom panels.
- Quick actions: **3 columns × 2 rows**; sales invoice route.
- Trend: sales bars + profit line; 1m/3m/6m/1y chips.
- Distribution donut + legend.
- Bottom spans: FX 3 · Shipments 4 · Recent 5 (12-col).

---

## 9. Responsive results

| Viewport | Artifact |
|----------|----------|
| 1440×900 | `exact-1440-ar-light.png` |
| 1440 full | `exact-1440-ar-light-full.png` |
| 1366 | `exact-1366-ar-light.png` |
| 1920 | `exact-1920-ar-light.png` |
| 768 | `exact-768-ar-light.png` |
| 390 | `exact-390-ar-light.png` |

Desktop composition is the acceptance target; smaller viewports wrap/stack via existing grids.

---

## 10. Real data connections

| UI | Source |
|----|--------|
| KPIs | `buildDashboardKpis` |
| Trend | `buildSalesTrendMonths` + invoice stores |
| Distribution | live items / category mix |
| Recent ops | activity / audit for period |
| Shipments | import shipment store |
| FX | USD/EGP exchange-rates store only |
| Quick actions | real Next routes |

---

## 11. Chrome screenshots

Primary compare pair:

- Reference: `reference-mockup.jpg`
- Current: `exact-1440-ar-light.png`

---

## 12. Before → after (this pass)

| Issue | Fix |
|-------|-----|
| Light headers | Navy panel headers |
| 2-col shortcuts | 3×2 grid |
| Bottom FX left | FX right / Recent left |
| Wide sidebar / clip risk | 240px rail, no competing width |
| Tall banner | Ribbon height + yacht crop |

---

## 13. Automated checks

| Check | Result |
|-------|--------|
| ESLint (touched files) | Pass |
| Geometry assert (Playwright) | Pass |
| Console | Pre-existing store hydrate warnings in menus/KPI (unchanged) |

---

## 14. Remaining visual differences (honest)

1. **Currency theater** — mockup USD figures vs product **EGP** honesty.
2. **FX currencies** — mockup EUR/GBP vs annex **USD/EGP only**.
3. **Sidebar IA** — mockup 9 flat leaves vs product nested 8×43 groups.
4. **Sparse demo data** — empty charts/tables when no posted docs.
5. **Header extras** — language control / product chrome beyond the simplified mockup bar.
6. **Card header title copy** — product i18n keys (e.g. “توزيع المبيعات”) vs longer mockup titles.

---

## Verdict

Desktop light RTL composition, navy panel chrome, 3×2 shortcuts, sidebar width, and measured panel order now track the uploaded reference. Remaining gaps are **data honesty / navigation IA**, not accidental left-right swaps or dark-theme misdelivery.
