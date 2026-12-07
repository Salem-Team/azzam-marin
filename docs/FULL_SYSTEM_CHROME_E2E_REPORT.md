# Full System Chrome E2E Report — AZZAM MARINE ERP

**Date:** 2026-12-05  
**Browser:** Chrome DevTools MCP · pageId **50** · isolatedContext **`azzam-chrome-qa`**  
**Base URL:** `http://localhost:3000`  
**Artifacts:** [`_qa-artifacts/full-system-audit/`](./_qa-artifacts/full-system-audit/)

---

## 1. Route crawl

| Metric | Value |
| --- | --- |
| Routes visited | **44** |
| Pass (page loads, primary heading) | **44** |
| Fail | **0** |
| Source | `route-crawl.json` |

Includes all 43 nav leaves + `/purchase-invoices`.

---

## 2. Deep scenarios executed

| ID | Scenario | Actions | Result |
| --- | --- | --- | --- |
| C-01 | Users create | Add user QA-FULL-2026 | **PASS** — visible Active |
| C-02 | Spare open record | Click Open record → sp-001 | **PASS** |
| C-03 | Engine detail | `/marine-engines/eng-001` | **PASS** |
| C-04 | Quotation lifecycle | Draft→Sent→Accepted→To invoice | **PASS** — SI draft toast |
| C-05 | Cross-reference | Import/Export chrome | **PASS** |
| C-06 | Reports ×5 | Open each report leaf | **PASS** |
| C-07 | Treasury UI | Cashboxes + Banks | **PASS** 540 / 50 / 210 |
| C-08 | Supplier balances | Yanmar row | **PASS** AP 100 |
| C-09 | Customer balances | AR + surplus | **PASS** AR 0 |
| C-10 | Negative item create | Empty required names | **PASS** — blocked |
| C-11 | Dashboard reload | Console after hydration fixes | **PASS** — no hydration error |
| C-12 | SoT inspect | localStorage evaluate | **PASS** — snapshot written |

### Quotation convert detail (C-04)

1. `/quotations?qt=qt-0001` — QT-2026-0001 Draft USD 100  
2. **Mark sent** → toast “Quotation marked sent.” Status Sent  
3. **Accept** → toast “Quotation accepted.” Status Accepted  
4. **To invoice** → dialog warehouse Main + Cash → **To invoice**  
5. Toast: **“Sales invoice draft created from quotation.”** Convert button removed  

---

## 3. UI matrix (same session)

| Config | Result |
| --- | --- |
| Mobile 390×844 touch | Bottom nav + More drawer; no blank page |
| Tablet 768 | Layout OK |
| Dark `/finance` | Readable (navy surface / light text) |
| Arabic RTL | `html[dir=rtl]`; restored EN/LTR |

---

## 4. Console / stability

| Issue | Initial | After fix |
| --- | --- | --- |
| Dashboard hydration KPI | FAIL | **cleared** |
| Categories legend 90/91 | FAIL | **cleared** |
| getServerSnapshot loop | warn on 3 routes | **fixed in stores** |

---

## 5. Prior Chrome evidence reused (not substituted)

Integrated commercial cycle + accounting Annex E2E in the **same** `azzam-chrome-qa` context remain valid closing baselines (treasury 800, stock, STK-0001). Full-system audit reconfirmed SoT and extended module smoke.

---

## 6. Automation notes

- Playwright fill races on React controlled fields: use Chrome MCP native interactions.  
- `/quotations/QT-…` 404 is **not** a product nav defect (`quotationsHref` uses query highlight).
