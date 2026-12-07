# CR-BK-01 — Automatic Host Backup

> **Status:** PENDING APPROVAL — **do not implement without explicit sign-off**  
> **Date:** 2026-12-06  
> **Blocks Annex 100%:** Yes (UI BLOCKED backup IDs)

---

## 1. Business justification

Annex requires automatic daily backups, suitable storage, protection per hosting settings, and operating backup as acceptance. Current FE (`browser-backup.ts` + backup-restore workspace) is **manual JSON export/import of localStorage**. That satisfies a partial restore UX (`TA-BK-03`-class FE) but is **not** automatic host backup.

## 2. Annex Requirement IDs affected

| ID | Current | Target |
|----|---------|--------|
| TA-BK-01 | BLOCKED | PASS |
| TA-BK-02 | BLOCKED | PASS |
| TA-BK-04 | BLOCKED | PASS |
| TA-AC-23 | BLOCKED | PASS |
| FE browser restore UX | PASS (honesty) | remains as complementary client tool only |

## 3. Current architecture

- `exportBrowserBackup` / `importBrowserBackup` — client-only.  
- No cron, no object storage, no encryption-at-rest beyond browser disk.  
- No multi-user durable SoT to back up (until CR-SCALE-01).

## 4. Proposed architecture

```
PostgreSQL (CR-SCALE-01)
  → nightly pg_dump (or continuous WAL archive)
  → encrypt (AES-256-GCM) with KMS/key file
  → upload to approved storage (S3-compatible / Azure Blob / customer NAS)
  → retention policy (e.g. 30 daily / 12 monthly)
  → backup_audit log + alert on failure
  → documented restore drill quarterly
```

**Prerequisite:** Server persistence (CR-SCALE-01). Backing up only browser JSON from a server cron is insufficient for multi-user Annex meaning.

## 5. Components and services

1. **BackupJob** — scheduled (host cron / k8s CronJob / cloud scheduler).  
2. **Encryptor** — envelope encryption; keys not in repo.  
3. **StorageAdapter** — target bucket/NAS.  
4. **BackupAudit** — success/fail, size, checksum, duration.  
5. **RestoreRunbook** — step-by-step + validation queries.  
6. **Admin UI (optional)** — last backup status (read-only); no fake “protected” without job success.  
7. **Alerting** — email/Slack on missed backup window.

## 6. Data model changes

```
backup_runs(id, started_at, finished_at, status, bytes, checksum, storage_uri, error)
```

App data remains in primary DB; backups are artifacts outside DB (or catalogued only).

## 7. Security implications

- Encryption mandatory in transit and at rest.  
- Access to backup store = access to full ERP data → least privilege IAM.  
- Separate credentials from app DB password.  
- Retention + secure deletion.  
- Restore environment isolation (never restore prod dump onto shared demo without scrub).

## 8. Integration dependencies

- **CR-SCALE-01** — hard dependency for meaningful automatic backup.  
- Hosting decision (VPS / cloud / on-prem).  
- CR-AUTH-01 — who may trigger manual restore.

## 9. Migration plan

1. Stand up encrypted storage + IAM.  
2. Implement dump → encrypt → upload job in staging.  
3. Prove restore to empty staging DB.  
4. Enable daily schedule in production.  
5. First quarterly restore drill with signed report.  
6. Update registry; keep browser JSON as optional personal export.

## 10. Rollback plan

- Disable cron; retain last N artifacts.  
- Document gap reopens TA-BK-* to BLOCKED if auto job off.

## 11. Testing strategy

| Test | Pass condition |
|------|----------------|
| Dry-run dump | Non-zero artifact + checksum |
| Restore drill | App boots; sample PO/SI counts match |
| Failure injection | Alert fires; UI shows failed (not success) |
| Retention | Old artifacts purged per policy |

## 12. Acceptance criteria

- [ ] Daily automatic backup without operator click.  
- [ ] Storage location approved in writing.  
- [ ] Encryption verified.  
- [ ] Restore drill documented within last 90 days.  
- [ ] TA-BK-01/02/04 + TA-AC-23 → PASS.  
- [ ] Browser JSON not claimed as annex automatic backup.

## 13. Implementation phases

| Phase | Scope | Effort |
|-------|-------|--------|
| A | Storage + encryption + manual job script | 1 week |
| B | Scheduler + audit + alerts | 1 week |
| C | Restore drill + acceptance | 1 week |

(Assumes DB already exists via CR-SCALE-01.)

## 14. Risks & unresolved decisions

| Decision | Notes |
|----------|-------|
| Storage vendor / region | Compliance |
| RPO/RTO targets | Annex silent — propose RPO ≤ 24h, RTO ≤ 4h |
| Who performs drills | Customer IT vs Rootk |

**Approval required; do not pretend localStorage export closes this CR.**
