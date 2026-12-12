# UI/UX Audit

> **Audit date:** 2026-12-11 · **Baseline:** `a25ed08` (production build). Viewports: 800×600, 1440×900 (EN and AR), 375×812 mobile (AR). Light mode. Dark mode exists (toggle present) but was **not** audited in this pass.
> The design system (`docs/design-system/`, *Precision Marine Enterprise*) is the yardstick. A good-looking screen was never taken as evidence that its data is correct.

## 1. Visual consistency

| Aspect | Finding | Status |
|---|---|---|
| Brand / logo | Official logo used in sidebar, hero, favicon | OK |
| Palette | Light workspace, navy sidebar and title tabs, blue actions, selective red for alerts — matches the design system | OK |
| Typography | Consistent family and weights; Arabic renders cleanly (Cairo-style) | OK |
| Cards | Equivalent dashboard cards share structure and heights in a row | OK |
| Icons | Lucide throughout; consistent sizing | OK |
| Tables | Consistent header styling, status pills (Draft amber / Posted green) | OK |
| Component reuse | 31 directory pages are copy-paste; small spacing and toolbar differences are likely to drift (engineering view) | Risk |

## 2. Defects observed in the browser

| ID | Screen | Issue | Severity |
|---|---|---|---|
| AM-30 | Dashboard KPIs | Money values ellipsis-truncated at 1440×900 (EN: liquidity, sales, inventory, profit). AR: "…2,425 ج.م" shown for 5,852,425 — leading digits hidden, so the figure reads as a different number. Violates "no silent truncation". _0.7.31 claims a fix (container-query layout); not re-verified here_ | P1 |
| AM-30 | Dashboard at 800×600 | All KPI values collapse to "EG…" | P1 (same root) |
| AM-10 | Sales invoice edit | Second save blocked by a false "updated in another tab" banner + persistent toast | P1 |
| AM-55 | Sales invoice post failure | Same error shown 3 times (top banner, toast, bottom toast); an earlier error toast persists after a later success | P2 |
| AM-46 | Sales invoices | Date-range chip shows "1 Dec – 31 Dec 2026" while Jun–Nov invoices are listed ("37 of 37") — the control misrepresents the filter state | P2 |
| AM-16 | Customer balances | AR aging filtered by the page range (looks complete but is partial); column header reads **"AP aging balance"** on the customer (AR) page | P1 / P3 |
| AM-54 | Exchange-rate card | "Last update: 1 Jan 2026" on 11 Dec 2026 with no stale warning; history rows labelled only by date under a USD flag; the seed note "demo rate — not live market data" is not displayed | P2 |
| AM-01 / D-DSH-05 | Dashboard | No "demo data" badge anywhere, although all sales, AR and shipment figures come from the demo pack | P0 (data) |
| AM-17 | Dashboard | KPI labelled "Net Profit / صافي الربح" shows a gross estimate | P1 |
| AM-50 | Mobile lists | Sales invoices at 375 px: a horizontally scrolling desktop table (total, status and actions off-screen); invoice numbers wrap ("SI-REF-" / "037"); five filter dropdowns show only "الكل" with no visible label | P2 |
| AM-63 | AR mode | Hero subtitle "Marine Spare Parts • Global Trade" stays English; some hard-coded English headers in import-shipment detail and cash-flow ("Bucket") | P3 |
| — | Invoice create form | No live invoice total or available-stock hint while entering lines; "Add item" next to the line picker opens *create new item*, not *pick item* (easy to mis-click) | P2 (UX) |
| — | Cash sale | No cashbox selector (the main cashbox of the invoice currency is used implicitly) | P3 (UX; see AM-34 failure mode) |

## 3. User experience review

| Area | Assessment |
|---|---|
| Navigation | 8 groups / 43 leaves; Items and Spare Parts separate as required; sidebar expand state persists; mobile bottom nav + "More" drawer present. Good |
| Information hierarchy | Dashboard hierarchy is clear (hero → KPIs → charts → operations). Pages carry short honesty notes ("Browser-local only…") — appropriate |
| Forms | Dialog forms are compact and consistent, with inline validation messages for store errors. Missing: running totals, stock hints, confirmation on irreversible actions (cancel posted invoice, bulk apply, FY close — AM-40) |
| Tables | Readable, consistent; row actions visible; export per row. Dense lists lack column chooser and pagination (fine at demo scale; not at annex scale) |
| Search | Global topbar search covers item / part number / supplier; cross-reference codes not searched (AM-45); invoice/quotation item pickers search code + name only |
| Filters | Rich filters; the date range is sometimes not applied (AM-46) or applied where an as-of date is needed (AM-16) |
| Feedback | Success toasts plus a sticky transaction-feedback panel; error duplication (AM-55) |
| Empty / loading states | Empty states present; skeletons not observed (client stores hydrate fast at demo scale) |
| Honesty messaging | WhatsApp/email unavailable dialogs, users page "browser-only — nav preview, not server permissions", returns page "not a server ledger" — **good practice**. The backup page's disclaimer is not rendered (AM-36) |

## 4. Arabic experience

| Check | Result |
|---|---|
| RTL mirroring of shell, sidebar, tables, charts | OK |
| Arabic font rendering, no clipping in nav | OK |
| Mixed AR/EN content (codes, part numbers) | OK; bidi on truncated money is broken (AM-30) |
| Currency formatting | "ج.م" suffix in AR, "EGP" prefix in EN — consistent |
| Dates | Arabic month names, Latin digits — consistent with `format.ts`; 12-hour clock in "last update" |
| Validation messages | Localized |
| Translation completeness | EN/AR key sets equal (~3,100); a few hard-coded EN strings (AM-63) |

## 5. Dashboard-specific

| Item | Finding |
|---|---|
| KPI accuracy | Not accurate as business figures: demo-based (AM-01), partial inventory valuation (AM-05), gross labelled net (AM-17), 5 annex KPIs missing (AM-18) |
| Chart correctness | Sales distribution donut and monthly trend render demo sales; the trend's "Profit" line is sales − purchases (AM-17); December bar is a partial month without marking |
| Legends | Donut + legend as one layout; legible in EN and AR |
| Date range | Present in the hero; KPI recomputation not re-verified in this pass |
| Quick shortcuts | Six working links |
| Recent operations | Lists demo invoices (SI-REF-*) as real operations |
| Shipment status | 7 in transit / 3 arrived / 1 delayed: all demo shipments; the KPI says 8 incoming vs 7 in transit on the card (AM-62) |
| Exchange rates | Stale / unlabelled (AM-54) |
| Responsiveness | Truncation at 800 and 1440 widths (AM-30) |

## 6. UI/UX verdict

The visual layer is the strongest part of the product. It is coherent, on-brand, bilingual, RTL-correct and responsive at shell level. The UX defects that matter are those that **misrepresent data**: truncated money, filters that do not filter, an unlabelled demo dashboard, and gross profit labelled "net". The other priority is the broken second save. Mobile dense lists need a card layout per `RESPONSIVE_COMPONENTS.md`.
