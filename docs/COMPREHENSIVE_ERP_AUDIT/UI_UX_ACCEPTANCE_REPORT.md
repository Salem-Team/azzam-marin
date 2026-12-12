# UI/UX Acceptance Report

> Master Completion Program, pass 1 (2026-12-11). Design references: `docs/design-system/` and the approved dashboard references.

**Acceptance status: NOT ACCEPTED.** No screen-by-screen visual comparison at the seven required widths has been done yet in this program. The open UI defects from `UI_UX_AUDIT.md` remain.

## In this pass

| Item | Evidence |
|---|---|
| New quarantine warning on /settings/backup uses `PageSurface`, `--am-state-warning`, Lucide `TriangleAlert`, bilingual text, 12-hour `formatDateTime`, and LTR isolation for the storage key | Browser screenshots EN and AR (RTL correct) at 1024 px |
| New invoice-cancel refusal messages use the existing error toast (EN verified in the browser) | Browser, demo workspace |
| Held-tab alert text updated to name both causes (workspace switch or backup restore), EN and AR | Code; no new layout |
| AM-06 missing-FX pricing error | Added bilingual toast copy for preview/apply; production-browser appearance has not yet been checked |

## Observed (not fixed)

- At a 1024 px viewport (800 px pane frame), the sales-invoice table's Actions column clips "Record receipt" at the right edge. This is related to **AM-50** (dense lists on small widths).
- Cancelling a posted invoice still has no confirmation dialog (**AM-40**). It now refuses unsafe cancels, but a safe cancel happens on one click.

## Not yet done (required by the program)

- Screen-by-screen audit of every route, including forms, dialogs, empty/loading/error/validation/disabled/permission states, at 375, 430, 768, 1024, 1280, 1440 and 1600 px, in EN and AR, with before/after screenshots.
- Arabic date ordering: commit `3710ce3` by another developer ("Arabic FX date order") is local and unpushed. It is not part of this branch and was not reviewed here.
- AM-50 mobile card layout, AM-51 dialog focus management, AM-63 hard-coded English and CSV BOM, AM-30 KPI truncation re-check, R-6 dark-mode primary contrast (3.68:1, a design-system decision).
