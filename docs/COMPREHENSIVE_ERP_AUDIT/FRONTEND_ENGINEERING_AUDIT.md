# Frontend Engineering Audit

> **Audit date:** 2026-12-11 · **Baseline:** `a25ed08`. Stack: Next.js 16.4.5 (App Router, `cacheComponents`, `partialPrefetching`, React Compiler), React 19.3, Tailwind 4, Recharts 3, Lucide. 606 files under `src/`.

## 1. Architecture

| Area | Finding | Assessment |
|---|---|---|
| Rendering | All ERP routes live under `src/app/(erp)`; data is client-side (`useSyncExternalStore` over module-level stores); server components render the shell | Sound for a frontend-only prototype |
| Persistence | ~40 independent `localStorage` stores plus IndexedDB for images and documents. Each store owns its hydrate, persist and emit logic | Duplicated plumbing; no shared transaction or versioning layer (AM-11, AM-52, AM-09) |
| Backend boundary | `src/app/api/{auth,warehouses,health}` return 501 with honest messages; `src/lib/server/*` and `prisma/` are labelled out-of-scope leftovers | Honest, but dead code (`server/auth.test.ts` tests unused helpers) |
| Domain logic | Rich pure-function modules in `src/lib` (posting, AR/AP, aging, landed cost, profitability, cash flow) | Good separation; the defects are in rules, not in structure |
| Cross-store integrity | Postings across stores are sequential writes with partial rollback; balances cached separately from ledgers | Root cause of AM-08, AM-34, AM-35 |
| Demo data | Demo seeds imported by production stores (`mock-dashboard-ops.ts`) and installed by test-only `__reset…ForTests` helpers from runtime code | Architectural violation (AM-01, AM-53) |
| Route protection | None (no middleware/proxy, no guard); role filter only hides desktop sidebar items | Expected without CR-AUTH-01; must not be described as access control |

## 2. Code quality metrics (WS7, verified by script)

| Metric | Value |
|---|---|
| `@ts-ignore` / `@ts-expect-error` | 0 |
| Explicit `any` | 0 |
| `as unknown as` | 2 |
| `as` casts | ~357 |
| `eslint-disable` | 24 (10 react-hooks) |
| Files > 800 lines | 43 |
| List/directory pages that are copy-paste (no shared table/toolbar primitive) | 31 |
| Copies of a CSV escaper | 12 |
| Unimported (dead) modules | 20 |
| i18n keys EN / AR | ~3,100 each; 0 missing either way (≈110 dynamic keys spot-checked) |
| TypeScript / lint / build | Pass / 0 errors + 7 warnings / Pass |

## 3. Data-flow consistency (UI vs calculations)

The same business figure is computed by different functions in different places:

- **Profit:** three formulas on the dashboard (KPI "Net Profit" = gross estimate; trend "Profit" = sales − purchases; GP sparkline = sales series), and a fourth in the profit report (AM-17, AM-62).
- **Shortage:** company-level rule (dashboard KPI, alerts) vs per-warehouse rule (/low-stock, inventory chart) (AM-37).
- **Customer balance:** customer list uses a deprecated mixed-currency field; customer-balances page and statement use per-currency derivations; the receipts tab uses a third filter (AM-04, AM-61).
- **Inventory value:** dashboard EGP-only path vs report path (AM-05).

Recommendation: one domain function per figure, consumed by the UI, reports, exports and tests.

## 4. Forms, validation and state

- No shared form layer. Each directory implements its own dialog, validation and error surface. New `src/components/forms/` (0.7.30) has started consolidation.
- `useStaleFormGuard` is broken for same-tab writes and blocks every second save until reload (AM-10, browser-verified).
- Numeric parsing handles Arabic-Indic digits (`latin-digits.ts`, tested). Money is stored as unrounded floats (AM-59).
- Error handling: store errors map to localized messages; duplicate surfacing (banner + 2 toasts) for one failure (AM-55).

## 5. Error boundaries, loading, empty states

- `app/error.tsx`, `app/global-error.tsx`, `(erp)/error.tsx`, `(erp)/not-found.tsx` exist. Unknown record IDs render a not-found view (HTTP 200).
- Empty states exist on lists ("No sales returns in this period"). The dashboard can never show its empty state because of the demo seed.
- 0 console errors on 13 rendered routes (production build).

