# Remediation 2026: progress log

Baseline: `docs/ASSESSMENT_2026-12-12/README.md`, snapshot of 11:58 EET on `phase-0-hardening` @ `8f140f9`. Defect status lives in [`MASTER_DEFECT_REGISTER.md`](MASTER_DEFECT_REGISTER.md).

## Working-tree safety (2026-12-12, 15:12 EET)

- **Branch:** `phase-0-hardening`. HEAD is `8f140f9`, the same as the assessment.
- **Working tree:** 329 changed or untracked paths, uncommitted. This includes another developer's "dashboard-style modules" work, which was last edited at 12:35, after the assessment snapshot.
- **What this work did not do:** nothing was reset, cleaned, stashed, reverted, committed or pushed. No annex or governance file was touched.
- **Dev server:** a `next dev` server from another session is running on :3456 against this folder. It was left alone.
- **Browser checks:** these run against an isolated production build in the session scratchpad (`remediation-prod`, :3518), which has its own localStorage. No test data was written into the shared dev workspace.

### Files changed by this remediation

Every edit is a focused hunk.

- `src/lib/automatic-repricing-store.ts`
- `src/lib/items-store.ts`
- `src/i18n/automatic-repricing-hub.ts`
- `src/lib/purchase-invoices-store.ts`
- `src/i18n/import-finance.ts`
- `src/lib/receipts-payments-store.ts`
- `src/lib/sales-invoices-store.ts`
- `src/lib/sales-reports-hub.ts`
- `src/components/purchasing/supplier-payment-dialog.tsx`
- `src/components/finance/receipts-payments-directory.tsx`
- `src/components/reports/financial/fin-dialogs.tsx`
- `src/lib/cashboxes-store.ts`
- `src/lib/bank-accounts-store.ts`
- `src/i18n/financial-reports.ts`
- `src/i18n/sales.ts`
- `.claude/launch.json`: adds the `remediation-prod` entry only

Several of these files also contain the other developer's uncommitted changes. Those hunks were not modified.

**New files:**
- 4 test files: `fx-reprice-egp-only`, `pi-void-after-receipt`, `invoice-effective-outstanding`, `treasury-guards-remediation`
- `docs/REMEDIATION_2026/*`

### Concurrent commit during batch 1 (15:16 EET)

Another developer committed **and pushed** `97060ad` "Release 0.7.38: purchase orders merged into purchase invoices" to `origin/phase-0-hardening` while this work was in progress. Because that commit staged the whole working tree, it also contains part of this remediation:
- the NEW-BLA-01/02 and D1 fixes, with `fx-reprice-egp-only.test.ts` and `pi-void-after-receipt.test.ts`
- an early, partial version of the `receipts-payments-store` / `sales-invoices-store` / `purchase-invoices-store` edits

The rest of batch 1 is still uncommitted on top of `97060ad`: B5/D2, AM-34, NEW-BLB-02, the 2 remaining test files and these docs. This remediation did not commit, push or rewrite anything.

**Working tree now:** 12 modified files and 4 untracked paths, all from this remediation.

## Phase A, batch 1: financial integrity

| Defect | Result | Evidence |
|---|---|---|
| NEW-BLA-01/02 (P1) | FIXED-UNIT | Old code: 3 of 4 tests fail (EGP-only list and catalog price 3,000 → 0). New code: 4 of 4 pass. Expected values: 140 × 52 = 7,280 still converts; 3,000 is kept |
| D1 (P1) | FIXED-UNIT | Old code: void accepted with 3 units received. New code: refused with `goods-received`, and AP 120, stock 103 and the posted status are unchanged. After the receipt is reversed, the void works and the balance returns to 0 |
| B5 / D2 (P1) | PARTIAL | J7 shape: credit invoices 300 + 300 with an unlinked receipt of 400 give effective amounts 0 / 200, which equals the aging figure. A second collection on SI-1 is refused. `customerReceivable` = 200 (was 600). PI 600 with an unlinked payment of 100 gives 500, which equals AP aging. Old code: 4 of 6 tests fail |
| AM-15 (P1) | PARTIAL | The double payment is refused. The forbid-or-advance question is still BLOCKED by CD-03 |
| AM-34 (P2) | FIXED-UNIT | An EGP cash sale with no active EGP cash box is refused before any voucher is created. Voucher count, draft status and stock (100) are unchanged |
| NEW-BLB-02 (P2) | FIXED-UNIT | Deactivating a cash box holding 5,500 is refused; an empty one can be deactivated. A bank account with 250 is refused |

