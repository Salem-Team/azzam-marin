# Remediation Roadmap

> **Audit date:** 2026-12-11. This roadmap began as a plan; implementation progress is recorded in the Phase 0 and pass logs below. Current fixes are explicitly identified as local, uncommitted, and/or not browser-verified where applicable.
> Every task stays inside approved scope: no open `DEC-TA2-*` is closed, no unapproved CR is implemented, purchase-to-supplier returns stay out (CR-PURCHASE-RETURN-01), and no business rule is invented. Where a fix needs a policy choice, it is routed to **Client Decisions Required**.

## Ordering and dependencies

```
Phase 0 (stop the bleeding) ─► Phase 1 (P0 integrity) ─► Phase 2 (P1 processes) ─► Phase 3 (P2 UX/functional) ─► Phase 4 (P3 polish)
        │                              │
        └─ RT-00 CI gate ──────────────┴─ every later task adds regression tests that run in CI
Client decisions (parallel) ──► unblock interim → approved logic
Backend / CRs (parallel commercial track) ──► contractual & production acceptance
```

Two foundations come first because many fixes depend on them:
- **F-1 one money/FX helper** (RT-04): needed by AM-04, 05, 06, 14, 19, 24.
- **F-2 one persistence layer** with versioning, atomic multi-store commits, cross-tab reload and failure surfacing (RT-09): needed by AM-09, 11, 34, 35, 52.

---

## Phase 0 — Immediate (before any further client demo)

| Task ID | Description | Requirement IDs | Root cause | Proposed solution | Files likely affected | Risk | Depends on | Acceptance criteria | Regression tests required |
|---|---|---|---|---|---|---|---|---|---|
| RT-00 | CI gate | TA-QA-* | No CI; 0.7.30 released with 5 red tests | GitHub Action (or local pre-push hook): `npm test`, `typecheck`, `lint`, `build` must pass | `.github/workflows/ci.yml` (new) | Low | — | A red test blocks merge | Pipeline itself |
| RT-01 | Revert 0.7.32 demo merge; stop auto-seeding posted documents and stock | TA-11-*, TA-12-*, TA-05-*, TA-09-* | Demo pack written into operational stores (AM-01) | Remove seed calls from `applyStored()` in sales/stock/shipment stores and from the dashboard mount; delete runtime use of `__…ForTests` | `sales-invoices-store.ts`, `inventory-stock-store.ts`, `import-shipments-store.ts`, `dashboard-reference-seed.ts`, `dashboard-home.tsx`, `mock-dashboard-ops.ts` | Medium (dashboard shows empty states; demos need RT-02) | — | A fresh browser has 0 invoices, 0 shipments, 0 balances; the 5 failing tests pass | "fresh store is empty" test per store; existing 5 tests green |
| RT-02 | Explicit, labelled demo mode (optional, for sales demos) | — | Need for a populated demo | "Load demo company" action into a separate namespace + a persistent DEMO banner + purge | settings page, store key namespace | Low | RT-01 | Demo never mixes with real data; banner visible on every page | Namespace isolation test |
| RT-03 | Fix the second-save block | TA-09-02-* (and every form using the guard) | `useStaleFormGuard` snapshot never refreshed after own writes (AM-10) | Refresh the snapshot after a successful own write; compare per-record `updatedAt` | `src/hooks/use-stale-form-guard.ts`, directories using it | Low | — | Create → edit → save → edit → save works without reload; real cross-tab edits still warn | Hook unit test; browser E2E |

### Phase 0 — implementation log (2026-12-11, uncommitted)

Final state after the "Phase 0 — final hardening" pass. Full detail: `PHASE_0_FINAL_CLOSURE_REPORT.md`, `PHASE_0_REGRESSION_MATRIX.md`, `PHASE_0_BROWSER_EVIDENCE.md`.

