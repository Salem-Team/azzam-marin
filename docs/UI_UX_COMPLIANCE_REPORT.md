# UI/UX Compliance Report

> **Date:** 2026-12-02 · Frontend-only

## Brand & tokens

- Navy `#07182F`, logo `public/brand/azzam-marine-logo.png`, `--am-*` tokens.
- Hardcoded white mixes reduced on dashboard/finance surfaces toward semantic tokens (ongoing wherever leftovers appear).

## Placeholders

- **0** `ModulePlaceholder` routes under `src/app`.

## Dashboard

- KPIs from `dashboard-metrics.ts` over browser stores; period uses `DateRangeValue.start/end`.
- Unavailable values stay null — not fake operational KPIs.

## Dark / RTL / LTR

- Theme toggle verified in browser (AR RTL finance + settings company).
- Quotation / finance / settings modules show bilingual copy with honest browser-local disclaimers.

## Dense lists

- DateRangeFilter + Import/Export chrome on applicable list modules; Import remains honest-unavailable where no parser path exists.

## Residual UI gaps

- Some legacy status badge colors still use hex mixes (light-biased) — dark-mode polish remaining on those tones.
- Not every truncated table cell has `title` tooltips yet.
