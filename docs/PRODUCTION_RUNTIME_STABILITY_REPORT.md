# Production Runtime Stability Report

**Date:** 2026-12-04  
**App:** AZZAM MARINE ERP (frontend-only Next.js 16.4.5)  
**Documented start command:** `npm start` → `next start --hostname 127.0.0.1 --port 3456`  
**Local auto-refresh (not pure prod):** `scripts/start-local.command` → `scripts/live-server.mjs`

---

## 1. Exit 137 investigation

### Observed history

| Fact | Evidence |
|------|----------|
| Prior session started `npx next start -H 127.0.0.1 -p 3000` | Terminal `617026.txt` |
| Process became Ready and served traffic | Log: Ready in 134ms |
| Runtime before kill ≈ **85 minutes** | `elapsed_ms: 5116059` |
| Exit code **137** | `exit_code: 137` (= 128 + SIGKILL) |
| Host memory | 16 GB; swap activity present; free RAM often low |
| Docker/container limits | None applicable (local macOS) |
| Kernel/jetsam OOM evidence for that Node PID | **Not found** in `log show` for the window |

### Verdict

| Classification | Result |
|----------------|--------|
| Confirmed application OOM | **No** — not proven |
| Confirmed external SIGKILL | **Likely** (Cursor/agent harness cleanup and/or OS memory pressure on the **machine**, not a measured Next heap OOM) |
| Alternative “outage” during this audit | **Yes** — `live-server.mjs` **stops** `next start` during rebuilds → `ERR_CONNECTION_REFUSED` while parent watcher stays alive |

**Do not treat exit 137 alone as proof that the ERP Node process leaked memory to death.**

### Concurrent process interference (confirmed this session)

1. `start-local.command` runs an infinite restart loop around `live-server.mjs`.
2. `live-server` watches `src/` / `public/`, runs `npm run build`, and **kills the listening Next process** during rebuild.
3. During acceptance, HTTP suddenly returned connection refused while `node scripts/live-server.mjs` was still running and mid-build — this looks like a crash but is **planned downtime**.
4. Concurrent builds also corrupted `.next` (`BUILD_ID` missing, `preview-props.json` ENOENT) when multiple builds overlapped.

---

## 2. Memory measurements

| Context | RSS (approx.) | Notes |
|---------|---------------|-------|
| Prior long-lived live-server Next (~17h) | ~65–110 MB | Stable sample over 10s |
| Pure `next start` after clean build | ~109–140 MB at Ready | |
| After Playwright crawl of 26 routes | ~230–235 MB | Transient rise under load; process remained healthy |
| Host free pages during audit | Often &lt;100 MB free + heavy compressor/swap | System-wide pressure |

No unbounded RSS growth pattern was measured beyond load-related increases that leveled off. **Short session only — not a long-term soak proof.**

---

## 3. Production startup results

| Step | Result |
|------|--------|
| `npm run build` (clean) | **PASS** after fix below |
| Documented `npm start` / `next start … 3456` | **PASS** (Ready ~100–200ms) |
| Main `/dashboard` HTTP 200 | **PASS** |
| Session kept alive during acceptance | **PASS** (~2+ minutes measured on PID after crawl; prior live instance ~17h) |
| Long-term stability claim | **Not claimed** |

### Confirmed build blocker fixed

- **Defect:** `src/lib/receipts-payments-store.test.ts` used `ReceiptPaymentError` without importing it → `next build` TypeScript step failed.
- **Fix:** import `ReceiptPaymentError` from `receipts-payments-store`.
- **Evidence:** subsequent clean builds succeed; full unit suite 404/404 pass.

### Hydration hardening (partial)

- **Defect observed:** React minified **#418** (text hydration mismatch) on many production navigations.
- **Fix applied:** `TopbarDate` defers `new Date()` formatting until client mount (`useSyncExternalStore`).
- **Recheck:** #418 still appeared on a 5-page spot-check → **PARTIAL** remaining mismatch sources (likely preference/locale or other client-only text). Pages still return 200 and remain usable.

---

## 4. Operational guidance

1. For **acceptance / soak**, prefer pure `npm run build && npm start` and **do not** run `start-local.command` / `live-server.mjs` in parallel.
2. Treat rebuild downtime under live-server as expected, not OOM.
3. Avoid overlapping `next build` processes (stale `.next/lock`, missing `BUILD_ID`).

---

## 5. Remaining limitations (honest)

- Frontend-only: no server ACID, multi-user sync, WAC, GL, or server RBAC.
- Exit 137 root cause for the Dec 3 port-3000 session remains **unconfirmed OOM**.
- Residual production hydration #418 still present after topbar fix.
- No multi-hour soak under pure `next start` was completed in this session (only short measured uptime + historical live-server uptime).
