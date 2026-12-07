# Architecture Dependency & Change Request

> **Date:** 2026-12-06 (updated — detailed CR plans)  
> **Context:** Remediation after independent acceptance **NOT ACCEPTED**; final gap closure left 31 non-PASS IDs.  
> **Approved architecture today:** Frontend-only Next.js + browser `localStorage` SoT (`AGENTS.md`).  
> **Rule:** Do **not** silently add backends, DB, Prisma, API auth, hardware drivers, or messaging gateways.  
> **Readiness report:** [`NEXT_PHASE_ARCHITECTURE_READINESS_REPORT.md`](./NEXT_PHASE_ARCHITECTURE_READINESS_REPORT.md)

---

## 1. Why Annex 100% is blocked under FE-only

Per [`BP_BL_UI_CATEGORY_ID_REGISTRY.md`](./BP_BL_UI_CATEGORY_ID_REGISTRY.md):

| Category | Complete % | BLOCKED in denom | Prevents 100%? |
|----------|-----------:|-----------------:|:--------------:|
| Business Processes | 96.6% | 2 (WA/email) | **Yes** |
| Business Logic | 100%* | 0 | No in-BL blockers* |
| Frontend UI/UX | 75.5% | 24 | **Yes** |

\*BL 100% does **not** authorize overall Annex 100%.

**Strict rule:** do not declare 100% while any BP/BL/UI requirement remains BLOCKED / PARTIAL / NOT_IMPLEMENTED / unverified.

---

## 2. Detailed CR plans (executable after approval)

| CR | Plan document | Primary IDs |
|----|---------------|-------------|
| **CR-AUTH-01** | [`change-requests/CR-AUTH-01.md`](./change-requests/CR-AUTH-01.md) | RBAC, SEC-01…06, AC-01/22, TA-12-12, users PARTIAL |
| **CR-MSG-01** | [`change-requests/CR-MSG-01.md`](./change-requests/CR-MSG-01.md) | TA-09-01-04, TA-09-01-05 |
| **CR-HW-01** | [`change-requests/CR-HW-01.md`](./change-requests/CR-HW-01.md) | TA-HW-*, TA-DEL-*, TA-AC-25, TA-01-15 |
| **CR-BK-01** | [`change-requests/CR-BK-01.md`](./change-requests/CR-BK-01.md) | TA-BK-01/02/04, TA-AC-23 |
| **CR-SCALE-01** | [`change-requests/CR-SCALE-01.md`](./change-requests/CR-SCALE-01.md) | TA-PERF-*, TA-03-02-07 |
| **CR-ANNEX-02** | [`change-requests/CR-ANNEX-02.md`](./change-requests/CR-ANNEX-02.md) | Adopt [`TECHNICAL_ANNEX_02.md`](./TECHNICAL_ANNEX_02.md) (`TA2-*`) — commercial/scope approval; not an Annex 01 100% closer |

Each plan includes: justification, IDs, current/proposed architecture, components, data model, security, dependencies, migration, rollback, tests, acceptance, phases, risks.

---

## 3. Dependency register (BLOCKED summary)

| ID | Annex meaning | FE limitation | Minimum change | CR |
|----|---------------|---------------|----------------|-----|
| TA-09-01-04 | WhatsApp quotation send | Unavailable dialog | WA Business API + server relay | CR-MSG-01 |
| TA-09-01-05 | Email quotation send | Unavailable dialog | Transactional email + server | CR-MSG-01 |
| TA-RBAC-01 | Integrated RBAC | Demo persona nav filter | AuthN + AuthZ server | CR-AUTH-01 |
| TA-SEC-01…05 | Auth & authz | No login | Same | CR-AUTH-01 |
| TA-AC-01 / 22 | Login / permissions operating | No login | Same | CR-AUTH-01 |
| TA-12-12 | KPIs by permissions | Always visible | AuthZ-scoped KPIs | CR-AUTH-01 |
| TA-HW-01…03, TA-AC-25, TA-DEL-* | Devices | Non-operational settings | Device bridge + approved SKUs | CR-HW-01 |
| TA-BK-01,02,04, TA-AC-23 | Automatic host backup | Browser JSON only | Cron + encrypted storage | CR-BK-01 |
| TA-PERF-01…03, TA-03-02-07 | Scale / search SLA | Browser demo scale | DB + indexed search | CR-SCALE-01 |

---

## 4. PARTIAL (FE shell — not full Annex)

| ID | FE today | To reach PASS |
|----|----------|---------------|
| TA-01-02 | Users settings CRUD | CR-AUTH-01 |
| TA-02-01-03 | Local disable flag | CR-AUTH-01 + session revoke |
| TA-02-01-05 | FE role / persona editor | CR-AUTH-01 |
| TA-01-15 | Planning fields + banner | CR-HW-01 |
| TA-SEC-06 | Settings UI | CR-AUTH-01 |

These stay **PARTIAL** until CRs land. They must **not** be PASS.

---

## 5. Recommended implementation sequence (post-approval)

1. **CR-SCALE-01** — persistence + search  
2. **CR-AUTH-01** — login + RBAC on APIs  
3. **CR-BK-01** — automatic DB backup  
4. **CR-MSG-01** — WhatsApp / email  
5. **CR-HW-01** — after signed hardware list  

---

## 6. Approval requests (product owner)

Explicit written approval is required before coding any CR. Plans are ready for review in `docs/change-requests/`.

**Until approved and implemented, Annex-strict 100% for BP and UI is unreachable.**

---

## 7. Explicit non-actions (current architecture)

- No Prisma / SQL / Mongo introduced without CR-SCALE-01 approval.  
- No fake WhatsApp/email “success”.  
- No claiming `TA-RBAC-01` PASS via demo persona.  
- No deleting BLOCKED IDs from denominators to manufacture 100%.  
- No treating browser JSON export as automatic host backup.