**Gates after batch 1**
- `npm test`: **982 / 982 pass** (962 at the assessment).
- `tsc --noEmit`: clean.
- `eslint` on the touched files: 0 errors. There are 2 pre-existing warnings in `receipts-payments-directory.tsx`.
- `next build` on the isolated copy: passes.

**Browser verification** (isolated production build on :3518, real UI clicks, 1024 px)
- **D1, Arabic.** Direct PI PI-2026-0001 created through the 4-step wizard (Yanmar, ITM-6LY2-OF, 10 × 12 = USD 120) and posted. GR-0012-2026 posted for 3 of 10 units (USD 36). Void → confirm is refused with «تم استلام بضاعة على هذه الفاتورة. اعكس أذونات الاستلام أولاً ثم ألغِ الفاتورة.» The status stays «مرحّلة» and the total stays USD 120.
- **D1, English.** The same invoice: Void → "Void invoice" is refused with "Goods were already received against this invoice. Reverse its goods receipts first…". The status stays "Posted".
- **NEW-BLB-02, EN and AR.** Cash box CB-REM created with an opening balance of USD 500 (liquidity shows USD 500). Edit → Inactive → Save shows the inline error in English and, in Arabic, «لا يزال في هذا الحساب رصيد…». The page is `dir=rtl lang=ar` and the account stays active.
- **Not yet browser-checked:** NEW-BLA-01/02, B5/D2, AM-34. They are unit-verified only.

**Existing test changed (not weakened):** `receipts-payments-store.test.ts`, "edits cash box / bank profiles…". It used to deactivate a cash box holding 50, which is exactly NEW-BLB-02. All of its profile assertions are kept (code, currency and balance unchanged; name updated). It now also asserts that the funded deactivation is refused with `has-balance`, and that an empty box can still be deactivated.

**Remaining risks**
- D2 list columns still show the linked-only PI figure (see register, note 1).
- AM-16 aging gap for cash invoices.
- Legacy inactive accounts that still hold a balance.

## Phase A/B/F, batch 2 (16:20–17:30 EET)

| Defect | Result | Evidence (hand-calculated) |
|---|---|---|
| AM-16 aging = balance | PARTIAL (total fixed; buckets CD-04) | Credit 100 + cash 50 with a voided settlement: balance 150, aging 150 (was 100) |
| AM-17 / AM-19 / NEW-BLB-04 | FIXED-UNIT | Feb, FX 48.5: sales net of returns 19,400 (was 24,250); GP 17,460 = KPI (old line was sales − purchases). With no FX: sales, GP and trend are null (was a 1,940 partial) |
| AM-42 currency | PARTIAL | An EGP PI against a USD PO is refused on create and on draft edit |
| AM-14 (b) manual and (c) currency | PARTIAL | 70/10/10 honoured (was 30/30/30); landed units 170/110/110; lines carry USD |
| FE-19 | FIXED-UNIT | A 2026-12-12 → 2027-01-11 shipment is in "This year"; 2025-only and 2027-only shipments are not |

**Existing tests changed (data or assertion, not weakened)**
- `customer-ar.test.ts`, "ages credit invoices after return credits". The assertion `aging.length === 1` asserted that an unpaid posted cash invoice is not aged, even though the balance counts it. That is AM-16. The si-1 checks (800, d1_30) are kept. Added: the cash invoice is aged, and the aging total equals the balance.
- `container-ops.test.ts`, `purchasing-reports-hub.test.ts`, `mock-dashboard-ops.ts`: the shipment-line literals gained `currency: "USD"` (required type field). No assertion changed.

**Gates after batch 2**
- `npm test`: 991 / 991.
- `tsc`: clean.
- `eslint`: 0 errors, 4 warnings. All 4 predate this work; 2 of them are in `receipts-payments-directory.tsx`, which this work also edits.
- Isolated `next build` (copy of this tree): EXIT=0.

**Browser (isolated production build, :3518, own localStorage)**
- FE-19 (EN): on `/containers`, New shipment → Yanmar, container FE19U2026121, ITM-0002 × 12 @ USD 95, default 30-day transit. After saving, SHP-0001 appears immediately under "This year" with ETA 11 Jan 2027, and the KPI shows Containers 1. On the old code it was hidden.
- FE-19 (AR): `dir=rtl lang=ar`; the card is listed with Arabic labels.
- Dashboard (EN): the KPI reads "Gross Profit".
- Not browser-checked in this batch: AM-16 aging screen, AM-42 PI form message, AM-14 worksheet message. Their unit tests cover the logic only.

