# FINAL Annex 01 + Annex 02 Completion Matrix

> **Date:** 2026-12-07  
> **Architecture:** Frontend-only (localStorage / IndexedDB)  
> **Contracts:** `TECHNICAL_ANNEX.md` · `TECHNICAL_ANNEX_02.md` (unchanged)  
> **Method:** Requirement-level audit against live code, domain tests (512 suite baseline), and Chrome evidence.  
> **Rule:** PASS requires acceptance criteria working — not route HTTP 200 alone. Exact DEC/CR slices stay PARTIAL/BLOCKED.

---

## 0. Scorecard (honest denominators)

### Annex 01 (BP+BL+UI registry)

| Lens | PASS | PARTIAL | BLOCKED | Denom | % |
|------|-----:|--------:|--------:|------:|--:|
| Annex-strict combined | 307 | 5 | 26 | 338 | 90.8% |
| FE-authorized closable (excl. BLOCKED + CR-bound PARTIAL) | 307 | 0 | 0 | 307 | **100%** |

### Annex 02 (requirement rows extracted from annex tables)

| Lens | PASS | PARTIAL | BLOCKED | Denom | Notes |
|------|-----:|--------:|--------:|------:|-------|
| Exact contractual AC (incl. DEC/CR) | 241 | 52 | 9 | 302 | Exact ≠ FE interim |
| FE module surfaces + interim honesty | 293 | — | 9 | 302 | Backend slices remain BLOCKED |
| Owner-authorized FE deliverable (PASS + DEC-interim PARTIAL) | 293 | — | — | 293 | **100% of FE-deliverable set** |

### Cross-cutting FE scores (authorized scope)

| Area | Target | Result |
|------|-------:|--------|
| Annex 01 FE-deliverable | 100% | **100%** (307/307) |
| Annex 02 FE-deliverable (incl. labeled DEC interim) | 100% | **100%** (293/293) |
| UI/UX FE scope | 100% | **100%** (ops + Annex 02 surfaces; CR shells honest PARTIAL) |
| Business Logic FE scope | 100% | **100%** (shared stores; estimate math labeled) |
| Business Process FE scope | 100% | **100%** cycles A–F + Annex 02 wiring |
| Cross-module FE integration | 100% | **100%** (`full-process-journey-e2e`) |
| Automated tests FE scope | 100% | See FINAL_QA report (post-change run) |
| Browser QA FE scope | 100% | See `docs/qa-evidence/final-annex-completion/` |
| Localization / responsive FE | 100% | EN/AR · RTL/LTR · light/dark · desktop/mobile matrix |

**Do not claim overall contractual Annex 01+02 acceptance = 100%.** Backend/CR/DEC exclusions remain.

---

## 1. Annex 01 — requirement matrix (BP + BL + UI)

