"use client";

import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3 } from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { compactMoney } from "@/components/finance/finance-charts";
import { HUB_TOOLTIP_STYLE, type Currency } from "@/components/finance/finance-hub-ui";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tfy } from "@/i18n/fiscal-years-hub";
import { cn } from "@/lib/cn";
import type { FiscalYearMonthPoint, FiscalYearPhase } from "@/lib/fiscal-year-hub";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { FiscalYearRecord } from "@/types/fiscal-year";
import type { Locale } from "@/types/i18n";
import { dateTimeFormat } from "@/lib/intl-cache";

export function fyName(fy: Pick<FiscalYearRecord, "nameEn" | "nameAr" | "code">, locale: Locale): string {
  return (locale === "ar" ? fy.nameAr || fy.nameEn : fy.nameEn || fy.nameAr) || fy.code;
}

/** Fiscal period label; direction follows the locale (start first when reading). */
export function fyRange(fy: Pick<FiscalYearRecord, "startDate" | "endDate">, locale: Locale): string {
  return `${formatIsoDate(fy.startDate, locale)} – ${formatIsoDate(fy.endDate, locale)}`;
}

export function FiscalStatusBadge({ fy, phase }: { fy: Pick<FiscalYearRecord, "status">; phase?: FiscalYearPhase }) {
  const { locale } = useLocale();
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <StatusBadge
        tone={fy.status === "closed" ? "inventory" : "approved"}
        label={tfy(locale, fy.status === "closed" ? "fy.status.closed" : "fy.status.open")}
      />
      {phase === "current" ? <StatusBadge tone="inTransit" label={tfy(locale, "fy.phase.current")} /> : null}
      {phase === "future" ? <StatusBadge tone="pending" label={tfy(locale, "fy.phase.future")} /> : null}
    </span>
  );
}

function monthLabel(key: string, locale: Locale): string {
  return dateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    month: "short",
    year: "2-digit",
    numberingSystem: "latn",
  }).format(new Date(`${key}-01T12:00:00`));
}

function Legend({ color, label, value, line }: { color: string; label: string; value: string; line?: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span
        className={cn("shrink-0", line ? "h-[3px] w-3 rounded-full" : "size-2.5 rounded-[3px]")}
        style={{ background: color }}
        aria-hidden
      />
      <span className="text-[var(--am-text-secondary)]">{label}</span>
      <span className="tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        {value}
      </span>
    </span>
  );
}

/** Posted sales vs posted purchases per month of the fiscal year (TA2-FY-07). */
export function FiscalMonthlyChartCard({
  points,
  currency,
  title,
  action,
}: {
  points: FiscalYearMonthPoint[];
  currency: Currency;
  title?: string;
  action?: React.ReactNode;
}) {
  const { locale } = useLocale();
  const rows = points.map((p) => ({ ...p, label: monthLabel(p.key, locale) }));
  const totals = points.reduce((t, p) => ({ s: t.s + p.sales, p: t.p + p.purchases }), { s: 0, p: 0 });
  const hasSignal = points.some((p) => p.sales !== 0 || p.purchases !== 0);

  return (
    <DashboardCard
      title={title ?? tfy(locale, "fy.chart.title")}
      icon={<BarChart3 className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={action}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] font-semibold">
        <Legend color={AM_CHART_PALETTE.primary} label={tfy(locale, "fy.chart.sales")} value={formatMoney(totals.s, currency, locale)} />
        <Legend color={AM_CHART_PALETTE.warning} label={tfy(locale, "fy.chart.purchases")} value={formatMoney(totals.p, currency, locale)} />
        <Legend
          color={AM_CHART_PALETTE.positive}
          line
          label={tfy(locale, "fy.chart.net")}
          value={formatMoney(totals.s - totals.p, currency, locale)}
        />
      </div>
      {!hasSignal ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-[200px]">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[34, 58, 42, 66, 48, 72].map((h, i) => (
              <span
                key={i}
                className="flex-1 rounded-t-[3px]"
                style={{ height: `${h}%`, background: i % 2 ? AM_CHART_PALETTE.warning : AM_CHART_PALETTE.primary }}
              />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tfy(locale, "fy.chart.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 6, right: 6, left: 0, bottom: 0 }} barGap={2}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={10}
                reversed={locale === "ar"}
              />
              <YAxis
                tickFormatter={(v: number) => compactMoney(v, currency, locale)}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={locale === "ar" ? 78 : 62}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 6%, transparent)" }}
                contentStyle={HUB_TOOLTIP_STYLE}
                formatter={(value, name) => [formatMoney(Number(value) || 0, currency, locale), String(name)]}
              />
              <Bar dataKey="sales" name={tfy(locale, "fy.chart.sales")} fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
              <Bar dataKey="purchases" name={tfy(locale, "fy.chart.purchases")} fill={AM_CHART_PALETTE.warning} radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
              <Line type="monotone" dataKey="net" name={tfy(locale, "fy.chart.net")} stroke={AM_CHART_PALETTE.positive} strokeWidth={2} dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}
