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
import {
  buildSalesTrendMonths,
  type SalesTrendMonthRow,
} from "@/lib/dashboard-sales-trend";
import { formatEgp } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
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
  const [windowMonths, setWindowMonths] = useState<ChartWindow>(6);

  const months = useMemo(() => {
    void salesInvoices;
    void purchaseInvoices;
    // Stable empty until mount — avoids SSR seed vs localStorage #418.
    if (!mounted) return [] as SalesTrendMonthRow[];
    const asOf = dateRange?.end
      ? dateRange.end.toISOString().slice(0, 10)
      : undefined;
    const live = buildSalesTrendMonths(asOf);
    // Live posted docs only — never fabricate demo series when empty.
    if (!dateRange) return live;
    return live.filter((row) => {
      const [y, m] = row.key.split("-").map(Number);
      if (!y || !m) return false;
      const monthStart = new Date(Date.UTC(y, m - 1, 1));
      const monthEnd = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
      return monthEnd >= dateRange.start && monthStart <= dateRange.end;
    });
  }, [salesInvoices, purchaseInvoices, dateRange, mounted]);

  const data = useMemo(() => {
    const sliced = months.slice(-windowMonths);
    return sliced.map((row) => ({
      month: locale === "ar" ? row.labelAr : row.labelEn,
      sales: row.sales,
      // Hide flat zero profit line — only plot when a real delta exists.
      profit: row.profit !== 0 ? row.profit : null,
      profitRaw: row.profit,
    }));
  }, [locale, months, windowMonths]);

  const hasSales = useMemo(
    () => data.some((row) => row.sales > 0),
    [data],
  );
  const hasProfit = useMemo(
    () => data.some((row) => (row.profitRaw ?? 0) !== 0),
    [data],
  );

  const yMax = useMemo(() => {
    let max = 0;
    for (const row of data) {
      max = Math.max(max, row.sales, Math.abs(row.profitRaw ?? 0));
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
      headerTone="navy"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-1.5 pt-2"
      action={
        <div className="relative z-[6] flex flex-wrap items-center justify-end gap-1">
          <div className="flex rounded-md border border-white/20 bg-black/15 p-0.5">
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
                  "rounded px-2 py-1 text-[11px] font-semibold transition-colors duration-[var(--am-duration-fast)]",
                  windowMonths === item.value
                    ? "bg-white text-[var(--am-navy-900)] shadow-sm"
                    : "text-white/80 hover:bg-white/10 hover:text-white",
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
        <ChartFrame className="w-full shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
              barCategoryGap="18%"
            >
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
                wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
                iconType="circle"
                iconSize={8}
              />
              <Bar
                dataKey="sales"
                name={`${td(locale, "chart.sales")} (EGP)`}
                fill={AM_CHART_PALETTE.primary}
                radius={[4, 4, 0, 0]}
                maxBarSize={34}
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
                    r: 3,
                    strokeWidth: 0,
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
