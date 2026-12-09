# AZZAM MARINE — Client Dashboard Visual & Functional Audit

**Date:** 2026-12-09  
**Authority:** Attached client reference (`docs/_qa-artifacts/dashboard-reference/client-reference-attached.jpg`)  
**App under test:** live `/dashboard` on `http://127.0.0.1:3482`  
**Viewport:** 1440×900 Arabic RTL light (primary) + EN LTR + dark cycle  

This audit compares the **live ERP dashboard** to the **client reference image**, documents corrections applied in this pass, and records Chrome evidence. It does **not** claim a pixel-identical clone of the mockup where annex rules or live data diverge honestly.

---

## 1. Reference image analysis

| Region | Client reference |
|--------|------------------|
| Direction | Arabic RTL; navy sidebar on the **right** |
| Sidebar | ~15.3% rail, navy `#012652`, logo + company name, active blue item, profile + logout |
| Header | Search, date, theme, notifications, user |
| Banner | White **luxury yacht** on blue sea (not cargo); AZZAM MARINE + tagline + logo |
| KPIs | Six cards LTR visual: Liquidity → Sales → Inventory → Profit → Shipments → Low stock |
| Mid | Distribution · Monthly trend · Quick actions |
| Bottom | Recent ops · Shipments · Exchange rates |
| Typography | Soft geometric Arabic + Latin sans |
| Icons | Thin outline (Lucide-class) in colored circular wells |
| FX mockup | USD / EUR / GBP vs EGP |

---

## 2. Current dashboard audit (before this pass)

| Finding | Severity |
|---------|----------|
| Sidebar CSS token drifted to `clamp(200px, 18vw, 272px)` → **259px @1440** (reference ~220px / 15.3%) | High |
| Quick action still linked to **Purchase order** (`/purchase-orders`) | High (workflow) |
| “Sales Distribution” aggregated **inventory value by category**, not posted sales | High (functional honesty) |
| Empty copy said “stocked category value” | Medium |
| Sales invoice recent-ops rows linked to bare `/sales-invoices` (no highlight) | Medium |
| Liquidity KPI icon was `Banknote` vs coin-stack reference | Low |
| FX card lacked clear “Last update” line | Low |
| Layout order / banner yacht / Cairo / navy headers already largely matched prior passes | — |

**Preserved user WIP (untouched):** finance receipts/payments store + i18n edits already dirty on `main`.

---

## 3. Visual difference matrix

| Component | Client reference | Before | After / status |
|-----------|------------------|--------|----------------|
| Header | Search + date + theme + bell + user | Present (ERP shell + breadcrumbs/lang) | **PARTIAL** — functional chrome exceeds mockup; not removed |
| Sidebar | ~15.3% / ~220px @1440 | 259px (18vw) | **PASS** — `clamp(168px, 15.3vw, 220px)` → **220px / 15.28%** |
| Logo | Official yacht mark | Official asset | **PASS** |
| Banner | Luxury yacht ribbon | Yacht asset + navy scrim + DateRangeFilter | **PASS** (filter required by design-system rule) |
| Font family | Soft geometric AR/EN | Cairo | **PASS** — computed `Cairo` |
| KPI cards | Six-card order + tones | Order correct; wide sidebar squeezed content | **PASS** order + Coins icon |
| Charts | Sales donut + blue bars / green profit | Trend OK; distribution was inventory | **PASS** distribution = posted sales |
| Quick actions | 3×2 grid; purchasing entry | PO shortcut | **PASS** → Purchase invoice `/purchase-invoices` |
| Recent transactions | Live table | Store-backed; weak SI link | **PASS** highlight href |
| Shipment status | Ring + counts | Live import store | **PASS** |
| Exchange rates | Multi-FX in mockup | USD/EGP only (annex) | **PASS** honesty + Last update |

---

## 4. Font family and typography

| Item | Status | Evidence |
|------|--------|----------|
| Family | **PASS** | Chrome computed: `Cairo` (next/font; AR + Latin single stack) |
| Weights 400–700 | **PASS** | `src/app/layout.tsx` |
| Numerals | **PASS** | Western digits via format helpers (`numberingSystem: "latn"`) |
| Exact commercial mock font ID | **PARTIAL** | Soft-geometric match; not a licensed mockup webfont dump |

