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

## Next

1. Phase A leftovers: NEW-B03 / NEW-B04 (FX at return date, EGP-only COGS), AM-41 / D3 / D4 treasury dating.
2. Phase F rest: FE-04 disabled reasons, FE-09 / FE-10 states, FE-18, UI-N02.
3. Phase D: D12 / D13 PI approval gate (Annex 02, check DEC status first).
