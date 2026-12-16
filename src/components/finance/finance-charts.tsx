"use client";

import Link from "next/link";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, CheckCircle2, CircleAlert, Hourglass, PieChart as PieIcon, Scale } from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import {
  accountName,
  HUB_TOOLTIP_STYLE,
  HubEmpty,
  Segmented,
  type Currency,
} from "@/components/finance/finance-hub-ui";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tfh } from "@/i18n/finance-hub";
import { agingBucketLabel } from "@/lib/aging-bucket-label";
import { cn } from "@/lib/cn";
import type {
  AgingSummary,
  CashFlowGranularity,
  CashFlowSeriesPoint,
  CashFlowSummary,
  TreasuryAccount,
} from "@/lib/finance-hub";
import { formatCount, formatEgpCompact, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import { dateTimeFormat } from "@/lib/intl-cache";

export const ACCOUNT_COLORS = [
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.muted,
  AM_CHART_PALETTE.benchmark,
] as const;

export function compactMoney(value: number, currency: Currency, locale: Locale): string {
  if (currency === "EGP") return formatEgpCompact(value, locale);
  const abs = Math.abs(value);
  if (abs < 1_000) return formatMoney(value, "USD", locale);
  if (abs < 1_000_000) return `USD ${(value / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}K`;
  return `USD ${(value / 1_000_000).toFixed(1)}M`;
}

function bucketLabel(key: string, granularity: CashFlowGranularity, locale: Locale): string {
  if (granularity === "day") {
    const d = new Date(`${key}T12:00:00`);
    return dateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
      day: "numeric",
      month: "short",
      numberingSystem: "latn",
    }).format(d);
  }
  const d = new Date(`${key}-01T12:00:00`);
  return dateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    month: "short",
    year: "2-digit",
    numberingSystem: "latn",
  }).format(d);
}

/* ─────────────────────────── Cash flow chart ─────────────────────────── */

