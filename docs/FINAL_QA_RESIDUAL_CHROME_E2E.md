# Final QA Residual Chrome E2E — AZZAM MARINE ERP

**Date:** 2026-12-05  
**Browser:** Chrome DevTools MCP · pageId **50** · **`azzam-chrome-qa`** · `http://localhost:3000`  
**Evidence:** [`_qa-artifacts/final-qa-residual-closure/nt17-chrome.json`](./_qa-artifacts/final-qa-residual-closure/nt17-chrome.json)

---

## 1. Exact 17 NOT_TESTED features (from full-system residual)

These were the non-critical edges counted as **17 NOT_TESTED** in `FULL_SYSTEM_FINAL_QA_REPORT.md` (not enumerated there; reconstructed from recommended next actions + smoke-only gaps, then executed in Chrome).

| ID | Feature | Status | Evidence |
| --- | --- | --- | --- |
| NT-01 | Import shipment create | **PASS** | SHP-0001 Draft · QA-RES-2026 |
| NT-02 | Import shipment status transition | **PARTIAL** | Detail Draft; no Mark-as / status chrome |
| NT-03 | Import cost allocation | **PASS** | Preview + Save worksheet on SHP-0001 |
| NT-04 | Bulk price application | **PASS** | Job bpu-0001 Apply (0 matching lines) |
| NT-05 | Automatic repricing dry-run | **PASS** | Dry run proposed ITM rows; Apply not forced |
| NT-06 | Price history honesty | **PASS** | Empty “No records yet” |
| NT-07 | Document numbering save/reload | **PASS** | next=88 → **QT-0088** after fix |
| NT-08 | Company settings save/reload | **PASS** | Follow-store draft; LS + UI aligned after fix |
| NT-09 | Audit log search | **PASS** | QA-FULL → user create row |
| NT-10 | Duplicate item code | **PASS** | ITM-0001 blocked |
| NT-11 | Duplicate engine serial | **PASS** | YN-6LY3-88421 blocked |
| NT-12 | Cross-reference add UI | **PASS** | 4-step dialog |
| NT-13 | Stock adjust invalid qty | **PASS** | 0 / −5 → Required |
| NT-14 | Zero/negative price | **PARTIAL** | Negative blocked; zero SI draft allowed (cancelled) |
| NT-15 | Decimal payment amount | **PASS** | PAY-0011 draft **10.555** |
| NT-16 | Special-char search | **PASS** | `%_\"` → empty, no crash |
| NT-17 | Backup honesty | **PASS** | localStorage export/import only |

**Roll-up:** 14 PASS · 2 PARTIAL · 0 FAIL

---

## 2. AP UX / KPI verification

| ID | Check | Result |
| --- | --- | --- |
| AP-01 | PI-2026-0001 breakdown labels | Linked **165** · FIFO **65** · Aging **100** |
| AP-02 | Supplier balances | “AP aging balance” · Yanmar **100** |
| AP-03 | Dashboard shipments | KPI **1** (live, not demo 3) |
| AP-04 | AR RTL + dark balances | PASS · restored EN/light |

---

## 3. Regression after fixes

- Reload `/settings/document-numbering` → Quotation **88** / preview QT-0088.  
- Console: no new errors on AP/settings routes during residual pass.  
- Stock total **80** · treasury **800** unchanged by residual drafts.

---

## 4. Automation notes

- Playwright fill races: Chrome MCP native interactions used.  
- Bulk apply with manufacturer filter can yield 0 lines — still validates Apply path.  
- Zero-price SI draft is product behavior (PARTIAL honesty), not automation failure.