## 6. Accessibility

Labels are mostly present (the a11y tree exposes named controls). Dialogs lack a focus trap and focus restore, and the backdrop is a tabbable "Close" button labelled in English in AR (AM-51). Filter dropdowns on mobile show only their value ("الكل") with no visible label (AM-50).

## 7. Persistence & security boundary (explicit separation)

| Capability | Exists today | Notes |
|---|---|---|
| Browser-local persistence (`localStorage` / IndexedDB) | **Yes** | Per browser profile; ~5–10 MB quota; no schema migration; silent overwrite of unreadable payloads (AM-09) |
| Central database persistence | **No** | `prisma/` leftover is explicitly out of scope |
| Authentication | **No** | `/api/auth/*` return 501; "Sign out" in the UI has no sign-in counterpart |
| Server-side authorization | **No** | Persona switch is self-service; masking and approvals are UI-only and also not applied (AM-22, AM-23) |
| Cloud document storage | **No** | Item documents in IndexedDB (CR-DOC-01) |
| Backup & restore | **Browser JSON export/import only** | Restore is undone by the next save (AM-09); not automatic, not protected (CR-BK-01) |
| Multi-user consistency | **No** | Even two tabs of one user conflict (AM-11) |

## 8. Engineering verdict

Engineering quality is **good at the type and lint level and weak at the integrity level**. The highest-leverage fixes are structural:
1. A shared store/persistence layer with versioning, migration, atomic multi-store commits, cross-tab reload and failure surfacing.
2. One function per business figure.
3. Removing demo data and test helpers from runtime paths.
4. Shared list/table/form primitives to collapse the 31 copy-paste directories.

## Appendix — WS7 engineering findings (verbatim)


### A.1 Key numbers
| Metric | Value |
|---|---|
| `@ts-ignore` / `@ts-expect-error` / `@ts-nocheck` | 0 |
| `eslint-disable` | 24: 14 `@next/next/no-img-element`, 10 `react-hooks/*` (exhaustive-deps / set-state-in-effect) in `receipts-payments-directory.tsx:335,352,466`, `bank-accounts-directory.tsx:97,100`, `purchase-invoice-create-dialog.tsx:210`, `purchase-invoices-directory.tsx:135`, `goods-receipts-directory.tsx:199`, `import-costs-directory.tsx:239`, `preferences-hydrator.tsx:57` |
| `: any` / `as any` | 0 real uses (the 2 grep hits are in comments) |
| `as unknown as` | 2 (`spare-parts/spare-part-persist.ts:169,184`) |
| `as X` casts (excluding `as const`) | about 357. Of these, 125 cast i18n keys (`as CatalogKey`/`OpsKey`/…), and 116 of those 125 build the key with a template literal |
| Files over 800 lines | 43. Largest: `spare-part-details-view.tsx` 2071, `item-details-view.tsx` 2046, `purchase-order-details-view.tsx` 1824, `stocktaking-store.ts` 1443 |
| `*-directory.tsx` list pages | 31. 25 hand-write `<table>`. 0 share a list/table/header primitive. 8 use `PaginationBar`. 27 build their own Blob download, even though `download-blob.ts` exists (it has 3 users) |
| CSV escaper copies | 12 near-identical `csvCell`/`csvEscape` functions. None neutralize formula injection (`=`, `+`, `-`, `@`) |
| `JSON.parse` calls | 22, all inside try/catch (no issue) |
| i18n dictionaries | 2,998 module keys + 111 core keys in each of EN and AR. 0 keys missing either way (checked programmatically). AR equal to EN only for acronyms (MPN, OEM, PDF, SWIFT). Typed `Record<Key,string>`, so the compiler checks completeness |
| Dead modules (imported by nothing) | 20 (listed in D-ENG-08) |
| Route protection | None: no `middleware`/`proxy`, and no page-level guard |
| Error boundaries | `app/error.tsx`, `app/global-error.tsx`, `(erp)/error.tsx`, plus 2 `not-found.tsx` |
| `loading.tsx` | None. Record pages use inline `<Suspense>` |

