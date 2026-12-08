# AZZAM MARINE — Dashboard Reference Implementation

**Updated:** 2026-12-08 (corrective pass)  
**Target:** Uploaded Arabic RTL light dashboard mockup  
**App:** Live `/dashboard` + shell sidebar (real routes/stores)

Evidence: `docs/_qa-artifacts/dashboard-reference/correct-*.png`

---

## Root causes of the previous visual mismatch

1. **Dark theme shown as “result”** — verification sometimes captured `data-theme=dark`. Reference is **light**. Light tokens existed but were not the verified surface.
2. **Wrong mid-row DOM order for RTL** — children were Distribution → Trend → Quick. In RTL CSS Grid, column 1 is **rightmost**, so Distribution appeared on the right and Quick on the left (opposite of the reference).
3. **Sidebar edge clipping** — aside set its own width *and* the shell rail set width; `overflow-hidden` + `scrollbar-gutter: stable` pushed labels past the viewport’s right edge.
4. **Banner too tall / heavy scrim** — yacht was under-dominant vs the mockup proportions.
5. **Color-only earlier pass** — palette moved closer, but composition/order/clipping were not fixed as root causes.

---

## Exact layout corrections

### Panel order (Arabic RTL visual)

| Row | LEFT | CENTER | RIGHT |
|-----|------|--------|-------|
| Mid | Sales Distribution | Sales Trend | Quick Actions |
| Bottom | Exchange Rates | Shipment Status | Recent Transactions |

DOM order (RTL column 1 = right):

1. Mid: `QuickShortcutsCard` → `SalesTrendChart` → `ProductCategoriesChart`
2. Bottom: `RecentOperationsCard` → `ShipmentStatusCard` → `ExchangeRatesCard`

Geometry assert @ 1440×900 AR light:

```json
"midLeftToRight": ["sales-distribution", "sales-trend", "quick-actions"],
"botLeftToRight": ["exchange-rates", "shipments", "recent-ops"]
```

### Sidebar clipping fix

- Shell rail owns `width` / `min-width` / `max-width` (248px).
- Aside is `w-full max-w-full` (no competing width).
- Removed nav `scrollbar-gutter: stable`.
- Shell: `max-w-[100vw] overflow-x-clip`.
- Divider on **start** edge (between sidebar and content), not outer end.

### Light theme

| Token | Value |
|-------|-------|
| Page | `#F1F6FC` |
| Cards | `#FFFFFF` |
| Borders | `#D8E5F3` |
| Text | `#12345A` / `#60758F` |
| Primary / active blue | `#0866C6` / `#0875E1` |
| Sidebar | `#062B57` |

Theme switcher preserved; dark remains a separate `html[data-theme=dark]` map.

### Banner

- Height ~168–176px desktop (was 200–212).
- Lighter scrim; object-position biased to yacht.
- Official logo + `AZZAM MARINE` + tagline with `•`.

### Quick actions

Sixth action → **Purchase invoice** → `/purchase-invoices` (real route).

---

## Chrome visual evidence

| Viewport | File | Notes |
|----------|------|-------|
| 1440×900 AR light | `correct-1440-ar-light.png` | Primary acceptance |
| 1440 full | `correct-1440-ar-light-full.png` | Full page |
| 1366×768 | `correct-1366-ar-light.png` | OK |
| 1920×1080 | `correct-1920-ar-light.png` | OK |
| 768 | `correct-768-ar-light.png` | Wrap / shell |
| 390 | `correct-390-ar-light.png` | Mobile shell |
| 1440 EN light | `correct-1440-en-light.png` | LTR mirror |
| 1440 AR dark | `correct-1440-ar-dark.png` | Theme still works |

**1440 AR light checks**

- [x] Light page + white cards  
- [x] Sidebar fully visible, right, 248px, not clipped  
- [x] No horizontal overflow  
- [x] 6 KPI columns  
- [x] Mid: Quick right / Trend center / Distribution left  
- [x] Bottom: Recent right / Shipments center / FX left  

**Console (pre-existing, not introduced by this pass)**

- `Cannot update a component (GlobalSearch) while rendering NotificationsMenu`
- `Cannot update a component (ExchangeRatesCard) while rendering DashboardKpiRow`

---

## Build / lint

| Check | Result |
|-------|--------|
| ESLint on touched files | Pass |
| Production build | Pass (prior session; layout-only corrections) |

---

## Remaining differences (honest)

1. **KPI currency** — product shows **EGP** via approved FX, not USD theater from the mockup.
2. **FX list** — USD/EGP only (annex); no invented EUR/GBP.
3. **Sidebar IA** — full nested 8×43 nav (not the mockup’s 9 flat leaves).
4. **Sparse data** — empty/zero when no posted docs in range (honest).
5. **Header chrome** — product keeps breadcrumbs/search/language; mockup is simplified.

---

## Verdict

Corrective pass fixed **light surface**, **sidebar clipping**, and **RTL panel ordering** against measured Chrome geometry — not color-only. Primary evidence: `correct-1440-ar-light.png`.
