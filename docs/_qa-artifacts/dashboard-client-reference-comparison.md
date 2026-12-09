# Dashboard vs Client Reference — Comparison Matrix

**Date:** 2026-12-09  
**Reference:** client-attached yacht dashboard mock (AR / RTL)  
**App:** live `DashboardHome` on `http://127.0.0.1:3482/dashboard`  
**Rule:** visual match + live stores only (no hardcoded KPI money)

| Component | Client Reference | Current (before this pass) | Required Correction | Status |
|---|---|---|---|---|
| Font family | Soft geometric Arabic UI sans (Cairo/Almarai character) | Was IBM Plex → restored **Cairo** as single AR+Latin family | Match reference letterforms | Done |
| Numerals | Latin `0–9` in KPIs | Arabic-Indic in `formatEgp` / `%` | Force `numberingSystem: "latn"` in money/% helpers | Done |
| Header | Avatar · bell · theme · date · wide search | Present (`Topbar` + `TopbarDate` + `GlobalSearch`) | Keep; desktop chrome already matches intent | Keep |
| Sidebar | Simplified 8 leaves + logout | Full annex nav (8 groups / 42 leaves) + sign-out | **Must keep full nav** (AGENTS / annex) — polish only | Keep routes |
| Logo | Circular mark on banner + sidebar | Official `azzam-marine-logo.png` | Keep official asset only | Keep |
| Banner | Luxury white yacht + navy scrim + brand + tagline | Yacht JPG present; extra greeting line | Remove greeting; strengthen brand type | Done |
| Date control | Period on banner / chrome | `DateRangeFilter` on banner (required) | Keep shared filter (not invent second picker) | Keep |
| KPI row | 6 equal cards, icon chips, trends | Live `buildDashboardKpis` (EGP) | Visual: icon end-aligned, larger value, 14px radius | Done |
| KPI currency | Mock shows USD | Live **EGP** via FX (honest) | Keep EGP — do not reintroduce USD mock figures | Keep live |
| Mid grid | Distribution · Trend · Quick actions | Same slots (`am-dash-mid-grid`) | Keep proportions | Keep |
| Quick actions | Customer · Supplier · Item / Movement · SI · PO | Item-first + PI | Reorder + PO instead of PI | Done |
| Recent ops | Table of docs | Live PI/SI period table | Keep live wiring | Keep |
| Shipments | Gauge + 3 counts + CTA | Live import-shipments store | Keep live zeros when empty | Keep |
| Exchange rates | Multi FX rows in mock | **USD/EGP only** (annex §27–28) | Keep single live USD row — no fake EUR/GBP | Keep |

## Explicit non-goals (conflicts with annex / prior QA)

- Do **not** hardcode reference mock money (`3,520` / `14,450` / …).
- Do **not** collapse sidebar to 8 mock leaves.
- Do **not** invent EUR/GBP “live” rates.
- Do **not** replace yacht banner with cargo ship.
