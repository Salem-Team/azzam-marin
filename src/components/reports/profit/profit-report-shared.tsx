"use client";

import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgePercent,
  Banknote,
  CircleAlert,
  Coins,
  Gauge,
  Layers,
  LineChart as LineChartIcon,
  PackageX,
  PercentCircle,
  Scale,
  ShieldOff,
  TrendingDown,
  TrendingUp,
  Wrench,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import type { FinKpi } from "@/components/reports/financial/fin-shared";
import { useReportActions } from "@/components/reports/sales/sales-report-actions";
import {
  EmptyState,
  RankedListCard,
  SegmentedControl,
  TOOLTIP_STYLE,
  axisCompact,
  money,
  moneyCompact,
  periodLabel,
  useSalesReportData,
  type RankedRow,
} from "@/components/reports/sales/sales-report-shared";
import { RecordCardLink } from "@/components/ui/record-row";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tc, type CatalogKey } from "@/i18n/catalog";
import { tprh, type ProfitReportsHubKey } from "@/i18n/profit-reports-hub";
import { useBrands } from "@/lib/brands-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount, formatShare } from "@/lib/format";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useItemSupplierLinks } from "@/lib/item-suppliers-store";
import { getItemById } from "@/lib/items-store";
import {
  BRAND_NONE,
  changePts,
  profitBrandHref,
  profitCategoryHref,
  profitRankValue,
  profitReportsHref,
  type LossLine,
  type CostGapRow,
  type NetProfitStatus,
  type ProfitCostBasis,
  type ProfitReport,
  type ProfitReportQuery,
  type ProfitRowBase,
  type ProfitSeriesPoint,
  type ProfitTotals,
  type ReportCurrency,
  type SalesGranularity,
} from "@/lib/profit-reports-hub";
import { salesInvoiceDetailsHref } from "@/lib/record-routes";
import { salesCustomerName } from "@/lib/sales-invoices-hub";
import { changePct } from "@/lib/sales-reports-hub";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/* ───────────────────────── Data / permissions ───────────────────────── */

/**
 * Every store the profit reports read (sales stores + brand / supplier
 * attribution). `token` changes on any write so selectors recompute.
 */
export function useProfitReportData(): { ready: boolean; token: readonly unknown[] } {
  const sales = useSalesReportData();
  const brands = useBrands();
  const shipments = useImportShipments();
  const links = useItemSupplierLinks();
  const suppliers = useSuppliers();
  const token = useMemo(
    () => [...sales.token, brands, shipments, links, suppliers] as const,
    [sales.token, brands, shipments, links, suppliers],
  );
  return { ready: sales.ready, token };
}

/** TA2-CVP-01-01 — item cost / COGS visibility (browser mask only). */
export function useCanSeeCost(): boolean {
  const mounted = useClientMounted();
  return mounted ? canViewCostClass("item_cost") : true;
}

/** TA2-CVP-01-03 — supplier profitability visibility (browser mask only). */
export function useCanSeeSupplierProfit(): boolean {
  const mounted = useClientMounted();
  return mounted ? canViewCostClass("supplier_commercial") && canViewCostClass("profitability") : true;
}

/* ───────────────────────── Labels ───────────────────────── */

export function categoryLabel(locale: Locale, id: string): string {
  return tc(locale, `items.category.${id}` as CatalogKey) || id;
}

export function brandLabel(locale: Locale, row: { brandKey: string; nameEn: string; nameAr: string }): string {
  if (row.brandKey === BRAND_NONE) return tprh(locale, "prh.brand.none");
  return (locale === "ar" ? row.nameAr || row.nameEn : row.nameEn || row.nameAr) || row.brandKey;
}

export function basisLabel(locale: Locale, b: ProfitCostBasis): string {
  return tprh(locale, `prh.basis.${b}` as ProfitReportsHubKey);
}

export function granularityLabel(locale: Locale, g: SalesGranularity): string {
  return tprh(locale, `prh.g.${g}` as ProfitReportsHubKey);
}

export function pct(value: number | null, locale: Locale): string {
  return value == null ? "—" : formatShare(Math.round(value * 10) / 10, locale);
}

/* ───────────────────────── KPIs ───────────────────────── */

/** Change in margin points between two periods. */
export function PtsChip({ value }: { value: number | null }) {
  const { locale } = useLocale();
  if (value == null) return null;
  const flat = Math.abs(value) < 0.05;
  const up = value > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums",
        flat
          ? "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]"
          : up
            ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
            : "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
      )}
      dir="ltr"
      title={tprh(locale, "prh.kpi.vsPrev")}
    >
      {flat ? null : <Icon className="size-3" aria-hidden />}
      {Math.abs(value).toFixed(1)} {tprh(locale, "prh.kpi.pts")}
    </span>
  );
}