| Task | Status | What changed | Evidence |
|---|---|---|---|
| RT-00 | Done locally; **remote run NOT VERIFIED** | `.github/workflows/ci.yml` (push to `main` + PRs; Node 22; `npm ci`, test, typecheck, lint, build; no secrets, no `continue-on-error`); `npm run verify` | `ci-config.test.ts`; `npm run verify` exit 0; clean `npm ci` exit 0. Needs commit + push + first green run |
| RT-01 | Done | Removed all demo/fabricated seeding: `applyStored()` in sales/shipment/stock stores, deleted `dashboard-reference-seed.ts`, cash/bank `SEED` openings (USD 50k / EGP 500k since 0.7.15) set to 0 | `demo-workspace-lifecycle.test.ts` PH0-01; browser B1 (fresh dashboard 0) |
| RT-02 | Done — **separate storage namespace** (replaces the interim tagged-record design) | `storage-workspace.ts`: demo keys live under `azzam-marine:demo-ws:*` behind the single storage accessor every store uses; IndexedDB suffixed; page pinned to its boot workspace; other tabs reload on switch. `demo-data.ts`: confirmed enter, one-time pack install, exit with discarded/kept report; legacy cleanup for ≤ 0.7.32 browsers refusing on linked receipts/returns, consumed stock or consumed cash. Backup excludes demo keys, refuses in demo, rolls back on failure | Lifecycle, isolation-reports, legacy-refusals, legacy-cleanup and storage-workspace tests; browser B4/B5/B7 (real keys byte-identical across enter/exit; other tab follows) |
| RT-03 | Done | Guard is per record (`{recordId}`), compares a single record snapshot; own saves never block; "Load latest version" replaces the overwrite-allowing "Got it". Purchase-invoice create stays whole-key (conservative) | `stale-form-tracker.test.ts`, `stale-form-record-scope.test.ts`; browser B3 scenarios A–D on two tabs |
| Tokens | Done | 9 undefined `--am-*` tokens mapped to existing design-system tokens (e.g. `--am-interaction`→`--am-blue-700`, `--am-surface-base`→`--am-surface-raised`) | `design-tokens.test.ts`; browser B6: 0 invisible buttons on 11 pages, light/AR + dark/EN |