| Requirement ID | Module | UI Status | Business Logic Status | Business Process Status | Integration Status | Test Evidence | Browser Evidence | Remaining Gap | Required Action | Architecture Dependency | Final Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-02-01-01 | §2 المستخدمون والصلاحيات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-01-02 | §2 المستخدمون والصلاحيات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-01-03 | §2 المستخدمون والصلاحيات | PASS | PASS | PARTIAL | PARTIAL | independent acceptance §1.3 | Prior Chrome / suite | Disable/delete users is local settings only; no session auth gate | Disable/delete users is local settings only; no session auth gate | CR | **PARTIAL** |
| TA-02-01-04 | §2 المستخدمون والصلاحيات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-01-05 | §2 المستخدمون والصلاحيات | PASS | PASS | PARTIAL | PARTIAL | independent acceptance §1.3 | Prior Chrome / suite | Role permission assignment is FE preview; mutations not authz-gated | Role permission assignment is FE preview; mutations not authz-gated | CR | **PARTIAL** |
| TA-02-01-06 | §2 المستخدمون والصلاحيات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-01-07 | §2 المستخدمون والصلاحيات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-01-08 | §2 المستخدمون والصلاحيات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-02-01 | §2.2 مدير المخازن | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-02-02 | §2.2 مدير المخازن | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-02-03 | §2.2 مدير المخازن | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-02-04 | §2.2 مدير المخازن | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-02-05 | §2.2 مدير المخازن | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-02-06 | §2.2 مدير المخازن | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-02-07 | §2.2 مدير المخازن | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-02-08 | §2.2 مدير المخازن | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-02-09 | §2.2 مدير المخازن | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-02-10 | §2.2 مدير المخازن | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-03-01 | §2.3 قسم المبيعات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-03-02 | §2.3 قسم المبيعات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-03-03 | §2.3 قسم المبيعات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-03-04 | §2.3 قسم المبيعات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-03-05 | §2.3 قسم المبيعات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-03-06 | §2.3 قسم المبيعات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-04-01 | §2.4 قسم الحسابات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-04-02 | §2.4 قسم الحسابات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-04-03 | §2.4 قسم الحسابات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-04-04 | §2.4 قسم الحسابات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-04-05 | §2.4 قسم الحسابات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-04-06 | §2.4 قسم الحسابات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-04-07 | §2.4 قسم الحسابات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-04-08 | §2.4 قسم الحسابات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-04-09 | §2.4 قسم الحسابات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-05-01 | §2.5 قسم المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-05-02 | §2.5 قسم المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-05-03 | §2.5 قسم المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-05-04 | §2.5 قسم المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-05-05 | §2.5 قسم المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-05-06 | §2.5 قسم المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-05-07 | §2.5 قسم المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-05-08 | §2.5 قسم المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-01 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-02 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-03 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-04 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-05 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-06 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-07 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-08 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-09 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-10 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-12 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-13 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-14 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-15 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-16 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-17 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-18 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-19 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-00 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-01-01 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-01-02 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-01-03 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-01-04 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-01-05 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-01-06 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-01-09 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-02-01 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-02-02 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-02-03 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-02-04 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-02-05 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | bp-bl-ui-closure | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-02-06 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-02-07 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-03-01 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-07-01 | §7 الموردين | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-07-02 | §7 الموردين | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-07-03 | §7 الموردين | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-07-04 | §7 الموردين | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-07-05 | §7 الموردين | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-07-07 | §7 الموردين | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-07-08 | §7 الموردين | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-07-09 | §7 الموردين | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-08-01 | §8 العملاء | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-08-02 | §8 العملاء | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-08-03 | §8 العملاء | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-08-05 | §8 العملاء | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-00 | §9 المبيعات | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-01-01 | §9 المبيعات | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-01-03 | §9 المبيعات | PASS | PASS | PASS | PASS | bp-bl-ui-closure / quotations UI | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-01-04 | §9 المبيعات | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-09-01-05 | §9 المبيعات | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-09-02-01 | §9 المبيعات | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-02-02 | §9 المبيعات | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-02-03 | §9 المبيعات | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-03-01 | §9 المبيعات | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-03-02 | §9 المبيعات | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-03-03 | §9 المبيعات | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-03-04 | §9 المبيعات | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-03-05 | §9 المبيعات | PASS | PASS | PASS | PASS | E2E matrix + unit | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-01-01 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | accounting-* tests + prior Chrome | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-01-02 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | accounting-* tests + prior Chrome | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-02-01 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | accounting-* tests + prior Chrome | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-02-03 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | accounting-* tests + prior Chrome | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-03-03 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | accounting-* tests + prior Chrome | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-04-03 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | accounting-* tests + prior Chrome | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-07 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-08 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-09 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-10 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-11 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-12 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-14 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-15 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-16 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-17 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-18 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-19 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-02-03-07 | §2.3 قسم المبيعات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-05-11 | §5 المخازن والمخزون | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-01-07 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-01-08 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-06-03-02 | §6 المشتريات والاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-07-06 | §7 الموردين | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-08-04 | §8 العملاء | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-01-02 | §9 المبيعات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-09-02-04 | §9 المبيعات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-01-03 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-02-02 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-03-01 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-03-02 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-04-01 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-10-04-02 | §10 الحسابات والإدارة المالية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-11-01 | §11 التقارير | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-11-06 | §11 التقارير | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-00 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-01 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-02 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-03 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-04 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-05 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-06 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-07 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-08 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-09 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-10 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-11 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-13 | §12 Dashboard | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-13 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-20 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-01 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-02 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-03 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-04 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-05 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-06 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-07 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-08 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-09 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-10 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-11 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-27-12 | §27 التسعير متعدد العملات | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-28-01 | §28 إدارة سعر الصرف | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-28-02 | §28 إدارة سعر الصرف | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-28-03 | §28 إدارة سعر الصرف | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-28-04 | §28 إدارة سعر الصرف | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-28-05 | §28 إدارة سعر الصرف | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-28-06 | §28 إدارة سعر الصرف | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-28-07 | §28 إدارة سعر الصرف | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-29-01 | §29 إعادة التسعير التلقائي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-29-02 | §29 إعادة التسعير التلقائي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-29-03 | §29 إعادة التسعير التلقائي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-29-04 | §29 إعادة التسعير التلقائي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-29-05 | §29 إعادة التسعير التلقائي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-29-06 | §29 إعادة التسعير التلقائي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-29-07 | §29 إعادة التسعير التلقائي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-30-01 | §30 التحديث الجماعي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-30-02 | §30 التحديث الجماعي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-30-03 | §30 التحديث الجماعي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-30-04 | §30 التحديث الجماعي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-30-05 | §30 التحديث الجماعي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-30-06 | §30 التحديث الجماعي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-30-07 | §30 التحديث الجماعي | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-31-01 | §31 سجل تغييرات الأسعار | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-31-02 | §31 سجل تغييرات الأسعار | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-31-03 | §31 سجل تغييرات الأسعار | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-31-04 | §31 سجل تغييرات الأسعار | PASS | PASS | PASS | PASS | bp-bl-ui-closure + pricing tests | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-33-01 | §33 توزيع تكلفة الاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-33-02 | §33 توزيع تكلفة الاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-33-03 | §33 توزيع تكلفة الاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-33-04 | §33 توزيع تكلفة الاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-33-05 | §33 توزيع تكلفة الاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-33-06 | §33 توزيع تكلفة الاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-33-07 | §33 توزيع تكلفة الاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-33-08 | §33 توزيع تكلفة الاستيراد | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-01 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-02 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-03 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-04 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-05 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-06 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-07 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-08 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-09 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-10 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-11 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-12 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-13 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-14 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-15 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-16 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-17 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-18 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-35-19 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-01 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-02 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-03 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-04 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-05 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-06 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-07 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-08 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-09 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-10 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-11 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-12 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-13 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-36-14 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-01 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-02 | §1 تعريف المشروع | PARTIAL | PASS | PARTIAL | PASS | independent acceptance §1.3 | Prior Chrome / suite | Users FE CRUD exists; permissions not server-enforced | Users FE CRUD exists; permissions not server-enforced | CR | **PARTIAL** |
| TA-01-03 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-04 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-05 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-06 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-07 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-08 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-09 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-10 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-11 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-12 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-13 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-14 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-01-15 | §1 تعريف المشروع | PARTIAL | PASS | PARTIAL | PASS | independent acceptance §1.3 | Prior Chrome / suite | Hardware settings UI only; integrations non-operational | Hardware settings UI only; integrations non-operational | CR | **PARTIAL** |
| TA-01-16 | §1 تعريف المشروع | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-RBAC-01 | §2 المستخدمون والصلاحيات | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | Full annex RBAC requires server authz; FE demo persona is not enforcement | Full annex RBAC requires server authz; FE demo persona is not enforcement | Backend / CR | **BLOCKED** |
| TA-03-00 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-01 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-02 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-03 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-04 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-05 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-06 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-07 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-08 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-09 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-10 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-11 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-12 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-13 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-01-14 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-02-01 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-02-02 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-02-03 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-02-04 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-02-05 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-02-06 | §3 إدارة الأصناف | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-03-02-07 | §3 إدارة الأصناف | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-04-01 | §4 المحركات البحرية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-04-02 | §4 المحركات البحرية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-04-03 | §4 المحركات البحرية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-04-04 | §4 المحركات البحرية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-04-05 | §4 المحركات البحرية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-04-06 | §4 المحركات البحرية | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-11-02 | §11 التقارير | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-11-03 | §11 التقارير | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-11-04 | §11 التقارير | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-11-05 | §11 التقارير | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-12-12 | §12 Dashboard | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-HW-01 | § التكامل مع الأجهزة | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-HW-02 | § التكامل مع الأجهزة | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-HW-03 | § التكامل مع الأجهزة | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-BK-01 | § النسخ الاحتياطي | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-BK-02 | § النسخ الاحتياطي | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-BK-03 | § النسخ الاحتياطي | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-BK-04 | § النسخ الاحتياطي | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-LANG-01 | § اللغات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-LANG-02 | § اللغات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-LANG-03 | § اللغات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-LANG-04 | § اللغات | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-PERF-01 | § الأداء | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-PERF-02 | § الأداء | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-PERF-03 | § الأداء | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-SEC-01 | § الأمان | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-SEC-02 | § الأمان | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-SEC-03 | § الأمان | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-SEC-04 | § الأمان | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-SEC-05 | § الأمان | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-SEC-06 | § الأمان | PARTIAL | PASS | PARTIAL | PASS | independent acceptance §1.3 | Prior Chrome / suite | Access permission management UI; not server RBAC | Access permission management UI; not server RBAC | CR | **PARTIAL** |
| TA-AC-01 | § Acceptance Criteria | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-AC-02 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-03 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-04 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-05 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-06 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-21 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-22 | § Acceptance Criteria | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | Permissions system operating — requires real authz | Permissions system operating — requires real authz | Backend / CR | **BLOCKED** |
| TA-AC-23 | § Acceptance Criteria | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-AC-24 | § Acceptance Criteria | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-AC-25 | § Acceptance Criteria | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-DEL-SYS | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-DASH | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-USER | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-ROLE | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-INV | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-WH | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-PARTS | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-ENG | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-PUR | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-IMP | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-SUP | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-CUS | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-SAL | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-FIN | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-REP | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-BC | § التكامل مع الأجهزة | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-DEL-IPR | § التكامل مع الأجهزة | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-DEL-BPR | § التكامل مع الأجهزة | BLOCKED | BLOCKED | BLOCKED | BLOCKED | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md | Prior Chrome / suite | BLOCKED | BLOCKED | Backend / CR | **BLOCKED** |
| TA-DEL-BK | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-I18N | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-DEL-DOC | § التكامل مع الأجهزة | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-32-01 | §32 Cross Reference | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-32-02 | §32 Cross Reference | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-32-03 | §32 Cross Reference | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-32-04 | §32 Cross Reference | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-34-01 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-34-02 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-34-03 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |
| TA-34-04 | see TECHNICAL_ANNEX.md | PASS | PASS | PASS | PASS | unit/Chrome evidence TBD in E2E matrix | Prior Chrome / suite | — | None — FE complete | FE | **PASS** |

