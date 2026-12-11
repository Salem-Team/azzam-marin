# Phase 0 — Browser evidence

- **Build:** production (`npm run build` → `next start -p 3499`), version `0.7.33`, HEAD `fea0ef7` plus the uncommitted Phase 0 tree.
- **Date:** 2026-12-11.
- **Browser:** the in-app Claude browser, two tabs on the same origin, so they share localStorage.
- **Environment:** the user's own server on port 3456 was not touched. My 3499 server was stopped afterwards.
- **Method:** values were read from the DOM and from localStorage with page scripts after real clicks. Screenshots were taken during the run; they are not stored in the repository.

## B1 — Fresh browser (PH0-01, PH0-10)

**Step.** All localStorage was cleared except preferences, then the page was reloaded at `/dashboard` in AR, light mode.

**Result:**
- No `[data-demo-banner]`.
- The only stored keys are master data (customers, items, suppliers, warehouses, exchange rates), empty cashbox/bank records and the purchase/receipt stores. There is no sales-invoice, shipment or warehouse-stock key.
- KPIs:

  | KPI | Value |
  |---|---|
  | Available liquidity | 0 EGP |
  | Total sales | 0 EGP |
  | Inventory value | 0 EGP |
  | Net profit | 0 EGP |
  | Incoming shipments | 0 |
  | Low stock | 17 |

  Low stock 17 is correct: catalog items with zero stock.

## B2 — Real records created through the UI

Sales invoices → Create invoice, run twice: customer CUS-ALEX, warehouse WH-MAIN, item ITM-0001. This created drafts **SI-2026-0001** (notes "REAL-1") and **SI-2026-0002** (notes "REAL-2"), both USD 18.

## B3 — Multi-tab concurrency (RT-03, PH0-18 to PH0-21)

Tab A is `seed`; tab B is `tab-1`. Both were on `/sales-invoices`.

**Starting point.** Tab B opened SI-2026-0001 and typed " B-edit". The text was left unsaved, so the form is dirty.

**C — different record (PH0-20).** Tab A edited SI-2026-0002, appended " A1" and saved. Storage then held SI-0002 = "REAL-2 A1".
- Tab B showed no `[data-load-latest]` and no alert.
- Tab B's textarea still read "REAL-1 B-edit".

Result: **no false conflict.**

**A — same-tab second save (PH0-18).** Tab A reopened SI-0002, appended " A2" and saved. Storage held "REAL-2 A1 A2".
- The dialog closed.
- No conflict banner appeared.

Result: **the second save works.**

**B — real conflict (PH0-19).** Tab A opened SI-0001, appended " A-saved" and saved. Storage held "REAL-1 A-saved".
- Tab B immediately showed the banner, with a "Load latest version" button:
  > عُدّلت هذه الفاتورة في نافذة أخرى. لن يُسمح بالحفظ فوق النسخة الأحدث. حمّل أحدث نسخة ثم أعد تعديلاتك.
  >
  > (This invoice was modified in another window. Saving over the newer version is not allowed. Load the latest version, then re-apply your changes.)
- Clicking **Save** in tab B was blocked. The toast read:
  > تم حفظ نسخة أحدث من هذه الفاتورة في نافذة أخرى. لم يُحفظ تعديلك حتى لا تُستبدل النسخة الأحدث. اختر «تحميل أحدث نسخة» ثم أعد تعديلاتك.
  >
  > (A newer version of this invoice was saved in another window. Your change was not saved so the newer version is not overwritten. Choose "Load latest version", then re-apply your changes.)
- Storage still held "REAL-1 A-saved".

Result: **no silent overwrite.**

**D — recovery (PH0-21).**
1. In tab B, "Load latest version" replaced the form with "REAL-1 A-saved" and cleared the banner. *Observation:* the first click on the button did nothing; the second worked. This was seen once and not reproduced (risk R-8).
2. Tab B appended " B-redo" and saved. Storage held "REAL-1 A-saved B-redo", so both edits survive.
3. Tab A was reloaded. Its list shows both invoices, and opening SI-0001 shows "REAL-1 A-saved B-redo" with no banner.

## B4 — Entering the demo workspace (PH0-02 to PH0-04, PH0-09, PH0-22)

**Before entering.** A snapshot of the 13 real `azzam-marine:*` business keys was saved to sessionStorage.

**Entering.** Settings → Backup → **Open demo workspace** opens a confirmation dialog first:
> يعاد تحميل التطبيق في مساحة عرض منفصلة…
>
> (The app will reload in a separate demo workspace…)

After confirming, the page reloaded with workspace flag = `demo`, 12 `demo-ws:` keys and the banner shown.

