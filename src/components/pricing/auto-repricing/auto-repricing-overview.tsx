"use client";

"use no memo";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Activity,
  CalendarClock,
  ClipboardList,
  Download,
  Gauge,
  History,
  Layers,
  ListChecks,
  PieChart as PieIcon,
  Plus,
  Search,
  Table2,
  TrendingUp,
  TriangleAlert,
  Upload,
  Zap,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import {
  basisLabel,
  bucketLabel,
  computeRulePreviews,
  DeltaBadge,
  EmptyState,
  formatFx,
  formatUnitPrice,
  HonestyNote,
  partyName,
  RuleTypeChip,
  ruleName,
  SegmentedTabs,
  StatusPill,
  TH,
  THEAD,
  TOOLTIP_STYLE,
  TYPE_COLORS,
  typeLabel,
} from "@/components/pricing/auto-repricing/auto-repricing-shared";
import { AutoRepricingRuleDialog } from "@/components/pricing/auto-repricing/auto-repricing-rule-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tarh } from "@/i18n/automatic-repricing-hub";
import {
  buildRepricingHub,
  filterRuleRows,
  type RepricingHubReport,
  type RuleRow,
  type RuleStatusTab,
  type RuleTypeFilter,
} from "@/lib/automatic-repricing-overview";
import { useAutoRepriceRules } from "@/lib/automatic-repricing-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { getLatestExchangeRate, useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { usePriceHistory } from "@/lib/price-history-store";
import { usePriceLists } from "@/lib/price-lists-store";
import { autoRepriceRuleDetailsHref, priceListDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ hub }: { hub: RepricingHubReport }) {
  const { locale } = useLocale();
  const last = hub.lastRun;
  const tiles = [
    {
      id: "rules",
      icon: Zap,
      tone: "blue" as const,
      label: tarh(locale, "arh.kpi.rules"),
      value: formatCount(hub.counts.active, locale),
      footer: `${tarh(locale, "arh.kpi.rulesFoot")}: ${formatCount(hub.counts.inactive, locale)}`,
    },
    {
      id: "mix",
      icon: TrendingUp,
      tone: "purple" as const,
      label: tarh(locale, "arh.kpi.mix"),
      value: formatCount(hub.counts.fxLinked, locale),
      footer: `${tarh(locale, "arh.kpi.mixFoot")}: ${formatCount(hub.counts.margin, locale)}`,
    },
    {
      id: "covered",
      icon: Layers,
      tone: "blue" as const,
      label: tarh(locale, "arh.kpi.covered"),
      value: formatCount(hub.linesCovered, locale),
      footer: tarh(locale, "arh.kpi.coveredFoot"),
    },
    {
      id: "pending",
      icon: ListChecks,
      tone: hub.pendingLines > 0 ? ("orange" as const) : ("green" as const),
      label: tarh(locale, "arh.kpi.pending"),
      value: formatCount(hub.pendingLines, locale),
      footer: `${tarh(locale, "arh.kpi.pendingFoot")}: ${formatCount(hub.rulesNeedingRun, locale)}`,
    },
    {
      id: "drift",
      icon: Gauge,
      tone: hub.drift.drifted > 0 ? ("red" as const) : ("green" as const),
      label: tarh(locale, "arh.kpi.drift"),
      value: hub.drift.fx == null ? "—" : formatCount(hub.drift.drifted, locale),
      footer: hub.drift.fx == null ? tarh(locale, "arh.fx.none") : `${tarh(locale, "arh.kpi.driftFoot")} ${formatFx(hub.drift.fx)}`,
    },
    {
      id: "last",
      icon: CalendarClock,
      tone: "blue" as const,
      label: tarh(locale, "arh.kpi.lastRun"),
      value: last ? formatIsoDate(last.at.slice(0, 10), locale) : "—",
      footer: last
        ? `${tarh(locale, "arh.kpi.period")}: ${formatCount(hub.linesChangedInPeriod, locale)}`
        : tarh(locale, "arh.kpi.lastRunNone"),
    },
  ];
  return (
    <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
      {tiles.map(({ id, ...tile }) => (
        <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
          <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────── Charts ─────────────────────────── */

const LINES_BAR = "color-mix(in srgb, var(--am-blue-700) 32%, var(--am-surface-page))";

function TrendCard({ hub }: { hub: RepricingHubReport }) {
  const { locale } = useLocale();
  const data = hub.trend.points.map((p) => ({
    ...p,
    label: bucketLabel(p.key, hub.trend.bucket, locale, (iso) => formatIsoDate(iso, locale)),
  }));
  const empty = data.every((p) => p.runs === 0);
  const legend = [
    { key: "lines", color: LINES_BAR, label: tarh(locale, "arh.trend.lines") },
    { key: "runs", color: "var(--am-navy-800)", label: tarh(locale, "arh.trend.runs") },
  ];
  return (
    <DashboardCard
      title={tarh(locale, "arh.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {legend.map((l) => (
          <li key={l.key} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
            <span className="size-2 rounded-full" style={{ background: l.color }} aria-hidden />
            {l.label}
          </li>
        ))}
      </ul>
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 52, 40, 66, 48, 74].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tarh(locale, "arh.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={20}
                reversed={locale === "ar"}
              />
              <YAxis
                yAxisId="lines"
                allowDecimals={false}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={30}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <YAxis
                yAxisId="runs"
                allowDecimals={false}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={26}
                orientation={locale === "ar" ? "left" : "right"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name) => [formatCount(Number(value), locale), legend.find((l) => l.key === name)?.label ?? String(name)]}
              />
              <Bar yAxisId="lines" dataKey="lines" fill={LINES_BAR} radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Line
                yAxisId="runs"
                type="monotone"
                dataKey="runs"
                stroke="var(--am-navy-800)"
                strokeWidth={2.25}
                dot={{ r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: "var(--am-navy-800)" }}
                activeDot={{ r: 4.5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

function TypeMixCard({ hub }: { hub: RepricingHubReport }) {
  const { locale } = useLocale();
  const total = hub.counts.total;
  const slices = hub.typeMix
    .map((m) => ({ id: m.type, name: typeLabel(locale, m.type), value: m.active + m.inactive, active: m.active, color: TYPE_COLORS[m.type] }))
    .filter((s) => s.value > 0);
  return (
    <DashboardCard
      title={tarh(locale, "arh.mix.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <svg viewBox="0 0 128 128" className="size-[104px] -rotate-90" aria-hidden>
            <circle cx="64" cy="64" r="42" fill="none" stroke="color-mix(in srgb, var(--am-blue-700) 14%, var(--am-surface-page))" strokeWidth="14" />
          </svg>
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tarh(locale, "arh.mix.empty")}</p>
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: (
              <span dir="ltr" className="tabular-nums">
                {formatCount(s.value, locale)} · {formatCount(s.active, locale)} {tarh(locale, "arh.mix.activeOf")}
              </span>
            ),
          }))}
          centerPrimary={formatCount(total, locale)}
          centerSecondary={tarh(locale, "arh.mix.center")}
          tooltipFormatter={(value) => formatCount(value, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

function DriftCard({ hub }: { hub: RepricingHubReport }) {
  const { locale } = useLocale();
  const d = hub.drift;
  const stats = [
    { key: "checked", label: tarh(locale, "arh.drift.checked"), value: formatCount(d.checked, locale), tone: "text-[var(--am-text-primary)]" },
    {
      key: "drifted",
      label: tarh(locale, "arh.drift.drifted"),
      value: formatCount(d.drifted, locale),
      tone: d.drifted > 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]",
    },
    { key: "excluded", label: tarh(locale, "arh.drift.excluded"), value: formatCount(d.excluded, locale), tone: "text-[var(--am-text-secondary)]" },
  ];
  return (
    <DashboardCard
      title={tarh(locale, "arh.drift.title")}
      icon={<Gauge className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2">
        <span className="text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{tarh(locale, "arh.fx.current")}</span>
        <span className="text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
          {d.fx == null ? "—" : `${formatFx(d.fx)} `}
          <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{d.fx == null ? tarh(locale, "arh.fx.none") : tarh(locale, "arh.fx.perUsd")}</span>
        </span>
      </div>
      <ul className="grid grid-cols-3 gap-2 text-center">
        {stats.map((s) => (
          <li key={s.key} className="rounded-[8px] border border-[var(--am-border-default)] px-1 py-1.5">
            <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{s.label}</p>
            <p className={cn("text-[14px] font-extrabold tabular-nums", s.tone)}>{s.value}</p>
          </li>
        ))}
      </ul>
      <div className="flex min-h-0 flex-1 flex-col border-t border-[var(--am-border-default)] pt-2">
        {d.fx == null ? (
          <p className="flex flex-1 items-center justify-center px-2 py-3 text-center text-[11.5px] font-medium text-[var(--am-text-secondary)]">
            {tarh(locale, "arh.drift.noFx")}
          </p>
        ) : d.lines.length === 0 ? (
          <p className="flex flex-1 items-center justify-center px-2 py-3 text-center text-[11.5px] font-medium text-[var(--am-success-600)]">
            {tarh(locale, "arh.drift.inSync")}
          </p>
        ) : (
          <ul className="flex flex-col">
            {d.lines.slice(0, 3).map((l) => (
              <li key={`${l.listId}|${l.itemId}`}>
                <Link
                  href={priceListDetailsHref(l.listId, { item: l.itemId })}
                  className="am-focus-ring group flex items-center gap-2 rounded-[7px] px-1 py-1 hover:bg-[var(--am-surface-page)]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" dir="ltr">
                      {l.itemCode} · {l.listCode}
                    </span>
                    <span className="block truncate text-[10.5px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                      {formatUnitPrice(l.price, "EGP", locale)} → {formatUnitPrice(l.expected, "EGP", locale)}
                      {l.covered ? "" : ` · ${tarh(locale, "arh.drift.uncovered")}`}
                    </span>
                  </span>
                  <DeltaBadge pct={-l.gapPct} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Rules table ─────────────────────────── */

function LastRunCell({ row }: { row: RuleRow }) {
  const { locale } = useLocale();
  if (!row.lastRun) return <span className="text-[11.5px] text-[var(--am-text-muted)]">{tarh(locale, "arh.table.never")}</span>;
  return (
    <>
      <span className="block whitespace-nowrap tabular-nums text-[var(--am-text-secondary)]">{formatDateTime(row.lastRun.at, locale)}</span>
      <span className="block text-[11px] text-[var(--am-text-muted)]">
        {formatCount(row.lastRun.lines, locale)} {tarh(locale, "arh.lines")}
      </span>
    </>
  );
}

function PendingCell({ row }: { row: RuleRow }) {
  const { locale } = useLocale();
  if (row.error === "list-not-found") return <span className="text-[11.5px] font-semibold text-[var(--am-danger-600)]">{tarh(locale, "arh.d.cfg.listMissing")}</span>;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {row.pendingCount > 0 ? (
        <span className="rounded-full bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-warning-600)]">
          {formatCount(row.pendingCount, locale)}
        </span>
      ) : (
        <span className="text-[11.5px] font-semibold text-[var(--am-success-600)]">{tarh(locale, "arh.table.inSync")}</span>
      )}
      {row.error === "missing-cost-fx" ? (
        <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[var(--am-danger-600)]">
          <TriangleAlert className="size-3" aria-hidden />
          {tarh(locale, "arh.table.costError")}
        </span>
      ) : null}
    </span>
  );
}

function RulesCard({
  hub,
  rows,
  tab,
  onTab,
  type,
  onType,
  query,
  onQuery,
  anchorRef,
}: {
  hub: RepricingHubReport;
  rows: RuleRow[];
  tab: RuleStatusTab;
  onTab: (t: RuleStatusTab) => void;
  type: RuleTypeFilter;
  onType: (t: RuleTypeFilter) => void;
  query: string;
  onQuery: (q: string) => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const listName = (row: RuleRow) => (row.list ? partyName(locale, row.list.nameEn, row.list.nameAr) : tarh(locale, "arh.d.cfg.listMissing"));
  const header = (
    <div className="relative min-w-0 flex-1 basis-[12rem] sm:flex-none">
      <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
      <input
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder={tarh(locale, "arh.table.search")}
        aria-label={tarh(locale, "arh.table.search")}
        className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[15rem]"
      />
    </div>
  );
  const counts = {
    all: hub.counts.total,
    active: hub.counts.active,
    inactive: hub.counts.inactive,
    pending: hub.rulesNeedingRun,
  };

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={tarh(locale, "arh.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={header}
      >
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={tab}
            onChange={onTab}
            label={tarh(locale, "arh.table.status")}
            options={(["all", "active", "inactive", "pending"] as const).map((t) => ({
              id: t,
              label: tarh(locale, `arh.tab.${t}`),
              count: t === "all" ? undefined : counts[t],
              color: t === "active" ? "var(--am-success-600)" : t === "pending" ? "var(--am-warning-600)" : undefined,
            }))}
          />
          <SegmentedTabs
            value={type}
            onChange={onType}
            label={tarh(locale, "arh.typeFilter")}
            options={[
              { id: "all" as const, label: tarh(locale, "arh.tab.all") },
              { id: "fx_linked" as const, label: typeLabel(locale, "fx_linked"), color: TYPE_COLORS.fx_linked },
              { id: "margin_on_cost" as const, label: typeLabel(locale, "margin_on_cost"), color: TYPE_COLORS.margin_on_cost },
            ]}
          />
        </div>
        {hub.rows.length === 0 ? (
          <EmptyState icon={ClipboardList} label={tarh(locale, "arh.table.empty")} />
        ) : rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tarh(locale, "arh.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[820px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tarh(locale, "arh.table.rule")}</th>
                    <th className={TH}>{tarh(locale, "arh.table.list")}</th>
                    <th className={TH}>{tarh(locale, "arh.table.type")}</th>
                    <th className={cn(TH, "text-end")}>{tarh(locale, "arh.table.lines")}</th>
                    <th className={TH}>{tarh(locale, "arh.table.pending")}</th>
                    <th className={TH}>{tarh(locale, "arh.table.lastRun")}</th>
                    <th className={TH}>{tarh(locale, "arh.table.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <RecordTableRow key={row.rule.id}>
                      <td className="relative px-3 py-2.5">
                        <StretchedRecordLink href={autoRepriceRuleDetailsHref(row.rule.id)} label={ruleName(locale, row.rule)}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <RuleTypeChip type={row.rule.ruleType} compact />
                            <span className="min-w-0">
                              <span className="block max-w-[220px] truncate font-bold text-[var(--am-text-primary)]">{ruleName(locale, row.rule)}</span>
                              <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                {row.rule.id}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="block font-semibold text-[var(--am-text-primary)]" dir="ltr">
                          {row.list?.code ?? "—"} · {row.rule.currency}
                        </span>
                        <span className="block max-w-[170px] truncate text-[11px] text-[var(--am-text-muted)]">{listName(row)}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="block font-semibold text-[var(--am-text-primary)]">{typeLabel(locale, row.rule.ruleType)}</span>
                        <span className="block text-[11px] text-[var(--am-text-muted)]">{basisLabel(locale, row.rule)}</span>
                      </td>
                      <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)]">{formatCount(row.lineCount, locale)}</td>
                      <td className="px-3 py-2.5">
                        <PendingCell row={row} />
                      </td>
                      <td className="px-3 py-2.5">
                        <LastRunCell row={row} />
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusPill active={row.rule.active} />
                      </td>
                    </RecordTableRow>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {rows.map((row) => (
                <li key={row.rule.id}>
                  <RecordCardLink href={autoRepriceRuleDetailsHref(row.rule.id)} label={ruleName(locale, row.rule)} className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <RuleTypeChip type={row.rule.ruleType} compact />
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{ruleName(locale, row.rule)}</p>
                          <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                            <span dir="ltr">
                              {row.list?.code ?? "—"} · {row.rule.currency}
                            </span>{" "}
                            · {basisLabel(locale, row.rule)}
                          </p>
                        </div>
                      </div>
                      <StatusPill active={row.rule.active} />
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                      <div className="min-w-0">
                        <p className="text-[var(--am-text-muted)]">{tarh(locale, "arh.table.lines")}</p>
                        <p className="font-bold tabular-nums text-[var(--am-text-primary)]">{formatCount(row.lineCount, locale)}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[var(--am-text-muted)]">{tarh(locale, "arh.table.pending")}</p>
                        <PendingCell row={row} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[var(--am-text-muted)]">{tarh(locale, "arh.table.lastRun")}</p>
                        <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]">
                          {row.lastRun ? formatIsoDate(row.lastRun.at.slice(0, 10), locale) : tarh(locale, "arh.table.never")}
                        </p>
                      </div>
                    </div>
                  </RecordCardLink>
                </li>
              ))}
            </ul>
          </>
        )}
      </DashboardCard>
    </div>
  );
}

/* ─────────────────────────── Recent runs ─────────────────────────── */

function RecentRunsCard({ hub }: { hub: RepricingHubReport }) {
  const { locale } = useLocale();
  const rules = new Map(hub.rows.map((r) => [r.rule.id, r.rule] as const));
  const list = hub.runsInPeriod.slice(0, 7);
  return (
    <DashboardCard
      title={tarh(locale, "arh.recent.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        hub.runsInPeriod.length > 0 ? (
          <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
            {formatCount(hub.runsInPeriod.length, locale)}
          </span>
        ) : null
      }
    >
      {list.length === 0 ? (
        <EmptyState icon={Activity} label={tarh(locale, "arh.recent.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((run) => {
            const rule = rules.get(run.ruleId);
            const label = rule ? ruleName(locale, rule) : run.ruleId || run.priceListCode;
            const href = rule ? autoRepriceRuleDetailsHref(rule.id) : priceListDetailsHref(run.priceListId);
            return (
              <li key={run.id}>
                <RecordCardLink href={href} label={label} className="flex items-center gap-3 px-3.5 py-2.5">
                  {rule ? <RuleTypeChip type={rule.ruleType} compact /> : <Zap className="size-5 text-[var(--am-blue-700)]" aria-hidden />}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{label}</span>
                      <DeltaBadge pct={run.avgChangePct} />
                    </span>
                    <span className="flex items-baseline justify-between gap-2 text-[11px] text-[var(--am-text-secondary)]">
                      <span className="truncate">
                        <span dir="ltr">{run.priceListCode}</span> · {formatCount(run.lines, locale)} {tarh(locale, "arh.lines")} ·{" "}
                        {locale === "ar" ? run.userNameAr || run.userNameEn : run.userNameEn || run.userNameAr}
                      </span>
                      <span className="shrink-0 tabular-nums text-[var(--am-text-muted)]">{formatDateTime(run.at, locale)}</span>
                    </span>
                  </span>
                </RecordCardLink>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function AutoRepricingOverview() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const mounted = useClientMounted();
  const rules = useAutoRepriceRules();
  const lists = usePriceLists();
  const history = usePriceHistory();
  const itemList = useItems();
  useExchangeRates();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [tab, setTab] = useState<RuleStatusTab>("all");
  const [type, setType] = useState<RuleTypeFilter>("all");
  const [query, setQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  // Previews read live stores; gated until mount so SSR HTML matches.
  const fx = mounted ? (getLatestExchangeRate()?.egpPerUsd ?? null) : null;
  const hub = buildRepricingHub({
    rules,
    lists,
    history: mounted ? history : [],
    items: new Map(itemList.map((i) => [i.id, { itemCode: i.itemCode, sellUsd: i.sellUsd, excludeFromFxReprice: i.excludeFromFxReprice }] as const)),
    fx,
    previews: mounted ? computeRulePreviews(rules) : new Map(),
    window: { from, to },
  });
  const rows = filterRuleRows(hub.rows, { tab, type, query });

  function exportCsv() {
    if (rows.length === 0) return;
    const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const headers = [
      "ID",
      tarh(locale, "arh.table.rule"),
      tarh(locale, "arh.table.list"),
      tarh(locale, "arh.d.cfg.currency"),
      tarh(locale, "arh.table.type"),
      tarh(locale, "arh.table.basis"),
      tarh(locale, "arh.d.cfg.rounding"),
      tarh(locale, "arh.d.cfg.minChange"),
      tarh(locale, "arh.table.lines"),
      tarh(locale, "arh.table.pending"),
      tarh(locale, "arh.table.lastRun"),
      tarh(locale, "arh.table.status"),
      tarh(locale, "arh.d.cfg.updated"),
    ];
    const lines = [headers.map(cell).join(",")];
    for (const r of rows) {
      lines.push(
        [
          r.rule.id,
          ruleName(locale, r.rule),
          r.list?.code ?? r.rule.priceListId,
          r.rule.currency,
          typeLabel(locale, r.rule.ruleType),
          basisLabel(locale, r.rule),
          r.rule.rounding === "cents" ? "0.01" : r.rule.rounding === "whole" ? "1" : "10",
          `${r.rule.minChangePct}%`,
          r.lineCount,
          r.pendingCount,
          r.lastRun ? formatDateTime(r.lastRun.at, locale) : "",
          tarh(locale, r.rule.active ? "arh.status.active" : "arh.status.inactive"),
          formatDateTime(r.rule.updatedAt, locale),
        ]
          .map(cell)
          .join(","),
      );
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-automatic-repricing-${todayIsoDate()}.csv`);
    toast.push(tarh(locale, "arh.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tarh(locale, "arh.title")}
          subtitle={tarh(locale, "arh.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Zap className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tarh(locale, "arh.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tarh(locale, "arh.import")}</span>
              </button>
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={exportCsv}
                disabled={rows.length === 0} title={(rows.length === 0) ? nothingToExportTitle(locale) : undefined}
                aria-label={tarh(locale, "arh.export")}
              >
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tarh(locale, "arh.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreateOpen(true)}>
                <Plus className="size-3.5" aria-hidden />
                <span className="max-sm:sr-only">{tarh(locale, "arh.newRule")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow hub={hub} />
        </div>
      </div>

      <HonestyNote className="relative z-[1]" />

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TypeMixCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TrendCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DriftCard hub={hub} />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <RulesCard
            hub={hub}
            rows={rows}
            tab={tab}
            onTab={setTab}
            type={type}
            onType={setType}
            query={query}
            onQuery={setQuery}
            anchorRef={tableRef}
          />
        </div>
        <div className="flex min-h-0 min-w-0">
          <RecentRunsCard hub={hub} />
        </div>
      </div>

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tarh(locale, "arh.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tarh(locale, "arh.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tarh(locale, "arh.importUnavailable")}
        </p>
      </ModalDialog>

      <AutoRepricingRuleDialog
        open={createOpen}
        editing={null}
        onClose={() => setCreateOpen(false)}
        onSaved={(rule) => {
          toast.push(tarh(locale, "arh.toast.created"));
          router.push(autoRepriceRuleDetailsHref(rule.id));
        }}
      />
    </div>
  );
}
