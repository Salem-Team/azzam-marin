# Phase 0 — Final closure report

**Verdict: NOT CLOSED.** The P1 review finding on PR #1 is fixed, tested and verified in the browser (section 11). The only remaining blocker is the GitHub billing lock: GitHub refuses to start the CI job (RT-00) because the account that owns the repository is locked, so remote CI is not verified. Phase 0 closes once that lock is lifted and the CI run is green.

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
| R-11 | React hydration warning #418 (text mismatch) seen once on `/spare-parts` inside the demo workspace; not seen on the same page in the real workspace or on a second demo load. Recoverable (React re-renders on the client) | Low | Phase 1 (investigate) |
| R-12 | The demo exit report lists documents (invoices, returns, receipts, shipments, POs, purchase invoices) but not spare parts or supplier links. Those are discarded too (counted in "storage entries") | Low | Phase 1 (cosmetic) |
| R-10 | The audit's other P0 defects (mixed-currency totals, etc.) are untouched | High | Phase 1 |

## 9. Open client decisions and CRs (not resolved here)

- **CR-DOC-01, CR-GL-01:** no files exist. They remain open Change Requests, OUT OF APPROVED SCOPE.
- **28 DEC-TA2 decisions:** remain BLOCKED BY CLIENT DECISION.
- **Demo workspace as a product feature:** RT-02 was optional ("for sales demos"). Whether the client wants it in production builds is their decision; it can be hidden without affecting isolation.
- **Dark-mode primary contrast (R-6):** a design-system owner decision.

## 11. Codex P1 review finding on PR #1 (resolved in code)

**Finding.** `chatgpt-codex-connector[bot]` left review comment 4889966988 on `src/lib/demo-data.ts`: "Route spare-part and supplier-link storage through the workspace view". It says `spare-part-persist.ts` and `item-supplier-persist.ts` still access `globalThis.localStorage` directly.

**Reproduced: yes.** Both modules had a private `getLocalStorage()` that returned raw `globalThis.localStorage`, bypassing `getBrowserLocalStorage()` (the workspace accessor). Two consequences:
- **Real records leaked into the demo.** The demo read the real `azzam-marine:spare-parts:v1` and `azzam-marine:item-suppliers:v1` keys, so real spare parts and links appeared there.
- **The demo could overwrite real records.** Demo edits wrote straight into those real keys. Link IDs are sequential per store, so the first demo link gets the same ID as the first real link (`isl-0001`, observed in the browser) and would have replaced it.

The earlier Phase 0 isolation tests missed this because none of them touched spare parts or supplier links.

**Root cause.** These two persistence modules predate `browser-entity-store` and kept their own storage accessor. When the workspace layer was introduced, they were not routed through it.

**Fix:**
- In both modules, `getLocalStorage()` now returns `getBrowserLocalStorage()`. Storage keys are unchanged, so real-workspace behaviour and compatibility with existing data are preserved, and demo writes land in `azzam-marine:demo-ws:*`. No new storage abstraction was added.
- The four test-reset helpers that called raw `globalThis.localStorage.removeItem` (`spare-parts-store`, `item-suppliers-store`, `marine-engines-store`, `items-store`) now go through the same accessor.

**Full storage audit.** Every direct storage access in `src` was classified:

| Usage | Classification |
|---|---|
| `spare-part-persist.ts`, `item-supplier-persist.ts` | **Unsafe bypass → fixed** |
| 4 test-reset `removeItem` calls | Unsafe if ever called in demo → fixed |
| All other business stores (about 40) | Workspace-aware already, through `browser-entity-store` or the routed private accessors (engines via `loadJsonRecords`) |
| IndexedDB (item images, item documents, supplier documents) | Workspace-aware (`workspaceDbName`) |
| `demo-data.ts` `indexedDB.deleteDatabase("…::demo-ws")` | Intentional: removes only demo databases |
| `storage-workspace.ts` | Intentional: the accessor itself |
| `preferences.ts`, plus the head boot script | Intentional: global UI preferences, shared by both workspaces by design |
| `sessionStorage` in `error.tsx` (chunk-reload flag), `dev-auto-reload.tsx` (dev only), `backup-restore-workspace.tsx` (one-time exit report) | Intentional: per-tab UI state, not business records |
| `"localStorage" in globalThis` checks in store `canUseBrowserStorage()` | Capability check only, no data access |