---

## 5. Icon corrections

| Area | Change | Status |
|------|--------|--------|
| Liquidity KPI | `Banknote` → `Coins` | **PASS** |
| Quick purchase | `ShoppingCart`/PO → `Receipt` + Purchase invoice | **PASS** |
| Sidebar / charts / shipments | Lucide outline (unchanged family) | **PASS** |
| EUR/GBP flags | Not invented | **PASS** (annex USD↔EGP only) |

---

## 6. Color and spacing

| Token / rule | Status |
|--------------|--------|
| `--am-*` palette (navy / blue / page `#F1F6FC`) | **PASS** |
| Card radius ~12–16px, hairline borders | **PASS** |
| Mid/bottom gaps ~0.875rem desktop | **PASS** |
| No second dashboard palette invented | **PASS** |

---

## 7. Sidebar corrections

- Restored reference width: `--am-sidebar-expanded: clamp(168px, 15.3vw, 220px)`.
- Chrome after restart: **220px (15.28%)**, no horizontal overflow.
- Nested nav groups / routes / permissions preserved.
- Long AR group labels continue to truncate (`truncate` on nav items).

---

## 8. Banner corrections

- Asset: `public/brand/dashboard-welcome-banner.jpg` (white motor yacht).
- Official logo disk + `AZZAM MARINE` + bilingual tagline.
- `DateRangeFilter` remains on the banner (design-system mandatory for dashboard).

---

## 9. KPI corrections

| KPI | Data source | Status |
|-----|-------------|--------|
| Available Liquidity | Treasury / finance overview stores | **PASS** (live e.g. 5,850,000 EGP) |
| Total Sales | Posted sales invoices in period | **PASS** (0 when none posted) |
| Inventory Value | Ledger qty × approved cost rules | **PASS** (0 when no ledger qty) |
| Gross Profit (est.) | Sales − estimate COGS; labeled تقديري | **PASS** |
| Incoming Shipments | Import shipments store | **PASS** |
| Low Stock Alerts | Low-stock ledger thresholds | **PASS** (e.g. 17) |

Currency remains **EGP** (not mockup USD theater).

---

## 10. Chart corrections

| Chart | Behavior | Status |
|-------|----------|--------|
| Sales Distribution | `buildSalesDistributionByCategory` from **posted** sales lines × item `mainCategory`; period-aware | **PASS** |
| Monthly Sales Trend | Blue bars + green profit line only when real delta; period windows 1/3/6/12 | **PASS** |
| Empty states | Honest copy; silhouette bars retained | **PASS** |

---

## 11. Functional data-source verification

| Surface | Source | Status |
|---------|--------|--------|
| KPIs | `src/lib/dashboard-metrics.ts` | **PASS** |
| Sales distribution | `src/lib/dashboard-sales-distribution.ts` | **PASS** |
| Sales trend | `src/lib/dashboard-sales-trend.ts` | **PASS** |
| Recent ops | Sales + purchase invoice stores | **PASS** |
| Shipments | `import-shipments-store` | **PASS** |
| FX | `exchange-rates-store` USD/EGP | **PASS** |

No fabricated EUR/GBP rates. No fake sales series when empty.

---

## 12. Quick action verification

| Shortcut | Href | Chrome |
|----------|------|--------|
| Add item | `/items` | **PASS** (link present) |
| Add supplier | `/suppliers` | **PASS** |
| Add customer | `/customers` | **PASS** |
| Purchase invoice | `/purchase-invoices` | **PASS** — route loads PI directory |
| Sales invoice | `/sales-invoices` | **PASS** |
| Stock movement | `/stock-movements` | **PASS** |

---

## 13. Chrome screenshots (before / after)

| File | Notes |
|------|-------|
| `docs/_qa-artifacts/dashboard-reference/client-reference-attached.jpg` | Client authority |
| `docs/_qa-artifacts/dashboard-reference/before-1440-ar-light-20261209.png` | Before this pass |
| `docs/_qa-artifacts/dashboard-reference/after-1440-ar-light-20261209.png` | After (light) |
| `docs/_qa-artifacts/dashboard-reference/after-1440-ar-dark-20261209.png` | Dark cycle |
| `docs/_qa-artifacts/dashboard-reference/client-audit-geometry-20261209.json` | Measured geometry |