## Phase B, batch 3

| Defect | Result | Evidence |
|---|---|---|
| D11 | FIXED-UNIT | A draft worksheet is refused with `not-submitted`; the shipment stays unallocated. After submit, the landed unit cost is 60 |
| D7 | FIXED-UNIT | Snapshot 20, count 18, sale of 3 after the count, then +2 later: the report shows −2 (was null) |
| D8 | FIXED-UNIT | TZ Africa/Cairo: a receipt at 2026-11-09T23:00Z is in local day 11-10 (1), not 11-09 (0) |
| AM-12 | FIXED-UNIT | Deleting the newest quotation, item or customer does not free its ID |
| F7 | FIXED-UNIT, browser EN + AR | Delete is refused for an item on a quotation or linked to a spare part. Browser: ITM-6LY2-OF refused with "linked to a spare-part record" / "مرتبط بسجل قطعة غيار"; the item and its supplier links are kept |
| AM-32 residual | BLOCKED (REM-CD-04) | Open design choice; not changed |
| AM-52 | OPEN, design | 26 of 34 stores ignore save failures; proposal in the register |

**Existing tests changed (setup, not assertions)**
- `import-costs-store.test.ts`, `import-landed-cost.test.ts` and `inventory-purchasing-scenarios.test.ts` approved a worksheet that was never submitted, the exact D11 path. They now call `submitImportCostForReview` first. Every assertion is unchanged.

**Concurrent change.** The other developer committed `de4617f` "Release 0.7.39" (16:50): package version, `globals.css`, `layout.tsx` and `global-error.tsx`. No overlap with this work; nothing reverted.

**Gates after batch 3**
- `npm test`: 999 / 999.
- `tsc`: clean.
- `eslint`: 0 errors, 4 pre-existing warnings.
- Isolated `next build`: EXIT=0.

**Browser:** AR dashboard KPI reads "مجمل الربح" (AM-17, batch 2). A console `getComputedStyle` TypeError came from an injected anonymous script at pane load, not from the app bundle.

## AM-52, batch 4

**Design.** A browser-storage transaction (`src/lib/storage-transaction.ts`) plus an interception hook in `getWorkspaceStorage` (the single accessor every ERP store uses). It first records each key's original value, flags any failed write even if the store catches it, and on failure restores the keys and calls each store's registered reloader. Store error types are kept so the UI messages stay specific. Nested calls join the outer transaction.

| Case | Before | After |
|---|---|---|
| A: sales posting, stock write fails | invoice stored "posted", stock unchanged | throws; invoice draft in memory and storage; stock 100 |
| B: sales posting, invoice write fails | stock issued, invoice draft | throws; no stock issued |
| F11: quotation delete under quota | reported OK, record still stored | throws `persist-failed`; record kept in memory and storage |
| Direct PI, invoice write fails | PO + GR + stock left behind | nothing left; PO/GR sequences unchanged |
| Browser (AR, test build, storage filled to quota): edit supplier name | — | error toast, dialog keeps input, stored and shown name unchanged after reload |

**Coverage audit.** A temporary log ran across the whole suite; every key written inside a transaction has a reloader. Two gaps it found (document numbering, retired IDs) were fixed. The numbering reloader falls back to the defaults when rollback removes a first-time key, so a rolled-back posting never consumes a number.

**Existing test changed:** none. `accounting-production-readiness` "posting rolls back party+treasury" briefly failed on the error class. The transaction now re-raises the store's own `ReceiptPaymentError`; that test's assertions are unchanged.

**Concurrent work seen:** the other developer is building an expenses module (Annex 03: `expenses-store.ts`, finance hub, navigation, `cross-tab-store-bridge.tsx`, `known-storage-keys.ts`). Not touched. If expenses post inside a wrapped posting, `expenses-store` must call `registerStorageReloader`. One full-suite run hit a transient `profit-reports-hub` failure while their files were changing; it passed on rerun (alone 9/9, suite 1013/1013).

**Observation:** the supplier dialog shows the generic "حدث خطأ" for a storage-full failure. A specific "browser storage is full" message would help; that is UI copy, not done here.