/** Change % chip (money / counts). */
export function ChangeChip({ value }: { value: number | null }) {
  const { locale } = useLocale();
  if (value == null) return null;
  const flat = Math.abs(value) < 0.05;
  const up = value > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums",
        flat
          ? "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]"
          : up
            ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
            : "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
      )}
      dir="ltr"
      title={tprh(locale, "prh.kpi.vsPrev")}
    >
      {flat ? null : <Icon className="size-3" aria-hidden />}
      {formatShare(Math.abs(value), locale)}
    </span>
  );
}

/**
 * Hub / dashboard KPI strip (TA-11-03 / TA2-PFD-03-01): net sales, COGS,
 * gross profit, margin + markup, cost coverage, net profit (honest state).
 */
export function profitKpis(
  report: ProfitReport | null,
  prev: ProfitReport | null,
  locale: Locale,
  canSeeCost: boolean,
): FinKpi[] {
  const t = report?.totals;
  const p = prev?.totals;
  const c = report?.filters.currency ?? "USD";
  const m = (v: number) => money(v, c, locale);
  const dash = "—";
  const hasSales = Boolean(t && (t.invoiceCount > 0 || t.returns > 0));
  return [
    {
      id: "net",
      icon: TrendingUp,
      tone: "blue",
      label: tprh(locale, "prh.kpi.netSales"),
      value: t ? m(t.netSales) : dash,
      footer: tprh(locale, "prh.kpi.netSalesFoot"),
      footerEnd: t && p ? <ChangeChip value={changePct(t.netSales, p.netSales)} /> : undefined,
    },
    {
      id: "cogs",
      icon: Coins,
      tone: "orange",
      label: tprh(locale, "prh.kpi.cogs"),
      value: !t ? dash : !canSeeCost ? tprh(locale, "prh.masked") : t.cogs == null ? dash : m(t.cogs),
      footer: !t || !canSeeCost ? "" : t.costIncomplete ? tprh(locale, "prh.kpi.costIncomplete") : tprh(locale, "prh.kpi.cogsFoot"),
    },
    {
      id: "gp",
      icon: PercentCircle,
      tone: t?.grossProfit != null && t.grossProfit < 0 ? "red" : "green",
      label: tprh(locale, "prh.kpi.profit"),
      value: !t ? dash : t.grossProfit == null ? dash : m(t.grossProfit),
      footer: !t
        ? ""
        : t.grossProfit == null
          ? !t.costIncomplete
            ? ""
            : t.costedNetSales !== 0
              ? `${tprh(locale, "prh.kpi.costedOnly")}: ${m(t.costedProfit)}`
              : tprh(locale, "prh.kpi.costIncomplete")
          : `${formatCount(t.invoiceCount, locale)} ${tprh(locale, "prh.col.invoices")}`,
      footerEnd: t?.grossProfit != null && p?.grossProfit != null ? <ChangeChip value={changePct(t.grossProfit, p.grossProfit)} /> : undefined,
    },
    {
      id: "margin",
      icon: BadgePercent,
      tone: "purple",
      label: tprh(locale, "prh.kpi.margin"),
      value: t ? pct(t.grossMarginPct, locale) : dash,
      footer: t ? `${tprh(locale, "prh.kpi.markup")} ${pct(t.markupPct, locale)}` : "",
      footerEnd: t && p ? <PtsChip value={changePts(t.grossMarginPct, p.grossMarginPct)} /> : undefined,
    },
    {
      id: "coverage",
      icon: Gauge,
      tone: t && t.costIncomplete ? "orange" : "green",
      label: tprh(locale, "prh.kpi.coverage"),
      value: t && hasSales ? formatShare(Math.round(t.coveragePct * 10) / 10, locale) : dash,
      footer: !t || !hasSales
        ? ""
        : t.uncostedItems > 0
          ? `${formatCount(t.uncostedItems, locale)} ${tprh(locale, "prh.kpi.coverageFoot")}`
          : tprh(locale, "prh.kpi.coverageFull"),
    },
    {
      id: "netProfit",
      icon: Banknote,
      tone: "purple",
      label: tprh(locale, "prh.kpi.net"),
      value: report?.net.available ? m(report.net.netProfit) : dash,
      footer: !report
        ? ""
        : report.net.available
          ? tprh(locale, "prh.kpi.netFoot")
          : report.net.reason === "cost_incomplete"
            ? tprh(locale, "prh.kpi.netNeedsCost")
            : report.net.reason === "scoped"
              ? tprh(locale, "prh.kpi.netScoped")
              : tprh(locale, "prh.kpi.netFx"),
    },
  ];
}

/* ───────────────────────── Restricted ───────────────────────── */

