"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Boxes,
  PackageMinus,
  PackageSearch,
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
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { tir } from "@/i18n/inventory-reports";
import { cn } from "@/lib/cn";
import type { DateRangeValue } from "@/lib/date-range";
import { formatMoney } from "@/lib/format";
import {
  buildInventoryMovementTrend,
  buildInventoryReportsKpis,
  buildStockHealthSlices,
  buildTopItemsByQty,
  buildWarehouseValueSeries,
  pickInventoryTrendGranularity,
  type InventoryTrendGranularity,
} from "@/lib/inventory-reports-analytics";
import {
  buildInventoryValueReport,
  buildSlowMovingReport,
} from "@/lib/inventory-reports";
import type { StockMovement } from "@/lib/inventory-stock-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import type { CatalogItem } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import type {
  WarehouseRecord,
  WarehouseStockBalance,
} from "@/types/warehouse";

const KPI_TONES = {
  blue: {
    icon: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
    accent: "bg-[var(--am-blue-700)]",
  },
  navy: {
    icon: "bg-[color-mix(in_srgb,var(--am-navy-900)_8%,var(--am-surface-raised))] text-[var(--am-text-primary)]",
    accent: "bg-[var(--am-navy-900)]",
  },
  orange: {
    icon: "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
    accent: "bg-[var(--am-warning-600)]",
  },
  red: {
    icon: "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
    accent: "bg-[var(--am-danger-600)]",
  },
  teal: {
    icon: "bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))] text-[var(--am-success-600)]",
    accent: "bg-[var(--am-success-600)]",
  },
} as const;

function formatAxis(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(Math.round(value));
}

function granularityLabel(
  locale: Locale,
  g: InventoryTrendGranularity,
): string {
  if (g === "daily") return tir(locale, "ir.chart.granularity.daily");
  if (g === "weekly") return tir(locale, "ir.chart.granularity.weekly");
  return tir(locale, "ir.chart.granularity.monthly");
}

