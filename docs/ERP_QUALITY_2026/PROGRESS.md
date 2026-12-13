# Progress — ERP Quality 2026

## 2026-12-13

**Done**
- Requirements maps for Annex 01 (378 rows), Annex 02 (309) and Annex 03 (45), merged in `BUSINESS_REQUIREMENTS_MAP.md`.
- `MODULE_DEPENDENCY_MAP.md`, built from the real store imports. One draft claim (G2) was proven wrong by the code and corrected.
- Fixed with regression tests: EQ-01, EQ-02, EQ-04, EQ-05, EQ-08. EQ-02, EQ-05 and EQ-08 were also checked in the browser.
- Recorded as blocked: EQ-03 (closed-year posting, CDR-03).
- `CLIENT_DECISIONS_REQUIRED.md`, CDR-01…08. This includes the purchase-returns scope conflict between Annex 03 and the older out-of-scope documents.
- Remediation register and progress updated for DI-N1 residual (batch 14) and AM-11 (batch 15).

**Files touched outside the docs**
- `browser-entity-store`, `approvals-store`, `partners-capital-store`, `transaction-feedback-store`, `item-documents-store`, `supplier-documents`, `users-settings-store`, `stored-data-health`
- `storage-transaction`, `cross-tab-store-bridge`
- `automatic-repricing-overview`
- `expenses-store`: the other developer's committed file, which had no uncommitted changes. A minimal three-call change.
- `finance-hub`, `treasury-account-details`, `finance-overview`, `finance-charts`, `i18n/finance-hub`
- Backups are in `/private/tmp/claude-501/s/787726251398/b14`–`b17`.

Nothing has been committed.

## 2026-12-13 (W1)
- W1 purchasing chain run through the UI. Money, stock, aging and statement reconcile.
- Fixed EQ-09 (receipt cents) and EQ-10 (statement cents); browser-checked.
- Recorded EQ-11 (demo document counters), EQ-12, EQ-13.
- Files: `goods-receipts-shared.tsx`, `supplier-details-view.tsx`; backups in `b18`.
- Gates: 1076/1076, tsc, eslint, build all green.

## 2026-12-13 (W2)
- W2 sales chain run through the UI, including an advance, a linked part receipt, a refused over-collection and an unlinked FIFO receipt.
- Fixed EQ-14 (invoice page ignored on-account receipts) and EQ-15 (customer statement cents); browser-checked AR and EN.
- Recorded EQ-16, EQ-17 (AP twin of EQ-14, to verify), EQ-18.
- Files: `sales-invoices-hub.ts` (also edited by the other developer; my change is limited to the financials and the open-balance helper), `sales-invoice-details-view.tsx`, `sales-invoice-form-dialog.tsx` (two lines), `i18n/sales-invoices-hub.ts`, `customer-details-view.tsx`, one expectation in `sales-invoices-hub.test.ts`. Backups in `b19`.
- Gates: 1078/1078, tsc, eslint, build all green.

## 2026-12-13 (EQ-17)
- Confirmed and fixed the purchase-invoice twin of EQ-14 (page, list badge, overdue, AP dashboard now apply unlinked payments FIFO).
- Files: `purchase-invoices-hub.ts` (also edited by the other developer; my change is one helper and four call sites), `purchase-invoice-details-view.tsx` (memo dependency and two Pay-button conditions). Backups in `b20`.
- Gates: 1080/1080, tsc, eslint, build all green.

## 2026-12-13 (W6)
- Ran W6 in the browser: transfer (over-quantity refused, 8 posted), spot stocktake with a transfer between count and posting; the adjustment is applied as a delta against the live balance. Item page, movement log, inventory report and dashboard all reconcile (19 units, USD 228, 11,058 EGP).
- No code change. Recorded EQ-19 (enabled Post on an over-quantity transfer, silent no-op) and EQ-20 (random transfer number; no annex rule).
- Data restored from the snapshot (29 keys, RTL, 2,425 EGP).

## 2026-12-13 (W8)
- Ran W8 in the browser: seeded stock, a cash USD sale and a return; every dashboard KPI equals the page it summarises, and the period filter behaves.
- Fixed EQ-21 (liquidity and shortages tiles opened pages without their figure; SSR placeholders had drifted) with one shared href map, and EQ-22 (inventory report short/out ignored never-stocked items) in `inventory-reports-hub.ts`. Backups in `b21`.
- Gates: 1085/1085, tsc, `eslint src` (4 old warnings), isolated build all green. Whole-repo lint now fails only on `.claude/worktrees/sds-gtm` (another session).
- Data restored from the snapshot (29 keys, RTL, 2,425 EGP).

## 2026-12-13 (DI F13–F15)
- Fixed the three restore defects from the 2026-12-12 assessment (EQ-23 to EQ-25): a restore now removes keys created after the backup, blocks the restoring page from writing until it reloads (the restore row is logged after the reload), and refuses files with damaged values. Confirm text updated (EN/AR). Backups in `b22`.
- New test `browser-backup-restore-f13-f15.test.ts` (7; 5 fail on the old code). Gates: 1092/1092, tsc, eslint on changed files, isolated build green.
- Browser run on :3518 passed; data restored (29 keys, RTL, 2,425 EGP).
- Not covered: images and documents in IndexedDB are not part of the backup (unchanged).

