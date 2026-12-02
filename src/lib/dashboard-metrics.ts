/**
 * Dashboard KPIs from real browser stores (not mock-dashboard fabrications).
 * Currency: totals converted to EGP via stored FX when possible; otherwise null.
 * Gross profit uses catalog-cost estimate — same honesty as inventory valuation.
 */

import type { DateRangeValue } from "@/lib/date-range";
import { convertUsdToEgp, getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { buildCustomerBalanceRows } from "@/lib/finance-balances";
import { buildInventoryValueReport } from "@/lib/inventory-reports";
import { listStockBalances } from "@/lib/inventory-stock-store";
import { listItems } from "@/lib/items-store";
import {
  listPurchaseOrders,
  purchaseOrderTotal,
} from "@/lib/purchase-orders-store";
import {
  listSalesInvoices,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { listWarehouses } from "@/lib/warehouses-store";

export type DashboardKpiId =
  | "total-sales"
  | "gross-profit"
  | "inventory-value"
  | "open-pos"
  | "receivables";

export interface DashboardKpiMetric {
  id: DashboardKpiId;
  labelKey:
    | "kpi.totalSales"
    | "kpi.grossProfit"
    | "kpi.inventoryValue"
    | "kpi.openPurchaseOrders"
    | "kpi.customerReceivables";
  /** EGP amount when computable; null = unavailable (show honest empty). */
  valueEgp: number | null;
  /** Prior-period comparison % when both periods have data; else null. */
  changePct: number | null;
  sparkline: number[];
  icon: "trending" | "profit" | "inventory" | "orders" | "receivables";
  tone: "blue" | "green" | "navy" | "red" | "orange";
  href: string;
  basisEn: string;
  basisAr: string;
}

function toEgp(amount: number, currency: "USD" | "EGP", asOf: string): number | null {
  if (currency === "EGP") return amount;
  return convertUsdToEgp(amount, asOf);
}

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function periodBounds(period?: DateRangeValue): { from: string; to: string } | null {
  if (!period?.start || !period?.end) return null;
  return { from: isoDay(period.start), to: isoDay(period.end) };
}

function priorPeriod(bounds: { from: string; to: string }): {
  from: string;
  to: string;
} {
  const from = new Date(`${bounds.from}T00:00:00.000Z`);
  const to = new Date(`${bounds.to}T00:00:00.000Z`);
  const days = Math.max(
    1,
    Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1,
  );
  const priorTo = new Date(from);
  priorTo.setUTCDate(priorTo.getUTCDate() - 1);
  const priorFrom = new Date(priorTo);
  priorFrom.setUTCDate(priorFrom.getUTCDate() - (days - 1));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(priorFrom), to: iso(priorTo) };
}

function dayInBounds(iso: string, range: { from: string; to: string }): boolean {
  const day = iso.slice(0, 10);
  return day >= range.from && day <= range.to;
}

function postedSalesEgp(
  range: { from: string; to: string } | null,
): { total: number | null; spark: number[] } {
  const invoices = listSalesInvoices().filter((inv) => inv.status === "posted");
  const inRange = range
    ? invoices.filter((inv) => dayInBounds(inv.invoiceDate, range))
    : invoices;

  let total = 0;
  let missingFx = false;
  const byDay = new Map<string, number>();

  for (const inv of inRange) {
    const egp = toEgp(salesInvoiceTotal(inv), inv.currency, inv.invoiceDate);
    if (egp == null) {
      missingFx = true;
      continue;
    }
    total += egp;
    byDay.set(inv.invoiceDate, (byDay.get(inv.invoiceDate) ?? 0) + egp);
  }

  if (inRange.length > 0 && missingFx && total === 0) {
    return { total: null, spark: [] };
  }

  const spark = [...byDay.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, v]) => v)
    .slice(-12);
  while (spark.length < 12) spark.unshift(0);

  return { total, spark };
}

function grossProfitEstimateEgp(
  range: { from: string; to: string } | null,
): number | null {
  const invoices = listSalesInvoices().filter((inv) => inv.status === "posted");
  const inRange = range
    ? invoices.filter((inv) => dayInBounds(inv.invoiceDate, range))
    : invoices;
  const items = new Map(listItems().map((i) => [i.id, i]));
  let revenue = 0;
  let cogs = 0;
  let missingFx = false;

  for (const inv of inRange) {
    const rev = toEgp(salesInvoiceTotal(inv), inv.currency, inv.invoiceDate);
    if (rev == null) {
      missingFx = true;
      continue;
    }
    revenue += rev;
    for (const line of inv.lines) {
      const item = items.get(line.itemId);
      const costUsd = item?.costUsd ?? 0;
      const lineCostUsd = costUsd * line.quantity;
      const costEgp = convertUsdToEgp(lineCostUsd, inv.invoiceDate);
      if (costEgp == null) {
        missingFx = true;
        continue;
      }
      cogs += costEgp;
    }
  }

  if (inRange.length > 0 && missingFx && revenue === 0) return null;
  return revenue - cogs;
}

