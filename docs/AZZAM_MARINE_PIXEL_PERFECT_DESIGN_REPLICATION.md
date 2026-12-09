# AZZAM MARINE — Pixel-level dashboard replication

**Date:** 2026-12-09  
**Authority:** uploaded reference image (1024×576)  
**Evidence:** `docs/_qa-artifacts/dashboard-reference/pixel-1440-ar-light.png`  
**Geometry:** `docs/_qa-artifacts/dashboard-reference/pixel-geometry.json`

This is a fidelity pass on the live dashboard. It is **not** a claim of a pixel-identical clone. Differences that remain are listed in §13.

---

## 1. Reference analysis (measured)

| Region | Measurement |
|--------|-------------|
| Canvas | 1024 × 576 |
| Sidebar | 157px, **15.3%**, navy `rgb(1, 38, 82)` ≈ `#012652`, on the right |
| Page | light blue-gray (`#F1F6FC` family) |
| Cards | white, thin cool border, ~12px radius |
| Mid LTR | Distribution · Sales trend (blue bars + green line) · Quick actions |
| Bottom LTR | **Recent operations · Shipments · Exchange rates** |
| KPI LTR | Liquidity · Sales · Inventory · Profit · Shipments · Low stock |

The written brief’s lower-row sentence (exchange on the left) does **not** match the attached image. The image was followed.

---

## 2. Typography

| Role | Family actually loaded |
|------|------------------------|
| Arabic UI | **IBM Plex Sans Arabic** (400–700) via `next/font/google` |
| Latin UI | **IBM Plex Sans** (400–700) |

Chrome computed `font-family` on the Arabic dashboard: `"IBM Plex Sans Arabic", …, "IBM Plex Sans", …`.

The original mockup font **cannot be identified** from a screenshot. IBM Plex is the product face already wired in `src/app/layout.tsx` and is a close professional Arabic/Latin pair. This is **not** a verified exact font match.

---

## 3. Color palette (central tokens in `src/app/globals.css`)

| Token | Value | Source |
|-------|--------|--------|
| Sidebar | `#012652` | sampled from the reference rail |
| Sidebar depth | `#001433` / `#0A3A72` | same family |
| Page | `#F1F6FC` | light workspace |
| Cards | `#FFFFFF` | reference cards |
| Border | `#D8E5F3` | cool hairline |
| Text | `#12345A` / `#60758F` | navy / muted |
| Active nav / actions | `#0875E1` | bright blue |
| Chart bars | `#0366D6` | saturated sales blue |
| Success / warning / danger / purple | `#159B68` / `#E99A26` / `#DC4545` / `#7446B8` | semantic |

Dark theme overrides stay in `html[data-theme="dark"]` and are unchanged in intent.

---

## 4. Layout @ 1440×900 Arabic light

```json
{
  "sidebar": { "w": 220, "pct": 15.28, "clipped": false },
  "overflowX": false,
  "kpiLeftToRight": ["السيولة المتاحة", "إجمالي المبيعات", "قيمة المخزون", "إجمالي الربح (تقديري)", "شحنات قادمة", "نواقص المخزون"],
  "midLeftToRight": ["sales-distribution", "sales-trend", "quick-actions"],
  "botLeftToRight": ["recent-ops", "shipments", "exchange-rates"]
}
```

Panel grids use `dir="ltr"` so order does not flip. Each panel and each KPI card sets `dir` from the locale so Arabic text, icons, and tables stay RTL inside those slots.

Sidebar width: `clamp(168px, 15.3vw, 220px)` so the rail keeps the reference **15.3%** up to 1440.

---

## 5. Sidebar

- Right side in Arabic.
- Measured navy `#012652`.
- Official logo (`public/brand/azzam-marine-logo.png`) — not a redrawn yacht mark.
- Active item uses the bright blue gradient.
- Nested routes and permissions are unchanged (the mockup shows nine flat leaves).

---

## 6. Banner

- Asset: `public/brand/dashboard-welcome-banner.jpg` (white motor yacht, blue sea).
- Official logo disk, “AZZAM MARINE”, tagline, greeting.
- Not a cargo or container ship.

---

## 7. KPI cards

Six equal cards, one desktop row, white surface, hairline border, colored icon well, value, trend only when the metric has a real change. Order is the reference LTR order. Currency stays **EGP** from live stores.

---

## 8. Charts

| Chart | Behavior |
|-------|----------|
| Sales trend | Blue `Bar` + green profit `Line` when posted sales exist. Honest empty state (bar silhouette + copy) when the period has no posted sales. No fabricated series. |
| Distribution | Real category value from ledger qty × sell price. Empty copy when total is 0. Center uses `formatEgp` under 1M. |
| Shipments | Circular gauge always rendered. Counts from the import-shipment store. |

---

## 9. Design system

No second token file. Colors, type, radius, and sidebar width stay on `--am-*` in `src/app/globals.css`. Dashboard cards reuse `DashboardCard` (`headerTone="navy"`). Icons stay Lucide outline.

---

## 10. Chrome / Playwright

- Viewport 1440×900, Arabic, light theme.
- Screenshot: `pixel-1440-ar-light.png`.
- Page errors captured during the run: none.
- Horizontal overflow: none.

---

## 11. Visual comparison (largest remaining gaps)

1. Mockup USD theater vs live **EGP**.
2. Mockup EUR/GBP vs **USD/EGP only**.
3. Flat nine-item sidebar vs the real nested navigation.
4. Empty or sparse charts when the browser store has no posted sales.
5. Header still includes language and the session user; the mockup bar is thinner.
6. Mockup uses a simplified yacht wordmark; the product keeps the official logo.

---

## 12. Checks

| Check | Result |
|-------|--------|
| `tsc --noEmit` | Pass |
| Playwright geometry @ 1440 AR | Pass (order, 15.28% rail, IBM Plex Arabic, no overflow) |
| Font identified as the mockup’s original face | **Not verified** |

---

## 13. What was not claimed

Pixel-perfect identity with the screenshot was **not** achieved. The composition, navy sample, yacht banner, KPI order, mid-row order, and bottom-row order now follow the uploaded image. Values, currencies, and navigation depth follow the ERP, not the mockup’s sample numbers.