## 2026-12-13 (EQ-16)
- Fixed EQ-16 at the source pattern: 233 button and link labels hidden with `hidden <bp>:inline` now use `max-<bp>:sr-only` (89 files, class change only; originals in `b23`). New test `a11y-responsive-labels-eq16.test.ts` scans every `.tsx` so the pattern cannot come back.
- Gates: 1095/1095, tsc, `eslint src` (4 old warnings), isolated build green. Browser at 375 px and 1280 px passed; data restored.
- Not covered: icon-only buttons that have no text at all (a different pattern) were not swept beyond the four pages checked, which had none.

## 2026-12-13 (W3)
- Ran W3 (sales return after partial receipt) in the browser: money, stock, reports and dashboard all agree. Damaged returns stay out of stock and their cost stays in COGS; the customer surplus is shown, with no cash refund (outside Annex §10.3).
- Fixed EQ-26 (React #418 on /sales-returns: the hub now waits for `ready`) and EQ-27 (the post log said "sellable restocked" when nothing was). Recorded EQ-28 (no inline over-quantity warning). New test `sales-returns-w3-eq26-eq27.test.ts` (3; all fail on the old code). Originals in `b24`.
- Gates: 1098/1098, tsc, `eslint src` (4 old warnings), isolated build green. Browser re-check passed; data restored.
- To read the full hydration message, a dev copy was run on :3519 (`remediation-dev` entry in the untracked `.claude/launch.json`).

## 2026-12-13 (accessibility sweep)
- Swept 66 routes at 1280 and 375 px and 27 create dialogs in the browser, plus a source scan. Page bodies were already clean (after EQ-16); the defects were in shared dialog parts and forms.
- Fixed EQ-29 (dialog close X unnamed in every dialog), EQ-30 (English-only icon labels, unnamed item status switch), EQ-31 (unlabelled text fields in 15 form wrappers, through a new `useFieldLabel` hook), EQ-32 (mobile drawer let focus escape; wrong name), EQ-33 (hidden file inputs in the tab order). Recorded EQ-34 (English landmark labels). New test `a11y-control-names-sweep.test.ts` (8). Originals in `b25` (13 field files were recovered from the isolated build copy after a backup step missed them; diffs checked line by line).
- Gates: 1106/1106, tsc, `eslint src` (4 old warnings), isolated build green. Browser re-check passed; data restored.

## 2026-12-13 (W4)
- Ran W4 in the browser: shipment → mixed-method worksheet (USD freight by quantity, EGP customs by value) → review, return with note, approve → final cost on item → profit, valuation, dashboard. Annex §33 steps all pass; the numbers reconcile.
- Fixed EQ-35 (item pages rounded unit costs to whole dollars; raw float in the activity text) and EQ-36 (shipment shown by store id, no link). EQ-37: the items / spare-parts stock value and the Arabic dashboard hint now name their cost basis and say estimate. Recorded EQ-38. AM-33 / D5 reproduced and left BLOCKED (COST-01); no cost basis chosen. New test `import-landed-cost-w4-eq35-eq36.test.ts` (13). Originals in `b26`.
- Gates: 1119/1119, tsc, `eslint src` (4 old warnings), isolated build green. Browser re-check passed; data restored.

## 2026-12-13 (W9)
- Ran W9 in the browser: fiscal years, overlap check, pre-close checks, close at 2025-12-31, snapshot, opening into FY2026, then a document dated inside the closed year.
- Fixed EQ-40 (a back-dated close froze today's cash and bank, so FY2025 carried cash that arrived in 2026 into the FY2026 opening), EQ-41 (pre-close checks now also warn on draft expenses, draft returns and unapproved landed cost), EQ-39 (KPI footer wording). Recorded EQ-42. EQ-03 reproduced in the UI and left BLOCKED (CDR-03): no warning or block added. New test `fiscal-close-w9-eq40-eq41.test.ts` (6). Originals in `b27`.
- Gates: 1125/1125, tsc, `eslint src` (4 old warnings), isolated build green. Browser re-check passed; data restored.

## 2026-12-13 (W5)
- Ran W5 in the browser: rate validation, new rate, repricing prompt, apply, back-dated rate, Later, FX exclusion, rule preview.
- Fixed EQ-43 (price history recorded the new rate as the old one) and EQ-44 (the prompt and toast did not count the catalog EGP prices that confirming rewrites). New test `fx-reprice-w5-eq43-eq44.test.ts` (5). Originals in `b28`.
- Gates: 1130/1130, tsc, `eslint src` (4 old warnings), isolated build green.
- Data incident: the second restore cleared the isolated :3518 origin before checking its snapshot (the first restore had removed the snapshot key). The app reseeded defaults; the test receipt RCT-0001 (USD 50, 2026-02-16) is gone, so the "29 keys / 2,425 EGP" baseline no longer applies to that origin. The user's own app (:3456) was not touched.

## Next
1. Bulk price updates (§30) in the browser.
2. EQ-34 landmark labels in Arabic (one shared label, about 70 files).