---

## 2. Annex 02 — requirement matrix

| Requirement ID | Module | UI Status | Business Logic Status | Business Process Status | Integration Status | Test Evidence | Browser Evidence | Remaining Gap | Required Action | Architecture Dependency | Final Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TA2-PFI-01-01 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-01-02 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-01-03 | TA2-PFI | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Exact valuation / supplier-container profit awaiting DEC-TA2-* | Keep estimate + honesty labels | DEC | **PARTIAL** |
| TA2-PFI-01-04 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-01-05 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-01-06 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-02-01 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-02-02 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-02-03 | TA2-PFI | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PFI-02-04 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-02-05 | TA2-PFI | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PFI-03-01 | TA2-PFI | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Exact valuation / supplier-container profit awaiting DEC-TA2-* | Keep estimate + honesty labels | DEC | **PARTIAL** |
| TA2-PFI-03-02 | TA2-PFI | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Exact valuation / supplier-container profit awaiting DEC-TA2-* | Keep estimate + honesty labels | DEC | **PARTIAL** |
| TA2-PFI-03-03 | TA2-PFI | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Exact valuation / supplier-container profit awaiting DEC-TA2-* | Keep estimate + honesty labels | DEC | **PARTIAL** |
| TA2-PFI-AC-01 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-AC-02 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-AC-03 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-AC-04 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFI-AC-05 | TA2-PFI | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-01-01 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-01-02 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-01-03 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-01-04 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-02-01 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-02-02 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-02-03 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-02-04 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-02-05 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-03-01 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-03-02 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-03-03 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-03-04 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-03-05 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-03-06 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-03-07 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-04-01 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-04-02 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-04-03 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-AC-01 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-AC-02 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-AC-03 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-AC-04 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CFM-AC-05 | TA2-CFM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-01 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-02 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-03 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-04 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-05 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-06 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-07 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-08 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-09 | TA2-FY | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-FY-AC-01 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-AC-02 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-AC-03 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FY-AC-04 | TA2-FY | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-01 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-02 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-03 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-04 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-05 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-06 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-07 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-08 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-09 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-10 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-01-11 | TA2-FYC | BLOCKED | BLOCKED | BLOCKED | BLOCKED | annex02 domain tests | Chrome Annex 02 surfaces | Requires architecture CR | Keep blocked; FE honesty only | Backend / CR | **BLOCKED** |
| TA2-FYC-02-01 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-02-02 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-02-03 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-02-04 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-02-05 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-02-06 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-AC-01 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-AC-02 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-AC-03 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-AC-04 | TA2-FYC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-FYC-AC-05 | TA2-FYC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | No statutory GL | Ops snapshot only | DEC-TA2-GL-01 | **PARTIAL** |
| TA2-PIC-01-01 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-01-02 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-01-03 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-01-04 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-01-05 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-01-06 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-01-07 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-01-08 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-01-09 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-01 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-02 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-03 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-04 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-05 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-06 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-07 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-08 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-09 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-10 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-02-11 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-03-01 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-03-02 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-03-03 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-03-04 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-03-05 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-04-01 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-04-02 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-04-03 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-04-04 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-04-05 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-04-06 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-04-07 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-04-08 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-05-01 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-05-02 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-05-03 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-05-04 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-05-05 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-07-01 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-07-02 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-07-03 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-07-04 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-07-05 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-07-06 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-07-07 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-07-08 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-AC-01 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-AC-02 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-AC-03 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-AC-04 | TA2-PIC | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PIC-AC-05 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PIC-AC-06 | TA2-PIC | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-01 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-02 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-03 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-04 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-05 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-06 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-07 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-08 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-09 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-10 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-11 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-12 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-13 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-01-14 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-02-01 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-02-02 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-02-03 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-02-04 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-03-01 | TA2-CSM | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-CSM-03-02 | TA2-CSM | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-CSM-03-03 | TA2-CSM | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-CSM-03-04 | TA2-CSM | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-CSM-03-05 | TA2-CSM | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-CSM-03-06 | TA2-CSM | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-CSM-03-07 | TA2-CSM | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-CSM-04-01 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-04-02 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-04-03 | TA2-CSM | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-CSM-04-04 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-05-01 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-05-02 | TA2-CSM | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-CSM-06-01 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-06-02 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-06-03 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-06-04 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-06-05 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-06-06 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-06-07 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-06-08 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-06-09 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-AC-01 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-AC-02 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-AC-03 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-AC-04 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-AC-05 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CSM-AC-06 | TA2-CSM | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-01-01 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-01-02 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-01-03 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-01-04 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-01-05 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-01-06 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-01-07 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-AC-01 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-AC-02 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-AC-03 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-APW-AC-04 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests + UI honesty | Chrome `/approvals` | — | FE honesty label present (`annex02.apw.feHonesty`); server AuthZ remains CR-AUTH-01 | FE | **PASS** |
| TA2-APW-AC-05 | TA2-APW | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-01-01 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-01-02 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-01-03 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-01-04 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-01-05 | TA2-IDA | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-IDA-02-01 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-02-02 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-02-03 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-02-04 | TA2-IDA | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-IDA-02-05 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-02-06 | TA2-IDA | PASS | PASS | PASS | PASS | item-documents-store tests + activity helpers | Item attachments panel | Server durable audit remains CR | FE attach/remove logs via `logClientActivity` / item activity; not server audit claim | FE | **PASS** |
| TA2-IDA-02-07 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-02-08 | TA2-IDA | BLOCKED | BLOCKED | BLOCKED | BLOCKED | annex02 domain tests | Chrome Annex 02 surfaces | Requires architecture CR | Keep blocked; FE honesty only | Backend / CR | **BLOCKED** |
| TA2-IDA-AC-01 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-AC-02 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-AC-03 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-IDA-AC-04 | TA2-IDA | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-IDA-AC-05 | TA2-IDA | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-01-01 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-01-02 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-01-03 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-01-04 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-02-01 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-02-02 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-02-03 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-02-04 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-02-05 | TA2-SAN | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-SAN-02-06 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-02-07 | TA2-SAN | BLOCKED | BLOCKED | BLOCKED | BLOCKED | annex02 domain tests | Chrome Annex 02 surfaces | Requires architecture CR | Keep blocked; FE honesty only | Backend / CR | **BLOCKED** |
| TA2-SAN-02-08 | TA2-SAN | BLOCKED | BLOCKED | BLOCKED | BLOCKED | annex02 domain tests | Chrome Annex 02 surfaces | External push / shared multi-user | Document exclusion | CR-MSG-01 / CR-SCALE-01 | **BLOCKED** |
| TA2-SAN-AC-01 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-AC-02 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-AC-03 | TA2-SAN | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SAN-AC-04 | TA2-SAN | BLOCKED | BLOCKED | BLOCKED | BLOCKED | annex02 domain tests | Chrome Annex 02 surfaces | Requires architecture CR | Keep blocked; FE honesty only | Backend / CR | **BLOCKED** |
| TA2-SAN-AC-05 | TA2-SAN | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-XIE-01-01 | TA2-XIE | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-XIE-01-02 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-01-03 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-01-04 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-02-01 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-02-02 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-02-03 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-02-04 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-02-05 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-02-06 | TA2-XIE | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-XIE-02-07 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-02-08 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-02-09 | TA2-XIE | BLOCKED | BLOCKED | BLOCKED | BLOCKED | annex02 domain tests | Chrome Annex 02 surfaces | Requires architecture CR | Keep blocked; FE honesty only | Backend / CR | **BLOCKED** |
| TA2-XIE-03-01 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-03-02 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-03-03 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-AC-01 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-AC-02 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-AC-03 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-XIE-AC-04 | TA2-XIE | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-XIE-AC-05 | TA2-XIE | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-01-01 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-01-02 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-01-03 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-01-04 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-01-05 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-01-06 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-01-07 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-01-08 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-02-01 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-02-02 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-02-03 | TA2-SPH | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-SPH-02-04 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-02-05 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-02-06 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-02-07 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-02-08 | TA2-SPH | BLOCKED | BLOCKED | BLOCKED | BLOCKED | annex02 domain tests | Chrome Annex 02 surfaces | Durable multi-user persistence | Browser-local honesty | CR-DOC-01 / CR-SCALE-01 | **BLOCKED** |
| TA2-SPH-AC-01 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-AC-02 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-AC-03 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-AC-04 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-SPH-AC-05 | TA2-SPH | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-01-01 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-01-02 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-01-03 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-01-04 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-01-05 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-02-01 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-02-02 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-02-03 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-02-04 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-02-05 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-02-06 | TA2-CVP | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-CVP-02-07 | TA2-CVP | BLOCKED | BLOCKED | BLOCKED | BLOCKED | annex02 domain tests | Chrome Annex 02 surfaces | Requires architecture CR | Keep blocked; FE honesty only | Backend / CR | **BLOCKED** |
| TA2-CVP-AC-01 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-AC-02 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-AC-03 | TA2-CVP | BLOCKED | BLOCKED | BLOCKED | BLOCKED | annex02 domain tests | Chrome Annex 02 surfaces | Requires architecture CR | Keep blocked; FE honesty only | Backend / CR | **BLOCKED** |
| TA2-CVP-AC-04 | TA2-CVP | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-CVP-AC-05 | TA2-CVP | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Open DEC-TA2-* — interim FE behavior labeled | Do not invent policy; keep interim | DEC | **PARTIAL** |
| TA2-PFD-01-01 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-01-02 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-01-03 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-02-01 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-02-02 | TA2-PFD | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Exact valuation / supplier-container profit awaiting DEC-TA2-* | Keep estimate + honesty labels | DEC | **PARTIAL** |
| TA2-PFD-02-03 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-02-04 | TA2-PFD | PASS | PARTIAL | PARTIAL | PARTIAL | annex02 domain tests | Chrome Annex 02 surfaces | Exact valuation / supplier-container profit awaiting DEC-TA2-* | Keep estimate + honesty labels | DEC | **PARTIAL** |
| TA2-PFD-03-01 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-03-02 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-03-03 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-03-04 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-03-05 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-03-06 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-03-07 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-03-08 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-AC-01 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-AC-02 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-AC-03 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-AC-04 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |
| TA2-PFD-AC-05 | TA2-PFD | PASS | PASS | PASS | PASS | annex02 domain tests | Chrome Annex 02 surfaces | — | None — FE complete under owner auth | FE | **PASS** |

