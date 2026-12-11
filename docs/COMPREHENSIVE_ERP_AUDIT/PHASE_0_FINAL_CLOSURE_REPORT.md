# Phase 0 — Final closure report

**Verdict: NOT CLOSED.** The only blocker is a GitHub billing lock: the code, local gates and browser checks pass. The Phase 0 work is committed (`814620e`, branch `phase-0-hardening`) and open as PR [#1](https://github.com/Salem-Team/azzam-marin/pull/1), but GitHub refuses to start the CI job (RT-00) because the account that owns the repository is locked for billing. Phase 0 closes once that lock is lifted and the CI run is green.

- **Version tested:** `azzam-marin@0.7.33`, HEAD `fea0ef7`, plus the uncommitted Phase 0 working tree.
- **Date and environment:** 2026-12-11, Node v22.23.1, npm 10.9.8, macOS.
- **Status vocabulary:** PASS / FAIL / NOT RUN / NOT VERIFIED / BLOCKED BY CLIENT DECISION / OUT OF APPROVED SCOPE.

## 1. Baseline before Phase 0

- `npm test`: 584 run, **579 pass, 5 fail**. The failures were the shipment/sales "fresh store is empty" tests, broken by 0.7.32.
- Release 0.7.32 wrote a demo pack (36 posted invoices, 11 shipments, stock balances without movements) **into the real stores** whenever a browser held records.
- Since 0.7.15, both cashboxes and both bank accounts were seeded with USD 50,000 / EGP 500,000 openings. This produced the fabricated EGP 5.85 M liquidity.
- `--am-interaction` and 8 other `--am-*` tokens were undefined. Several primary buttons rendered white on transparent, so they were invisible.
- The stale-form guard blocked the **second save** of the same invoice in the same tab (AM-10).
- There was no CI.

## 2. Defects reproduced and root causes

| Defect | Reproduced | Root cause |
|---|---|---|
| AM-01: demo records in real KPIs, reports, stock and AR | Yes (audit + browser) | `applyStored()` in the sales/stock/shipment stores and `dashboard-reference-seed.ts` injected demo records into real keys |
| Fabricated cash/bank openings | Yes | The `SEED` constants in `cashboxes-store.ts` and `bank-accounts-store.ts` carried non-zero balances and opening movements |
| Interim purge (earlier in Phase 0) could not prove isolation | Design review | Demo records tagged inside real keys: every report and store had to filter them correctly, forever |
| Invisible Save/Confirm buttons | Yes (browser) | `var(--am-interaction)` and 8 other tokens were not defined in `globals.css`, so they resolved to nothing |
| Second save blocked (AM-10) | Yes (browser, earlier) | The guard snapshot was never refreshed after the tab's own write |
| False conflicts across unrelated records | By design review | The guard compared the whole storage key, so any write to another invoice marked the form stale |

## 3. Fixes

### Demo isolation: separate storage workspace (RT-01, RT-02)

This replaces the interim tagged-record approach.

**Storage split.** `src/lib/storage-workspace.ts` defines two workspaces:
- **Real:** raw keys `azzam-marine:<name>`.
- **Demo:** the same logical keys, physically stored as `azzam-marine:demo-ws:<name>` behind a prefixing Storage view.
- Preferences (`preferences:v1`) are shared between workspaces.
- IndexedDB databases get a `::demo-ws` suffix in demo.

**Single access path.** Every store already read storage through `getBrowserLocalStorage()`. It now returns the active workspace's storage, so no store and no report has to know about demo data. Seven private accessors that bypassed it were routed through it:
- supplier documents, audit and persist
- item documents, item persist
- items store
- transaction feedback

**Boot pinning.** Each page fixes its workspace at boot. If another tab switches the workspace, this page gets `null` storage, so no reads or writes go through, until it reloads. `CrossTabStoreBridge` reloads every tab when the workspace flag or the reload signal changes.

**Enter, install, exit** (`src/lib/demo-data.ts`):

| Step | Behaviour |
|---|---|
| Enter | Explicit and confirmed. Clears leftovers and sets the flag. |
| Install | Once per demo workspace: a marker plus idempotent operation ids. Stock is posted as receipt movements, so balances equal movements. |
| Exit | Removes the flag first, then the demo keys and DBs. Returns a report of what was discarded and what was kept. The UI shows the report before and after. |

**Legacy cleanup** for browsers seeded by ≤ 0.7.32 removes only known demo ids, demo movements and movement-less demo stock rows. It refuses, and changes nothing, when:
- a real receipt or return references a demo invoice (`linked-documents`)
- removing demo stock would make a balance negative (`stock-consumed`)
- removing a demo opening would make a running cash/bank balance negative (`cash-consumed`)

**Fabricated data removed.** `applyStored()` no longer seeds. `dashboard-reference-seed.ts` is deleted. The cash/bank `SEED` constants now have 0 balance and no movements.

**Backup:**
- Export and restore never include demo keys, the workspace flag or the reload signal.
- Both are refused inside the demo.
- A restore is all-or-nothing, with rollback.
- A successful restore reloads every tab.

### Token fix (PH0-14)

I mapped each undefined token to the existing design-system token with the same meaning. No new tokens or colours were added.

| Undefined token | Mapped to | Uses |
|---|---|---|
| `--am-interaction` | `--am-blue-700` | 10 |
| `--am-text-tertiary` | `--am-text-muted` | 33 |
| `--am-border-subtle` | `--am-border-default` | 15 |
| `--am-surface-base` | `--am-surface-raised` | 6 |
| `--am-surface-muted` | `--am-surface-sunken` | 6 |
| `--am-interactive` | `--am-text-link` | 9 |
| `--am-danger` | `--am-danger-600` | — |
| `--am-danger-700` | `--am-red-700` | — |
| `--am-blue-800` | `--am-blue-700` | — |
| `--am-status-warning` | `--am-state-warning` | — |

Why `--am-blue-700` rather than `--am-action-primary`: about 98 equivalent primary buttons already use `--am-blue-700`, which keeps them consistent under DESIGN_CONSISTENCY.md. It also has higher light-mode contrast: 5.64:1 against 4.52:1.

### Concurrency (RT-03)

- `createStaleFormTracker` takes a baseline when editing starts and flags only external writes that change the tracked target.
- `useStaleFormGuard` now accepts a target: `{recordId}` (per record), `{recordId:null}` (create) or `"whole-key"`. `captureRecordSnapshot` compares a single record.
- The sales invoice editor is scoped per record. Its conflict banner offers **Load latest version**, which replaces the old "Got it" button that allowed overwriting. Its save-block message is actionable, in EN and AR.
- The guard was not removed anywhere.

### CI (RT-00)

- `.github/workflows/ci.yml` runs on push to `main` and on pull requests. It uses Node 22 with the npm cache and runs: `npm ci` → `npm test` → `npm run typecheck` → `npm run lint` → `npm run build`.
- It has no `continue-on-error`, no secrets and a concurrency group.
- `npm run verify` runs the same gates locally.

## 4. Files changed (all uncommitted)

**New:**
- `.github/workflows/ci.yml`
- `src/lib/storage-workspace.ts`, `src/lib/demo-data.ts`, `src/lib/demo-opening-movements.ts`, `src/lib/stale-form-tracker.ts`
- `src/components/layout/demo-data-banner.tsx`
- Test support: `src/lib/test-support/{install-local-storage,demo-pack-payloads,fixture-demo-workspace-present,fixture-legacy-demo-in-real}.ts`
- Tests: `src/lib/{demo-workspace-lifecycle,demo-isolation-reports,demo-legacy-refusals,demo-legacy-cleanup,storage-workspace,stale-form-tracker,stale-form-record-scope,design-tokens,ci-config}.test.ts`
- Docs: `docs/COMPREHENSIVE_ERP_AUDIT/*` (audit set plus the three Phase 0 closure documents)

**Deleted:** `src/lib/dashboard-reference-seed.ts`

**Modified, logic:**

| Area | Files |
|---|---|
| Package | `package.json` (verify script) |
| Stores | `sales-invoices-store.ts`, `import-shipments-store.ts`, `inventory-stock-store.ts`, `cashboxes-store.ts`, `bank-accounts-store.ts`, `items-store.ts`, `item-documents-store.ts`, `transaction-feedback-store.ts` |
| Storage access | `browser-entity-store.ts`, `cross-tab-sync.ts`, `items/item-images.ts`, `items/item-persist.ts`, `suppliers/supplier-{audit,documents,persist}.ts`, `settings/browser-backup.ts` |
| Providers and hooks | `providers/cross-tab-store-bridge.tsx`, `hooks/use-stale-form-guard.ts` |
| i18n | `i18n/settings.ts` |
| UI | `components/layout/{app-shell,dashboard-home}.tsx`, `components/settings/backup-restore-workspace.tsx`, `components/sales/sales-invoices-directory.tsx` |

**Modified, token mapping only:**
- `app/(erp)/purchase-invoices/[id]/page.tsx`
- `components/annex02/{alerts,approvals,fiscal-years,partners,supplier-purchase-prices}-workspace.tsx` and `partner-details-view.tsx`
- `components/import/{import-costs-directory,import-shipment-details-view,import-shipments-directory}.tsx`
- `components/inventory/stock-transfers-directory.tsx`
- `components/marine-engines/{engine-compatibility-panel,engine-form-dialog}.tsx`
- `components/purchasing/{purchase-invoice-create-dialog,purchase-invoices-directory}.tsx`
- `components/reports/inventory-reports-workspace.tsx`
- `components/settings/{company-settings,document-numbering,hardware-settings,languages-settings,users-settings}-workspace.tsx`
- `components/warehouses/warehouse-details-view.tsx`

**Not modified:** `TECHNICAL_ANNEX.md`, `TECHNICAL_ANNEX_02.md`, `AGENTS.md`, `PROJECT_COMPLIANCE_RULES.md`. No backend, database, auth or external integration was added.

## 5. Tests and results

| Run | Tests | Pass | Fail |
|---|---|---|---|
| Baseline (before Phase 0) | 584 | 579 | 5 |
| Interim (tagged-record demo) | 591 | 591 | 0 |
| **Final** | **630** | **630** | **0** |

The 46 tests added by Phase 0 cover:
- the workspace lifecycle
- demo-in-storage isolation for KPIs, profit, AR, supplier balances and stores
- the legacy refusals (receipt, return, cash consumed) and a safe legacy cleanup
- backup (exclusion, refusal in demo, rollback)
- record-scoped conflicts
- design-token resolution
- the CI configuration

No existing test was weakened or deleted. The interim `demo-data.test.ts` was replaced, because its API no longer exists, and its assertions moved to the lifecycle test.

| Gate | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS: 0 errors, 7 warnings, all present before Phase 0 and in unrelated files |
| `npm run build` | PASS |
| `npm run verify` | exit 0 |
| Lockfile | `npm ci --ignore-scripts` in a clean copy of `package.json` + `package-lock.json`: exit 0, 412 packages |

## 6. Browser evidence

See `PHASE_0_BROWSER_EVIDENCE.md`. In summary, on the production build:
- A fresh browser is empty.
- Two-tab scenarios A–D all pass on sales invoices.
- Entering the demo is confirmed and labelled. The other tab reloads by itself, and real keys stay byte-identical.
- The exit report is accurate (37 / 11 discarded, 2 kept), and the real dashboard returns to 0.
- 11 token-affected pages show 0 invisible buttons in light/AR and dark/EN, and Save works.
- On mobile the banner fits with no overflow.
- Re-entering the demo does not duplicate data.

Not run in the browser: the legacy cleanup UI, the file-picker restore and the purchase-invoice two-tab case. All are covered by unit tests except the purchase-invoice case (R-3).

## 7. CI status

**Workflow configuration:** PASS. Evidence: the config test, plus a local run of the same gates (`npm run verify`, exit 0).

**Remote status: NOT VERIFIED, blocked by GitHub billing.** The work was pushed and the PR opened on 2026-12-11.

| Item | Value |
|---|---|
| Pull request | https://github.com/Salem-Team/azzam-marin/pull/1 (head `phase-0-hardening` @ `814620e`, base `main` @ `fea0ef7`, mergeable) |
| Workflow run | https://github.com/Salem-Team/azzam-marin/actions/runs/48814681864 |
| Attempt 1 (15:32:24Z) | job `verify` failed in about 2 s |
| Attempt 2 (15:53:10Z, re-run after billing was reported resolved) | job `verify` failed in about 2 s |
| GitHub annotation (both attempts) | "The job was not started because your account is locked due to a billing issue." |
| Logs | None: the runner never started, so no step ran (no install, test, typecheck, lint or build) |

**Exact blocker.** The repository owner `Salem-Team` is a GitHub **user** account (`type: User`), not an organization. The lock has to be cleared under that personal account's Settings → Billing and plans. Fixing billing on a separate organization does not unlock this repository.

**Remaining action:**
1. The account owner clears the billing lock on the `Salem-Team` user account.
2. Re-run run 48814681864, or push to the PR branch, and confirm `verify` is green.
3. Optionally, have the owner enable branch protection that requires the check.

No code failure was observed. PR #1 contains no annex or governance file. It changes 81 files; the annexes, `AGENTS.md`, `PROJECT_COMPLIANCE_RULES.md`, the traceability/compliance documents and `docs/design-system/` are all untouched.

## 8. Remaining risks

| ID | Risk | Severity | Phase |
|---|---|---|---|
| R-1 | Only 6 stores reload on cross-tab writes (stock, goods receipts, POs, purchase invoices, sales invoices, receipts/payments). Edits to the other ~34 stores in two tabs can lose updates (AM-11/AM-52) | High | Phase 1 (RT-09) |
| R-2 | Two tabs creating documents at the same moment can get the same document number | High | Phase 1/2 (RT-30) |
| R-3 | The purchase-invoice create dialog still uses the whole-key guard. A save of any other purchase invoice in another tab marks it stale: a false positive in the safe direction, never a lost write. Not browser-tested | Low | Phase 1 |
| R-4 | Only sales and purchase invoices use the stale-form guard. Other editors (POs, receipts, returns, …) have no conflict detection | Medium | Phase 1 (RT-09) |
| R-5 | Legacy cleanup keeps mixed stock rows (legacy demo qty plus real movements) whole, to avoid touching real history. Such a row keeps its legacy quantity and must be adjusted by hand. This only affects browsers that ran ≤ 0.7.32 and then posted real stock on the same item | Medium | Phase 1 (document/adjust) |
| R-6 | Design-system dark `--am-blue-700` (#3b82f6) with white text is 3.68:1, below WCAG AA 4.5:1 for normal text. This affects every primary button in dark mode, not just the remapped ones | Medium | Design-system decision |
| R-7 | Customers' stored aggregate fields are not recalculated for injected demo invoices. This affects the demo workspace only | Low | — |
| R-8 | The first click on "Load latest version" was ignored once in the browser; the second worked. Not reproduced | Low | Phase 1 (observe) |
| R-9 | All persistence is browser-local. Workspace isolation is per browser profile, not a central database, and not an authorization boundary | Informational | OUT OF APPROVED SCOPE (no backend) |
| R-10 | The audit's other P0 defects (mixed-currency totals, etc.) are untouched | High | Phase 1 |

## 9. Open client decisions and CRs (not resolved here)

- **CR-DOC-01, CR-GL-01:** no files exist. They remain open Change Requests, OUT OF APPROVED SCOPE.
- **28 DEC-TA2 decisions:** remain BLOCKED BY CLIENT DECISION.
- **Demo workspace as a product feature:** RT-02 was optional ("for sales demos"). Whether the client wants it in production builds is their decision; it can be hidden without affecting isolation.
- **Dark-mode primary contrast (R-6):** a design-system owner decision.

## 10. Commits encountered during the work

- `a25ed08` 0.7.30
- `cc3616a` 0.7.31
- `2baad1b` 0.7.32
- `fea0ef7` 0.7.33 (KPI card text; committed by another actor mid-work, not modified)

Phase 0 commit: `814620e` on `phase-0-hardening`, open as PR #1 and not merged. Nothing was reset, and nobody else's work was overwritten: `origin/main` is still `fea0ef7`.