/** TA2-CVP-02-04 — honest denied state instead of zeros. */
export function ProfitRestricted() {
  const { locale } = useLocale();
  return (
    <section className="relative z-[1] flex flex-col items-center justify-center gap-2.5 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-4 py-16 text-center shadow-[var(--am-shadow-card)]">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]">
        <ShieldOff className="size-6" aria-hidden />
      </span>
      <p className="text-[13.5px] font-semibold text-[var(--am-text-primary)]">{tprh(locale, "prh.restricted.title")}</p>
      <p className="text-[11.5px] text-[var(--am-text-muted)]">{tprh(locale, "prh.restricted.note")}</p>
    </section>
  );
}

/** Masked KPI tiles for restricted roles (values hidden, never zero). */
export function maskedKpis(locale: Locale): FinKpi[] {
  const hidden = tprh(locale, "prh.masked");
  return [
    { id: "net", icon: TrendingUp, tone: "blue", label: tprh(locale, "prh.kpi.netSales"), value: hidden },
    { id: "gp", icon: PercentCircle, tone: "green", label: tprh(locale, "prh.kpi.profit"), value: hidden },
    { id: "margin", icon: BadgePercent, tone: "purple", label: tprh(locale, "prh.kpi.margin"), value: hidden },
    { id: "netProfit", icon: Banknote, tone: "purple", label: tprh(locale, "prh.kpi.net"), value: hidden },
  ];
}

/* ───────────────────────── Cells ───────────────────────── */

export function ProfitAmount({ row, currency }: { row: Pick<ProfitTotals, "grossProfit" | "costIncomplete" | "costedNetSales">; currency: ReportCurrency }) {
  const { locale } = useLocale();
  if (row.grossProfit == null) {
    return (
      <span className="inline-flex items-center gap-1 text-[var(--am-text-muted)]" title={tprh(locale, "prh.kpi.costIncomplete")}>
        —
        {row.costIncomplete ? <CircleAlert className="size-3 text-[var(--am-warning-600)]" aria-hidden /> : null}
      </span>
    );
  }
  return (
    <span dir="ltr" className={row.grossProfit < 0 ? "font-semibold text-[var(--am-danger-600)]" : "font-semibold text-[var(--am-success-600)]"}>
      {money(row.grossProfit, currency, locale)}
    </span>
  );
}

export function SignedAmount({ value, currency, strong }: { value: number | null; currency: ReportCurrency; strong?: boolean }) {
  const { locale } = useLocale();
  if (value == null) return <span className="text-[var(--am-text-muted)]">—</span>;
  return (
    <span
      dir="ltr"
      className={cn(value < 0 ? "text-[var(--am-danger-600)]" : strong ? "text-[var(--am-text-primary)]" : undefined, strong && "font-bold")}
    >
      {money(value, currency, locale)}
    </span>
  );
}

export function PctCell({ value }: { value: number | null }) {
  const { locale } = useLocale();
  if (value == null) return <span className="text-[var(--am-text-muted)]">—</span>;
  return (
    <span dir="ltr" className={cn("tabular-nums", value < 0 && "text-[var(--am-danger-600)]")}>
      {pct(value, locale)}
    </span>
  );
}

export function BasisBadge({ basis }: { basis: ProfitCostBasis }) {
  const { locale } = useLocale();
  return (
    <span
      className={cn(
        "inline-flex max-w-full truncate rounded-full px-2 py-0.5 text-[10.5px] font-semibold leading-4",
        basis === "missing"
          ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
          : basis === "last_landed"
            ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
            : "bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
      )}
    >
      {basisLabel(locale, basis)}
    </span>
  );
}

/** Opens the item edit popup so a missing cost can be fixed in place (never a fake save). */
export function FixCostButton({ itemId, compact = false }: { itemId: string; compact?: boolean }) {
  const { locale } = useLocale();
  const actions = useReportActions();
  const canSeeCost = useCanSeeCost();
  if (!canSeeCost) return null;
  return (
    <button
      type="button"
      data-row-ignore=""
      className={cn(
        "am-focus-ring relative z-[2] inline-flex shrink-0 items-center gap-1 rounded-[7px] border border-[color-mix(in_srgb,var(--am-warning-600)_40%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] font-bold text-[var(--am-warning-600)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))]",
        compact ? "h-7 px-2 text-[11px]" : "h-8 px-2.5 text-[12px]",
      )}
      onClick={() => {
        const item = getItemById(itemId);
        if (item) actions.editItem(item);
      }}
      title={tprh(locale, "prh.gaps.fix")}
    >
      <Wrench className="size-3.5" aria-hidden />
      {tprh(locale, "prh.gaps.fix")}
    </button>
  );
}

/* ───────────────────────── Notes ───────────────────────── */