**Second defect found during browser Test C, also fixed.** When another tab switched the workspace, every tab reloaded immediately. A tab with an open editor therefore lost unsaved input without warning. Writes were never at risk: a page whose workspace changed gets `null` storage, and saves fail with `persist-failed`. The fix, in `src/lib/workspace-switch-guard.ts` and `cross-tab-store-bridge.tsx`:
- A tab with nothing open still reloads immediately.
- A tab with an open editor dialog, or focus in a text field, stays put and shows a persistent bilingual alert: "This tab can no longer save. Copy any unsaved text, then reload", with a **Reload now** button.

**Regression tests (13 new):**

| File | Tests | What it covers |
|---|---|---|
| `demo-spare-supplier-isolation.test.ts` | 6 | Real spare part and link created. The demo doesn't see them. Demo create/edit of a spare part and a link writes only `demo-ws:` keys, with real keys byte-identical. A demo reload still shows demo records only. Backup holds the real values and no demo copies. Exit discards demo keys, and after reload the real workspace shows exactly the real part and link. |
| `storage-bypass-audit.test.ts` | 3 | No module outside an allow-list (`storage-workspace.ts`, `preferences.ts`) touches raw localStorage. The two named modules call `getBrowserLocalStorage()`. Every `indexedDB.open` uses `workspaceDbName()`. |
| `workspace-switch-guard.test.ts` | 4 | Reload when idle; hold with an open editor dialog; hold with focus in a field; ignore search and read-only fields. |

**Mutation check.** Restoring the old raw accessor makes 7 of the 9 new isolation/audit tests fail. With the fix they pass.

**Results:**
- `npm test` 643/643 (was 630/630).
- typecheck pass; lint 0 errors / 7 pre-existing warnings; build pass; `npm run verify` exit 0.
- Browser Tests A, B and C pass (`PHASE_0_BROWSER_EVIDENCE.md` § B8). They ran in the built-in Claude browser: the Claude in Chrome extension was not connected, and the user chose the built-in browser.

**Review status.** The fix was pushed to PR #1 as `a1ec214`. I replied on the review thread ([r4891048179](https://github.com/Salem-Team/azzam-marin/pull/1#discussion_r4891048179)) and asked for a fresh Codex review ([comment](https://github.com/Salem-Team/azzam-marin/pull/1#issuecomment-7628100820)). The thread is left for the reviewer to resolve.

**CI for `a1ec214`.** Run [48831767691](https://github.com/Salem-Team/azzam-marin/actions/runs/48831767691) also failed to start: "The job was not started because your account is locked due to a billing issue." Remote CI is still unverified, and Phase 0 stays NOT CLOSED.

**Files changed for this finding:**
- `src/lib/spare-parts/spare-part-persist.ts`, `src/lib/item-suppliers/item-supplier-persist.ts`
- `src/lib/{spare-parts-store,item-suppliers-store,marine-engines-store,items-store}.ts`
- `src/providers/cross-tab-store-bridge.tsx`
- new: `src/lib/workspace-switch-guard.ts` and the three test files above

**Not included.** Uncommitted changes to `src/app/globals.css` and `src/components/{dashboard,icons}/*` made by another developer during this work were left untouched and not committed.

## 10. Commits encountered during the work

- `a25ed08` 0.7.30
- `cc3616a` 0.7.31
- `2baad1b` 0.7.32
- `fea0ef7` 0.7.33 (KPI card text; committed by another actor mid-work, not modified)

Phase 0 commit: `814620e` on `phase-0-hardening`, open as PR #1 and not merged. Nothing was reset, and nobody else's work was overwritten: `origin/main` is still `fea0ef7`.
