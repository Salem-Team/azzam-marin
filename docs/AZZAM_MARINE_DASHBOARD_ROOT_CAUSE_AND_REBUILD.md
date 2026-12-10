# AZZAM MARINE — Dashboard Root Cause & Rebuild

**Date:** 2026-12-10  
**Authority:** Client reference (`docs/_qa-artifacts/dashboard-reference/client-reference-rebuild-authority.jpg`, source attachment)  
**App under test:** `http://127.0.0.1:3456/dashboard`  
**Acceptance viewport:** 1600 × 900, Arabic RTL, light theme  

---

## 1. Why previous implementations failed

Previous passes treated the dashboard as a **scrolling document** and stacked CSS tweaks on top of a **flow page** (`.am-page--flow`). That produced:

| Failure mode | What happened |
|--------------|---------------|
| Vertical oversize | Full-page captures were ~1444px tall while the reference is a single viewport composition |
| Footer collision | Persistent Rootk footer (~55px) reduced `<main>` to ~797px, but panel `min-height`s still summed past that → internal scroll |
| Sidebar oscillation | Width bounced between 160 / 220 / 259px across docs without locking **15.4% of viewport** |
| Banner identity weak | Yacht photo filled the ribbon; navy brand slab was too soft → branding not readable vs reference |
| “PASS” from geometry JSON only | Audits claimed PASS from DOM order without a locked 1600×900 no-scroll composition |
| Tooling trap | Cursor `browser_take_screenshot` ignored device metrics (e.g. 1400×1444). Authoritative evidence is **CDP `Page.captureScreenshot` clip 1600×900** |

Root cause in one line: **the dashboard page architecture was flow + fixed panel mins, not a viewport-locked composition**, so cosmetic CSS could never match the client image.

---

## 2. Root causes identified (investigation answers)

1. **Route component:** `src/app/(erp)/dashboard/page.tsx` → `DashboardHome` (`src/components/layout/dashboard-home.tsx`).
2. **Dimension CSS:** `.am-dash-mid-grid` / `.am-dash-bottom-grid` / `.am-kpi-grid` in `src/app/globals.css` (previously hard `min-height: 248–268px`).
3. **Parent width:** `AppShell` sticky rail + `<main>` gutters; content `max-w-[var(--am-content-max)]`.
4. **Sidebar width:** Was `clamp(168px, 15.3vw, 220px)` → 13.75% @1600. Reference ≈ **15.4%**.
5. **RTL order:** Mid/bottom/KPI use forced `dir="ltr"` so visual LTR matches the mock (Liquidity left … Low stock right; Distribution \| Trend \| Quick; Recent \| Shipments \| FX). Correct; not the failure.
6. **Override stacking:** Yes — prior docs show repeated clamp/min-height edits without changing page flex model.
7. **Fonts:** Cairo loads (next/font). Closest soft-geometric match; exact mock webfont not licensed.
8. **Chart containers:** Fixed chart heights + panel mins forced overflow; empty states honest (no fabricated series).
9. **Wrong component:** No duplicate dashboard route; always `DashboardHome`.
10. **Duplicate layouts:** Only `(erp)/layout.tsx` → `AppShell`.

---

## 3. Components rebuilt / corrected

| Area | Change |
|------|--------|
| `dashboard/page.tsx` | Switched from `.am-page--flow` to `.am-dash-page` (fills `<main>`) |
| `dashboard-home.tsx` | Viewport-locked flex stack; banner block + mid/bottom flex shares |
| `dashboard-welcome.tsx` | Strong navy brand slab + yacht crop; Latin tagline lockup |
| `dashboard-kpi-card.tsx` | Compact cards; icon on visual right in RTL; rounded-square wells |
| `quick-shortcuts-card.tsx` | Denser 3×2 tiles that fill panel height |
| `shipment-status-card.tsx` | Smaller ring for compact bottom row |
| `dashboard-card.tsx` | Slightly tighter navy headers |
| `globals.css` | Sidebar 15.4vw; dash page fill; mid/bottom `min-height: 0` + flex share; reduced main padding on dash |

---

## 4. Font & typography

| Item | Result |
|------|--------|
| Family | **Cairo** (verified computed `font-family`) |
| Brand lockup | Latin `AZZAM MARINE` + `Marine Spare Parts • Global Trade` |
| Numerals | Western digits via shared format helpers |
| Limitation | Exact commercial mock font ID unknown / unlicensed → Cairo is closest available |

---

## 5. Sidebar corrections

- Token: `--am-sidebar-expanded: clamp(200px, 15.4vw, 246px)`.
- Measured @1600: **246px / 15.38%**.
- Routes, groups, permissions unchanged.
- Dense nested 8×43 nav remains (product IA ≠ flat 9-leaf mock) — honest limitation.

---

## 6. Banner corrections

- Asset: `public/brand/dashboard-welcome-banner.jpg` (luxury motor yacht).
- Hard navy gradient slab on the brand side; yacht biased to the open-water side.
- Official logo disk + English brand tagline (matches reference ribbon).
- `DateRangeFilter` retained (design-system mandatory on dashboard).

