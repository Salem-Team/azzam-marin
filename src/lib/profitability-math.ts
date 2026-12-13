/**
 * Authoritative profitability formulas for AZZAM MARINE ERP (frontend domain).
 *
 * Gross Profit = Sales Revenue − COGS
 * Gross Profit Margin % = Gross Profit ÷ Sales Revenue × 100
 * Markup % = Gross Profit ÷ COGS × 100
 *
 * Never label markup as margin. Safe on zero denominators.
 * Cost basis selection is a separate concern (`resolveUnitCostEstimate`).
 */

export type ProfitabilityMetrics = {
  revenue: number;
  cogs: number;
  grossProfit: number;
  /** Gross profit ÷ revenue × 100; null when revenue is 0. */
  grossMarginPct: number | null;
  /** Gross profit ÷ COGS × 100; null when COGS is 0. */
  markupPct: number | null;
};

export function computeGrossProfit(revenue: number, cogs: number): number {
  const r = Number.isFinite(revenue) ? revenue : 0;
  const c = Number.isFinite(cogs) ? cogs : 0;
  return r - c;
}

export function computeGrossMarginPct(
  grossProfit: number,
  revenue: number,
): number | null {
  if (!Number.isFinite(revenue) || revenue === 0) return null;
  if (!Number.isFinite(grossProfit)) return null;
  return (grossProfit / revenue) * 100;
}

export function computeMarkupPct(
  grossProfit: number,
  cogs: number,
): number | null {
  if (!Number.isFinite(cogs) || cogs === 0) return null;
  if (!Number.isFinite(grossProfit)) return null;
  return (grossProfit / cogs) * 100;
}

export function computeProfitabilityMetrics(
  revenue: number,
  cogs: number,
): ProfitabilityMetrics {
  const r = Number.isFinite(revenue) ? revenue : 0;
  const c = Number.isFinite(cogs) ? cogs : 0;
  const grossProfit = computeGrossProfit(r, c);
  return {
    revenue: r,
    cogs: c,
    grossProfit,
    grossMarginPct: computeGrossMarginPct(grossProfit, r),
    markupPct: computeMarkupPct(grossProfit, c),
  };
}

/**
 * FE estimate unit cost — prefers last landed when present, else catalog cost.
 * Not an approved WAC/FIFO/specific-ID engine (`DEC-TA2-COST-01` still open for Annex 02).
 */
export function resolveUnitCostEstimate(
  item: {
    costUsd?: number | null;
    costEgp?: number | null;
    lastLandedCostUsd?: number | null;
  } | null | undefined,
  /**
   * NEW-B04: EGP per USD used to express an EGP-only catalog cost in USD.
   * Omitted / non-positive → an EGP-only cost is unknown ("missing"), never 0.
   */
  egpPerUsd?: number | null,
): {
  unitCost: number;
  basis: "last_landed" | "catalog_cost" | "missing";
} {
  if (!item) return { unitCost: 0, basis: "missing" };
  const landed = item.lastLandedCostUsd;
  if (landed != null && Number.isFinite(landed) && landed > 0) {
    return { unitCost: landed, basis: "last_landed" };
  }
  const catalog = item.costUsd;
  if (catalog != null && Number.isFinite(catalog) && catalog > 0) {
    return { unitCost: catalog, basis: "catalog_cost" };
  }
  const egp = item.costEgp;
  if (egp != null && Number.isFinite(egp) && egp > 0) {
    if (egpPerUsd != null && Number.isFinite(egpPerUsd) && egpPerUsd > 0) {
      return { unitCost: Math.round((egp / egpPerUsd) * 10000) / 10000, basis: "catalog_cost" };
    }
    return { unitCost: 0, basis: "missing" };
  }
  if (catalog != null && Number.isFinite(catalog)) {
    return { unitCost: catalog, basis: "catalog_cost" };
  }
  return { unitCost: 0, basis: "missing" };
}

export function formatPctOrDash(
  value: number | null,
  digits = 2,
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}