| P1 review fix (PR #1) | Done | Codex P1: `spare-part-persist.ts` and `item-supplier-persist.ts` used raw localStorage, so demo mode could see and overwrite real spare parts and supplier links. Both now use `getBrowserLocalStorage()`; four test-reset helpers too. A tab switched by another tab no longer auto-reloads over an open editor (`workspace-switch-guard.ts`) | `demo-spare-supplier-isolation.test.ts`, `storage-bypass-audit.test.ts`, `workspace-switch-guard.test.ts`; browser B8 Tests A–C |

Checks: `npm test` **643/643** (baseline 579/584); typecheck pass; lint 0 errors / 7 pre-existing warnings; build pass. Remote CI: blocked by the GitHub billing lock on the `Salem-Team` user account.

Carried into Phase 1 from Phase 0: R-1 cross-tab reload for the remaining ~34 stores (RT-09), R-2 concurrent duplicate numbers (RT-30), R-4 conflict detection for other editors, R-5 mixed legacy stock rows; design-system decision R-6 (dark primary contrast 3.68:1).

### Master Completion Program — pass 1 log (2026-12-11, branch `master-completion-p1`)

| Task / finding | Status | What changed | Evidence |
|---|---|---|---|
| RT-05 (AM-02, AM-03) | **Done (safe default; CD-01 open)** | `cancelSalesInvoice` refuses while posted returns (`cancel-has-returns`) or other posted receipts (`cancel-has-receipts`) exist; nothing changes; bilingual messages | `sales-inventory.test.ts` (2 new, both fail on old code); browser: cancel refused in demo with a posted receipt |
| RT-09 part (AM-09) | **Done for read failures** | Shared loader and stock ledger copy unreadable, newer-version or partly invalid payloads to `quarantine:v1:*` before any overwrite; saves refused if the copy fails; /settings/backup lists them | `storage-quarantine*.test.ts` (6); browser EN/AR |
| Codex P1 held-tab writes | Done | Storage refused after another tab's reload signal; restoring tab stays writable | `held-tab-write-block.test.ts` |
| Codex P1 legacy stock | Done | Known seeded qty removed from rows with real history; refuse and keep marker when consumed | `demo-legacy-seed-stock.test.ts`, `demo-legacy-cleanup.test.ts` |
| Codex P2 rollback order | Done | Reverse-order rollback with retry passes | `held-tab-write-block.test.ts` |

Pass 1 checks: 658/658, typecheck, lint 0 errors, build. At pass 2, RT-07/AM-06 and the stale-tab item-image guard are implemented in the isolated worktree but remain uncommitted and not browser-verified. Still open in Phase 1: RT-04, RT-06, RT-08, RT-10, and the rest of RT-09 (cross-tab reload, atomic multi-store posting, write-failure surfacing); RT-07 acceptance awaits an approved UI path to exercise the rule, browser verification, and requirements re-verification.

### Master Completion Program — pass 2 log (2026-12-11, worktree based on PR head `0cce285`; fixes committed/pushed as `0bda821`)

| Task / finding | Status | What changed | Evidence |
|---|---|---|---|
| RT-07 / AM-06 (EGP margin pricing) | **Implemented locally; not yet accepted** | EGP rules use stored `costEgp`; when absent, USD cost is converted at the latest effective USD→EGP rate. Without a usable rate, preview and apply fail before price writes. UI error is bilingual. | `pricing-store.test.ts`: 18,500 USD × 48.5 × 1.45 = 1,301,012.50 EGP; missing-rate preview/apply refuse and preserve price. `npm run verify`: 662/662 after the image-write guard; typecheck/build pass; lint 0 errors / 7 existing warnings. Browser verification remains outstanding. |
| Traceability and reports | Updated, statuses held conservative | TA-27-03 and TA-27-11 remain PARTIALLY_IMPLEMENTED; AM-05 valuation and RT-17 historical FX remain open. Percentages unchanged pending full evidence re-audit. | `REQUIREMENTS_TRACEABILITY_MATRIX.md`, `BUSINESS_LOGIC_ACCEPTANCE_REPORT.md`, `COMPREHENSIVE_REGRESSION_REPORT.md` |
| Codex P2 / item image writes from stale tabs | **Implemented and pushed; browser verification pending** | IndexedDB image put/remove now check `isPageStorageStale()` before opening the workspace database; upload error is bilingual. | `item-images.test.ts` (2 storage-boundary tests); full verify 662/662; browser not run after fix |

Remote CI for live PR head `0bda821` is blocked: [run 48864842025](https://github.com/Salem-Team/azzam-marin/actions/runs/48864842025) did not start because GitHub reports the account is locked due to a billing issue. No remote code checks executed. No merge was performed.

## Phase 1 — P0 integrity

| Task ID | Description | Requirement IDs | Root cause | Proposed solution | Files likely affected | Risk | Depends on | Acceptance criteria | Regression tests |
|---|---|---|---|---|---|---|---|---|---|
| RT-04 | F-1: single money/FX conversion helper; per-document FX stamp | TA-27-*, TA-28-*, TA-11-*, TA2-PFI-*, TA2-PIC-03 | Raw USD+EGP sums; no FX on documents (AM-04, AM-19) | `toReportingCurrency(amount, ccy, date)` that **refuses** when no rate exists and returns per-currency subtotals; store `fxRate` on posting | `profit-reports.ts`, `profitability-*.ts`, `sales-reports-analytics.ts`, `customer-ar.ts`, `suppliers-store.ts`, `partners-capital-store.ts`, `supplier-price-history.ts`, posting stores | High (touches many reports) | — | The probe "100 USD + 4,850 EGP" reports 200 USD (at 48.5) or two subtotals; never 4,950 | Mixed-currency fixtures for every aggregate |
| RT-05 | Invoice cancel reversals | TA-09-03-*, TA-10-03-* | Cancel ignores posted returns and linked receipts (AM-02, AM-03) | Restock only sold − returned; block cancel while receipts are linked (or convert them to unapplied credit) — **policy choice routed to CD-01**; implement the safe default (block) now | `sales-invoices-store.ts`, `inventory-sales-integration.ts`, `receipts-payments-store.ts` | Medium | RT-01 | Sell 5 / return 2 / cancel → net +3; cancel with receipts blocked with a clear message | Probe cases from WS2 P-cancel and WS4 b |
| RT-06 | Inventory valuation coverage | TA-05-*, TA-11-03-*, TA-12-03 | EGP-only valuation path (AM-05) | Convert USD cost via RT-04; display coverage % and uncovered count | `dashboard-metrics.ts`, `inventory-overview.ts`, `inventory-reports.ts` | Low | RT-04 | Engines included; dashboard = report | Valuation test with USD-only items |
| RT-07 | EGP margin pricing | TA-27-*, TA-29-*, TA-30-* | USD cost used as EGP (AM-06) | Convert cost first; block the rule with no rate | `price-lists-store.ts`, `automatic-repricing-store.ts` | Low | RT-04 | Engine USD 18,500 at 48.5 + 45% → ≈ EGP 1,301,013 | Pricing tests per currency |
| RT-08 | Signed ledger and reconciliation | TA-05-01…09 | Balances separate from movements; unsigned adjustments (AM-08) | Signed qty on every movement; opening movements; balance = Σ movements; reconcile check | `inventory-stock-store.ts`, `inventory-operations.ts`, `stocktaking-*.ts`, movement reports | High | RT-01 | Replaying movements reproduces every balance; running balances correct | Ledger-replay property test |
| RT-09 | F-2: persistence layer hardening | TA-BK-*, TA-PERF (FE part) | Silent overwrite; restore undone; non-atomic; quota ignored; cross-tab (AM-09, AM-11, AM-52) | Versioned envelope + quarantine on parse failure; full store reload after restore; staged multi-store commit with rollback; storage-event reload in all stores; surface write failures | `browser-entity-store.ts`, all `*-store.ts`, backup settings | High | RT-00 | Corrupt payload is preserved, not replaced; restore survives the next edit; two tabs never lose a movement | Store contract tests; two-tab E2E |
| RT-10 | Fiscal close snapshot correctness (FE-scope only) | TA2-FYC-01, -03 | Live balances at click time (AM-07) | As-of-end-date balances; only past FYs in order; confirmation. **Hard-close policy stays DEC-TA2-FY-CLOSE** | `fiscal-close-store.ts`, `fiscal-years-store.ts`, UI | Medium | RT-04, RT-08 | Future/out-of-order close refused; snapshot equals as-of balances | FY close tests |

## Phase 2 — P1 business processes and controls

| Task ID | Description | IDs | Solution summary | Depends on | Acceptance criteria |
|---|---|---|---|---|---|
| RT-11 | Item identity and referential integrity (AM-12, AM-13, AM-44) | TA-03-* | UUID/monotonic IDs; block delete when referenced; barcode and PN uniqueness in the store; spare ↔ item sync fixes | RT-09 | No ID reuse; delete of a referenced item refused; duplicate barcode refused |
| RT-12 | Landed cost currency and manual method (AM-14, AM-33) | TA-06-03-*, TA-33-* | Currency + FX per charge/line; per-charge manual inputs; write the unit cost to sales lines at posting. **The cost basis itself stays DEC-TA2-COST-01** | RT-04 | EGP charge converts; manual 70/10/10 honoured; past profit stable after a new allocation |
| RT-13 | Supplier payments and posting rollback (AM-15, AM-35) | TA-10-04-*, TA-07-* | Cap unlinked payments at outstanding, or record as a supplier advance — **CD-03**; derive applied state from documents | RT-09 | Statement never negative unexpectedly; retry after rollback posts once |
| RT-14 | AR aging and due dates (AM-16) | TA-10-03-*, TA2-SAN-01 | As-of aging; reconcile to the balance. Due date / credit terms — **CD-04** (interim: due = invoice date, **labelled**) | RT-04 | Aging total = outstanding for every customer |
| RT-15 | Profit labelling and single formula (AM-17, AM-28) | TA-11-02-*, TA-12-08, TA2-PFI-* | Rename to "Gross profit (estimate)"; one function; unknown-cost rows flagged; net profit stays NOT IMPLEMENTED until expenses are modelled | RT-04 | One profit number per scope across dashboard and report |
| RT-16 | Missing dashboard KPIs (AM-18) | TA-12-02, -04, -05, -06, -07, -10 | Purchases, customer balances, supplier balances, cash/bank movement, best sellers from real stores | RT-01, RT-04 | 11/11 annex KPIs present |
| RT-17 | FX history and repricing correctness (AM-19, AM-20, AM-47) | TA-28-*, TA-29-*, TA-30-*, TA-31-* | Record previous FX; recompute at apply; empty selection = error; confirmation; three exclusion flags; item margin honoured; full price-history retention with user | RT-04 | Annex §31 fields all populated for manual/auto/bulk |
| RT-18 | Audit log completeness (AM-21) | TA-34-* | Log every §34 event with before/after; remove the cap (or archive) | RT-09 | Each §34 event type produces an entry in a test |
| RT-19 | Stocktaking posting (AM-32) | TA-05-06/07 | Post the approved variance; fail on skipped lines | RT-08 | Sale after count is not undone |
| RT-20 | Approvals gates, FE scope (AM-22) | TA2-APW-* | Call approval checks in posting flows for configured operations; state machine; no self-approval. **Operation catalog stays DEC-TA2-APW-OPS; server enforcement stays CR-AUTH-01** | — | A configured operation over threshold cannot post until approved (FE) |
| RT-21 | Cost-visibility masking, FE scope (AM-23) | TA2-CVP-* | Apply masking in all views and exports; restrict the settings page to admin persona; honesty label | — | Masked persona sees no cost/profit anywhere, including CSV |
| RT-22 | Partners math and screens (AM-24) | TA2-PIC-* | Largest-remainder rounding; FY guard; separate allocated/distributed; withdrawal + manual schedule screens; fix UI text to match DEC-TA2-PIC-OWN interim | RT-04 | Ownership = 100.00%; duplicate distribution refused |
| RT-23 | Excel import by header and partial update (AM-25) | TA2-XIE-* | Header mapping; update only supplied columns; reject invalid enums; no default duplicate choice | — | Re-importing own export is a no-op |
| RT-24 | Cash flow opening and FY openings (AM-26, AM-27) | TA2-CFM-*, TA2-FY-* | Opening ≠ inflow; opening linked by date; snapshot viewer | RT-10 | Cash-flow opening equals prior closing |
| RT-25 | Fabricated supplier charts (AM-29) | TA-07-* | Derive from posted documents or remove | — | No fixed-weight data in UI |
| RT-26 | KPI truncation (AM-30) | Design system | Verify the 0.7.31 fix at 800/1024/1280/1440 EN+AR; never ellipsize money | — | Full values visible at all widths |
| RT-27 | Cash/bank account selection on posting (AM-34) | TA-09-02-* | Validate before posting; account picker | RT-09 | No orphan draft receipt |
| RT-28 | Backup disclaimer and validation (AM-36) | TA-BK-03 | Render disclaimer; per-key validation | RT-09 | Corrupt backup rejected with a reason |

## Phase 3 — P2 functional and UX

AM-37 → AM-58. Grouped tasks: **RT-30** numbering service (monotonic, per document type); **RT-31** quotation line rules and reconvert; **RT-32** confirmation dialogs for irreversible actions; **RT-33** treasury retention and document-date stamping; **RT-34** PO/PI/shipment controls (currency/price match, PO cancel guard, shipment vs PO, duplicate supplier invoice no.); **RT-35** admin-expense charge type with multiple amounts (annex §6.3); **RT-36** engines/cross-reference fixes (bidirectional view — **CD-08**); **RT-37** apply the date filter on lists consistently; **RT-38** container validation; label the 6-status interim; **RT-39** mobile card layout for dense lists + visible filter labels; **RT-40** dialog focus management; **RT-41** exchange-rate card stale warning + demo label; **RT-42** single error surface per failure; **RT-43** FE user-management guards; **RT-44** tests for seed/hydrate path; remove vacuous assertions; add Playwright journeys to CI.

## Phase 4 — P3 polish and maintainability

AM-59 → AM-64: minor-unit rounding; operationId mismatch error; fast-moving excludes cancelled; dedupe history rows; supplier bank currency; CSV BOM + single escaper + formula-injection guard; delete the 20 dead modules; extract shared list/table/form primitives for the 31 directories; translate the remaining hard-coded strings.

---

## Client Decisions Required (route to client/accountant; do not implement a policy before the answer)

| ID | Question | Blocks |
|---|---|---|
| CD-01 | Cancel of an invoice with posted returns/receipts: forbid, or auto-convert to credit? | RT-05 (safe default: forbid) |
| CD-02 | Inventory cost basis (**DEC-TA2-COST-01**) | Exact valuation, profit, landed cost propagation |
| CD-03 | Unlinked supplier payment above outstanding: forbid or supplier advance? Supplier opening balances? Paying USD invoices in EGP? | RT-13 |
| CD-04 | Credit terms and due dates for customer invoices | RT-14 |
| CD-05 | Cash refund for returns of cash invoices (Annex 01 §9.3 "تسجيل الأثر المالي") | Returns |
| CD-06 | Stock handling of damaged/quarantine returns | Returns, inventory |
| CD-07 | Minimum stock per warehouse vs company; slow/fast-moving thresholds; count freeze rules | Inventory reports |
| CD-08 | Bidirectional alternative parts; OEM uniqueness; serial-search scope | Catalog |
| CD-09 | Tax/VAT (absent from Annex 01) | Invoices — a CR if required |
| CD-10 | All 28 `DEC-TA2-*` (register) — especially FY-CLOSE, GL-01, PIC-OWN/WD, PFI-RET/DISC/SUP, CSM-WF/MAP, XIE-DUP, CVP-AUTH | Annex 02 exact acceptance |

## Change Requests Required

| CR | Action |
|---|---|
| CR-ANNEX-02 | Obtain the client signature before claiming any Annex 02 acceptance |
| CR-AUTH-01, CR-SCALE-01, CR-BK-01, CR-MSG-01, CR-HW-01 | Commercial approval to start; already planned in `docs/change-requests/` |
| CR-DOC-01, CR-GL-01 | **Write the CR documents** (cited but missing) |
| CR-FX-MULTI-01 | Client decision on EUR/GBP |
| (new) Mapping CR | Written agreement on how Annex 01 "Backend / Database / APIs / API & permissions & backup testing" deliverables map to the CRs above |

## Backend / Production Dependencies

Server, database and auth (CR-AUTH-01 / CR-SCALE-01) are prerequisites for production. The `src/lib` domain rules, once corrected in Phases 1–2, become the server-side specification. Port them behind APIs with transactions, so that reversal and multi-currency rules are enforced centrally rather than per browser.

## Suggested effort sequencing (indicative)

Phase 0: 1–2 days · Phase 1: 6–9 days · Phase 2: 10–15 days · Phase 3: 6–8 days · Phase 4: 3–4 days. These are planning estimates for frontend-scope work only, not commitments, and exclude the CR tracks.
