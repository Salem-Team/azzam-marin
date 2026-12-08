# Design Tokens

**Bundled implementation:** `src/app/globals.css` (`:root` `--am-*`)  
**TS refs:** `src/lib/design-tokens.ts`  
**Chart hex helpers:** `src/config/chart-palette.ts`  
**Brand context:** [BRAND_IDENTITY.md](./BRAND_IDENTITY.md)

Tokens are inlined in `globals.css` so Next/Turbopack always ships them.

## Rules

- Components **MUST** use semantic `--am-*` tokens (or documented aliases).  
- Feature pages **MUST NOT** invent brand hex values.  
- Chart colors **MUST** use `--am-chart-*` / `AM_CHART_PALETTE`.  
- Exceptions **MUST** be documented in the change notes.

## Brand primitives (reference dashboard)

| Token | Value | Role |
|-------|-------|------|
| `--am-navy-950` | `#031F43` | Deepest marine navy / sidebar depth |
| `--am-navy-900` | `#062B57` | Marine navy / sidebar base |
| `--am-navy-800` | `#083768` | Secondary navy surface |
| `--am-navy-700` | `#104477` | Nav hover |
| `--am-blue-700` | `#0866C6` | Primary marine blue |
| `--am-blue-600` | `#0875E1` | Action / active nav |
| `--am-blue-500` | `#1688F5` | Active highlight |
| `--am-blue-100` | `#DCEBFC` | Light blue surface tint |
| `--am-purple-600` | `#7446B8` | Selective violet (inventory KPI) |
| `--am-purple-100` | `#F3E8FF` | Violet surface tint |
| `--am-red-600` | `#DC4545` | Danger / brand accent |
| `--am-red-700` | `#B92332` | Dark red |
| `--am-surface-page` | `#F1F6FC` | Cool workspace background |
| `--am-surface-raised` | `#FFFFFF` | Cards / surfaces |
| `--am-surface-sunken` | `#EAF2FC` | Light blue surfaces |
| `--am-text-primary` | `#12345A` | Primary text |
| `--am-text-secondary` | `#60758F` | Secondary text |
| `--am-border-default` | `#D8E5F3` | Borders |

## Semantic surfaces

`--am-surface-page` · `--am-surface-raised` · `--am-surface-sidebar*` · `--am-surface-header` · `--am-surface-nav-active` · `--am-surface-nav-hover`

Sidebar surfaces: `#062B57` → end `#083768`.  
Nav active: `#0875E1` → `#1688F5`.  
On-navy divider: `#174574`. On-navy muted text: `#C4D8ED`.

## Actions & status

`--am-action-primary` · `--am-action-accent` · `--am-brand-accent` ·  
`--am-state-success` `#159B68` · `--am-state-warning` `#E99A26` · `--am-state-danger` `#DC4545` · `--am-state-info`

## Charts

`--am-chart-primary` · `--am-chart-secondary` · `--am-chart-positive` · `--am-chart-negative` ·  
`--am-chart-warning` · `--am-chart-muted` · `--am-chart-benchmark` · `--am-chart-grid` · `--am-chart-axis` · `--am-chart-fill`

Full rules: [CHARTS_AND_DATA_VISUALIZATION.md](./CHARTS_AND_DATA_VISUALIZATION.md)

## Spacing · radius · elevation · motion · type

See `globals.css` and [SPACING_AND_LAYOUT.md](./SPACING_AND_LAYOUT.md), [TYPOGRAPHY.md](./TYPOGRAPHY.md), [MOTION_AND_TRANSITIONS.md](./MOTION_AND_TRANSITIONS.md).

## Layout

Sidebar 252/72 · Topbar 50 · Content max 1600.

## Legacy aliases

`--color-*` maps to `--am-*` for older class names. **SHOULD** use `--am-*` in new code.

## Forbidden

- Metallic/chrome gradients as global UI decoration.  
- Neon glow copied from the logo.  
- Red as default decorative accent on every card.  
- Dark theme as the default workspace.