### A.2 Findings
| Area | Finding | Evidence | Sev | Recommendation |
|---|---|---|---|---|
| State & data flow | The dashboard KPI shown as **"Net Profit" / "صافي الربح"** is actually a gross estimate: revenue minus *current* catalog cost. The profit report built from the same data says `netProfitAvailable:false`. The trend chart's "Profit" is a third formula, sales − purchase invoices. With the demo data, trend "profit" equals sales. | `dashboard-metrics.ts:175-200,351-353`; `i18n/dashboard.ts:200,365`; `dashboard-sales-trend.ts` (`profit: sales - purchases`); probe-kpi | P1 | Rename to "Gross profit (est.)". Use one shared profit function, and put the definition in the chart and KPI labels. |
| Persistence / migration | `loadJsonRecords` returns `null` for any payload whose `version !== 1` or that fails to parse. Most stores then `persist()` seed data or `[]` over the user's payload. There is no migration path, no backup, and no warning. | `browser-entity-store.ts:38`; `purchase-orders-store.ts:130-132`; `sales-invoices-store.ts:127-134`; `inventory-stock-store.ts:137-158`; probe-corrupt | P1 | Never overwrite a payload you could not read. Quarantine it under `…:corrupt:<ts>`, show a banner, and add versioned migrations. |
| Persistence | Write failures (quota) are ignored in 18 stores. `inventory-stock-store` swallows them in try/catch. The UI reports success, and the data is gone after reload. | `sales-invoices-store.ts:111-114`, `purchase-invoices-store`, `cashboxes-store.ts:116`, `bank-accounts-store`, `inventory-stock-store.ts:112-126`, and 13 more (per-store grep) | P2 | Return and check `PersistResult` everywhere and roll back on failure, as `customers-store` and `receipts-payments-store` already do. |
| Cross-tab | Only 6 stores (stock, GR, PO, PI, SI, receipts/payments) reload on writes from other tabs. Customers, cashboxes, banks, items, suppliers, quotations, returns and the rest keep stale in-memory arrays, and their next save overwrites the whole key (last writer wins). IDs come from in-memory counts, so two tabs can generate the same ID. | `providers/cross-tab-store-bridge.tsx:36-43`; `customers-store.ts` (no reload function) | P2 | Do a generic key-based reload for every store, re-read before each write, and generate IDs with UUIDs. |
| Architecture | Production code calls test-only helpers (`__reset*StoreForTests`, `__applyCashboxMovement`). | `dashboard-reference-seed.ts:15-23,49-66`; `receipts-payments-store.ts:21`; `partners-capital-store.ts:15,203` | P2 | Add explicit `installDemoPack` / `applyCashMovement` APIs. |
| Architecture | Every store copies the same hydrate/emit/subscribe boilerplate. List functions call `ensureHydrated()`, which mutates module state and can run during render. | `customers-store.ts:84-121` (same pattern in about 40 stores) | P3 | Write one generic `createEntityStore<T>()`. |
| Route protection | Permissions only hide sidebar items. Every route is reachable by URL, and mutations are never permission-checked. (The code is honest that this is a demo persona.) | `config/permissions.ts:1-13`; `sidebar-navigation.tsx:16-22`; no middleware | P2 (contract: TA-RBAC) | Keep the item BLOCKED until a backend exists. At minimum, add a client route guard so the demo behaves consistently. |
| Data export | The customer-balances CSV column "invoiced" adds USD and EGP together. "balance" is USD outstanding only, and EGP outstanding is left out. | `finance/customer-balances-directory.tsx:108-120`; `finance-balances.ts:159,173` | P2 | Export one column per currency. |
| Data export | Most component CSV exports have no UTF-8 BOM, so Arabic names are garbled when opened in Excel. Some lib exports add the BOM, so behaviour is inconsistent. No export guards against formula injection. | `customers-directory.tsx:35-52,181` (exports `nameAr`, no BOM); compare `settings/browser-backup.ts:87` | P3 | Use one shared `toCsv()` that adds the BOM and the injection guard. |
| Reuse | 31 directory pages built by copy-paste. 12 CSV escapers. About 37 hand-rolled anchor downloads. 80 copies of a localStorage test shim. | see A.1 | P3 | Extract `DataTable`, `ListToolbar`, `exportCsv`, and shared test utils. |
| ID / numbering | Document numbers come from "count of rows this year + 1", and IDs from `set.size + 1`. Deleting rows causes **duplicate document numbers** and **reuse of deleted IDs**. | `quotations-store.ts:248-253`, `sales-invoices-store.ts:206-211`, `browser-entity-store.ts:80-91`; probe-qt | P2 | Use monotonic counters persisted in document-numbering, and UUID IDs. |
| ID | Price-history and audit IDs use `Date.now()` with no randomness, so they collide within the same millisecond. | `items-store.ts:378,710`; `supplier-audit.ts:130` (fallback only) | P3 | Use `crypto.randomUUID`. |
| A11y | `ModalDialog` (63 consumers) sets initial focus and handles Escape, but has **no Tab focus trap and no focus restore**. The backdrop is a tabbable `<button aria-label="Close">` in English. Six other overlay implementations (date-range filter, global search, notifications, supplier preview drawer, …) have no trap either; only the mobile sidebar has one. | `ui/modal-dialog.tsx:57-130`; a11y.mjs | P2 | Add a focus trap and focus restore, make the backdrop `tabIndex=-1`, and translate the label. |
| A11y | No icon-only buttons without labels were found (heuristic scan: 0). | a11y.mjs | — | — |
| i18n | Hard-coded English in visible UI: shipment lines table headers, engine compatibility labels, and 22 `aria-label`/`title` literals ("Close", "Previous month", "Name EN", "Breadcrumb", …). 182 inline `locale==="ar" ? "…" : "…"` literals in 50 component files (94 more in lib) bypass the dictionaries. | `import/import-shipment-details-view.tsx:235-239`; `marine-engines/engine-compatibility-panel.tsx:121,133`; `ui/modal-dialog.tsx:119`; `ui/calendar-month.tsx:51,66` | P3 | Move these strings into the dictionaries. |
| Forms / numerics | Arabic-Indic digits are converted to Latin by a global DOM `beforeinput` guard (`latin-digits.ts:85+`, installed in `locale-provider.tsx:53`). The stores still parse with plain `Number()`, so pasted or programmatic input with thousands separators or `٫` gives `NaN` (an error, or silently 0 in `normalize`). `parseLocaleNumber`/`normalizeNumericInput` have **0 callers** outside `format.ts`. There is one shared form component (`components/forms/entity-select.tsx`, 14 users); no shared numeric field. | `quotations-store.ts:260-262`; `customers-store.ts:51-52` | P3 | Parse numbers at the store boundary with `normalizeNumericInput`. |
| Dead code | 20 unimported modules (D-ENG-08), including duplicate report workspaces (`financial-reports-workspace.tsx` and `purchasing-import-reports-workspace.tsx`; the live routes use `finance-reports-workspace` / `purchasing-import-report-workspace`) and `lib/financial-reports.ts`, which has its own AR formula that drops EGP. | `app/(erp)/reports/financial/page.tsx` | P3 | Delete them. |
| SSR / static params | `generateStaticParams` prerenders mock IDs: 2 seed customers, catalog items, and PO IDs from `mock-dashboard` plus the derived supplier ledger. Those POs never exist in the live PO store, which starts empty. | `app/(erp)/purchase-orders/[id]/page.tsx:9-15`; `customers/[id]/page.tsx:11-13` | P3 | Generate no params, or a placeholder. |
| Naming | Code in `src/config/mock-supplier-analytics.ts` is live-store logic, not mock data. `mock-supplier-ledger.ts` builds made-up PO/purchase/payment amounts from supplier balances, but its only UI consumer (`supplier-transaction-record-view.tsx`) is dead. | file headers | P3 | Move it to `lib/` and delete the fabricated ledger. |
| Hydration | Server snapshots return the raw seed arrays and client snapshots return normalized ones; React handles this, so no mismatch was found. Dashboard KPIs render placeholders until mounted. | `customers-store.ts:123-129`; `dashboard-kpi-card.tsx:250` | — | — |

---
