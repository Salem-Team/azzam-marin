# Full System Performance Report — AZZAM MARINE ERP

**Date:** 2026-12-05  
**Environment:** Local Next.js `localhost:3000` · Chrome isolated `azzam-chrome-qa` · macOS  
**Architecture:** Frontend-only · localStorage dataset (QA session, not synthetic multi-GB)

---

## Scope & limits

- **Not claimed:** concurrent multi-user load, CDN latency, server RPS, or Lighthouse CI scores.  
- Measurements are observational (navigation feel + gate timings), not fabricated load-test numbers.

---

## Dataset size (session)

| Store key family | Approx. scale |
| --- | --- |
| Domain keys present | **28** `azzam-marine:*` keys |
| Warehouse balances | 5 rows |
| RP vouchers | 10 posted |
| Sales invoices | 3 |
| Purchase invoices | 2 |
| Activity feed | FE local |

---

## Observations

| Area | Method | Result |
| --- | --- | --- |
| Initial/nav to leaves | 44-route crawl | All routes rendered; no blank hangs |
| Dashboard after hydration fix | Reload + console | No hydration recovery storm |
| Unit suite | `npm test` | **445** tests in ~8s |
| Typecheck | `tsc --noEmit` | ~5s pass |
| Production build | `npm run build` | pass |
| Modal open/close (convert QT) | Chrome | Immediate; toast feedback |
| Large-table stress | Not forced | Dataset small; no freeze observed |

---

## Bottlenecks / notes

1. **SSR vs client stores:** Mount gates add a brief zero-state paint on dashboard KPIs/categories — preferred over hydration errors.  
2. **Derived finance selectors:** Recompute on render from stores; acceptable at current dataset size.  
3. **getServerSnapshot instability (fixed):** Previously risked update loops on pricing/settings routes.

---

## Verdict

**Acceptable** for FE demo / single-browser ERP session scale. Re-measure after backend and larger catalogs.
