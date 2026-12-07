# Final Annex Completion — Browser QA Record

> **Date:** 2026-12-07 (final verification pass)  
> **Server:** production `next start` `http://127.0.0.1:3467` (rebuild exit 0; intentional restart)  
> **Engine:** Cursor IDE browser + CDP

## Results

| Check | Result |
|-------|--------|
| Route smoke (28 critical leaves) | **PASS** `allOk: true`, `fail: []`, `count: 28` |
| `/dashboard` Gross Profit (est.) KPI honesty | **PASS** |
| `/alerts` live low-stock alerts + ack/dismiss | **PASS** |
| `/alerts` EN thresholds bilingual (no raw beforeDue=) | **PASS** |
| `/alerts` AR RTL (`كل الأنواع` / `حرج` / `تحذير`) | **PASS** |
| Topbar notifications = live smart alerts (no MOCK_NOTIFICATIONS) | **PASS** |
| Dark theme + AR on `/alerts` | **PASS** |
| `/approvals` FE-local honesty (`سير عمل واجهة فقط`) | **PASS** (`TA2-APW-AC-04`) |
| Console hydration #418 on tested nav | **None observed** (`hydrationMsgs: []`) |
| Screenshots | `alerts-en-mobile-390.png`, `alerts-ar-rtl-desktop.png`, `alerts-ar-dark-notifications.png`, `alerts-ar-dark-final-pass.png` |
| Production build | `build.log` (exit 0) |

## Hydration

No React #418 / hydration mismatch messages observed on the rebuilt production matrix for `/dashboard` → `/alerts` (EN→AR→dark) → notifications open → `/approvals`. Prior shell-wide intermittent #418 remains documented as hardened via `useClientMounted` / store snapshot patterns; not claimed universally impossible under every preference/RSC combination.