**Real data unchanged.** Of the 13 real keys, only `client-activity:v1` changed. The new entry is:
- action `load`
- summary "Opened the demo workspace (real records untouched)"
- actor "Ahmed Azzam"
- time `2026-12-11T15:11:50.551Z`

This is the intended audit entry (AGENTS rule 17a). No business key changed.

**Tab B.** It reloaded by itself: its JS marker was gone and the demo banner was shown. It listed 37 demo invoices and no SI-2026-0001.

**Demo dashboard:**

| KPI | Value |
|---|---|
| Liquidity | 5,850,000 EGP |
| Sales | 437,349 EGP |
| Inventory | 263,729 EGP |
| Profit | 172,781 EGP |
| Shipments | 8 |
| Low stock | 13 |

**Backup page inside the demo:**
- Export and Import are disabled, with the note "Backup and restore are unavailable in the demo workspace."
- The "Open demo workspace" button is not shown.

## B5 — Exiting the demo workspace (PH0-05, PH0-08, PH0-10)

**Exit dialog.** It shows this report:

| Record type | Demo records to discard | Real records kept |
|---|---|---|
| Sales invoices | 37 | 2 |
| Sales returns | 0 | 0 |
| Receipts & payments | 0 | 0 |
| Import shipments | 11 | 0 |
| Purchase orders | 0 | 0 |
| Purchase invoices | 0 | 0 |

**After confirming:**
- The flag is removed and 0 `demo-ws:` keys remain.
- The notice read "حُذف 15 من مدخلات تخزين العرض. السجلات الحقيقية دون تغيير." ("15 demo storage entries removed. Real records unchanged.")
- Compared with the snapshot, every real business key is byte-identical. Only `client-activity` gained the enter/exit entries; `preferences` is shared by design.
- Tab B reloaded by itself into the real workspace and lists only SI-2026-0002 and SI-2026-0001.
- The real dashboard is back to 0 for liquidity, sales, inventory and profit.

## B6 — Token-affected pages and buttons (PH0-14 to PH0-17)

**Probe.** Each page was loaded at 1280×800 in a hidden iframe. Every visible button with white text was checked for its computed background. "Invisible" means white text on a transparent background.

**Pages:**
- /settings/company, /settings/document-numbering, /settings/hardware, /settings/users, /settings/languages, /settings/backup
- /import-costs, /purchase-invoices, /stock-transfers, /marine-engines, /reports/inventory

| Mode | Invisible buttons | Primary button background |
|---|---|---|
| Light, AR (RTL) | 0 on all 11 pages | rgb(8, 102, 198) (`--am-blue-700`): company/numbering/hardware Save, Add user, Import-costs "Approve landed cost" and "Post to warehouse stock", Create purchase invoice, Confirm transfer |
| Dark, EN (LTR) | 0 on all 11 pages | rgb(59, 130, 246) (`--am-blue-700` dark value) |

**Functional check.** In dark/EN, Company Save showed the toast "Company profile saved." The settings card background is rgb(18, 31, 51). Before `--am-surface-base` was mapped to `--am-surface-raised`, it rendered transparent.

**Contrast (WCAG):**

| Pair | Ratio |
|---|---|
| White on #0866c6 (light) | 5.64 : 1 |
| White on #3b82f6 (dark) | 3.68 : 1 |
| `--am-text-link` light | 5.64 : 1 |
| `--am-text-link` dark | 7.77 : 1 |

The dark ratio is below AA for normal text. It is the design system's own dark `--am-blue-700`, used by about 98 other primary buttons; see R-6.

**Hover.** A `hover:--am-action-primary-hover` that I briefly added was removed again: white on #1688f5 is only 3.57:1.

## B7 — Responsive and duplicate load (PH0-02, PH0-03)

Mobile viewport 375×812, EN, dark.

- `/settings/backup` → Open demo workspace → confirm.
  - Horizontal overflow: 0 px.
  - The banner is 67 px tall and wraps onto 3 lines.
  - The "Exit demo" link is visible.
  - The bottom nav is intact.
- The demo pack installed fresh with **37** invoices (not 74).
- The exit report again showed 37 demo invoices to discard and 2 real invoices kept. Exit returned to the real workspace with 0 demo keys and 2 real invoices.
- Viewport reset to desktop; the test origin's preferences were restored to AR/light.

## Not run in the browser

| Check | Status | Covered by |
|---|---|---|
| Legacy cleanup UI (pre-0.7.33 data in real keys) | NOT RUN in the browser | `demo-legacy-refusals.test.ts`, `demo-legacy-cleanup.test.ts` |
| Backup export download and file-picker restore | NOT RUN in the browser | `storage-workspace.test.ts`. A successful restore now also reloads every tab. |
| Purchase-invoice create dialog across two tabs | NOT RUN in the browser | See R-3 |
