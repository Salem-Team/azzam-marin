/**
 * Dashboard KPIs from real browser stores (not mock-dashboard fabrications).
 * Currency: totals converted to EGP via stored FX when possible; otherwise null.
 * Gross profit uses estimate COGS (last landed when present, else catalog) —
 * same honesty as inventory valuation / profit reports. Not FIFO/WAC.
 */

import type { DateRangeValue } from "@/lib/date-range";
import { isoDateString } from "@/lib/date-range";
import { convertUsdToEgp, getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { buildFinanceOverviewKpis } from "@/lib/finance-balances";
import { listImportShipments } from "@/lib/import-shipments-store";
import { listLowStockRows } from "@/lib/inventory-low-stock";
import { readInventoryData, unitValueFor, type InventoryData } from "@/lib/inventory-reports-hub";
import { listItems } from "@/lib/items-store";
import {
  getSalesInvoiceById,
  listSalesInvoices,
  salesInvoiceLineNet,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import { resolveItemUnitCost } from "@/lib/item-unit-cost";
import { returnFxDate } from "@/lib/return-fx";

export type DashboardKpiId =
  | "liquidity"
  | "total-sales"
  | "inventory-value"
  | "gross-profit"
  | "shipments"
  | "shortages";

export interface DashboardKpiMetric {
  id: DashboardKpiId;
  labelKey:
    | "kpi.liquidity"
    | "kpi.totalSales"
    | "kpi.inventoryValue"
    | "kpi.grossProfit"
    | "kpi.upcomingShipments"
    | "kpi.stockShortages";
  /** Money (EGP) or count depending on valueKind. */
  value: number | null;
  valueKind: "money" | "count";
  /** Prior-period comparison % when both periods have data; else null. */
  changePct: number | null;
  sparkline: number[];
  icon:
    | "liquidity"
    | "trending"
    | "inventory"
    | "profit"
    | "shipments"
    | "shortages";
  tone: "blue" | "green" | "purple" | "orange" | "red";
  href: string;
  basisEn: string;
  basisAr: string;
  hintEn?: string;
  hintAr?: string;
}

/**
 * EQ-21: each tile opens the page that shows the same figure — liquidity on the
 * finance overview (cash + banks), shortages on the low-stock list (same
 * `listLowStockRows` source). Shared with the SSR placeholders.
 */
export const DASHBOARD_KPI_HREF: Record<DashboardKpiId, string> = {
  liquidity: "/finance",
  "total-sales": "/reports/sales",
  "inventory-value": "/reports/inventory",
  "gross-profit": "/reports/profit",
  shipments: "/import-shipments",
  shortages: "/low-stock",
};

function toEgp(amount: number, currency: "USD" | "EGP", asOf: string): number | null {
  if (currency === "EGP") return amount;
  return convertUsdToEgp(amount, asOf);
}

/** Local calendar day — `toISOString()` shifts local midnight to the prior UTC day east of UTC. */
function isoDay(d: Date): string {
  return isoDateString(d);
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

function postedReturnCreditAmount(
  returnId: string,
): { amount: number; currency: "USD" | "EGP"; date: string; fxDate: string } | null {
  const ret = listSalesReturns().find((r) => r.id === returnId);
  if (!ret || ret.status !== "posted") return null;
  const inv = getSalesInvoiceById(ret.invoiceId);
  if (!inv || inv.status !== "posted") return null;
  let credit = 0;
  for (const line of ret.lines) {
    const invLine = inv.lines.find((l) => l.itemId === line.itemId);
    if (!invLine) continue;
    const unitNet =
      invLine.quantity > 0
        ? salesInvoiceLineNet(invLine) / invLine.quantity
        : 0;
    credit += unitNet * line.quantity;
  }
  // NEW-B03 / REM-CD-05: bucketed on the return date, converted at the invoice rate.
  return { amount: credit, currency: inv.currency, date: ret.returnDate, fxDate: returnFxDate(ret, inv) };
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

  const postedReturns = listSalesReturns().filter((r) => r.status === "posted");
  const returnsInRange = range
    ? postedReturns.filter((r) => dayInBounds(r.returnDate, range))
    : postedReturns;
  for (const ret of returnsInRange) {
    const credit = postedReturnCreditAmount(ret.id);
    if (!credit) continue;
    const egp = toEgp(credit.amount, credit.currency, credit.fxDate);
    if (egp == null) {
      missingFx = true;
      continue;
    }
    total -= egp;
    byDay.set(credit.date, (byDay.get(credit.date) ?? 0) - egp);
  }

  // Any unconvertible USD amount makes the total unknown — never show an
  // EGP-only partial as the figure (NEW-BLB-04 / AM-19; same rule as inventory value).
  if (missingFx) {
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
      const { unitCost } = resolveItemUnitCost(item, inv.invoiceDate);
      const lineCostUsd = unitCost * line.quantity;
      const costEgp = convertUsdToEgp(lineCostUsd, inv.invoiceDate);
      if (costEgp == null) {
        missingFx = true;
        continue;
      }
      cogs += costEgp;
    }
  }

  const postedReturns = listSalesReturns().filter((r) => r.status === "posted");
  const returnsInRange = range
    ? postedReturns.filter((r) => dayInBounds(r.returnDate, range))
    : postedReturns;
  for (const ret of returnsInRange) {
    const credit = postedReturnCreditAmount(ret.id);
    if (!credit) continue;
    const creditEgp = toEgp(credit.amount, credit.currency, credit.fxDate);
    if (creditEgp == null) {
      missingFx = true;
      continue;
    }
    revenue -= creditEgp;
    const inv = getSalesInvoiceById(ret.invoiceId);
    if (!inv) continue;
    for (const line of ret.lines) {
      if (line.condition !== "sellable") continue;
      const item = items.get(line.itemId);
      const { unitCost } = resolveItemUnitCost(item, credit.fxDate);
      const costUsd = unitCost * line.quantity;
      const costEgp = convertUsdToEgp(costUsd, credit.fxDate);
      if (costEgp == null) {
        missingFx = true;
        continue;
      }
      cogs -= costEgp;
    }
  }

  // A missing rate used to drop the USD cost but keep the revenue (GP = all
  // revenue). Unknown, not partial (NEW-BLB-04).
  if (missingFx) return null;
  return revenue - cogs;
}

/** Posted sales net of returns in EGP for an inclusive date range; null when a rate is missing. */
export function salesNetEgpForRange(range: { from: string; to: string }): number | null {
  return postedSalesEgp(range).total;
}

/** Dashboard gross profit (revenue − COGS estimate, net of returns) for a range; null when a rate is missing. */
export function grossProfitEgpForRange(range: { from: string; to: string }): number | null {
  return grossProfitEstimateEgp(range);
}

/**
 * Inventory value in EGP — same basis as /reports/inventory (hub): qty × catalog
 * cost, USD cost converted at today's stored rate. Returns null (shown as "—")
 * when a costed line cannot be converted for lack of a rate, rather than a
 * partial total or USD presented as EGP (AM-05).
 */
export function dashboardInventoryValue(
  data: Pick<InventoryData, "balances" | "items" | "warehouses" | "egpPerUsd"> = readInventoryData(),
): { value: number | null; pricedLines: number; unpricedLines: number; fxMissingLines: number } {
  const itemById = new Map(data.items.map((i) => [i.id, i]));
  const whIds = new Set(data.warehouses.map((w) => w.id));
  let sum = 0;
  let pricedLines = 0;
  let unpricedLines = 0;
  let fxMissingLines = 0;
  for (const b of data.balances) {
    const item = itemById.get(b.itemId);
    if (!item || !whIds.has(b.warehouseId)) continue;
    const uv = unitValueFor(item, "EGP", data.egpPerUsd);
    if (uv) {
      sum += b.qty * uv.unit;
      pricedLines += 1;
    } else {
      unpricedLines += 1;
      if ((item.costUsd ?? 0) > 0 || (item.costEgp ?? 0) > 0) fxMissingLines += 1;
    }
  }
  const value =
    fxMissingLines > 0 ? null : pricedLines > 0 ? Math.round(sum * 100) / 100 : 0;
  return { value, pricedLines, unpricedLines, fxMissingLines };
}

function liquidityEgp(): number | null {
  const k = buildFinanceOverviewKpis();
  const cashUsdEgp = convertUsdToEgp(k.cashUsd);
  const bankUsdEgp = convertUsdToEgp(k.bankUsd);
  if (
    (k.cashUsd > 0 && cashUsdEgp == null) ||
    (k.bankUsd > 0 && bankUsdEgp == null)
  ) {
    return null; // USD money with no rate: total unknown, not the EGP part (NEW-BLB-04)
  }
  return k.cashEgp + k.bankEgp + (cashUsdEgp ?? 0) + (bankUsdEgp ?? 0);
}

function pctChange(current: number | null, prior: number | null): number | null {
  if (current == null || prior == null) return null;
  if (prior === 0) return current === 0 ? 0 : null;
  return Math.round(((current - prior) / Math.abs(prior)) * 1000) / 10;
}

/** Live in-transit / draft import shipments (excludes arrived, cleared, cancelled, closed). */
export function countInTransitImportShipments(): number {
  let n = 0;
  for (const s of listImportShipments()) {
    if (s.status === "in_transit" || s.status === "draft") n += 1;
  }
  return n;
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
  const inTransit = countInTransitImportShipments();
  const shortages = listLowStockRows().length;
  const inventory = dashboardInventoryValue();
  const invNoteEn =
    inventory.fxMissingLines > 0
      ? ` ${inventory.fxMissingLines} costed line(s) need an FX rate — value unavailable.`
      : inventory.unpricedLines > 0
        ? ` ${inventory.unpricedLines} line(s) without cost excluded.`
        : "";
  const invNoteAr =
    inventory.fxMissingLines > 0
      ? ` ${inventory.fxMissingLines} سطر بتكلفة يحتاج سعر صرف — القيمة غير متاحة.`
      : inventory.unpricedLines > 0
        ? ` استُبعد ${inventory.unpricedLines} سطر بدون تكلفة.`
        : "";

  const basisFxEn = fx
    ? `EGP via stored FX (${fx.egpPerUsd} EGP/USD).`
    : "FX rate missing — USD amounts may be unavailable.";
  const basisFxAr = fx
    ? `بالجنيه عبر سعر الصرف المخزّن (${fx.egpPerUsd} ج.م/دولار).`
    : "سعر الصرف غير متوفر — قد تتعذر مبالغ الدولار.";

  return [
    {
      id: "liquidity",
      labelKey: "kpi.liquidity",
      value: liquidityEgp(),
      valueKind: "money",
      changePct: null,
      sparkline: [],
      icon: "liquidity",
      tone: "green",
      href: DASHBOARD_KPI_HREF.liquidity,
      basisEn: `Active cashboxes + bank balances. ${basisFxEn}`,
      basisAr: `أرصدة الصناديق والحسابات البنكية النشطة. ${basisFxAr}`,
      hintEn: "cashboxes + banks",
      hintAr: "أرصدة الصناديق والبنوك",
    },
    {
      id: "total-sales",
      labelKey: "kpi.totalSales",
      value: sales.total,
      valueKind: "money",
      changePct: pctChange(sales.total, salesPrior),
      sparkline: sales.spark,
      icon: "trending",
      tone: "blue",
      href: DASHBOARD_KPI_HREF["total-sales"],
      basisEn: `Posted invoices − posted return credits in range. ${basisFxEn}`,
      basisAr: `فواتير مرحّلة − اعتمادات المرتجعات المرحّلة في الفترة. ${basisFxAr}`,
    },
    {
      id: "inventory-value",
      labelKey: "kpi.inventoryValue",
      value: inventory.value,
      valueKind: "money",
      changePct: null,
      sparkline: [],
      icon: "inventory",
      tone: "purple",
      href: DASHBOARD_KPI_HREF["inventory-value"],
      basisEn: `Ledger qty × catalog cost (estimate); USD cost at today's FX. Point-in-time, not period P&L.${invNoteEn}`,
      basisAr: `كمية الدفتر × تكلفة الكتالوج (تقديري)؛ تكلفة الدولار بسعر صرف اليوم. لحظة زمنية وليس ربح الفترة.${invNoteAr}`,
      hintEn: "ledger × catalog cost",
      // AR said only "× cost" while EN named catalog cost (EQ-37 parity).
      hintAr: "كمية الدفتر × تكلفة الكتالوج",
    },
    {
      id: "gross-profit",
      labelKey: "kpi.grossProfit",
      value: profit,
      valueKind: "money",
      changePct: pctChange(profit, profitPrior),
      sparkline: sales.spark,
      icon: "profit",
      tone: "green",
      href: DASHBOARD_KPI_HREF["gross-profit"],
      basisEn:
        "Gross profit estimate: posted revenue (invoices − returns) − (last landed when present, else catalog cost) × qty. Not net profit; not FIFO/WAC.",
      basisAr:
        "إجمالي ربح تقديري: إيراد مرحّل (فواتير − مرتجعات) − (آخر تكلفة وصول إن وُجدت وإلا تكلفة الكتالوج) × الكمية. ليس صافي ربح؛ ليست FIFO/متوسط.",
    },
    {
      id: "shipments",
      labelKey: "kpi.upcomingShipments",
      value: inTransit,
      valueKind: "count",
      changePct: null,
      sparkline: [],
      icon: "shipments",
      tone: "orange",
      href: DASHBOARD_KPI_HREF.shipments,
      basisEn:
        "Count of import shipments with status draft or in_transit from the import-shipments store.",
      basisAr:
        "عدد شحنات الاستيراد بحالة مسودة أو قيد النقل من مخزن شحنات الاستيراد.",
      hintEn: "in transit / draft",
      hintAr: "قيد النقل / مسودة",
    },
    {
      id: "shortages",
      labelKey: "kpi.stockShortages",
      value: shortages,
      valueKind: "count",
      changePct: null,
      sparkline: [],
      icon: "shortages",
      tone: "red",
      href: DASHBOARD_KPI_HREF.shortages,
      basisEn: "Active catalog items at/below min stock from ledger qty.",
      basisAr: "أصناف نشطة عند/تحت الحد الأدنى من كمية الدفتر.",
      hintEn: "need reorder",
      hintAr: "تحتاج إعادة طلب",
    },
  ];
}