export function CashFlowChartCard({
  series,
  granularity,
  currency,
  title,
  action,
}: {
  series: CashFlowSeriesPoint[];
  granularity: CashFlowGranularity;
  currency: Currency;
  title?: string;
  action?: React.ReactNode;
}) {
  const { locale } = useLocale();
  const rows = series.map((p) => ({
    label: bucketLabel(p.key, granularity, locale),
    inflows: p.inflows,
    outflows: p.outflows,
    net: p.net,
  }));
  const hasSignal = series.some((p) => p.inflows !== 0 || p.outflows !== 0);
  const totals = series.reduce((t, p) => ({ in: t.in + p.inflows, out: t.out + p.outflows }), { in: 0, out: 0 });

  return (
    <DashboardCard
      title={title ?? tfh(locale, "fh.flow.title")}
      icon={<BarChart3 className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={action}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] font-semibold">
        <LegendDot color={AM_CHART_PALETTE.positive} label={tfh(locale, "fh.flow.in")} value={formatMoney(totals.in, currency, locale)} />
        <LegendDot color={AM_CHART_PALETTE.negative} label={tfh(locale, "fh.flow.out")} value={formatMoney(totals.out, currency, locale)} />
        <LegendDot
          color={AM_CHART_PALETTE.primary}
          line
          label={tfh(locale, "fh.flow.net")}
          value={formatMoney(totals.in - totals.out, currency, locale)}
        />
      </div>
      {!hasSignal ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 54, 38, 62, 44, 70].map((h, i) => (
              <span
                key={i}
                className="flex-1 rounded-t-[3px]"
                style={{ height: `${h}%`, background: i % 2 ? AM_CHART_PALETTE.negative : AM_CHART_PALETTE.positive }}
              />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tfh(locale, "fh.flow.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-[180px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 6, right: 6, left: 0, bottom: 0 }} barGap={2}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={14}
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
              <Bar
                dataKey="inflows"
                name={tfh(locale, "fh.flow.in")}
                fill={AM_CHART_PALETTE.positive}
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
                isAnimationActive={false}
              />
              <Bar
                dataKey="outflows"
                name={tfh(locale, "fh.flow.out")}
                fill={AM_CHART_PALETTE.negative}
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="net"
                name={tfh(locale, "fh.flow.net")}
                stroke={AM_CHART_PALETTE.primary}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

function LegendDot({ color, label, value, line }: { color: string; label: string; value: string; line?: boolean }) {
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

/* ─────────────────────────── Cash position (TA2-CFM-03) ─────────────────────────── */

export function CashPositionCard({ summary, action }: { summary: CashFlowSummary; action?: React.ReactNode }) {
  const { locale } = useLocale();
  const m = (v: number) => formatMoney(v, summary.currency, locale);
  const financingNet = summary.financingIn - summary.financingOut;
  const adjustmentsNet = summary.adjustmentsIn - summary.adjustmentsOut;
  const rows: { id: string; label: string; value: number; sign: "+" | "−" | "±" }[] = [
    { id: "collections", label: tfh(locale, "fh.pos.collections"), value: summary.collections, sign: "+" },
    { id: "payments", label: tfh(locale, "fh.pos.payments"), value: summary.payments, sign: "−" },
  ];
  if (Math.abs(summary.expenses) > 0.004) rows.push({ id: "expenses", label: tfh(locale, "fh.pos.expenses"), value: summary.expenses, sign: "−" });
  if (Math.abs(financingNet) > 0.004) rows.push({ id: "financing", label: tfh(locale, "fh.pos.financing"), value: financingNet, sign: "±" });
  if (Math.abs(adjustmentsNet) > 0.004) rows.push({ id: "adjustments", label: tfh(locale, "fh.pos.adjustments"), value: adjustmentsNet, sign: "±" });
  const generalNet = summary.generalIn - summary.generalOut;
  if (Math.abs(generalNet) > 0.004) rows.push({ id: "general", label: tfh(locale, "fh.pos.general"), value: generalNet, sign: "±" });

  return (
    <DashboardCard
      title={tfh(locale, "fh.pos.title")}
      icon={<Scale className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-between gap-2 p-3"
      action={action}
    >
      <dl className="flex flex-col text-[12.5px]">
        <div className="flex items-center justify-between gap-3 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-2">
          <dt className="font-semibold text-[var(--am-text-secondary)]">{tfh(locale, "fh.pos.opening")}</dt>
          <dd className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
            {m(summary.opening)}
          </dd>
        </div>
        {rows.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-3 border-b border-dashed border-[var(--am-border-default)] px-2.5 py-1.5 last:border-b-0">
            <dt className="flex min-w-0 items-center gap-1.5 text-[var(--am-text-secondary)]">
              <span
                className={cn(
                  "inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                  r.sign === "+"
                    ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,transparent)] text-[var(--am-success-600)]"
                    : r.sign === "−"
                      ? "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,transparent)] text-[var(--am-danger-600)]"
                      : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
                )}
                aria-hidden
              >
                {r.sign}
              </span>
              <span className="truncate">{r.label}</span>
            </dt>
            <dd className="font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
              {m(r.value)}
            </dd>
          </div>
        ))}
        <div className="mt-1 flex items-center justify-between gap-3 rounded-[8px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-2.5 py-2">
          <dt className="font-bold text-[var(--am-text-primary)]">{tfh(locale, "fh.pos.closing")}</dt>
          <dd className="text-[14px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
            {m(summary.closing)}
          </dd>
        </div>
      </dl>
      <div className="flex flex-col gap-1 text-[11px]">
        {summary.transferIn + summary.transferOut > 0.004 ? (
          <p className="flex items-center justify-between gap-2 text-[var(--am-text-muted)]">
            <span>{tfh(locale, "fh.pos.transfers")}</span>
            <span className="tabular-nums" dir="ltr">
              {m(summary.transferIn)} / {m(summary.transferOut)}
            </span>
          </p>
        ) : null}
        <p
          className={cn(
            "flex items-center gap-1.5 font-semibold",
            summary.reconciled ? "text-[var(--am-success-600)]" : "text-[var(--am-warning-600)]",
          )}
        >
          {summary.reconciled ? <CheckCircle2 className="size-3.5" aria-hidden /> : <CircleAlert className="size-3.5" aria-hidden />}
          {tfh(locale, summary.reconciled ? "fh.pos.reconciled" : "fh.pos.unreconciled")}
        </p>
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Treasury donut ─────────────────────────── */

export interface DonutAccount {
  account: TreasuryAccount;
  value: number;
}

export function TreasuryDonutCard({
  accounts,
  currency,
  title,
}: {
  /** Accounts already filtered to `currency` with a positive balance. */
  accounts: TreasuryAccount[];
  currency: Currency;
  title?: string;
}) {
  const { locale } = useLocale();
  const funded = accounts.filter((a) => a.balance > 0.004).sort((a, b) => b.balance - a.balance);
  const total = funded.reduce((s, a) => s + a.balance, 0);
  const slices = funded.map((a, i) => ({
    id: a.id,
    name: `${a.code} · ${accountName(a, locale)}`,
    value: a.balance,
    color: ACCOUNT_COLORS[i % ACCOUNT_COLORS.length]!,
  }));
  return (
    <DashboardCard
      title={title ?? tfh(locale, "fh.dist.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
      action={<span className="text-[11px] font-bold text-[var(--am-text-secondary)]">{currency}</span>}
    >
      {slices.length === 0 ? (
        <HubEmpty icon={PieIcon} message={tfh(locale, "fh.dist.empty")} compact />
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: (
              <span dir="ltr">{formatShare(total > 0 ? (s.value / total) * 100 : 0, locale)}</span>
            ),
          }))}
          centerPrimary={compactMoney(total, currency, locale)}
          centerSecondary={`${formatCount(slices.length, locale)} ${tfh(locale, "fh.dist.center")}`}
          tooltipFormatter={(value) => formatMoney(value, currency, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Aging ─────────────────────────── */

const BUCKET_COLORS: Record<string, string> = {
  not_due: AM_CHART_PALETTE.positive,
  d1_30: AM_CHART_PALETTE.primary,
  d31_60: AM_CHART_PALETTE.warning,
  d61_90: "color-mix(in srgb, var(--am-chart-warning) 45%, var(--am-chart-negative))",
  d90_plus: AM_CHART_PALETTE.negative,
};

export function AgingBars({ summary, currency }: { summary: AgingSummary; currency: Currency }) {
  const { locale } = useLocale();
  const max = Math.max(...summary.buckets.map((b) => b.amount[currency]), 0);
  return (
    <ul className="flex flex-col gap-2">
      {summary.buckets.map((b) => {
        const v = b.amount[currency];
        const pct = max > 0 ? (v / max) * 100 : 0;
        return (
          <li key={b.bucket} className="grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-2 text-[12px]">
            <span className="font-bold text-[var(--am-text-secondary)]" dir="ltr">
              {agingBucketLabel(b.bucket, locale)}
            </span>
            <span className="h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
              <span
                className="block h-full rounded-full am-transition-colors"
                style={{ width: `${Math.max(pct, v > 0 ? 3 : 0)}%`, background: BUCKET_COLORS[b.bucket] }}
              />
            </span>
            <span className="min-w-[5.5rem] text-end font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
              {formatMoney(v, currency, locale)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function AgingCard({
  ar,
  ap,
  mode,
  onMode,
  currency,
  asOf,
}: {
  ar: AgingSummary;
  ap: AgingSummary;
  mode: "ar" | "ap";
  onMode: (m: "ar" | "ap") => void;
  currency: Currency;
  asOf: string;
}) {
  const { locale } = useLocale();
  const summary = mode === "ar" ? ar : ap;
  const share = summary.overdueShare[currency];
  return (
    <DashboardCard
      title={tfh(locale, "fh.aging.title")}
      icon={<Hourglass className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
      action={
        <Segmented
          size="sm"
          value={mode}
          onChange={onMode}
          ariaLabel={tfh(locale, "fh.aging.title")}
          options={[
            { id: "ar", label: tfh(locale, "fh.aging.ar") },
            { id: "ap", label: tfh(locale, "fh.aging.ap") },
          ]}
        />
      }
    >
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[var(--am-text-muted)]">
            {tfh(locale, "fh.aging.asOf")} <span dir="ltr">{formatIsoDate(asOf, locale)}</span>
          </p>
          <p className="text-[18px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
            {formatMoney(summary.total[currency], currency, locale)}
          </p>
        </div>
        <div className="text-end">
          <p
            className={cn(
              "text-[13px] font-extrabold tabular-nums",
              share && share > 0.3 ? "text-[var(--am-danger-600)]" : "text-[var(--am-warning-600)]",
            )}
            dir="ltr"
          >
            {share == null ? "—" : formatShare(share * 100, locale)}
          </p>
          <p className="text-[11px] text-[var(--am-text-muted)]">{tfh(locale, "fh.aging.overdueShare")}</p>
        </div>
      </div>
      {summary.total[currency] <= 0.004 ? (
        <HubEmpty icon={Hourglass} message={tfh(locale, "fh.aging.empty")} compact />
      ) : (
        <AgingBars summary={summary} currency={currency} />
      )}
      <Link
        href={mode === "ar" ? "/customer-balances" : "/supplier-balances"}
        className="am-focus-ring mt-auto self-start text-[12px] font-bold text-[var(--am-blue-700)] hover:underline"
      >
        {tfh(locale, "fh.viewAll")} · {formatCount(summary.documents, locale)} {tfh(locale, "fh.aging.docs")}
      </Link>
    </DashboardCard>
  );
}
