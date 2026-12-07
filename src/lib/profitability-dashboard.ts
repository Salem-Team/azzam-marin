/**
 * Profitability dashboard aggregates (Annex 02 Module 13 · TA2-PFD-*).
 * Daily / monthly / annual buckets from shared profit math; dimension rollups.
 */

import type { DateRangeValue } from "@/lib/date-range";
import {
  buildContainerSummaryRows,
  type ContainerSummaryRow,
} from "@/lib/container-ops";
import {
  computeProfitabilityMetrics,
} from "@/lib/profitability-math";
import {
  buildProfitByCustomer,
  buildProfitByItem,
  buildProfitBySupplier,
  buildProfitReport,
  profitReportTotals,
  type ProfitByCustomerRow,
  type ProfitByItemRow,
  type ProfitBySupplierRow,
  type ProfitReportTotals,
} from "@/lib/profit-reports";

export type ProfitabilityGranularity = "daily" | "monthly" | "annual";

export interface ProfitabilityPeriodBucket {
  key: string;
  labelEn: string;
  labelAr: string;
  revenue: number;
  estimatedCost: number;
  estimatedProfit: number;
  grossMarginPct: number | null;
  markupPct: number | null;
  costIncomplete: boolean;
  documentCount: number;
}

export interface ProfitabilityDashboard {
  period: DateRangeValue | undefined;
  granularity: ProfitabilityGranularity;
  buckets: ProfitabilityPeriodBucket[];
  totals: ProfitReportTotals;
  netProfitAvailable: false;
  dimensions: {
    items: ProfitByItemRow[];
    customers: ProfitByCustomerRow[];
    suppliers: ProfitBySupplierRow[];
    containers: ContainerSummaryRow[];
  };
}

function periodKeyForDate(
  isoDate: string,
  granularity: ProfitabilityGranularity,
): string {
  if (granularity === "daily") return isoDate.slice(0, 10);
  if (granularity === "monthly") return isoDate.slice(0, 7);
  return isoDate.slice(0, 4);
}

function labelForKey(
  key: string,
  granularity: ProfitabilityGranularity,
): { labelEn: string; labelAr: string } {
  if (granularity === "daily") {
    return { labelEn: key, labelAr: key };
  }
  if (granularity === "monthly") {
    const [y, m] = key.split("-");
    return {
      labelEn: `${y}-${m}`,
      labelAr: `${y}/${m}`,
    };
  }
  return { labelEn: key, labelAr: key };
}

export function buildProfitabilityPeriodBuckets(
  period: DateRangeValue | undefined,
  granularity: ProfitabilityGranularity,
): ProfitabilityPeriodBucket[] {
  const rows = buildProfitReport(period);
  type Acc = {
    revenue: number;
    estimatedCost: number;
    costIncomplete: boolean;
    documentCount: number;
  };
  const map = new Map<string, Acc>();

  for (const r of rows) {
    const key = periodKeyForDate(r.invoiceDate, granularity);
    let acc = map.get(key);
    if (!acc) {
      acc = {
        revenue: 0,
        estimatedCost: 0,
        costIncomplete: false,
        documentCount: 0,
      };
      map.set(key, acc);
    }
    acc.revenue += r.revenue;
    acc.estimatedCost += r.estimatedCost;
    if (r.costIncomplete) acc.costIncomplete = true;
    acc.documentCount += 1;
  }

  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, acc]) => {
      const metrics = computeProfitabilityMetrics(acc.revenue, acc.estimatedCost);
      const labels = labelForKey(key, granularity);
      return {
        key,
        labelEn: labels.labelEn,
        labelAr: labels.labelAr,
        revenue: metrics.revenue,
        estimatedCost: metrics.cogs,
        estimatedProfit: metrics.grossProfit,
        grossMarginPct: metrics.grossMarginPct,
        markupPct: metrics.markupPct,
        costIncomplete: acc.costIncomplete,
        documentCount: acc.documentCount,
      };
    });
}

export function buildProfitabilityDashboard(
  period?: DateRangeValue,
  granularity: ProfitabilityGranularity = "monthly",
): ProfitabilityDashboard {
  const docRows = buildProfitReport(period);
  return {
    period,
    granularity,
    buckets: buildProfitabilityPeriodBuckets(period, granularity),
    totals: profitReportTotals(docRows),
    netProfitAvailable: false,
    dimensions: {
      items: buildProfitByItem(period),
      customers: buildProfitByCustomer(period),
      suppliers: buildProfitBySupplier(period),
      containers: buildContainerSummaryRows(period),
    },
  };
}