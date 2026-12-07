# CR-SCALE-01 — Server Persistence & Scalability

> **Status:** PENDING APPROVAL — **do not implement without explicit sign-off**  
> **Date:** 2026-12-06  
> **Blocks Annex 100%:** Yes (PERF + large-catalog search BLOCKED); foundation for Auth/Backup/Messaging durability

---

## 1. Business justification

Annex performance requires >100,000 items, >20 concurrent users, and search <2s under documented conditions. Browser `localStorage` + in-memory filters cannot meet multi-user concurrency or catalog scale. This CR establishes the durable multi-user data plane that other CRs depend on.

## 2. Annex Requirement IDs affected

| ID | Current | Target |
|----|---------|--------|
| TA-PERF-01 | BLOCKED | PASS |
| TA-PERF-02 | BLOCKED | PASS |
| TA-PERF-03 | BLOCKED | PASS |
| TA-03-02-07 | BLOCKED | PASS |
| Indirect | — | Enables durable Auth sessions, backups, message outbox |

## 3. Current architecture

- Domain SoT: dozens of `*-store.ts` modules writing JSON to `localStorage`.  
- Search: client-side string includes on loaded arrays.  
- Concurrency: last-write-wins per browser tab; no cross-user locking.  
- Stack today: Next 16 + React 19 only (`package.json` — no DB driver).

## 4. Proposed architecture

```
Next.js UI
  → authenticated API (Route Handlers or dedicated service)
  → Domain services (same business rules as current stores, ported)
  → PostgreSQL
       + indexes / trigram or OpenSearch for catalog search
  → optional Redis for sessions / rate limits
```

**Search recommendation:** PostgreSQL `pg_trgm` + GIN for v1 (items, spare parts, engines); escalate to OpenSearch/Meilisearch only if SLA fails at 100k+.

**Concurrency:** Optimistic locking (`version` column) on documents (PO, SI, stock balances); stock mutations serialized per warehouse+item via transaction row locks.

## 5. Components and services

1. **Persistence layer** — repositories for items, stock, purchasing, sales, finance.  
2. **SearchService** — indexed queries with latency metrics.  
3. **Migration toolkit** — import browser backup JSON → DB.  
4. **Idempotency keys** — preserve existing `clientRequestId` / `operationId` patterns from FE stores.  
5. **Observability** — p95 search latency dashboard.  
6. **Load test harness** — k6/Playwright multi-user scenarios.

## 6. Data model changes

Port existing TypeScript record shapes to normalized SQL:

- Catalog: `items`, `spare_parts`, `engines`, cross-refs.  
- Inventory: `warehouses`, `stock_balances`, `stock_movements`.  
- Purchasing: `purchase_orders`, `goods_receipts`, `purchase_invoices`, …  
- Sales: `customers`, `quotations`, `sales_invoices`, `sales_returns`.  
- Finance: cashboxes, vouchers, etc.

Add: `version`, `created_at`, `updated_at`, `created_by`, `updated_by` on mutable docs.

## 7. Security implications

- DB not exposed to internet; API only.  
- Parameterized queries; least-privilege DB roles.  
- Backup coupling to CR-BK-01.  
- PII residency for customer/supplier contacts.

## 8. Integration dependencies

- **Blocks/enables:** CR-AUTH-01 sessions, CR-BK-01 dumps, CR-MSG-01 outbox, CR-HW-01 item lookup.  
- Recommended sequence: SCALE foundation → AUTH → BK → MSG/HW.

## 9. Migration plan

1. Schema v1 + empty seed.  
2. Exporter: browser backup → staging DB (validate counts).  
3. Dual-run read API (optional) while writes still local — or big-bang per module.  
4. Module cutover order: catalog → inventory → purchasing → sales → finance → settings.  
5. Freeze localStorage writes per module behind flag.  
6. Load test at 100k synthetic items + 25 concurrent users.  
7. Production cutover weekend; keep JSON export as emergency.

## 10. Rollback plan

- Per-module feature flags back to localStorage (data may diverge — document risk).  
- DB snapshot before cutover.  
- Communication plan for multi-user conflict if rollback mid-day.

## 11. Testing strategy

| Test | Annex link |
|------|------------|
| Seed 100k+ items | TA-PERF-01 |
| 25 concurrent users posting mixed ops | TA-PERF-02 |
| Search p95 < 2s on staging hardware profile | TA-PERF-03 / TA-03-02-07 |
| Inventory conservation under concurrency | existing domain invariants |
| Reload persistence | data survives new browser |

**Document measurement conditions:** CPU/RAM, dataset size, query examples, warm/cold cache.

## 12. Acceptance criteria

- [ ] Durable SoT for all operational modules.  
- [ ] Proven ≥100,000 items with catalog UX usable.  
- [ ] Proven ≥20 concurrent users without data corruption.  
- [ ] Catalog search p95 < 2s under published conditions.  
- [ ] Migration from browser backup verified.  
- [ ] PERF + TA-03-02-07 → PASS with load-test report.

## 13. Implementation phases

| Phase | Scope | Effort |
|-------|-------|--------|
| A | Infra + schema + items/search | 3–4 weeks |
| B | Inventory + purchasing APIs | 3–4 weeks |
| C | Sales + finance APIs | 3–4 weeks |
| D | Migration tooling + load tests + cutover | 2–3 weeks |

## 14. Risks & unresolved decisions

| Decision | Impact |
|----------|--------|
| Hosting size | Search SLA hardware bound |
| Soft vs hard cutover | Risk profile |
| Keep offline/local mode? | Out of annex — confirm not required |
| Who owns DB ops | Customer vs Rootk |

**Approval required before introducing Prisma/DB/server persistence.**