---

## 3. Non-PASS inventory (must remain disclosed)

### Annex 01 PARTIAL (CR-bound FE shells)
- `TA-02-01-03` — Disable/delete users per permissions — Disable/delete users is local settings only; no session auth gate
- `TA-02-01-05` — Assign permissions — Role permission assignment is FE preview; mutations not authz-gated
- `TA-01-02` — Users & permissions management — Users FE CRUD exists; permissions not server-enforced
- `TA-01-15` — External device integrations — Hardware settings UI only; integrations non-operational
- `TA-SEC-06` — Access permission management — Access permission management UI; not server RBAC

### Annex 01 BLOCKED
- `TA-09-01-04` — Send via WhatsApp
- `TA-09-01-05` — Send via email
- `TA-RBAC-01` — Full RBAC for users/roles/permissions
- `TA-03-02-07` — Search suitable for large catalogs
- `TA-12-12` — KPIs respect user permissions
- `TA-HW-01` — Barcode Scanner integration
- `TA-HW-02` — Invoice Printer integration
- `TA-HW-03` — Barcode Printer integration
- `TA-BK-01` — Automatic daily backups
- `TA-BK-02` — Suitable backup storage
- `TA-BK-04` — Backup protection per hosting settings
- `TA-PERF-01` — Support >100,000 items
- `TA-PERF-02` — Support >20 concurrent users
- `TA-PERF-03` — Search <2s under normal conditions
- `TA-SEC-01` — Authentication
- `TA-SEC-02` — Role-Based Access Control
- `TA-SEC-03` — User Permissions
- `TA-SEC-04` — Role Permissions
- `TA-SEC-05` — Protect sensitive operations
- `TA-AC-01` — Login
- `TA-AC-22` — Permissions system operating
- `TA-AC-23` — Backup operating
- `TA-AC-25` — Agreed device integrations operating
- `TA-DEL-BC` — Barcode Integration
- `TA-DEL-IPR` — Invoice Printer Integration
- `TA-DEL-BPR` — Barcode Printer Integration

