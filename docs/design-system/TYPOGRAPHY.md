# Typography

## Fonts (implemented)
- **Cairo** for **all** Latin + Arabic UI text (`--font-app` / `--font-arabic` / `--font-sans` / `--font-mono`) — single family across the entire ERP shell to match the client dashboard reference.
- Loaded in `src/app/layout.tsx` via `next/font/google` (`--font-cairo`), weights 400–800.
- Type scale is sized for clear, proportionate Arabic UI (body ≈ 15px).
- `font-mono` / code-looking IDs still use **Cairo** with tabular numerals (no second family).

**MUST NOT** add Inter/Roboto/Arial as brand fonts.  
**MUST NOT** add extra font families without approval.

## Semantic classes (`src/styles/utilities.css` / `globals.css`)
| Class | Use |
|-------|-----|
| `.am-text-page-title` | Page H1 |
| `.am-text-section-title` | Section H2 |
| `.am-text-card-title` | Card headings |
| `.am-text-body` | Body |
| `.am-text-support` | Secondary copy |
| `.am-text-label` | Labels |
| `.am-text-caption` | Captions / meta |
| `.am-text-nav` | Sidebar labels |
| `.am-text-financial` | Tabular nums for money/IDs |

## Size tokens
`--am-text-2xs` 13 → `--am-text-3xl` 30

## Icons (project-wide)
- Lucide outline stroke defaults to **2** (`svg.lucide` in `globals.css`).
- KPI / chip wells use `.am-icon-well` soft fill to match the client reference flat icons.
- Dashboard KPI + quick actions use reference SVG glyphs in `src/components/icons/reference-dashboard-icons.tsx`.

## Rules
- **MUST** keep EN/AR visually balanced (weight, size, line-height).
- **MUST** preserve Latin OEM/part numbers in Arabic UI.
- **SHOULD** use tabular nums for finance columns.
- **MUST NOT** invent random `text-[15px]` sizes when a token/class exists.
- Uppercase tracking **SHOULD** be limited to English chrome labels; avoid forced uppercase on Arabic group titles (already handled in sidebar).