export function InventoryReportsOverview({
  locale,
  period,
  warehouseId,
  balances,
  warehouses,
  items,
  movements,
}: {
  locale: Locale;
  period: DateRangeValue;
  warehouseId: string;
  balances: readonly WarehouseStockBalance[];
  warehouses: readonly WarehouseRecord[];
  items: readonly CatalogItem[];
  movements: readonly StockMovement[];
}) {
  const mounted = useClientMounted();
  const reduceMotion = usePrefersReducedMotion();
  const animateCharts = !reduceMotion;
  const [granularityOverride, setGranularityOverride] = useState<
    InventoryTrendGranularity | null
  >(null);

  const whFilter = warehouseId || undefined;

  const kpis = useMemo(() => {
    if (!mounted) {
      return {
        totalValueUsd: 0,
        totalValueEgp: 0,
        skuCount: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
        slowMovingCount: 0,
        movementCount: 0,
        inboundQty: 0,
        outboundQty: 0,
        unpricedLines: 0,
      };
    }
    return buildInventoryReportsKpis({
      balances,
      warehouses,
      items,
      movements,
      period,
      warehouseId: whFilter,
    });
  }, [mounted, balances, warehouses, items, movements, period, whFilter]);

  const valueRows = useMemo(
    () =>
      mounted
        ? buildInventoryValueReport(balances, warehouses, items, {
            warehouseId: whFilter,
          }).rows
        : [],
    [mounted, balances, warehouses, items, whFilter],
  );

  const activeGranularity =
    granularityOverride ?? pickInventoryTrendGranularity(period);

  const trendPoints = useMemo(() => {
    if (!mounted) return [];
    return buildInventoryMovementTrend(movements, period, locale, {
      warehouseId: whFilter,
      granularity: activeGranularity,
    }).points;
  }, [mounted, movements, period, locale, whFilter, activeGranularity]);

  const hasTrend = trendPoints.some(
    (p) => p.inbound > 0 || p.outbound > 0,
  );

  const healthSlices = useMemo(() => {
    if (!mounted) return [];
    return buildStockHealthSlices(
      balances,
      items,
      {
        available: tir(locale, "ir.chart.health.available"),
        low: tir(locale, "ir.chart.health.low"),
        out: tir(locale, "ir.chart.health.out"),
      },
      {
        available: AM_CHART_PALETTE.positive,
        low: AM_CHART_PALETTE.warning,
        out: AM_CHART_PALETTE.negative,
      },
      whFilter,
    );
  }, [mounted, balances, items, locale, whFilter]);

  const healthLegend = healthSlices.map((s) => ({
    id: s.id,
    label: s.name,
    color: s.color,
    value: s.value,
  }));

  const warehouseBars = useMemo(() => {
    if (!mounted || !valueRows.length) return [];
    return buildWarehouseValueSeries(valueRows, locale, 8);
  }, [mounted, valueRows, locale]);

  const topQty = useMemo(() => {
    if (!mounted) return [];
    return buildTopItemsByQty(balances, items, locale, {
      warehouseId: whFilter,
      limit: 8,
    });
  }, [mounted, balances, items, locale, whFilter]);

  const slowPreview = useMemo(() => {
    if (!mounted) return 0;
    return buildSlowMovingReport(balances, movements, warehouses, items, {
      period,
      inactivityDays: 30,
      warehouseId: whFilter,
    }).filter((r) => r.classification === "slow").length;
  }, [mounted, balances, movements, warehouses, items, period, whFilter]);

  const yMax = useMemo(() => {
    let max = 0;
    for (const row of trendPoints) {
      max = Math.max(max, row.inbound, row.outbound);
    }
    if (max <= 0) return 10;
    const padded = max * 1.15;
    const step =
      padded > 500 ? 100 : padded > 50 ? 10 : padded > 10 ? 5 : 1;
    return Math.ceil(padded / step) * step;
  }, [trendPoints]);

  const chartTooltipStyle = {
    borderRadius: "var(--am-radius-md)",
    border: "1px solid var(--am-border-default)",
    background: "var(--am-surface-raised)",
    color: "var(--am-text-primary)",
    fontSize: 12,
    boxShadow: "var(--am-shadow-sm)",
  } as const;

  const valuePrimary =
    kpis.totalValueUsd > 0
      ? formatMoney(kpis.totalValueUsd, "USD", locale)
      : kpis.totalValueEgp > 0
        ? formatMoney(kpis.totalValueEgp, "EGP", locale)
        : formatMoney(0, "USD", locale);

  const valueSub =
    kpis.totalValueUsd > 0 && kpis.totalValueEgp > 0
      ? formatMoney(kpis.totalValueEgp, "EGP", locale)
      : kpis.unpricedLines > 0
        ? `${kpis.unpricedLines} · ${tir(locale, "ir.value.unpriced")}`
        : tir(locale, "ir.value.basis");

  const kpiCards: {
    id: string;
    label: string;
    value: ReactNode;
    sub?: string;
    icon: typeof Wallet;
    tone: keyof typeof KPI_TONES;
  }[] = [
    {
      id: "value",
      label: tir(locale, "ir.kpi.value"),
      value: valuePrimary,
      sub: valueSub,
      icon: Wallet,
      tone: "blue",
    },
    {
      id: "skus",
      label: tir(locale, "ir.kpi.skus"),
      value: String(kpis.skuCount),
      sub: `${kpis.movementCount} · ${tir(locale, "ir.kpi.movements")}`,
      icon: Boxes,
      tone: "navy",
    },
    {
      id: "low",
      label: tir(locale, "ir.kpi.low"),
      value: String(kpis.lowStockCount),
      sub: `${kpis.outOfStockCount} · ${tir(locale, "ir.chart.health.out")}`,
      icon: AlertTriangle,
      tone: "orange",
    },
    {
      id: "slow",
      label: tir(locale, "ir.kpi.slow"),
      value: String(slowPreview),
      sub: `${tir(locale, "ir.chart.inbound")}: ${kpis.inboundQty} · ${tir(locale, "ir.chart.outbound")}: ${kpis.outboundQty}`,
      icon: PackageMinus,
      tone: "teal",
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-3">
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
          title={tir(locale, "ir.chart.movementTrend")}
          icon={<PackageSearch className="size-3.5" aria-hidden />}
          className="min-h-0 overflow-visible xl:col-span-2"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5 pt-2"
          action={
            <div className="flex rounded-md border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5">
              {(
                ["daily", "weekly", "monthly"] as InventoryTrendGranularity[]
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
          {hasTrend ? (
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
                      id="amInvInboundFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={AM_CHART_PALETTE.positive}
                        stopOpacity={0.2}
                      />
                      <stop
                        offset="100%"
                        stopColor={AM_CHART_PALETTE.positive}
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
                    tickFormatter={formatAxis}
                    tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                    domain={[0, yMax]}
                  />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="inbound"
                    name={tir(locale, "ir.chart.inbound")}
                    stroke={AM_CHART_PALETTE.positive}
                    strokeWidth={2.25}
                    fill="url(#amInvInboundFill)"
                    dot={{
                      r: 2.5,
                      strokeWidth: 0,
                      fill: AM_CHART_PALETTE.positive,
                    }}
                    activeDot={{ r: 4 }}
                    isAnimationActive={animateCharts}
                    animationDuration={480}
                  />
                  <Bar
                    dataKey="outbound"
                    name={tir(locale, "ir.chart.outbound")}
                    fill={AM_CHART_PALETTE.primary}
                    radius={[3, 3, 0, 0]}
                    maxBarSize={18}
                    opacity={0.7}
                    isAnimationActive={animateCharts}
                    animationDuration={420}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartFrame>
          ) : (
            <p className="flex flex-1 items-center justify-center py-10 text-center text-[12.5px] text-[var(--am-text-secondary)]">
              {tir(locale, "ir.chartEmpty")}
            </p>
          )}
          {hasTrend ? (
            <ul
              className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-[var(--am-text-secondary)]"
              role="list"
            >
              <li className="inline-flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full"
                  style={{ background: AM_CHART_PALETTE.positive }}
                  aria-hidden
                />
                {tir(locale, "ir.chart.inbound")}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span
                  className="size-2 rounded-sm"
                  style={{ background: AM_CHART_PALETTE.primary }}
                  aria-hidden
                />
                {tir(locale, "ir.chart.outbound")}
              </li>
            </ul>
          ) : null}
        </DashboardCard>

        <DashboardCard
          title={tir(locale, "ir.chart.stockHealth")}
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col justify-center p-3.5 pt-2"
        >
          {healthSlices.length > 0 ? (
            <DonutChartPanel
              data={healthSlices}
              legendItems={healthLegend}
              centerPrimary={String(kpis.skuCount)}
              centerSecondary={tir(locale, "ir.kpi.skus")}
              size="sm"
            />
          ) : (
            <p className="py-10 text-center text-[12.5px] text-[var(--am-text-secondary)]">
              {tir(locale, "ir.chartEmpty")}
            </p>
          )}
        </DashboardCard>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
        <DashboardCard
          title={tir(locale, "ir.chart.valueByWarehouse")}
          className="min-h-0 overflow-visible"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5 pt-2"
        >
          {warehouseBars.some((r) => r.valueUsd > 0 || r.valueEgp > 0) ? (
            <ChartFrame
              className="min-h-0 w-full flex-1"
              height={260}
              useTokenHeight={false}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={warehouseBars}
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
                      formatMoney(
                        typeof value === "number" ? value : Number(value),
                        warehouseBars.some((r) => r.valueUsd > 0)
                          ? "USD"
                          : "EGP",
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
                    dataKey={
                      warehouseBars.some((r) => r.valueUsd > 0)
                        ? "valueUsd"
                        : "valueEgp"
                    }
                    name={tir(locale, "ir.kpi.value")}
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
              {tir(locale, "ir.chartEmpty")}
            </p>
          )}
        </DashboardCard>

        <DashboardCard
          title={tir(locale, "ir.chart.topQty")}
          className="min-h-0 overflow-visible"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5 pt-2"
        >
          {topQty.length > 0 ? (
            <ChartFrame
              className="min-h-0 w-full flex-1"
              height={260}
              useTokenHeight={false}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topQty}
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
                      tir(locale, "ir.col.qty"),
                    ]}
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as
                        | { name?: string; code?: string }
                        | undefined;
                      if (!row) return "";
                      return row.code
                        ? `${row.code} · ${row.name}`
                        : (row.name ?? "");
                    }}
                    contentStyle={chartTooltipStyle}
                  />
                  <Bar
                    dataKey="value"
                    name={tir(locale, "ir.col.qty")}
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
              {tir(locale, "ir.chartEmpty")}
            </p>
          )}
        </DashboardCard>
      </div>
    </div>
  );
}