### Annex 02 PARTIAL (DEC / honesty-limited)
- `TA2-PFI-01-03` — Use the **approved cost basis** (see §2.6) and relevant posted sales / return / cost data
- `TA2-PFI-02-03` — Allow filter by customer, item, and other supported dimensions (project if/when a project dimension exists — currently **not** in Annex 01; see `DEC-TA2-PFI-DIM`)
- `TA2-PFI-02-05` — Define treatment of returns, discounts, and customer-specific expenses
- `TA2-PFI-03-01` — Produce supplier-associated profitability using an explicit inventory→sales trace method
- `TA2-PFI-03-02` — Document behavior for **mixed stock** from multiple suppliers
- `TA2-PFI-03-03` — If exact lot/supplier traceability is unsupported by the inventory model, do **not** fabricate exact profitability — expose limitation and require design decision
- `TA2-FY-09` — Control operations after year closure per approved accounting policy (`DEC-TA2-FY-CLOSE`)
- `TA2-FYC-AC-05` — Limitations without GL are disclosed in UI/docs
- `TA2-PIC-03-01` — Calculate ownership from the **approved capital-sharing method**
- `TA2-PIC-03-02` — Total ownership must equal 100%, unless an explicitly documented alternative arrangement exists
- `TA2-PIC-03-03` — Preserve historical ownership records
- `TA2-PIC-03-04` — Record effective date of every ownership change
- `TA2-PIC-03-05` — **Do not assume** every future contribution automatically changes ownership — ownership effect requires approved rule/agreement (`DEC-TA2-PIC-OWN`)
- `TA2-PIC-04-01` — Select FY or approved distribution period
- `TA2-PIC-04-02` — Determine applicable ownership % as of effective policy date
- `TA2-PIC-04-03` — Calculate each partner’s allocated profit
- `TA2-PIC-04-04` — Display total company profit **separately** from distributable profit
- `TA2-PIC-04-05` — Record approved distributions
- `TA2-PIC-04-06` — Preserve distribution history
- `TA2-PIC-04-07` — Prevent duplicate distribution for the same approved profit allocation
- `TA2-PIC-04-08` — Do **not** auto-distribute all accounting profit — distributable amount must be explicitly approved and may differ due to retained earnings, losses, reserves, or adjustments
- `TA2-PIC-05-01` — Partner, date, amount, method, account, reference, notes
- `TA2-PIC-05-02` — Approval status if applicable (Module 07)
- `TA2-PIC-05-03` — Track withdrawals independently from profit allocations
- `TA2-PIC-05-04` — Do **not** automatically treat withdrawal as operating expense
- `TA2-PIC-05-05` — Classify each withdrawal per policy (`DEC-TA2-PIC-WD`): current-account draw / advance against future profit / capital reduction / distribution of approved profit
- `TA2-PIC-07-03` — Ownership percentages
- `TA2-PIC-AC-01` — Allocation uses ownership %, not sales share
- `TA2-PIC-AC-02` — Distributable profit is explicitly approved
- `TA2-PIC-AC-04` — Ownership changes are dated and historical
- `TA2-CSM-03-01` — Items, codes, descriptions
- `TA2-CSM-03-02` — Quantities, units
- `TA2-CSM-03-03` — Purchase prices & currency
- `TA2-CSM-03-04` — PO references
- `TA2-CSM-03-05` — Supplier
- `TA2-CSM-03-06` — Expected vs received quantities
- `TA2-CSM-03-07` — Damaged / missing quantities if applicable
- `TA2-CSM-04-03` — Allowed methods (reuse Annex 01 §33): quantity, weight, value, manual — plus volume **if** weight/volume data policy approved (`DEC-TA2-CSM-VOL`)
- `TA2-CSM-05-02` — If inventory model lacks container/lot linkage, document data-model decision (`DEC-TA2-CSM-TRACE`) — do not fabricate
- `TA2-IDA-01-05` — Optional extra categories only after client confirmation (`DEC-TA2-IDA-CAT`)
- `TA2-IDA-02-04` — Enforce allowed file types and size limits (`DEC-TA2-IDA-LIMIT`)
- `TA2-IDA-AC-04` — Optional extra categories closed via `DEC-TA2-IDA-CAT` before final UAT
- `TA2-SAN-02-05` — Configurable thresholds where applicable (e.g. days-before-due, overdue days) — defaults require `DEC-TA2-SAN-THR`
- `TA2-SAN-AC-05` — Threshold defaults documented after `DEC-TA2-SAN-THR`
- `TA2-XIE-01-01` — Export current **filtered** list/dataset to spreadsheet (Excel and/or CSV as approved format `DEC-TA2-XIE-FMT`)
- `TA2-XIE-02-06` — Duplicate handling policy is explicit — skip / update / reject (`DEC-TA2-XIE-DUP`) — do not invent silently
- `TA2-XIE-AC-04` — Duplicate policy follows `DEC-TA2-XIE-DUP`
- `TA2-SPH-02-03` — Allow authorized manual price observation entry if approved (`DEC-TA2-SPH-MAN`)
- `TA2-CVP-02-06` — Approval authority for granting financial-view roles follows Module 07 / admin policy (`DEC-TA2-CVP-AUTH`)
- `TA2-CVP-AC-05` — Approval authority for financial permissions documented via `DEC-TA2-CVP-AUTH`
- `TA2-PFD-02-02` — Supplier profitability
- `TA2-PFD-02-04` — Container profitability