export function ProfitNotes({ report }: { report: ProfitReport }) {
  const { locale } = useLocale();
  const chips: { id: string; tone: "warn" | "info"; text: string }[] = [];
  if (report.fxMissing > 0) {
    chips.push({ id: "fx", tone: "warn", text: `${formatCount(report.fxMissing, locale)} ${tprh(locale, "prh.fxMissing")}` });
  }
  if (report.totals.costIncomplete) chips.push({ id: "cost", tone: "warn", text: tprh(locale, "prh.kpi.costIncomplete") });
  if (report.totals.invoiceCount > 0) chips.push({ id: "est", tone: "info", text: tprh(locale, "prh.note.estimate") });
  if (!report.net.available) chips.push({ id: "net", tone: "info", text: tprh(locale, "prh.note.net") });
  if (chips.length === 0) return null;
  return (
    <ul className="relative z-[1] flex flex-wrap gap-1.5" role="list">
      {chips.map((c) => (
        <li
          key={c.id}
          role={c.tone === "warn" ? "status" : undefined}
          className={cn(
            "flex min-w-0 items-start gap-1.5 rounded-[9px] border px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--am-text-primary)]",
            c.tone === "warn"
              ? "border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))]"
              : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)]",
          )}
        >
          <CircleAlert className={cn("mt-px size-3.5 shrink-0", c.tone === "warn" ? "text-[var(--am-warning-600)]" : "text-[var(--am-blue-700)]")} aria-hidden />
          <span className="min-w-0">{c.text}</span>
        </li>
      ))}
    </ul>
  );
}

/* ───────────────────────── Trend ───────────────────────── */

/**
 * Gross profit bars + margin % line (TA2-PFD-01). Buckets with incomplete
 * cost show the costed-lines profit in a muted tone — never as full profit.
 */
export function ProfitTrendCard({
  series,
  currency,
  granularity,
  granularities,
  onGranularity,
  onOpen,
  activeKey,
  title,
}: {
  series: readonly ProfitSeriesPoint[];
  currency: ReportCurrency;
  granularity: SalesGranularity;
  granularities?: readonly SalesGranularity[];
  onGranularity?: (g: SalesGranularity) => void;
  onOpen?: (key: string) => void;
  activeKey?: string;
  title?: string;
}) {
  const { locale } = useLocale();
  const rtl = locale === "ar";
  const data = series.map((p) => ({
    key: p.key,
    label: periodLabel(p.key, locale, "short"),
    full: periodLabel(p.key, locale),
    profit: p.grossProfit ?? (p.costIncomplete ? p.costedProfit : 0),
    partial: p.grossProfit == null && p.costIncomplete,
    margin: p.grossMarginPct == null ? null : Math.round(p.grossMarginPct * 10) / 10,
  }));
  const hasData = series.some((p) => p.invoiceCount > 0 || p.netSales !== 0);
  const hasPartial = data.some((d) => d.partial);
  const legend = (
    <span className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
      <span className="inline-flex items-center gap-1">
        <span className="size-2 rounded-sm" style={{ background: AM_CHART_PALETTE.positive }} aria-hidden />
        {tprh(locale, "prh.trend.profit")}
      </span>
      {hasPartial ? (
        <span className="inline-flex items-center gap-1">
          <span className="size-2 rounded-sm" style={{ background: AM_CHART_PALETTE.muted }} aria-hidden />
          {tprh(locale, "prh.trend.costed")}
        </span>
      ) : null}
      <span className="inline-flex items-center gap-1">
        <span className="h-0.5 w-3 rounded-full" style={{ background: AM_CHART_PALETTE.warning }} aria-hidden />
        {tprh(locale, "prh.trend.margin")}
      </span>
    </span>
  );
  return (
    <DashboardCard
      title={title ?? tprh(locale, "prh.trend.title")}
      icon={<LineChartIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        granularities && onGranularity ? (
          <SegmentedControl
            value={granularity}
            onChange={onGranularity}
            label={tprh(locale, "prh.col.period")}
            options={granularities.map((g) => ({ id: g, label: granularityLabel(locale, g) }))}
          />
        ) : undefined
      }
    >
      {!hasData ? (
        <EmptyState message={tprh(locale, "prh.trend.empty")} className="min-h-[var(--am-chart-h-mobile)]" />
      ) : (
        <>
          <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={14}
                  reversed={rtl}
                />
                <YAxis
                  yAxisId="money"
                  tickFormatter={axisCompact}
                  tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                  width={46}
                  orientation={rtl ? "right" : "left"}
                />
                <YAxis
                  yAxisId="pct"
                  tickFormatter={(v: number) => `${Math.round(v)}%`}
                  tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                  width={38}
                  orientation={rtl ? "left" : "right"}
                />
                <Tooltip
                  cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 7%, transparent)" }}
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(_, payload) => (payload?.[0]?.payload as { full?: string } | undefined)?.full ?? ""}
                  formatter={(value, name, item) => {
                    if (name === "margin") return [value == null ? "—" : `${value}%`, tprh(locale, "prh.trend.margin")];
                    const partial = (item?.payload as { partial?: boolean } | undefined)?.partial;
                    return [money(Number(value), currency, locale), partial ? tprh(locale, "prh.trend.costed") : tprh(locale, "prh.trend.profit")];
                  }}
                />
                <Bar
                  yAxisId="money"
                  dataKey="profit"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={34}
                  className={onOpen ? "cursor-pointer" : undefined}
                  onClick={(d) => {
                    const key = (d as { payload?: { key?: string } }).payload?.key;
                    if (key && onOpen) onOpen(key);
                  }}
                >
                  {data.map((p) => (
                    <Cell
                      key={p.key}
                      fill={p.partial ? AM_CHART_PALETTE.muted : p.profit < 0 ? AM_CHART_PALETTE.negative : AM_CHART_PALETTE.positive}
                      fillOpacity={activeKey && activeKey !== p.key ? 0.45 : 1}
                    />
                  ))}
                </Bar>
                <Line
                  yAxisId="pct"
                  type="monotone"
                  dataKey="margin"
                  stroke={AM_CHART_PALETTE.warning}
                  strokeWidth={2}
                  connectNulls={false}
                  dot={{ r: 2.5, strokeWidth: 0, fill: AM_CHART_PALETTE.warning }}
                  activeDot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartFrame>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {legend}
            {onOpen ? <span className="text-[10.5px] font-medium text-[var(--am-text-muted)]">{tprh(locale, "prh.trend.drill")}</span> : null}
          </div>
        </>
      )}
    </DashboardCard>
  );
}

