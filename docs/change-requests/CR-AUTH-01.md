# CR-AUTH-01 — Authentication & Server-side RBAC

> **Status:** PENDING APPROVAL — **do not implement without explicit sign-off**  
> **Date:** 2026-12-06  
> **Blocks Annex 100%:** Yes (BP PARTIAL ×2, UI PARTIAL ×3, UI BLOCKED × many)

---

## 1. Business justification

The annex requires an integrated RBAC system: real login, role/permission assignment, disable/delete users under authorization, protection of sensitive operations, and dashboard KPIs scoped by permissions. The current FE demo persona only hides navigation; any user can call store mutations from the browser console. Without server AuthN/AuthZ, `TA-RBAC-01`, `TA-SEC-01…05`, `TA-AC-01`, `TA-AC-22`, `TA-12-12`, and related PARTIAL IDs cannot reach PASS.

## 2. Annex Requirement IDs affected

| ID | Current | After CR (target) |
|----|---------|-------------------|
| TA-RBAC-01 | BLOCKED | PASS |
| TA-SEC-01 … TA-SEC-05 | BLOCKED | PASS |
| TA-SEC-06 | PARTIAL | PASS |
| TA-AC-01 | BLOCKED | PASS |
| TA-AC-22 | BLOCKED | PASS |
| TA-12-12 | BLOCKED | PASS |
| TA-01-02 | PARTIAL | PASS |
| TA-02-01-03 | PARTIAL | PASS |
| TA-02-01-05 | PARTIAL | PASS |
| Related BP role capability rows (already PASS for process UX) | PASS | remain PASS; enforcement upgrades |

## 3. Current architecture

- Next.js 16 App Router, React 19, **no API routes for domain SoT**.
- Users: `src/lib/settings/users-settings-store.ts` → `localStorage` key `azzam-marine:settings:users:v1`.
- Demo persona: `src/lib/settings/demo-persona-store.ts` + `src/config/permissions.ts` (`canViewNavItem` / `canMutateInventory` are **visibility only**; inventory mutations do not call them).
- Activity actor: `src/lib/activity-actor.ts` stamps a demo session user — not a verified identity.
- No password, session cookie, CSRF, or rate limiting.

## 4. Proposed architecture

```
Browser (Next.js client)
  → HTTPS → API Gateway / Next Route Handlers (or dedicated Nest/Fastify service)
       → Auth service (sessions or JWT + refresh)
       → Authorization middleware (permission keys on every mutation)
       → Domain services (PO/GR/SI/…) replacing localStorage SoT
       → PostgreSQL (users, roles, permissions, sessions, audit)
```

**Recommended stack (decision required):**

| Layer | Proposal | Alternative |
|-------|----------|-------------|
| API | Next.js Route Handlers + shared domain package | Separate Node API |
| DB | PostgreSQL | — |
| ORM | Prisma (or Drizzle) | — |
| Auth | Session cookies (httpOnly, Secure, SameSite=Lax) + server-side session store | OIDC (Auth.js / Keycloak) if SSO required |
| Password | Argon2id | bcrypt only if Argon2 unavailable |
| Audit | Append-only `audit_events` table (who/when/what/IP) | — |

## 5. Components and services

1. **AuthService** — login, logout, refresh, password change, lockout after N failures.  
2. **SessionStore** — server sessions; revoke on disable/delete user.  
3. **RbacService** — roles ↔ permission keys; effective permissions for user.  
4. **AuthzGuard** — middleware: `requirePermission(key)` on every mutating route.  
5. **UsersAdmin API** — CRUD + disable/delete (only with `users.manage`).  
6. **KPIScopeFilter** — dashboard aggregations filtered by role data scope.  
7. **FE adapters** — replace store writes with authenticated `fetch`; keep UI shells.

### Permission key model (initial)

Reuse / formalize keys already listed in `demo-persona-store.ts` (e.g. `purchasing.orders.view`, `sales.invoices.post`, `stock.stocktaking.apply`, `finance.payments.post`, `users.manage`, `settings.hardware.view`). Add `*.create|*.update|*.post|*.cancel` for sensitive mutations.

