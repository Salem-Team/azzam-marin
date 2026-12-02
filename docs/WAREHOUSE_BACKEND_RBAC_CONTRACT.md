# Warehouse Backend & RBAC Contract (Honest)

> **Date:** 2026-12-02  
> **Scope:** What the annex still requires that frontend-localStorage cannot guarantee.

---

## Current architecture (verified)

| Layer | Status |
|-------|--------|
| Database (Prisma/Drizzle/SQL) | **None** |
| API routes (`src/app/api`) | **None** |
| Auth provider (NextAuth/Clerk/etc.) | **None** |
| Durable multi-user ledger | **None** — `localStorage` keys only |
| `MOCK_USER_PERMISSIONS` | `null` — nav shows all; `canMutateInventory` is **not** security |

---

## Required server capabilities (not implemented)

### Persistence

- Warehouse master, balances, movements, GR, stocktaking, sales invoices/returns, activity
- Unique `operationId` constraints
- Foreign keys warehouse ↔ item ↔ document

### Transactions (ACID)

Atomic posting for:

- Goods receipt  
- Sales invoice issue  
- Sales return restock  
- Transfer (out+in)  
- Stocktaking apply  

Protect: concurrent issues, duplicate post, lost updates, negative races.

### API surface (contracts — design only)

| Area | Methods (conceptual) |
|------|----------------------|
| Warehouses | CRUD, activate/deactivate, balances |
| Stock | receive, issue, adjust, transfer |
| GR | create/post with idempotency key |
| Stocktaking | create, count, approve, apply |
| Sales | invoice draft/post/cancel; return draft/post/reject |
| Reports | read-only projections with warehouse + period filters |
| Authz | capability checks on every mutation |

### RBAC roles (annex-aligned — not enforced)

| Role | Intended capabilities |
|------|------------------------|
| System Administrator | All warehouse + sales + reports + user admin |
| Warehouse Manager | WH CRUD, receive/issue/adjust/transfer, stocktaking approve/apply, reports |
| Warehouse Employee | Receive/issue/count; no WH delete / no apply without approve |
| Sales Employee | Invoice/return draft+post within sales; no WH master edits |
| Read-only | Reports + directory view only |

**Rule:** Authorization must reject unauthorized **server** mutations. Hiding buttons is not PASS for TA-02-02-06/07 / TA-RBAC-01.

---

## What was implemented on the frontend instead

- Idempotent `operationId` on ledger mutations  
- Snapshot/restore on GR and sales post failures  
- Explicit FE sales↔stock posting with honest “not multi-user ACID” messaging  
- Permissions comments that refuse to claim secure RBAC  

---

## Production readiness claim

| Claim | Verdict |
|-------|---------|
| Frontend-complete for warehouse ops (single browser) | **Yes** (with documented estimate valuation) |
| Annex-complete within frontend scope | **Mostly** — RBAC + durable multi-user remain PARTIAL |
| Backend-ready | **Contracts documented; no server yet** |
| Production-ready (multi-user / secure) | **No** |
