"use client";

import { ChartColumn } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { td } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateString } from "@/lib/date-range";
import {
  buildSalesTrendMonths,
  type SalesTrendMonthRow,
} from "@/lib/dashboard-sales-trend";
import { formatEgp } from "@/lib/format";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { useItems } from "@/lib/items-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

type ChartWindow = 1 | 3 | 6 | 12;

function formatAxis(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(value);
}

export function SalesTrendChart({
  dateRange,
}: {
  dateRange?: DateRangeValue;
}) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const salesInvoices = useSalesInvoices();
  const purchaseInvoices = usePurchaseInvoices();
  // Returns, item costs and FX all feed sales-net and gross profit.
  const salesReturns = useSalesReturns();
  const items = useItems();
  const fxRates = useExchangeRates();
  const [windowMonths, setWindowMonths] = useState<ChartWindow>(6);

  const months = useMemo(() => {
    void salesInvoices;
    void purchaseInvoices;
    void salesReturns;
    void items;
    void fxRates;
    // Stable empty until mount — avoids SSR seed vs localStorage #418.
    if (!mounted) return [] as SalesTrendMonthRow[];
    const asOf = dateRange?.end
      ? isoDateString(dateRange.end)
      : undefined;
    // Use period end as as-of; window buttons (1/3/6/12) control depth.
    // Do not clip months to the KPI date-range — matches client reference
    // monthly trend (independent 6-month ribbon).
    return buildSalesTrendMonths(asOf);
  }, [salesInvoices, purchaseInvoices, salesReturns, items, fxRates, dateRange, mounted]);

  const data = useMemo(() => {
    const sliced = months.slice(-windowMonths);
    return sliced.map((row) => ({
      month: locale === "ar" ? row.labelAr : row.labelEn,
      sales: row.sales,
      // Hide flat zero profit line — only plot when a real delta exists.
      profit: row.profit != null && row.profit !== 0 ? row.profit : null,
      profitRaw: row.profit,
    }));
  }, [locale, months, windowMonths]);

  const hasSales = useMemo(
    () => data.some((row) => (row.sales ?? 0) > 0),
    [data],
  );
  const hasProfit = useMemo(
    () => data.some((row) => (row.profitRaw ?? 0) !== 0),
    [data],
  );

  const yMax = useMemo(() => {
    let max = 0;
    for (const row of data) {
      max = Math.max(max, row.sales ?? 0, Math.abs(row.profitRaw ?? 0));
    }
    if (max <= 0) return 1000;
    const padded = max * 1.18;
    const step =
      padded > 2_000_000 ? 1_000_000 : padded > 500_000 ? 250_000 : 100_000;
    return Math.ceil(padded / step) * step;
  }, [data]);

  const windows: { value: ChartWindow; label: string }[] = [
    { value: 1, label: td(locale, "chart.window1m") },
    { value: 3, label: td(locale, "chart.window3m") },
    { value: 6, label: td(locale, "chart.window6m") },
    { value: 12, label: td(locale, "chart.window1y") },
  ];

  return (
    <DashboardCard
      title={td(locale, "chart.salesTrend")}
      href="/reports/sales"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "chart.salesTrend")}`}
      icon={<ChartColumn className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-1.5 pt-2"
      action={
        <div className="relative z-[6] flex flex-wrap items-center justify-end gap-1">
          <div className="flex rounded-[8px] border border-[color-mix(in_srgb,var(--am-blue-700)_22%,var(--am-border-default))] bg-[var(--am-surface-page)] p-0.5">
            {windows.map((item) => (
              <button
                key={item.value}
                type="button"
                data-active={windowMonths === item.value ? "true" : undefined}
                onClick={(event) => {
                  event.stopPropagation();
                  setWindowMonths(item.value);
                }}
                className={cn(
                  "rounded-[6px] px-2.5 py-1 text-[11px] font-semibold transition-colors duration-[var(--am-duration-fast)]",
                  windowMonths === item.value
                    ? "bg-[var(--am-navy-800)] text-white shadow-sm"
                    : "text-[var(--am-text-secondary)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_8%,transparent)] hover:text-[var(--am-text-primary)]",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      }
    >
      {!hasSales ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-col items-center justify-center gap-2 px-4 text-center lg:min-h-[var(--am-chart-h-desktop)]">
          <div className="flex h-16 w-full max-w-[220px] items-end justify-between gap-1.5 opacity-35">
            {[38, 62, 48, 78, 55, 70].map((h, i) => (
              <span
                key={i}
                className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]"
                style={{ height: `${h}%` }}
                aria-hidden
              />
            ))}
          </div>
          <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">
            {td(locale, "chart.salesEmpty")}
          </p>
        </div>
      ) : (
        <ChartFrame
          useTokenHeight={false}
          className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0"
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
              barCategoryGap="30%"
            >
              <defs>
                <linearGradient id="am-trend-bar" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    style={{
                      stopColor: `color-mix(in srgb, ${AM_CHART_PALETTE.primary} 62%, white)`,
                    }}
                  />
                  <stop
                    offset="100%"
                    style={{ stopColor: AM_CHART_PALETTE.primary }}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke={AM_CHART_PALETTE.grid}
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                dy={4}
              />
              <YAxis
                tickFormatter={formatAxis}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={42}
                domain={[0, yMax]}
                interval="preserveStartEnd"
              />
              <Tooltip
                formatter={(value, name) => {
                  if (value == null || value === "") return ["—", String(name)];
                  return [
                    formatEgp(
                      typeof value === "number" ? value : Number(value),
                      locale,
                    ),
                    String(name),
                  ];
                }}
                contentStyle={{
                  borderRadius: 8,
                  border: "1px solid var(--am-border-default)",
                  background: "var(--am-surface-raised)",
                  color: "var(--am-text-primary)",
                  fontSize: 12,
                  boxShadow: "var(--am-shadow-sm)",
                }}
              />
              <Legend
                verticalAlign="top"
                align="center"
                wrapperStyle={{ fontSize: 11.5, paddingBottom: 6, fontWeight: 600 }}
                iconType="circle"
                iconSize={8}
              />
              <Bar
                dataKey="sales"
                name={`${td(locale, "chart.sales")} (EGP)`}
                fill="url(#am-trend-bar)"
                radius={[5, 5, 0, 0]}
                maxBarSize={30}
              />
              {hasProfit ? (
                <Line
                  type="monotone"
                  dataKey="profit"
                  name={`${td(locale, "chart.profit")} (EGP)`}
                  stroke={AM_CHART_PALETTE.positive}
                  strokeWidth={2.25}
                  connectNulls={false}
                  dot={{
                    r: 4,
                    strokeWidth: 2,
                    stroke: "var(--am-surface-raised)",
                    fill: AM_CHART_PALETTE.positive,
                  }}
                  activeDot={{ r: 4 }}
                />
              ) : null}
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}