### Roles (annex-aligned)

`admin` · `warehouse_manager` · `warehouse_employee` · `sales` · `accounts` · `purchasing` (+ custom roles via admin UI).

## 6. Data model changes (sketch)

```
users(id, email unique, password_hash, name_en, name_ar, status, …)
roles(id, code, name_en, name_ar)
permissions(id, key unique, description)
role_permissions(role_id, permission_id)
user_roles(user_id, role_id)
sessions(id, user_id, expires_at, revoked_at, ip, user_agent)
audit_events(id, actor_user_id, action, entity_type, entity_id, at, ip, detail_json)
```

Migrate FE `SettingsUserRecord` fields; drop `pendingServerSync` once live.

## 7. Security implications

- All sensitive mutations must fail closed (401/403) even if UI is bypassed.  
- CSRF protection for cookie sessions.  
- Secure password policy; no credentials in localStorage.  
- Session revocation on disable/delete (`TA-02-01-03`).  
- Audit every admin permission change (`TA-02-01-05`, `TA-SEC-06`).  
- Rate-limit login.  
- Secrets only in server env (never `NEXT_PUBLIC_*`).

## 8. Integration dependencies

- CR-SCALE-01 (shared DB / API) — **strongly coupled**; Auth should land with or immediately after persistence foundation.  
- Messaging/hardware can stay blocked until Auth exists if they need permission-gated send/print.

## 9. Migration plan

1. Introduce DB + Auth APIs beside FE (dual-run).  
2. Seed admin from current demo user (`DEMO_SESSION_USER_ID` / Ahmed Azzam).  
3. Import local users via one-time migration tool (no passwords → force reset).  
4. Flip feature flag `AUTH_ENFORCED=true`; FE login gate on all ERP routes.  
5. Retire demo persona as authority; keep as optional “preview” only behind admin flag **or** remove.  
6. Move domain SoT off localStorage per CR-SCALE-01 phases.

## 10. Rollback plan

- Feature flag off → previous FE-only mode (document that Annex remains NOT ACCEPTED).  
- DB rollback scripts for schema; keep localStorage backups untouched during dual-run.  
- Emergency break-glass admin recovery documented offline.

## 11. Testing strategy

| Layer | Tests |
|-------|-------|
| Unit | Password hash, permission resolution, session expiry |
| Integration | Login → mutation allowed/denied matrix |
| E2E | Playwright: login, forbidden route, disable user revokes session, KPI hide for sales vs admin |
| Security | Attempt direct API POST without cookie; expect 401 |
| Acceptance | Checklist for TA-AC-01 / TA-AC-22 |

## 12. Acceptance criteria

- [ ] User can log in / out; unauthenticated users cannot open ERP data routes.  
- [ ] Role without permission cannot post PI / SI / stocktaking / payments via API.  
- [ ] Disable user immediately invalidates sessions.  
- [ ] Permission assignment UI persists server-side and affects next request.  
- [ ] Dashboard KPIs omit unauthorized modules (`TA-12-12`).  
- [ ] Demo persona alone is **not** claimed as RBAC PASS.  
- [ ] Registry IDs listed in §2 move to PASS with evidence.

## 13. Implementation phases (estimate)

| Phase | Scope | Effort |
|-------|-------|--------|
| A | DB + AuthService + login UI + session middleware | 2–3 weeks |
| B | RBAC tables + guard on all mutations + users admin | 2–3 weeks |
| C | KPI scoping + audit hardening + E2E matrix | 1–2 weeks |
| D | Cutover + password reset + docs/registry update | 1 week |

## 14. Risks & unresolved decisions

| Decision needed | Options |
|-----------------|---------|
| Hosted vs on-prem | Affects cookie domain / TLS |
| SSO required? | Adds OIDC timeline |
| Multi-tenant? | Out of annex — confirm single-tenant |
| Domain API co-ship with Auth? | Recommended yes (avoid half-auth on localStorage) |

**Approval required before any Prisma/API/auth code lands.**
