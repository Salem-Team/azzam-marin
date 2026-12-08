"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  ChartColumn,
  Download,
  FileText,
  Receipt,
  Users,
  Wallet,
} from "lucide-react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { tsr } from "@/i18n/sales-reports";
import { tsl, type SalesKey } from "@/i18n/sales";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { getCustomerById } from "@/lib/customers-store";
import {
  isoDateInRange,
  resolveDatePreset,
  type DateRangeValue,
} from "@/lib/date-range";
import { formatEgp, formatMoney } from "@/lib/format";
import { getItemById, useItems } from "@/lib/items-store";
import {
  buildSalesReportsKpis,
  buildSalesTrendSeries,
  customerPostedEgp,
  invoiceStatusEgp,
  pickSalesTrendGranularity,
  type SalesTrendGranularity,
} from "@/lib/sales-reports-analytics";
import {
  netSoldQuantityByItem,
  useSalesReturns,
} from "@/lib/sales-returns-store";
import {
  salesInvoiceTotal,
  useSalesInvoices,
} from "@/lib/sales-invoices-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { SalesInvoiceStatus } from "@/types/sales";

type SalesReportTab = "invoice-summary" | "sales-by-customer" | "net-sold-by-item";

const TABS: SalesReportTab[] = [
  "invoice-summary",
  "sales-by-customer",
  "net-sold-by-item",
];

const STATUS_ORDER: SalesInvoiceStatus[] = ["draft", "posted", "cancelled"];

const STATUS_COLORS: Record<SalesInvoiceStatus, string> = {
  draft: AM_CHART_PALETTE.muted,
  posted: AM_CHART_PALETTE.positive,
  cancelled: AM_CHART_PALETTE.negative,
};

const KPI_TONES = {
  blue: {
    icon: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
    accent: "bg-[var(--am-blue-700)]",
  },
  navy: {
    icon: "bg-[color-mix(in_srgb,var(--am-navy-900)_8%,var(--am-surface-raised))] text-[var(--am-text-primary)]",
    accent: "bg-[var(--am-navy-900)]",
  },
  green: {
    icon: "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]",
    accent: "bg-[var(--am-success-600)]",
  },
  teal: {
    icon: "bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))] text-[var(--am-success-600)]",
    accent: "bg-[var(--am-success-600)]",
  },
} as const;

function tabLabel(locale: "en" | "ar", tab: SalesReportTab): string {
  const map: Record<SalesReportTab, Parameters<typeof tsr>[1]> = {
    "invoice-summary": "srp.tab.invoiceSummary",
    "sales-by-customer": "srp.tab.salesByCustomer",
    "net-sold-by-item": "srp.tab.netSoldByItem",
  };
  return tsr(locale, map[tab]);
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatAxis(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(Math.round(value));
}

function truncateLabel(value: string, max = 18): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}

function granularityLabel(
  locale: "en" | "ar",
  g: SalesTrendGranularity,
): string {
  if (g === "daily") return tsr(locale, "srp.granularity.daily");
  if (g === "weekly") return tsr(locale, "srp.granularity.weekly");
  return tsr(locale, "srp.granularity.monthly");
}

function ReportsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const reduceMotion = usePrefersReducedMotion();
  const animateCharts = !reduceMotion;
  const invoices = useSalesInvoices();
  useItems();
  const warehouses = useWarehouses();
  useSalesReturns();

  const [tab, setTab] = useState<SalesReportTab>("invoice-summary");
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("thisYear"),
  );
  const [warehouseId, setWarehouseId] = useState("");

  const inputClass =
    "am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px]";

  const periodInvoices = useMemo(() => {
    if (!mounted) return [];
    return invoices.filter((inv) => {
      if (!isoDateInRange(inv.invoiceDate, period)) return false;
      if (warehouseId && inv.warehouseId !== warehouseId) return false;
      return true;
    });
  }, [invoices, period, warehouseId, mounted]);

  const invoiceSummary = useMemo(() => {
    const byStatus = new Map<
      SalesInvoiceStatus,
      { count: number; total: number }
    >();
    for (const s of STATUS_ORDER) byStatus.set(s, { count: 0, total: 0 });
    for (const inv of periodInvoices) {
      const row = byStatus.get(inv.status) ?? { count: 0, total: 0 };
      row.count += 1;
      row.total += salesInvoiceTotal(inv);
      byStatus.set(inv.status, row);
    }
    return STATUS_ORDER.map((status) => ({
      status,
      ...byStatus.get(status)!,
    }));
  }, [periodInvoices]);

  const salesByCustomer = useMemo(() => {
    const map = new Map<
      string,
      { count: number; total: number; currency: string }
    >();
    for (const inv of periodInvoices) {
      if (inv.status !== "posted") continue;
      const cur = map.get(inv.customerId) ?? {
        count: 0,
        total: 0,
        currency: inv.currency,
      };
      cur.count += 1;
      cur.total += salesInvoiceTotal(inv);
      if (cur.currency !== inv.currency) cur.currency = "mixed";
      map.set(inv.customerId, cur);
    }
    return [...map.entries()]
      .map(([customerId, agg]) => {
        const customer = getCustomerById(customerId);
        return {
          customerId,
          name: customer
            ? locale === "ar"
              ? customer.nameAr
              : customer.nameEn
            : customerId,
          count: agg.count,
          total: agg.total,
          totalEgp: customerPostedEgp(periodInvoices, customerId),
          currency: agg.currency,
        };
      })
      .sort((a, b) => b.totalEgp - a.totalEgp);
  }, [periodInvoices, locale]);

  const netSoldRows = useMemo(() => {
    if (!mounted) return [];
    const fromIso = period.start.toISOString().slice(0, 10);
    const toIso = period.end.toISOString().slice(0, 10);
    const net = netSoldQuantityByItem({
      warehouseId: warehouseId || undefined,
      fromIso,
      toIso,
    });
    return [...net.entries()]
      .map(([itemId, qty]) => {
        const item = getItemById(itemId);
        return {
          itemId,
          itemCode: item?.itemCode ?? itemId,
          name: item
            ? locale === "ar"
              ? item.nameAr
              : item.nameEn
            : itemId,
          qty,
        };
      })
      .sort((a, b) => b.qty - a.qty);
  }, [period, warehouseId, locale, mounted]);

  const netQtyTotal = useMemo(
    () => netSoldRows.reduce((sum, row) => sum + row.qty, 0),
    [netSoldRows],
  );

  const kpis = useMemo(
    () => buildSalesReportsKpis(periodInvoices, netQtyTotal),
    [periodInvoices, netQtyTotal],
  );

  const trend = useMemo(() => {
    if (!mounted) {
      return {
        granularity: "monthly" as SalesTrendGranularity,
        points: [],
      };
    }
    return buildSalesTrendSeries(periodInvoices, period, locale);
  }, [periodInvoices, period, locale, mounted]);

  const [granularityOverride, setGranularityOverride] = useState<
    SalesTrendGranularity | null
  >(null);

  const activeGranularity =
    granularityOverride ?? pickSalesTrendGranularity(period);

  const trendPoints = useMemo(() => {
    if (!mounted) return [];
    if (
      granularityOverride == null ||
      granularityOverride === pickSalesTrendGranularity(period)
    ) {
      return trend.points;
    }
    return buildSalesTrendSeries(
      periodInvoices,
      period,
      locale,
      granularityOverride,
    ).points;
  }, [
    mounted,
    granularityOverride,
    period,
    trend.points,
    periodInvoices,
    locale,
  ]);

  const hasPostedTrend = trendPoints.some((p) => p.postedEgp > 0);

  const statusSlices = useMemo(() => {
    return STATUS_ORDER.map((status) => {
      const agg = invoiceStatusEgp(periodInvoices, status);
      return {
        id: status,
        name: tsl(locale, `si.status.${status}` as SalesKey),
        value: Math.max(agg.count, 0),
        color: STATUS_COLORS[status],
        totalEgp: agg.totalEgp,
      };
    }).filter((s) => s.value > 0);
  }, [periodInvoices, locale]);

  const statusLegend = statusSlices.map((s) => ({
    id: s.id,
    label: s.name,
    color: s.color,
    value: s.value,
  }));

  const topCustomers = useMemo(
    () =>
      salesByCustomer.slice(0, 8).map((row) => ({
        id: row.customerId,
        name: row.name,
        short: truncateLabel(row.name, locale === "ar" ? 14 : 16),
        value: row.totalEgp,
        count: row.count,
      })),
    [salesByCustomer, locale],
  );

  const topItems = useMemo(
    () =>
      netSoldRows.slice(0, 8).map((row) => ({
        id: row.itemId,
        name: row.name,
        short: truncateLabel(row.name, locale === "ar" ? 14 : 16),
        value: row.qty,
        code: row.itemCode,
      })),
    [netSoldRows, locale],
  );

  const hasRows =
    tab === "invoice-summary"
      ? invoiceSummary.some((r) => r.count > 0)
      : tab === "sales-by-customer"
        ? salesByCustomer.length > 0
        : netSoldRows.length > 0;

  const yMax = useMemo(() => {
    let max = 0;
    for (const row of trendPoints) max = Math.max(max, row.postedEgp);
    if (max <= 0) return 1000;
    const padded = max * 1.15;
    const step =
      padded > 2_000_000
        ? 1_000_000
        : padded > 500_000
          ? 250_000
          : padded > 50_000
            ? 10_000
            : padded > 5_000
              ? 1_000
              : 100;
    return Math.ceil(padded / step) * step;
  }, [trendPoints]);

  function onExport() {
    let lines: string[] = [];
    let name = "sales-report.csv";
    if (tab === "invoice-summary") {
      const headers =
        locale === "ar"
          ? ["الحالة", "العدد", "الإجمالي"]
          : ["Status", "Count", "Total"];
      lines = [headers.map(csvCell).join(",")];
      for (const row of invoiceSummary) {
        if (row.count === 0) continue;
        lines.push(
          [
            tsl(locale, `si.status.${row.status}` as SalesKey),
            String(row.count),
            String(row.total),
          ]
            .map(csvCell)
            .join(","),
        );
      }
      name = `sales-invoice-summary-${todayIsoDate()}.csv`;
    } else if (tab === "sales-by-customer") {
      const headers =
        locale === "ar"
          ? ["العميل", "فواتير", "الإجمالي"]
          : ["Customer", "Invoices", "Total"];
      lines = [headers.map(csvCell).join(",")];
      for (const row of salesByCustomer) {
        lines.push(
          [row.name, String(row.count), String(row.total)]
            .map(csvCell)
            .join(","),
        );
      }
      name = `sales-by-customer-${todayIsoDate()}.csv`;
    } else {
      const headers =
        locale === "ar"
          ? ["كود الصنف", "الصنف", "صافي الكمية"]
          : ["Item code", "Item", "Net qty"];
      lines = [headers.map(csvCell).join(",")];
      for (const row of netSoldRows) {
        lines.push(
          [row.itemCode, row.name, String(row.qty)].map(csvCell).join(","),
        );
      }
      name = `net-sold-by-item-${todayIsoDate()}.csv`;
    }
    if (lines.length <= 1) return;
    downloadCsv(name, lines.join("\n"));
    toast.push(tsr(locale, "srp.toast.exported"));
  }

  const kpiCards: {
    id: string;
    label: string;
    value: ReactNode;
    sub?: string;
    icon: typeof Wallet;
    tone: keyof typeof KPI_TONES;
  }[] = [
    {
      id: "posted",
      label: tsr(locale, "srp.kpi.posted"),
      value: formatEgp(kpis.postedEgp, locale),
      sub: `${kpis.postedCount} · ${tsr(locale, "srp.kpi.invoices")}`,
      icon: Wallet,
      tone: "blue",
    },
    {
      id: "invoices",
      label: tsr(locale, "srp.kpi.invoices"),
      value: String(kpis.invoiceCount),
      sub: `${kpis.draftCount} ${tsl(locale, "si.status.draft")} · ${kpis.cancelledCount} ${tsl(locale, "si.status.cancelled")}`,
      icon: FileText,
      tone: "navy",
    },
    {
      id: "customers",
      label: tsr(locale, "srp.kpi.customers"),
      value: String(kpis.customerCount),
      sub: `${kpis.postedCount} · ${tsl(locale, "si.status.posted")}`,
      icon: Users,
      tone: "green",
    },
    {
      id: "avg",
      label: tsr(locale, "srp.kpi.avgTicket"),
      value: formatEgp(kpis.avgPostedEgp, locale),
      sub: `${tsr(locale, "srp.kpi.netQty")} · ${kpis.netQtySold}`,
      icon: Receipt,
      tone: "teal",
    },
  ];

  const chartTooltipStyle = {
    borderRadius: "var(--am-radius-md)",
    border: "1px solid var(--am-border-default)",
    background: "var(--am-surface-raised)",
    color: "var(--am-text-primary)",
    fontSize: 12,
    boxShadow: "var(--am-shadow-sm)",
  } as const;

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">{tsr(locale, "srp.title")}</h1>
          <p className="mt-1 max-w-2xl text-[12px] text-[var(--am-text-secondary)]">
            {tsr(locale, "srp.mixedCurrencyNote")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter
            value={period}
            onChange={(next) => {
              setPeriod(next);
              setGranularityOverride(null);
            }}
          />
          <select
            className={inputClass}
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            aria-label={tsr(locale, "srp.allWarehouses")}
          >
            <option value="">{tsr(locale, "srp.allWarehouses")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {locale === "ar" ? w.nameAr : w.nameEn} ({w.code})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold disabled:opacity-50"
            onClick={onExport}
            disabled={!hasRows}
          >
            <Download className="size-3.5" aria-hidden />
            {tsr(locale, "srp.export")}
          </button>
        </div>
      </div>

      <div className="am-kpi-grid" data-count="4" role="list">
        {kpiCards.map((card, index) => {
          const Icon = card.icon;
          const tone = KPI_TONES[card.tone];
          return (
            <article
              key={card.id}
              role="listitem"
              className="am-kpi-tile relative min-h-[104px] overflow-hidden px-3 py-2.5 sm:min-h-[112px] sm:px-3.5 sm:py-3"
              style={
                animateCharts
                  ? { animationDelay: `${index * 40}ms` }
                  : undefined
              }
            >
              <span
                className={cn(
                  "absolute inset-y-0 start-0 w-[3px]",
                  tone.accent,
                )}
                aria-hidden
              />
              <div className="flex items-start justify-between gap-2 ps-1">
                <p className="min-w-0 flex-1 text-[11px] font-medium leading-snug text-[var(--am-text-secondary)] sm:text-[11.5px]">
                  {card.label}
                </p>
                <span
                  className={cn(
                    "inline-flex size-7 shrink-0 items-center justify-center rounded-[var(--am-radius-md)] sm:size-8",
                    tone.icon,
                  )}
                >
                  <Icon
                    className="size-3.5 stroke-[1.75] sm:size-4"
                    aria-hidden
                  />
                </span>
              </div>
              <p
                className="mt-2 ps-1 text-[16px] font-bold tracking-tight tabular-nums text-[var(--am-text-primary)] sm:text-[17px]"
                dir="ltr"
              >
                {card.value}
              </p>
              {card.sub ? (
                <p className="mt-0.5 ps-1 text-[11px] leading-snug text-[var(--am-text-secondary)]">
                  {card.sub}
                </p>
              ) : null}
            </article>
          );
        })}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-3">
        <DashboardCard
          title={tsr(locale, "srp.chart.trend")}
          icon={<ChartColumn className="size-3.5" aria-hidden />}
          className="min-h-0 overflow-visible xl:col-span-2"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5 pt-2"
          action={
            <div className="flex rounded-md border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5">
              {(
                ["daily", "weekly", "monthly"] as SalesTrendGranularity[]
              ).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularityOverride(g)}
                  className={cn(
                    "rounded px-2 py-1 text-[11px] font-semibold transition-colors duration-[var(--am-duration-fast)]",
                    activeGranularity === g
                      ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-sm"
                      : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                  )}
                >
                  {granularityLabel(locale, g)}
                </button>
              ))}
            </div>
          }
        >
          {hasPostedTrend ? (
            <ChartFrame className="min-h-0 w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={trendPoints}
                  margin={{
                    top: 8,
                    right: 8,
                    left: 0,
                    bottom: locale === "ar" ? 28 : 8,
                  }}
                >
                  <defs>
                    <linearGradient
                      id="amSalesTrendFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={AM_CHART_PALETTE.primary}
                        stopOpacity={0.22}
                      />
                      <stop
                        offset="100%"
                        stopColor={AM_CHART_PALETTE.primary}
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    stroke={AM_CHART_PALETTE.grid}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{
                      fill: AM_CHART_PALETTE.axis,
                      fontSize: locale === "ar" ? 10 : 11,
                    }}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                    minTickGap={locale === "ar" ? 10 : 14}
                    angle={locale === "ar" ? -28 : 0}
                    textAnchor={locale === "ar" ? "end" : "middle"}
                    height={locale === "ar" ? 46 : 28}
                    tickMargin={6}
                  />
                  <YAxis
                    yAxisId="egp"
                    tickFormatter={formatAxis}
                    tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                    domain={[0, yMax]}
                  />
                  <YAxis
                    yAxisId="count"
                    orientation="right"
                    tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={28}
                    allowDecimals={false}
                  />
                  <Tooltip
                    formatter={(value, name) => {
                      const n =
                        typeof value === "number" ? value : Number(value);
                      if (name === tsr(locale, "srp.chart.postedSeries")) {
                        return [formatEgp(n, locale), name];
                      }
                      return [n, name];
                    }}
                    contentStyle={chartTooltipStyle}
                  />
                  <Area
                    yAxisId="egp"
                    type="monotone"
                    dataKey="postedEgp"
                    name={tsr(locale, "srp.chart.postedSeries")}
                    stroke={AM_CHART_PALETTE.primary}
                    strokeWidth={2.25}
                    fill="url(#amSalesTrendFill)"
                    dot={{
                      r: 2.5,
                      strokeWidth: 0,
                      fill: AM_CHART_PALETTE.primary,
                    }}
                    activeDot={{ r: 4 }}
                    isAnimationActive={animateCharts}
                    animationDuration={480}
                    animationEasing="ease-out"
                  />
                  <Bar
                    yAxisId="count"
                    dataKey="invoiceCount"
                    name={tsr(locale, "srp.chart.invoicesSeries")}
                    fill={AM_CHART_PALETTE.secondary}
                    radius={[3, 3, 0, 0]}
                    maxBarSize={18}
                    opacity={0.55}
                    isAnimationActive={animateCharts}
                    animationDuration={420}
                    animationEasing="ease-out"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartFrame>
          ) : (
            <p className="flex flex-1 items-center justify-center py-10 text-center text-[12.5px] text-[var(--am-text-secondary)]">
              {tsr(locale, "srp.chartEmpty")}
            </p>
          )}
          {hasPostedTrend ? (
            <ul
              className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-[var(--am-text-secondary)]"
              role="list"
            >
              <li className="inline-flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full"
                  style={{ background: AM_CHART_PALETTE.primary }}
                  aria-hidden
                />
                {tsr(locale, "srp.chart.postedSeries")}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span
                  className="size-2 rounded-sm"
                  style={{ background: AM_CHART_PALETTE.secondary }}
                  aria-hidden
                />
                {tsr(locale, "srp.chart.invoicesSeries")}
              </li>
            </ul>
          ) : null}
        </DashboardCard>

        <DashboardCard
          title={tsr(locale, "srp.chart.status")}
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col justify-center p-3.5 pt-2"
        >
          {statusSlices.length > 0 ? (
            <DonutChartPanel
              data={statusSlices}
              legendItems={statusLegend}
              centerPrimary={String(kpis.invoiceCount)}
              centerSecondary={tsr(locale, "srp.kpi.invoices")}
              size="sm"
            />
          ) : (
            <p className="py-10 text-center text-[12.5px] text-[var(--am-text-secondary)]">
              {tsr(locale, "srp.chartEmpty")}
            </p>
          )}
        </DashboardCard>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
        <DashboardCard
          title={tsr(locale, "srp.chart.topCustomers")}
          className="min-h-0 overflow-visible"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5 pt-2"
        >
          {topCustomers.length > 0 ? (
            <ChartFrame className="min-h-0 w-full flex-1" height={260} useTokenHeight={false}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topCustomers}
                  layout="vertical"
                  margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke={AM_CHART_PALETTE.grid}
                    strokeDasharray="3 3"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={formatAxis}
                    tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="short"
                    width={locale === "ar" ? 108 : 112}
                    tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) =>
                      formatEgp(
                        typeof value === "number" ? value : Number(value),
                        locale,
                      )
                    }
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as
                        | { name?: string }
                        | undefined;
                      return row?.name ?? "";
                    }}
                    contentStyle={chartTooltipStyle}
                  />
                  <Bar
                    dataKey="value"
                    name={tsr(locale, "srp.chart.postedSeries")}
                    fill={AM_CHART_PALETTE.primary}
                    radius={[0, 3, 3, 0]}
                    maxBarSize={18}
                    isAnimationActive={animateCharts}
                    animationDuration={420}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartFrame>
          ) : (
            <p className="flex flex-1 items-center justify-center py-10 text-center text-[12.5px] text-[var(--am-text-secondary)]">
              {tsr(locale, "srp.chartEmpty")}
            </p>
          )}
        </DashboardCard>

        <DashboardCard
          title={tsr(locale, "srp.chart.topItems")}
          className="min-h-0 overflow-visible"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5 pt-2"
        >
          {topItems.length > 0 ? (
            <ChartFrame className="min-h-0 w-full flex-1" height={260} useTokenHeight={false}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topItems}
                  layout="vertical"
                  margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke={AM_CHART_PALETTE.grid}
                    strokeDasharray="3 3"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="short"
                    width={locale === "ar" ? 108 : 112}
                    tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [
                      typeof value === "number" ? value : Number(value),
                      tsr(locale, "srp.col.netQty"),
                    ]}
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as
                        | { name?: string; code?: string }
                        | undefined;
                      if (!row) return "";
                      return row.code ? `${row.code} · ${row.name}` : row.name ?? "";
                    }}
                    contentStyle={chartTooltipStyle}
                  />
                  <Bar
                    dataKey="value"
                    name={tsr(locale, "srp.col.netQty")}
                    fill={AM_CHART_PALETTE.secondary}
                    radius={[0, 3, 3, 0]}
                    maxBarSize={18}
                    isAnimationActive={animateCharts}
                    animationDuration={420}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartFrame>
          ) : (
            <p className="flex flex-1 items-center justify-center py-10 text-center text-[12.5px] text-[var(--am-text-secondary)]">
              {tsr(locale, "srp.chartEmpty")}
            </p>
          )}
        </DashboardCard>
      </div>

      <section className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[13px] font-semibold text-[var(--am-text-primary)]">
            {tsr(locale, "srp.detail")}
          </h2>
          <div
            className="flex flex-wrap gap-1 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-1"
            role="tablist"
            aria-label={tsr(locale, "srp.detail")}
          >
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                className={cn(
                  "am-focus-ring rounded-[var(--am-radius-sm)] px-3 py-1.5 text-[12.5px] font-semibold am-transition-colors",
                  tab === t
                    ? "bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] shadow-[var(--am-shadow-card)]"
                    : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                )}
                onClick={() => setTab(t)}
              >
                {tabLabel(locale, t)}
              </button>
            ))}
          </div>
        </div>

        <PageSurface fill={false} className="overflow-hidden">
          {!hasRows ? (
            <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
              {tsr(locale, "srp.empty")}
            </p>
          ) : tab === "invoice-summary" ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[28rem] text-start text-[12.5px]">
                <thead className="am-table-head">
                  <tr>
                    <th className="px-3 py-2.5">
                      {tsr(locale, "srp.col.status")}
                    </th>
                    <th className="px-3 py-2.5">
                      {tsr(locale, "srp.col.count")}
                    </th>
                    <th className="px-3 py-2.5">
                      {tsr(locale, "srp.col.total")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceSummary
                    .filter((r) => r.count > 0)
                    .map((r) => (
                      <tr
                        key={r.status}
                        className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                      >
                        <td className="px-3 py-2.5 font-semibold">
                          {tsl(locale, `si.status.${r.status}` as SalesKey)}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                          {r.count}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                          {formatMoney(r.total, "USD", locale)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : tab === "sales-by-customer" ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] text-start text-[12.5px]">
                <thead className="am-table-head">
                  <tr>
                    <th className="px-3 py-2.5">
                      {tsr(locale, "srp.col.customer")}
                    </th>
                    <th className="px-3 py-2.5">
                      {tsr(locale, "srp.col.invoices")}
                    </th>
                    <th className="px-3 py-2.5">
                      {tsr(locale, "srp.col.total")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {salesByCustomer.map((r) => (
                    <tr
                      key={r.customerId}
                      className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                    >
                      <td className="px-3 py-2.5 font-semibold">{r.name}</td>
                      <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                        {r.count}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                        {r.currency === "mixed"
                          ? String(r.total)
                          : formatMoney(
                              r.total,
                              r.currency as "USD" | "EGP",
                              locale,
                            )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] text-start text-[12.5px]">
                <thead className="am-table-head">
                  <tr>
                    <th className="px-3 py-2.5">
                      {tsr(locale, "srp.col.item")}
                    </th>
                    <th className="px-3 py-2.5">
                      {tsr(locale, "srp.col.netQty")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {netSoldRows.map((r) => (
                    <tr
                      key={r.itemId}
                      className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                    >
                      <td className="px-3 py-2.5">
                        <span className="font-mono text-[12px]" dir="ltr">
                          {r.itemCode}
                        </span>
                        <span className="mx-1.5 text-[var(--am-text-muted)]">
                          ·
                        </span>
                        {r.name}
                      </td>
                      <td
                        className="px-3 py-2.5 font-semibold tabular-nums"
                        dir="ltr"
                      >
                        {r.qty}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageSurface>
      </section>
    </PageFrame>
  );
}

export function SalesReportsWorkspace() {
  return (
    <ToastProvider>
      <ReportsInner />
    </ToastProvider>
  );
}