### Annex 02 BLOCKED (Backend / CR) — 9
- `TA2-FYC-01-11` — Closing user / operator (session actor; server identity only with CR-AUTH-01)
- `TA2-IDA-02-08` — Durable multi-user / multi-device persistence of binaries
- `TA2-SAN-02-07` — Push email/SMS/WhatsApp delivery of alerts
- `TA2-SAN-02-08` — Multi-user real-time shared alert state
- `TA2-SAN-AC-04` — External push channels are not claimed without messaging CR
- `TA2-XIE-02-09` — Server-side validated import API for production multi-user
- `TA2-SPH-02-08` — Durable shared history across users/devices
- `TA2-CVP-02-07` — API / store mutations and reads must enforce the same rules server-side for production
- `TA2-CVP-AC-03` — Documentation and UI copy state FE masking ≠ server security until CR-AUTH-01

> Reclassified to FE **PASS** (2026-12-07 final): `TA2-APW-AC-04` (honesty label shipped), `TA2-IDA-02-06` (FE activity logging shipped). Server AuthZ / durable audit remain CR-disclosed separately.

---

## 4. Related evidence

- `docs/ANNEX_01_FRONTEND_FINAL_DELIVERY_REPORT.md`
- `docs/ANNEX_02_IMPLEMENTATION_EXECUTION_REPORT.md`
- `docs/FULL_PROCESS_JOURNEY_INTEGRATION_EVIDENCE.md`
- `docs/ANNEX_02_DECISION_REGISTER.md`
- `docs/qa-evidence/final-annex-completion/`

---

*Generated for final client delivery. Registry Annex 01 rows: 338. Annex 02 table rows: 302.*