**Gates after batch 4**
- `npm test`: 1013 / 1013.
- `tsc`: clean.
- `eslint`: 0 errors, 4 pre-existing warnings.
- Isolated `next build` (includes the other developer's in-progress work): EXIT=0.

## Phase F, batch 5

**Fixed**
- FE-01: whole-row navigation, in the shared row component.
- AM-51 / FE-02 / FE-05: focus trap and focus return, in the shared modal and the mobile drawer.
- FE-20 / FE-12: routes that couldn't be reached.
- UI-N01 residual: cents in the voucher list.
- FE-06: BOM in two CSV exports.
- FE-13, FE-15, FE-16, FE-17.

The register gives each item's root cause and evidence.

**Tests:** `frontend-messages-fe16-fe17.test.ts` (3). All 3 fail on the old logic; they were checked by temporarily putting it back, then restoring.

**What the unit tests don't cover:** the UI-only fixes (row clicks, focus, redirects, toast) were checked in the browser on the isolated production build, not by unit tests. The project has no DOM test setup, and adding one would be new tooling.

**Found during the browser check:** the first focus-return version failed on dialogs whose first field uses `autoFocus` (13 components). Fixed and checked again on a rebuilt copy.

**Not done**
- FE-04, FE-09 / FE-10: wider, across many forms.
- FE-18.
- UI-N02.
- FE-11 KPI currency: that's a business decision.

UI-N03 did not reproduce.

**Concurrent work:** the new lint warning (`party-accounts-workspace.tsx`, unnecessary `purchaseReturns` dependency) is in the other developer's file. Not touched.

**Gates after batch 5**
- `npm test`: 1021 / 1021.
- `tsc`: clean.
- `eslint`: 0 errors, 5 warnings (4 pre-existing, 1 from the concurrent work).
- Isolated `next build`: EXIT=0, run twice (before and after the `autoFocus` fix).

## Phase A leftovers, batch 6

**Fixed:** AM-41 / D3 / D4 (treasury dating and history cap) and NEW-B04 (EGP-only catalog cost). The register gives the details.

**Blocked:** NEW-B03, logged as REM-CD-05. The question for the client: should a sales return convert at the original invoice's rate (a full return then nets to zero in EGP) or at the return date's rate (today's behaviour)? It falls under `DEC-TA2-PFI-RET`, which is OPEN.

**Tests:** `treasury-dating-am41.test.ts` (3) and `egp-cost-new-b04.test.ts` (2). 4 of the 5 fail on the old code, checked by swapping the old files in and restoring them. The fifth checks the new day helper directly.

**Existing tests changed:** three fixtures, and no assertions. The fixtures copied a seed catalog row with `costEgp` set and changed only `costUsd` to mean "no cost". That only worked because of NEW-B04. They now say `costEgp: null`, which is what the tests mean.

**Shared history:** commit `c9035f8` "Release 0.7.40" (18:19, under the shared "Salem Team" identity, already on `origin/phase-0-hardening`) contains all remediation work up to batch 5 together with the expenses module. This work didn't create it. It is recorded here so the history is clear; nothing was reverted. Batch 6 is uncommitted.

**Gates after batch 6**
- `npm test`: 1027 / 1027.
- `tsc`: clean.
- `eslint`: 0 errors, 4 warnings.
- Isolated `next build`: EXIT=0.

## NEW-B03, batch 7

**Decision:** REM-CD-05. The user decided in chat (2026-12-12) that a sales return converts at the original invoice's rate. `DEC-TA2-PFI-RET` (COGS treatment of returns) stays OPEN, and the decision register is not edited here.

**Fix:** a single helper, `returnFxDate`, used by every sales-return conversion (9 sites in 6 modules). Each return stays in the period of its return date.

**Tests:** `return-fx-new-b03.test.ts` (3). All 3 fail on the old code with the assessment's figures (−300 EGP, +6 USD) and pass on the fix. No existing test changed.

**Gates after batch 7**
- `npm test`: 1030 / 1030.
- `tsc`: clean.
- `eslint`: 0 errors, 4 warnings.
- Isolated `next build`: EXIT=0.

**Browser:** smoke test only. The clean workspace has no sales, so the money check rests on the unit tests.

## Phase F rest, batch 8

**Fixed**
- **FE-04.** Disabled actions say why: a reason line on voucher, sales invoice and import-cost Save; tooltips on Remove line, the cost-visibility switches and every Export disabled on an empty view (the shared menu plus 27 hand-built buttons). A menu disabled for the role or the Drafts tab names that reason.
- **FE-09.** Until the browser data is read, the shell hides page content in place and shows a skeleton. Before this, every page's server HTML showed zeros and "No records" messages.
- **FE-10.** A page that reads an unreadable stored list shows a banner with the key names and a link to Backup. It uses the existing AM-09 quarantine.
- **UI-N02.** KPI values shrink with their length and the tile width instead of being cut off. The shared tile is used on every KPI strip.
- **FE-18.** Dates on the import-cost approval steps and the goods-receipt flow wrap instead of truncating. The PO part no longer applies (CR-PI-03 redirect).

**Tests**
- `disabled-reasons-fe04.test.ts` (4) and `phase-f-states-fe09-fe10.test.ts` (6).
- Both are mostly structural (they read the source), because the behaviour is in the rendered page.
- Every defect's checks fail on the old code; this was checked in the scratch copy, not in the working tree.
- No existing test changed.

**Gates**
- `npm test`: 1040 / 1040.
- `tsc`: clean.
- `eslint`: 0 errors, 4 warnings (the same 4 as before).
- Isolated `next build`: EXIT=0.

**Browser (isolated build, EN + AR)**
- FE-09: server HTML gate on 4 routes; skeleton in a script-blocked frame.
- UI-N02: stress values at 1024, 1280 (AR) and 1440.
- FE-10: corrupted sales-invoices key; the test data was removed afterwards.
- FE-04: voucher, sales invoice (1280 and 375) and empty-list Export.
- FE-18: not browser-checked; the test workspace has no goods receipts or import costs.

**Not changed**
- `purchase-returns-workspace.tsx` Export has no reason yet. It is another developer's new module, exempted in the test with a note.

## Phase D, D12 / D13, batch 9

**Scope check**
- Annex 02 is not commercially adopted (CR-ANNEX-02), and the operation catalog is open (`DEC-TA2-APW-OPS`).
- The PI amount gate already exists and is claimed as IMPLEMENTED_FE. These fixes make that existing local gate hold; they add no Annex 02 scope.
- None of this is server security (TA2-APW-04, CR-AUTH-01).

**Fix**
- Shared `purchase-invoice-approval.ts`.
- The store refuses to post an unapproved draft (D12).
- An approval counts only for the value it was granted for (D13), and the record page explains a stale approval in EN and AR.
- One interpretation is recorded as REM-CD-06: a lower total also needs re-approval (fail-closed).

**Tests**
- `pi-approval-gate-d12-d13.test.ts` (5).
- 4 fail on the old code (an unapproved post gives "ok"; 125k → 500k stays "approved"). The fifth guards against regressions.
- No existing test changed.

**Gates**
- `npm test`: 1045 / 1045.
- `tsc`: clean.
- `eslint`: 0 errors, 4 warnings (unchanged).
- Isolated `next build`: EXIT=0.

**Browser (AR + EN, isolated build)**
- Full UI flow: rule → 125k draft → submit → approve → edit to 500k → approval no longer counts.
- Storage was restored to its earlier snapshot afterwards.

**Still open in Phase D**
- AM-21 (audit log cap, demo actor) and AM-22 / AM-23 (self-approval, cost in exports): blocked by CVP-AUTH / APW-OPS / CR-AUTH-01.

## AM-21 audit log cap, batch 10

**Fix**
- `client-activity-store` no longer drops events past 500 (Annex §34 sets no retention limit).
- A refused save is recorded and shown on every page (`ActivityLogSaveBanner`, EN/AR, links to Backup). The next write saves the whole log again.

**Not changed**
- The actor stays the demo session user (CR-AUTH-01).
- F16 (69 mutating functions without a log row) is still open.

**Tests**
- `audit-log-cap-am21.test.ts` (2). Both fail on the old code.
- No existing test changed.

**Gates**
- `npm test`: 1047 / 1047.
- `tsc`: clean.
- `eslint`: 0 errors, 4 warnings (unchanged).
- Isolated `next build`: EXIT=0.

**Browser (AR + EN, isolated build, mobile-width pane)**
- 600 seeded events plus UI actions: 604 stored, the oldest kept.
- Storage filled: the warning appeared. Space freed: it cleared and the missed entry was saved (607).
- Storage was restored to its earlier snapshot afterwards.

## F16 audit coverage, batch 11

**Triage**
- Each of the 69 flagged functions was classified: 13 real gaps, 27 already logged (helper or screen), 14 internal steps, 4 non-mutations, 11 outside Annex §34.
- The full list is in the register row 11b.
- One assessment claim was not reproduced: `createAnnexExampleRules` does log.

**Fix**
- Store-level rows for the 13 gaps: item edit, item-supplier links, engine compatibility reject, purchase invoice void, spare part edit and cross-reference codes, stocktaking review note, warehouse create/edit/status/delete.
- Warehouse logging moved from the screens into the store, so quick-add is covered with no duplicates.
- New entity type `item_supplier_link` mapped in the audit taxonomy (module Purchasing, label "Supplier link" / "ربط مورد").

**Tests**
- `audit-coverage-f16.test.ts` (7). All fail on the old code.
- No existing test changed.

**Gates**
- `npm test`: 1054 / 1054.
- `tsc`: clean.
- `eslint`: 0 errors, 4 warnings (unchanged).
- Isolated `next build`: EXIT=0.

**Browser (AR + EN, isolated build)**
- Warehouse deactivation and a supplier link through the real screens: one row each, shown correctly in the Audit Log.
- Storage was restored to its earlier snapshot afterwards.

**Not done**
- Old/new values for item edits.
- The actor stays the demo session user (CR-AUTH-01).

## Item edit old/new values, batch 12

**Fix**
- `updateItem` records the old and new values of the fields that changed.
- Cost, landed cost and target margin are excluded (cost visibility, AM-23).

**Tests**
- 2 new tests in `audit-coverage-f16.test.ts`. One fails on the previous code; the other guards against cost leaking.
- No existing test changed.

**Gates**
- `npm test`: 1056 / 1056.
- `tsc`: clean.
- `eslint`: 0 errors, 4 warnings (unchanged).
- Isolated `next build`: EXIT=0.

**Browser (AR + EN, isolated build)**
- A name edit through the item form shows only that field, old → new.
- Storage was restored to its earlier snapshot afterwards.

**Noticed, not changed**
- On the item page at phone width, the edit (pencil) and deactivate icon buttons have no accessible name.

## Audit field labels, batch 13

**Fix**
- New `src/lib/audit/audit-field-labels.ts`: EN/AR labels for the keys stores write into audit old/new values.
- Unknown keys are never hidden: they show as words in EN and as the raw key in AR.
- The audit record page uses these labels; the raw key stays in the cell's tooltip.

**Tests**
- `audit-field-labels.test.ts` (4). On the old code the module does not exist and the record page renders the raw key.
- `npm test`: 1060 / 1060.
- `tsc`: clean.
- `eslint`: clean on the touched folders.

**Browser (AR + EN, isolated build, 2026-12-13)**
- An item-edit record page shows "الاسم بالإنجليزية" / "Name (English)" and "الحد الأدنى للمخزون" / "Minimum stock"; the raw key is in the tooltip.
- An unknown key shows as the raw key in AR and as words in EN, as designed.
- Storage was restored to its snapshot afterwards.

## DI-N1 residual, batch 14

**Fix**
- New `loadStoredObject` / `saveStoredObject` in `browser-entity-store.ts`: the guarded path for payloads that are not record lists.
- Eight hand-written loaders now use the guarded path: approval requests; partner contributions, ownership, withdrawals, distributions and meta; transaction feedback; item and supplier document metadata; users sync-meta.
- An unreadable payload is kept in quarantine, not overwritten by the next save.
- The unreadable-data banner also covers item and supplier document metadata.

**Tests**
- `storage-quarantine-di-n1-residual.test.ts` (8). All 8 fail on the old code.
- `npm test`: 1068 / 1068.
- `tsc`: clean.
- `eslint`: clean.

## AM-11 cross-tab lost update, batch 15

**Fix**
- `CrossTabStoreBridge` now also reloads every store in the AM-52 reloader registry (36 stores), not just the 9 hand-wired ones.
- Not covered: stores without a registered reloader. Two tabs editing the same record is still last-writer-wins.

**Tests**
- `cross-tab-lost-update-am11.test.ts` (2). With the reload step removed, tab B's customer is overwritten, which is the assessment's behaviour.
- `npm test`: 1070 / 1070.
- `tsc`: clean.
- `eslint`: clean.
- Isolated `next build`: EXIT=0.

**Browser (isolated build)**
1. Two tabs open on /customers.
2. Tab B created CUS-003.
3. Tab A showed it without a reload and numbered its own customer CUS-004.
4. Storage held both, and tab B listed tab A's customer.
5. Storage was restored to its snapshot afterwards.

## Next

1. Phase F leftovers: FE-11 KPI currency (business decision), AM-32 residual REM-CD-04.
2. Item page: give the icon-only edit and deactivate buttons an accessible name at phone width.
3. Small follow-ups in another developer's modules: `expenses-store` passes the expense date to the treasury movement; `purchase-returns-workspace` Export reason (FE-04).
