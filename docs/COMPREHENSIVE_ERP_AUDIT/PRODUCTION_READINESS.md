# Production Readiness

> **Audit date:** 2026-12-11 · **Baseline:** `a25ed08`.
> Frontend readiness and production readiness are assessed **separately**. A requirement that needs a backend is not counted as delivered because its screen exists.

## 1. Readiness by capability

| Capability | Annex basis | Today | Gap to production | Dependency |
|---|---|---|---|---|
| Authentication (login, sessions, logout) | §Security; Acceptance "تسجيل الدخول" | None. `/api/auth/*` return 501; the "Sign out" button has no sign-in | Identity provider / auth service, session management | **CR-AUTH-01** |
| Authorization (RBAC, user/role permissions, sensitive-op protection) | §2, §Security | Desktop-sidebar visibility filter only; persona switch is self-service; no mutation checks a role | Server-side policy enforcement on every API | **CR-AUTH-01** |
| Database | Deliverables "Database"; Phase 3 | None (browser `localStorage`/IndexedDB). `prisma/` is an out-of-scope leftover | Schema, migrations, transactions, constraints | Architecture decision / CR |
| Backend / APIs | Deliverables "Backend", "APIs"; QA "API Testing" | None (501 stubs) | Domain services porting `src/lib` rules server-side | Architecture decision / CR |
| Multi-user consistency & concurrency | §Performance ">20 concurrent users" | Single browser; even two tabs lose updates (AM-11) | Central store, optimistic concurrency, transactions | **CR-SCALE-01** |
| Scale (>100k items, <2 s search) | §Performance | 100k items ≈ 82.8 MB JSON vs ~5–10 MB quota → cannot be stored | Indexed DB search | **CR-SCALE-01** |
| Auditability | §34 | Browser-local activity log; actor hard-coded `MOCK_USER`; 500-event cap; item/supplier edits missing; IP honestly null | Server-side immutable audit with real identity | CR-AUTH-01 + AM-21 |
| Backup & restore (daily, protected) | §Backup | Manual JSON export/import of browser storage; restore undone by next save; disclaimer hidden | Scheduled encrypted backups, tested restore | **CR-BK-01** + AM-09 |
| Document storage | Annex 02 §9 | IndexedDB per browser | Object storage with access control | **CR-DOC-01** |
| Notifications (WhatsApp / email / SMS) | §9.1; Annex 02 §10 | Honest "unavailable" dialogs; in-app alerts only | Messaging gateway | **CR-MSG-01** |
| Hardware (barcode scanner, invoice printer, barcode printer) | §Hardware | Settings page non-operational (barcode generation and printable HTML exist) | Device bridge, approved models | **CR-HW-01** |
| General ledger / statutory close | Annex 02 §5.4 | Not in scope today | Double-entry GL | **CR-GL-01** / DEC-TA2-GL-01 |
| HTTPS | §Security | Not applicable until deployed; no deployment config reviewed | TLS at hosting | Hosting |
| Deployment | §Phase 5 | `scripts/deploy-rootk.sh` exists; not reviewed as a production pipeline; no CI | CI/CD with test gates | — |
| Performance (FE) | — | Fast at demo scale; in-memory search of 100k rows 27 ms in Node (storage, not CPU, is the limit) | — | CR-SCALE-01 |

## 2. Change Requests status

| CR | Purpose | Status (repo) |
|---|---|---|
| CR-AUTH-01 | Auth + server RBAC | PENDING |
| CR-SCALE-01 | DB, scale, multi-user | PENDING |
| CR-BK-01 | Automatic protected backup | PENDING |
| CR-MSG-01 | WhatsApp / email | PENDING |
| CR-HW-01 | Devices | PENDING |
| CR-DOC-01 | Durable attachments | Referenced (no file in `docs/change-requests/`) |
| CR-GL-01 | Statutory GL | Referenced (no file in `docs/change-requests/`) |
| CR-ANNEX-02 | Commercial adoption of Annex 02 | PENDING client signature |
| CR-PURCHASE-RETURN-01 | Purchase-to-supplier returns | Out of current scope (correctly **not** implemented) |
| CR-PURCHASE-INVOICE-01 / 02 | PI workflow changes | Documented |
| CR-FX-MULTI-01 | EUR/GBP rates | Raised during the audit window (0.7.30); PENDING |

Note: CR-DOC-01 and CR-GL-01 are cited throughout the documentation but have no CR document in `docs/change-requests/`. They should be written before they are relied on in contractual correspondence.

## 3. Contractual tension to resolve (not a decision this audit can make)

Annex 01 lists **Backend, Database, APIs** among the deliverables and **API Testing, Permissions Testing, Backup & Restore Testing** among the QA obligations. The project governance (`AGENTS.md`, `PROJECT_COMPLIANCE_RULES.md`) defines the current build as frontend-only and places these items under pending CRs. Both positions are recorded. Until the parties agree in writing how the Annex 01 deliverables map to the CRs, these items remain **contractual blockers**, not "out of scope".

## 4. Verdict

**Production readiness: NOT READY (score 5/100).** There is no server, database, authentication, authorization, multi-user consistency, automatic backup or device integration. Even within the browser, data durability defects (AM-09, AM-11, AM-52) would cause silent data loss. The frontend can serve as a functional prototype and as the specification for the backend; it cannot hold a company's books.