function openPoValueEgp(): number | null {
  const rows = listPurchaseOrders().filter(
    (po) =>
      po.status === "draft" ||
      po.status === "submitted" ||
      po.status === "approved" ||
      po.status === "partially_received",
  );
  let total = 0;
  let converted = 0;
  for (const po of rows) {
    const amount = purchaseOrderTotal(po);
    // Prefer historical FX snapshot on the PO; fall back to live as-of rate.
    if (po.currency === "EGP") {
      total += amount;
      converted += 1;
      continue;
    }
    if (po.exchangeRateEgpPerUsd && po.exchangeRateEgpPerUsd > 0) {
      total += Math.round(amount * po.exchangeRateEgpPerUsd * 100) / 100;
      converted += 1;
      continue;
    }
    const egp = toEgp(amount, po.currency, po.orderDate);
    if (egp == null) continue;
    total += egp;
    converted += 1;
  }
  if (rows.length === 0) return 0;
  return converted > 0 ? total : null;
}

function inventoryValueEgp(): number | null {
  const { summary } = buildInventoryValueReport(
    listStockBalances(),
    listWarehouses(),
    listItems(),
  );
  if (summary.totalValueEgp != null && summary.totalValueEgp > 0) {
    return summary.totalValueEgp;
  }
  if (summary.totalValueUsd != null) {
    return convertUsdToEgp(summary.totalValueUsd) ?? summary.totalValueUsd;
  }
  return summary.totalValueEgp ?? summary.totalValueUsd ?? 0;
}

function receivablesEgp(): number {
  const usd = buildCustomerBalanceRows().reduce(
    (sum, r) => sum + (Number(r.balance) || 0),
    0,
  );
  return convertUsdToEgp(usd) ?? usd;
}

function pctChange(current: number | null, prior: number | null): number | null {
  if (current == null || prior == null) return null;
  if (prior === 0) return current === 0 ? 0 : null;
  return Math.round(((current - prior) / Math.abs(prior)) * 1000) / 10;
}

export function buildDashboardKpis(
  period?: DateRangeValue,
): DashboardKpiMetric[] {
  const bounds = periodBounds(period);
  const prior = bounds ? priorPeriod(bounds) : null;
  const sales = postedSalesEgp(bounds);
  const salesPrior = prior ? postedSalesEgp(prior).total : null;
  const profit = grossProfitEstimateEgp(bounds);
  const profitPrior = prior ? grossProfitEstimateEgp(prior) : null;
  const fx = getLatestExchangeRate();

  const basisFxEn = fx
    ? `EGP via stored FX (${fx.egpPerUsd} EGP/USD).`
    : "FX rate missing — USD amounts may be unavailable.";
  const basisFxAr = fx
    ? `بالجنيه عبر سعر الصرف المخزّن (${fx.egpPerUsd} ج.م/دولار).`
    : "سعر الصرف غير متوفر — قد تتعذر مبالغ الدولار.";

  return [
    {
      id: "total-sales",
      labelKey: "kpi.totalSales",
      valueEgp: sales.total,
      changePct: pctChange(sales.total, salesPrior),
      sparkline: sales.spark,
      icon: "trending",
      tone: "blue",
      href: "/reports/sales",
      basisEn: `Posted sales invoices in range. ${basisFxEn}`,
      basisAr: `فواتير مبيعات مرحّلة في الفترة. ${basisFxAr}`,
    },
    {
      id: "gross-profit",
      labelKey: "kpi.grossProfit",
      valueEgp: profit,
      changePct: pctChange(profit, profitPrior),
      sparkline: sales.spark,
      icon: "profit",
      tone: "green",
      href: "/reports/profit",
      basisEn:
        "Estimate: posted revenue − catalog cost × qty. Not FIFO/WAC/landed.",
      basisAr:
        "تقديري: إيراد مرحّل − تكلفة الكتالوج × الكمية. ليست FIFO/متوسط/وصول.",
    },
    {
      id: "inventory-value",
      labelKey: "kpi.inventoryValue",
      valueEgp: inventoryValueEgp(),
      changePct: null,
      sparkline: [],
      icon: "inventory",
      tone: "navy",
      href: "/reports/inventory",
      basisEn:
        "Ledger qty × catalog cost (estimate). Point-in-time, not period P&L.",
      basisAr:
        "كمية الدفتر × تكلفة الكتالوج (تقديري). لحظة زمنية وليس ربح الفترة.",
    },
    {
      id: "open-pos",
      labelKey: "kpi.openPurchaseOrders",
      valueEgp: openPoValueEgp(),
      changePct: null,
      sparkline: [],
      icon: "orders",
      tone: "red",
      href: "/purchase-orders",
      basisEn: `Open purchase order value. ${basisFxEn}`,
      basisAr: `قيمة أوامر الشراء المفتوحة. ${basisFxAr}`,
    },
    {
      id: "receivables",
      labelKey: "kpi.customerReceivables",
      valueEgp: receivablesEgp(),
      changePct: null,
      sparkline: [],
      icon: "receivables",
      tone: "orange",
      href: "/customer-balances",
      basisEn:
        "Posted sales invoices − posted customer receipts (finance-balances). Frontend-local AR.",
      basisAr:
        "فواتير البيع المرحّلة − سندات قبض العملاء المرحّلة (أرصدة المالية). ذمم واجهة محلية.",
    },
  ];
}
