/**
 * Official chart color meanings for AZZAM MARINE ERP.
 * Prefer CSS vars so dark theme remaps in `globals.css` apply automatically.
 * Keep in sync with --am-chart-* and docs/design-system/CHARTS_AND_DATA_VISUALIZATION.md
 */

export const AM_CHART_PALETTE = {
  primary: "var(--am-chart-primary)",
  secondary: "var(--am-chart-secondary)",
  positive: "var(--am-chart-positive)",
  negative: "var(--am-chart-negative)",
  warning: "var(--am-chart-warning)",
  muted: "var(--am-chart-muted)",
  benchmark: "var(--am-chart-benchmark)",
  grid: "var(--am-chart-grid)",
  axis: "var(--am-chart-axis)",
  fill: "var(--am-chart-fill)",
} as const;

/** Hex fallbacks for mock seed / non-CSS contexts (SVG flags, static configs). */
export const AM_CHART_HEX = {
  primary: "#0066FF",
  secondary: "#12345A",
  positive: "#16865A",
  negative: "#C62832",
  warning: "#B7791F",
  muted: "#8492A6",
  benchmark: "#94A3B8",
  grid: "#E2E8F0",
  axis: "#64748B",
} as const;

export type AmChartRole = keyof typeof AM_CHART_PALETTE;