---

## 7. KPI corrections

- Six cards, one row @1600, forced LTR visual order: Liquidity → Sales → Inventory → Profit → Shipments → Low stock.
- Live data via `buildDashboardKpis` (EGP / counts — not mock USD theater).
- Icons on the **visual right** in RTL.

---

## 8. Chart / mid / bottom corrections

- Mid LTR: Distribution \| Trend \| Quick Actions (purchase invoice → `/purchase-invoices`).
- Bottom LTR: Recent \| Shipments \| Exchange (USD/EGP only).
- Panels flex-share remaining height; no internal main scroll @1600×900.

---

## 9. Layout corrections

| Metric @1600×900 | Value |
|------------------|-------|
| Sidebar | 246px (15.38%) |
| `<main>` height | 797px (topbar 48 + footer 55) |
| `.am-dash-home` height | 781px |
| Bottom row bottom | 837px |
| `main.scrollHeight > clientHeight` | **false** |
| Horizontal overflow | **false** |

---

## 10. Data-source verification

| Surface | Source | Honesty |
|---------|--------|---------|
| Liquidity | Treasury / finance stores | Live (e.g. 5,850,000 EGP) |
| Sales / profit / distribution / trend | Posted sales invoices | Empty-state when none posted |
| Inventory / low stock | Ledger + thresholds | Live (e.g. 17 shortages) |
| Shipments | Import shipments store | Zeros when empty |
| FX | Exchange rates store | USD/EGP only (annex) |
| Quick actions | Real routes | Purchase invoice unified workflow |

No fabricated EUR/GBP rates, USD KPI theater, or fake sales series.

---

## 11. Chrome screenshots (before / after)

| File | Role |
|------|------|
| `docs/_qa-artifacts/dashboard-reference/rebuild-before-1600-ar-light.png` | Pre-rebuild baseline |
| `docs/_qa-artifacts/dashboard-reference/rebuild-final-1600-ar-light.png` | **Final CDP 1600×900** |
| `docs/_qa-artifacts/dashboard-reference/rebuild-final-sidebyside.png` | Reference \| App |
| `docs/_qa-artifacts/dashboard-reference/rebuild-final-diff.png` | Absolute difference map |
| `docs/_qa-artifacts/dashboard-reference/rebuild-final-geometry.json` | Measured geometry |
| `docs/_qa-artifacts/dashboard-reference/client-reference-rebuild-authority.jpg` | Client authority copy |

---

## 12. Visual comparison evidence

Region mean absolute RGB diffs (reference resized 1600×900 vs final CDP shot) are **diagnostic only** — not a pass score:

- Header ~44, Banner ~78, KPI ~55, Mid ~65, Bottom ~46, Sidebar ~145 (IA density / nested nav).
- Overall ~67 — expected given empty live charts vs filled mock + ERP chrome (footer, lang, Ctrl+K).

Manual inspection of the CDP shot confirms: yacht banner + brand lockup, six KPI row, three mid panels including Quick Actions, three bottom panels, no vertical scroll inside main.

---

## 13. Test results

| Gate | Result |
|------|--------|
| `npm run typecheck` | **PASS** |
| `npm run lint` | **PASS** (0 errors; 2 pre-existing warnings in `receipts-payments-directory.tsx`) |
| `npm run build` | **PASS** |
| `npx tsx --test` dashboard sales distribution + trend | **PASS** (2/2) |
| Full `npm test` | 581/582 — **1 unrelated fail** in purchase invoices + AP (`binds a cashbox…`) — not introduced by dashboard rebuild |

---

## 14. Remaining differences (honest)

1. Mockup **USD** KPI theater vs product **EGP**.
2. Mockup EUR/GBP FX vs annex **USD↔EGP only**.
3. Mock flat 9 nav leaves vs product **nested 8×43** groups (sidebar denser when a group is expanded).
4. Empty / sparse charts until posted docs exist — empty chrome preserved.
5. Shell **Rootk footer** + richer topbar (lang, Ctrl+K) not present in the static mock.
6. `DateRangeFilter` on banner required by design-system rule (mock has no equivalent control).

---

## 15. Known limitations

- Frontend-local data only — not a server-backed BI dashboard claim.
- Cursor IDE screenshot tool may ignore CDP device metrics; use CDP clip captures for acceptance.
- Live server (`scripts/live-server.mjs`) runs full `next build` on each change — expect brief downtime during edits.
- Exact mock font family not verified as a licensed webfont; Cairo is the implemented match.

---

## Verdict

The dashboard was **rebuilt as a viewport-locked composition** (not another CSS patch on a flow page). At **1600×900 AR light**, Chrome/CDP evidence shows the client reference hierarchy (banner → 6 KPIs → mid trio → bottom trio), **15.4% sidebar**, **no main vertical overflow**, live data honesty, and passing typecheck/lint/build/dashboard unit tests.