**Measured after (1440×900 AR):**

```json
{
  "sidebar": { "w": 220, "pct": 15.28 },
  "font": "Cairo",
  "kpiLeftToRight": ["السيولة المتاحة", "إجمالي المبيعات", "قيمة المخزون", "إجمالي الربح (تقديري)", "شحنات قادمة", "نواقص المخزون"],
  "midLeftToRight": ["sales-distribution", "sales-trend", "quick-actions"],
  "botLeftToRight": ["recent-ops", "shipments", "exchange-rates"],
  "overflowX": false
}
```

---

## 14. Test results

| Gate | Result |
|------|--------|
| `npx tsc --noEmit` | **PASS** (exit 0) |
| `npm run lint` | **PASS** with 2 pre-existing warnings in user WIP `receipts-payments-directory.tsx` |
| `npm run build` | **PASS** |
| `dashboard-sales-distribution.test.ts` | **PASS** |
| `dashboard-sales-trend.test.ts` | **PASS** |
| Full `npm test` suite | **NOT TESTED** this pass (targeted dashboard tests + typecheck/lint/build run) |
| Chrome E2E suite (Playwright) | **NOT TESTED** this pass; manual Chrome MCP used |

---

## 15. Remaining differences (honest)

1. **Header density** — live shell keeps language switch, breadcrumbs, Ctrl+K search, expanded user chip; mockup is simpler.  
2. **Mockup USD / EUR / GBP KPI+FX theater** — not replicated; annex pricing is USD↔EGP; UI shows EGP + honest USD rate only.  
3. **Empty sales / inventory / shipments** — live browser storage may show zeros; reference shows illustrative numbers.  
4. **Profit label** — “Gross Profit (est.) / إجمالي الربح (تقديري)” rather than unqualified “Net Profit”.  
5. **Nav IA** — product keeps grouped annex navigation (8 groups); mockup shows a flatter 9-item list.  
6. **Pre-existing React warning** — Next overlay can cite `items-store.ts` `emit` (“update while rendering”); not introduced by this dashboard pass.

---

## 16. Known limitations

- Frontend-only persistence (localStorage) — not multi-user server audit.  
- Gross profit remains an **estimate** until client FIFO/WAC decisions.  
- Exact commercial mockup font file is unknown; Cairo is the closest shipped family.  
- Turbopack required a **dev-server restart** for `globals.css` sidebar token to appear in Chrome (stale CSS chunk otherwise).

---

## Acceptance checklist

| # | Criterion | Status |
|---|-----------|--------|
| 1 | Direct compare vs client image | **PASS** |
| 2 | Layout closely matches | **PASS** (desktop) |
| 3 | Typography / font family | **PASS** (Cairo) |
| 4 | Icons closely match | **PASS** / **PARTIAL** (Lucide family) |
| 5 | Colors match tokens | **PASS** |
| 6 | Sidebar matches ~15.3% | **PASS** |
| 7 | Banner yacht | **PASS** |
| 8 | KPI cards | **PASS** |
| 9 | Charts | **PASS** |
| 10 | Panel positions | **PASS** |
| 11 | Data from real stores | **PASS** |
| 12 | Shortcuts work | **PASS** |
| 13 | AR RTL + EN LTR | **PASS** |
| 14 | Light + dark | **PASS** |
| 15 | Chrome E2E suite | **NOT TESTED** (manual Chrome **PASS**) |
| 16 | Other ERP intact | **PASS** (no unrelated module rewrites; user WIP preserved) |
| 17 | Build / regression gates | **PASS** (typecheck + lint + build) |

---

## Code touched this pass

- `src/app/globals.css` — sidebar width token  
- `src/lib/dashboard-sales-distribution.ts` (+ test)  
- `src/components/dashboard/product-categories-chart.tsx`  
- `src/components/dashboard/quick-shortcuts-card.tsx`  
- `src/components/dashboard/dashboard-kpi-card.tsx`  
- `src/components/dashboard/recent-operations-card.tsx`  
- `src/components/dashboard/exchange-rates-card.tsx`  
- `src/components/layout/dashboard-home.tsx`  
- `src/i18n/dashboard.ts`  