/* ───────────────────────── Bridge ───────────────────────── */

/**
 * Gross sales → discounts → returns → net sales → COGS → gross profit →
 * expenses → net profit (TA-11-03). Net profit is never fabricated.
 */
export function ProfitBridgeCard({
  totals,
  net,
  currency,
  canSeeCost,
}: {
  totals: ProfitTotals;
  net: NetProfitStatus;
  currency: ReportCurrency;
  canSeeCost: boolean;
}) {
  const { locale } = useLocale();
  const base = Math.max(totals.gross, 1);
  type Row = { id: string; label: string; value: number | null; text?: string; sign: "+" | "−" | "="; color: string; strong?: boolean; note?: string };
  const rows: Row[] = [
    { id: "gross", label: tprh(locale, "prh.bridge.gross"), value: totals.gross, sign: "+", color: "var(--am-chart-secondary)" },
    { id: "disc", label: tprh(locale, "prh.bridge.discounts"), value: totals.discounts, sign: "−", color: "var(--am-chart-warning)", note: totals.discountPct > 0 ? formatShare(totals.discountPct, locale) : undefined },
    { id: "ret", label: tprh(locale, "prh.bridge.returns"), value: totals.returns, sign: "−", color: "var(--am-chart-negative)", note: totals.returnRatePct > 0 ? formatShare(totals.returnRatePct, locale) : undefined },
    { id: "net", label: tprh(locale, "prh.bridge.net"), value: totals.netSales, sign: "=", color: "var(--am-chart-primary)", strong: true },
    {
      id: "cogs",
      label: tprh(locale, "prh.bridge.cogs"),
      value: canSeeCost ? totals.cogs : null,
      text: canSeeCost ? undefined : tprh(locale, "prh.masked"),
      sign: "−",
      color: "var(--am-chart-muted)",
    },
    {
      id: "gp",
      label: tprh(locale, "prh.bridge.profit"),
      value: totals.grossProfit,
      sign: "=",
      color: totals.grossProfit != null && totals.grossProfit < 0 ? "var(--am-chart-negative)" : "var(--am-chart-positive)",
      strong: true,
      note: totals.grossMarginPct != null ? `${tprh(locale, "prh.kpi.margin")} ${pct(totals.grossMarginPct, locale)}` : undefined,
    },
    {
      id: "exp",
      label: tprh(locale, "prh.bridge.expenses"),
      value: net.expenses,
      text: net.expenses == null ? tprh(locale, "prh.bridge.unavailable") : undefined,
      sign: "−",
      color: "var(--am-chart-negative)",
    },
    // TA3-SDS-04 — settlement discounts, shown only when the period has any.
    ...(net.available && net.discountsAllowed > 0
      ? [{ id: "dsa", label: tprh(locale, "prh.bridge.discAllowed"), value: net.discountsAllowed, sign: "−" as const, color: "var(--am-chart-negative)" }]
      : []),
    ...(net.available && net.discountsEarned > 0
      ? [{ id: "dse", label: tprh(locale, "prh.bridge.discEarned"), value: net.discountsEarned, sign: "+" as const, color: "var(--am-chart-positive)" }]
      : []),
    {
      id: "np",
      label: tprh(locale, "prh.bridge.netProfit"),
      value: net.available ? net.netProfit : null,
      text: net.available ? undefined : tprh(locale, "prh.bridge.unavailable"),
      sign: "=",
      color: net.available && net.netProfit < 0 ? "var(--am-chart-negative)" : "var(--am-chart-positive)",
      strong: true,
    },
  ];
  return (
    <DashboardCard
      title={tprh(locale, "prh.bridge.title")}
      icon={<Scale className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-1.5 p-3"
    >
      <ul className="flex flex-col gap-1.5" role="list">
        {rows.map((r) => (
          <li key={r.id} className={cn("min-w-0", r.strong && "rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1")}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-[var(--am-text-secondary)]">
                <span className="inline-flex w-3 justify-center font-bold text-[var(--am-text-muted)]" aria-hidden>
                  {r.sign}
                </span>
                <span className={cn("truncate", r.strong && "font-bold text-[var(--am-text-primary)]")}>{r.label}</span>
                {r.note ? (
                  <span className="shrink-0 text-[10.5px] font-semibold text-[var(--am-text-muted)]" dir="ltr">
                    {r.note}
                  </span>
                ) : null}
              </span>
              <span
                className={cn(
                  "shrink-0 tabular-nums",
                  r.value == null && r.text ? "text-[11.5px] font-semibold text-[var(--am-text-muted)]" : r.strong ? "text-[13.5px] font-extrabold text-[var(--am-text-primary)]" : "text-[12.5px] font-bold text-[var(--am-text-primary)]",
                  r.value != null && r.value < 0 && "text-[var(--am-danger-600)]",
                )}
                dir={r.value == null && r.text ? undefined : "ltr"}
              >
                {r.value == null ? (r.text ?? "—") : money(r.value, currency, locale)}
              </span>
            </div>
            {r.value != null ? (
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-page))]" aria-hidden>
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${Math.min(100, Math.max(r.value !== 0 ? 2 : 0, (Math.abs(r.value) / base) * 100))}%`, background: r.color }}
                />
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {totals.costIncomplete ? (
        <p className="text-[10.5px] font-medium text-[var(--am-warning-600)]">
          {tprh(locale, "prh.bridge.costedNote")}: <span dir="ltr">{money(totals.costedProfit, currency, locale)}</span>
        </p>
      ) : null}
    </DashboardCard>
  );
}

/* ───────────────────────── Margin by dimension ───────────────────────── */

export type MarginDimension = "category" | "brand" | "warehouse";

interface MarginRow {
  id: string;
  label: string;
  margin: number | null;
  partial: boolean;
  profit: number;
  href: string;
}

/** Gross margin % by category / brand / warehouse (TA2-PFI-01-04) with drill-down. */
export function MarginByCard({
  report,
  query,
  warehouseName,
  dimensions = ["category", "brand", "warehouse"],
}: {
  report: ProfitReport | null;
  query: ProfitReportQuery;
  warehouseName: (id: string) => string;
  dimensions?: readonly MarginDimension[];
}) {
  const { locale } = useLocale();
  const [dimState, setDim] = useState<MarginDimension>(dimensions[0] ?? "category");
  const dim = dimensions.includes(dimState) ? dimState : (dimensions[0] ?? "category");
  const c = report?.filters.currency ?? "USD";
  const toRow = (r: ProfitRowBase, label: string, href: string): MarginRow => ({
    id: r.id,
    label,
    margin: r.grossMarginPct ?? r.costedMarginPct,
    partial: r.grossMarginPct == null,
    profit: profitRankValue(r),
    href,
  });
  const rows: MarginRow[] = !report
    ? []
    : dim === "category"
      ? report.categories.map((r) => toRow(r, categoryLabel(locale, r.categoryId), profitCategoryHref(r.categoryId, query)))
      : dim === "brand"
        ? report.brands.map((r) => toRow(r, brandLabel(locale, r), profitBrandHref(r.brandKey, query)))
        : report.warehouses.map((r) => toRow(r, warehouseName(r.warehouseId), profitReportsHref({ ...query, warehouseId: r.warehouseId })));
  const shown = rows.filter((r) => r.margin != null).sort((a, b) => (b.margin ?? 0) - (a.margin ?? 0)).slice(0, 6);
  const max = Math.max(1, ...shown.map((r) => Math.abs(r.margin ?? 0)));
  const labels: Record<MarginDimension, string> = {
    category: tprh(locale, "prh.marginBy.category"),
    brand: tprh(locale, "prh.marginBy.brand"),
    warehouse: tprh(locale, "prh.marginBy.warehouse"),
  };
  return (
    <DashboardCard
      title={tprh(locale, "prh.marginBy.title")}
      icon={<Layers className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        dimensions.length > 1 ? (
          <SegmentedControl<MarginDimension>
            value={dim}
            onChange={setDim}
            label={tprh(locale, "prh.marginBy.title")}
            options={dimensions.map((d) => ({ id: d, label: labels[d] }))}
          />
        ) : undefined
      }
    >
      {shown.length === 0 ? (
        <EmptyState icon={Layers} message={tprh(locale, "prh.marginBy.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]" role="list">
          {shown.map((r) => (
            <li key={r.id}>
              <RecordCardLink href={r.href} label={r.label} className="px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{r.label}</span>
                    {r.partial ? (
                      <span className="shrink-0 rounded-full bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] px-1.5 text-[10px] font-semibold text-[var(--am-warning-600)]">
                        {tprh(locale, "prh.marginBy.partial")}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex shrink-0 items-baseline gap-2">
                    <span className="text-[10.5px] font-semibold tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                      {moneyCompact(r.profit, c, locale)}
                    </span>
                    <span className={cn("text-[12.5px] font-extrabold tabular-nums", (r.margin ?? 0) < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]")} dir="ltr">
                      {pct(r.margin, locale)}
                    </span>
                  </span>
                </div>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${Math.max(3, (Math.abs(r.margin ?? 0) / max) * 100)}%`,
                      background: (r.margin ?? 0) < 0 ? "var(--am-danger-600)" : r.partial ? "var(--am-chart-muted)" : "var(--am-chart-positive)",
                    }}
                  />
                </span>
              </RecordCardLink>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ───────────────────────── Ranked by profit ───────────────────────── */

export interface ProfitRankInput {
  row: ProfitRowBase;
  label: string;
  sub?: string;
  href?: string;
}

/** Top / lowest by gross profit — rows with no costed sales are left out. */
export function ProfitRankCard({
  title,
  icon,
  rows,
  currency,
  limit = 5,
}: {
  title: string;
  icon: IconType;
  rows: readonly ProfitRankInput[];
  currency: ReportCurrency;
  limit?: number;
}) {
  const { locale } = useLocale();
  const [mode, setMode] = useState<"top" | "bottom">("top");
  const ranked = rows
    .filter((r) => r.row.grossProfit != null || r.row.costedNetSales !== 0)
    .sort((a, b) => profitRankValue(b.row) - profitRankValue(a.row));
  const list = (mode === "top" ? ranked : [...ranked].reverse()).slice(0, limit);
  const out: RankedRow[] = list.map((r) => {
    const v = profitRankValue(r.row);
    const margin = r.row.grossMarginPct ?? r.row.costedMarginPct;
    return {
      id: r.row.id,
      label: r.label,
      sub: [r.sub, `${tprh(locale, "prh.kpi.margin")} ${pct(margin, locale)}${r.row.grossProfit == null ? ` · ${tprh(locale, "prh.marginBy.partial")}` : ""}`].filter(Boolean).join(" · "),
      value: v,
      display: moneyCompact(v, currency, locale),
      href: r.href,
    };
  });
  return (
    <RankedListCard
      title={title}
      icon={icon}
      rows={out}
      emptyMessage={tprh(locale, "prh.rank.empty")}
      action={
        ranked.length > 1 ? (
          <SegmentedControl<"top" | "bottom">
            value={mode}
            onChange={setMode}
            label={title}
            options={[
              { id: "top", label: tprh(locale, "prh.rank.top") },
              { id: "bottom", label: tprh(locale, "prh.rank.bottom") },
            ]}
          />
        ) : undefined
      }
    />
  );
}

/* ───────────────────────── Loss lines / cost gaps ───────────────────────── */

export function LossLinesCard({ lines, currency, limit = 5 }: { lines: readonly LossLine[]; currency: ReportCurrency; limit?: number }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={`${tprh(locale, "prh.loss.title")} (${formatCount(lines.length, locale)})`}
      icon={<TrendingDown className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {lines.length === 0 ? (
        <EmptyState icon={TrendingDown} message={tprh(locale, "prh.loss.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]" role="list">
          {lines.slice(0, limit).map((l) => {
            const item = getItemById(l.itemId);
            const name = item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : l.itemCode;
            return (
              <li key={l.id}>
                <RecordCardLink href={salesInvoiceDetailsHref(l.invoiceId)} label={`${l.invoiceNumber} · ${name}`} className="px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                      <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]" dir="auto">
                        <span dir="ltr">{l.invoiceNumber}</span> · {salesCustomerName(l.customerId, locale)} · {formatCount(l.quantity, locale)} {tprh(locale, "prh.col.qty")}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end">
                      <span className="text-[12.5px] font-extrabold tabular-nums text-[var(--am-danger-600)]" dir="ltr">
                        {money(l.profit, currency, locale)}
                      </span>
                      <span className="text-[10.5px] font-semibold tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                        {pct(l.marginPct, locale)}
                      </span>
                    </span>
                  </div>
                </RecordCardLink>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

export function CostGapsCard({
  gaps,
  currency,
  itemHref,
  limit = 5,
}: {
  gaps: readonly CostGapRow[];
  currency: ReportCurrency;
  itemHref: (itemId: string) => string;
  limit?: number;
}) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={`${tprh(locale, "prh.gaps.title")} (${formatCount(gaps.length, locale)})`}
      icon={<PackageX className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {gaps.length === 0 ? (
        <EmptyState icon={PackageX} message={tprh(locale, "prh.gaps.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]" role="list">
          {gaps.slice(0, limit).map((g) => {
            const name = locale === "ar" ? g.nameAr : g.nameEn;
            return (
              <li key={g.itemId} className="flex items-center gap-2 pe-3">
                <RecordCardLink href={itemHref(g.itemId)} label={name} className="min-w-0 flex-1 px-3.5 py-2.5">
                  <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                  <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]" dir="auto">
                    <span dir="ltr">{g.itemCode}</span> · {formatCount(g.saleLines, locale)} {tprh(locale, "prh.gaps.lines")} ·{" "}
                    <span dir="ltr">{moneyCompact(g.netSales, currency, locale)}</span>
                  </span>
                </RecordCardLink>
                {g.exists ? (
                  <FixCostButton itemId={g.itemId} compact />
                ) : (
                  <span className="shrink-0 text-[10.5px] text-[var(--am-text-muted)]">{tprh(locale, "prh.gaps.deleted")}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ───────────────────────── Margin vs markup (dashboard) ───────────────────────── */

/** TA2-PFI-AC-01 — both metrics, correctly labelled, plus cost coverage. */
export function MarginMarkupCard({ totals }: { totals: ProfitTotals | null }) {
  const { locale } = useLocale();
  const margin = totals?.grossMarginPct ?? null;
  const markup = totals?.markupPct ?? null;
  const coverage = totals?.coveragePct ?? 0;
  const bars: { id: string; label: string; value: number | null; color: string; scale: number; icon: IconType }[] = [
    { id: "margin", label: tprh(locale, "prh.mm.margin"), value: margin, color: "var(--am-chart-positive)", scale: 100, icon: BadgePercent },
    { id: "markup", label: tprh(locale, "prh.mm.markup"), value: markup, color: "var(--am-chart-primary)", scale: Math.max(100, markup ?? 0), icon: PercentCircle },
    { id: "coverage", label: tprh(locale, "prh.mm.coverage"), value: totals ? coverage : null, color: coverage < 100 ? "var(--am-chart-warning)" : "var(--am-chart-secondary)", scale: 100, icon: Gauge },
  ];
  return (
    <DashboardCard
      title={tprh(locale, "prh.mm.title")}
      icon={<BadgePercent className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-3 p-3.5"
    >
      {bars.map((b) => (
        <div key={b.id} className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-[var(--am-text-secondary)]">
              <b.icon className="size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
              <span className="truncate">{b.label}</span>
            </span>
            <span className={cn("shrink-0 text-[18px] font-extrabold tabular-nums", (b.value ?? 0) < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]")} dir="ltr">
              {pct(b.value, locale)}
            </span>
          </div>
          <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
            <span className="block h-full rounded-full" style={{ width: `${b.value == null ? 0 : Math.min(100, Math.max(2, (Math.abs(b.value) / b.scale) * 100))}%`, background: b.color }} />
          </span>
        </div>
      ))}
      {totals?.costIncomplete ? <p className="text-[10.5px] font-medium text-[var(--am-warning-600)]">{tprh(locale, "prh.mm.empty")}</p> : null}
    </DashboardCard>
  );
}

/* ───────────────────────── Misc ───────────────────────── */

export function BridgeSkeleton() {
  return <div className="h-full min-h-[248px] animate-pulse rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]" aria-hidden />;
}

export function normalizeSearch(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

export function useWarehouseName(warehouses: readonly { id: string; nameEn: string; nameAr: string }[]) {
  const { locale } = useLocale();
  return (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) : id;
  };
}

export function SectionSlot({ children }: { children: ReactNode }) {
  return <div className="min-h-0 min-w-0 [&>*]:h-full">{children}</div>;
}
