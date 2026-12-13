"use client";

"use no memo";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  BadgeDollarSign,
  CalendarClock,
  Clock,
  Download,
  History,
  Landmark,
  LineChart as LineIcon,
  ListChecks,
  PieChart as PieIcon,
  Plus,
  RefreshCcw,
  Search,
  Table2,
  Upload,
  Waypoints,
  Workflow,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import {
  formatMoney2,
  formatRate,
  formatSignedPct,
  formatSignedRate,
  FxHonestyNote,
  historySourceLabel,
  LockChip,
  movementLabel,
  personName,
  RATE_MOVEMENT_COLORS,
  RATE_MOVEMENT_ICONS,
  RATE_STATUS_COLORS,
  RateChangeBadge,
  RateStatusPill,
  RateValue,
  rateSourceLabel,
  statusLabel,
} from "@/components/pricing/exchange-rates/exchange-rates-shared";
import { useRateEditor } from "@/components/pricing/exchange-rates/use-rate-editor";
import { EmptyState, SegmentedTabs, TH, THEAD, TOOLTIP_STYLE } from "@/components/supplier-prices/supplier-prices-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tfx } from "@/i18n/exchange-rates-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { downloadCsvFile } from "@/lib/download-blob";
import {
  buildExchangeRatesHub,
  priceListAlignment,
  type AlignmentStats,
  type ExchangeRatesHubReport,
  type RateRow,
  type RateStatus,
  type RepricingRun,
} from "@/lib/exchange-rates-overview";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate, formatTime } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { usePriceHistory } from "@/lib/price-history-store";
import { usePriceLists } from "@/lib/price-lists-store";
import { exchangeRateDetailsHref, priceListDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

type StatusTab = RateStatus | "all";

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ hub, alignment }: { hub: ExchangeRatesHubReport; alignment: AlignmentStats }) {
  const { locale } = useLocale();
  const current = hub.current;
  const latest = hub.latestRecorded;
  const lines = hub.periodRuns.reduce((s, r) => s + r.entries.length, 0);
  const tiles = [
    {
      id: "current",
      icon: BadgeDollarSign,
      tone: "blue" as const,
      label: tfx(locale, "fx.kpi.current"),
      value: current ? formatRate(current.rate.egpPerUsd, locale) : "—",
      footer: current ? `${tfx(locale, "fx.kpi.effective")} ${formatIsoDate(current.rate.effectiveDate, locale)}` : tfx(locale, "fx.kpi.noRate"),
      href: current ? exchangeRateDetailsHref(current.rate.id) : undefined,
    },
    {
      id: "change",
      icon: current?.movement === "down" ? ArrowDownRight : ArrowUpRight,
      tone: current?.movement === "up" ? ("red" as const) : current?.movement === "down" ? ("green" as const) : ("blue" as const),
      label: tfx(locale, "fx.kpi.change"),
      value: current?.previous ? formatSignedPct(current.changePct, locale) : "—",
      footer: current?.previous
        ? `${tfx(locale, "fx.kpi.previous")}: ${formatRate(current.previous.egpPerUsd, locale)}`
        : tfx(locale, "fx.kpi.noPrevious"),
    },
    {
      id: "updated",
      icon: Clock,
      tone: "purple" as const,
      label: tfx(locale, "fx.kpi.updated"),
      value: latest ? formatIsoDate(latest.rate.createdAt.slice(0, 10), locale) : "—",
      footer: latest
        ? `${formatTime(latest.rate.createdAt, locale)} · ${personName(locale, latest.rate.createdByNameEn, latest.rate.createdByNameAr)}`
        : "—",
      href: latest ? exchangeRateDetailsHref(latest.rate.id) : undefined,
    },
    {
      id: "updates",
      icon: History,
      tone: "blue" as const,
      label: tfx(locale, "fx.kpi.updates"),
      value: formatCount(hub.periodRows.length, locale),
      footer: `${tfx(locale, "fx.move.up")} ${formatCount(hub.movement.up, locale)} · ${tfx(locale, "fx.move.down")} ${formatCount(hub.movement.down, locale)}`,
    },
    {
      id: "runs",
      icon: RefreshCcw,
      tone: "purple" as const,
      label: tfx(locale, "fx.kpi.runs"),
      value: formatCount(hub.periodRuns.length, locale),
      footer: `${formatCount(lines, locale)} ${tfx(locale, "fx.kpi.runsFoot")}`,
    },
    {
      id: "stale",
      icon: ListChecks,
      tone: alignment.stale > 0 ? ("orange" as const) : ("green" as const),
      label: tfx(locale, "fx.kpi.stale"),
      value: formatCount(alignment.stale, locale),
      footer: `${tfx(locale, "fx.kpi.staleFoot")} ${formatCount(alignment.total, locale)}`,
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

/* ─────────────────────────── Rate trend ─────────────────────────── */

function TrendCard({ hub }: { hub: ExchangeRatesHubReport }) {
  const { locale } = useLocale();
  const data = hub.trend.map((p) => ({ ...p, label: formatIsoDate(p.date, locale) }));
  const current = hub.current?.rate.egpPerUsd ?? null;
  return (
    <DashboardCard
      title={tfx(locale, "fx.trend.title")}
      icon={<LineIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <li className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <span className="size-2 rounded-full bg-[var(--am-navy-800)]" aria-hidden />
          {tfx(locale, "fx.trend.rate")}
        </li>
        {current != null ? (
          <li className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
            <span className="h-0.5 w-3 border-t-2 border-dashed border-[var(--am-success-600)]" aria-hidden />
            {tfx(locale, "fx.status.current")} <span dir="ltr">{formatRate(current, locale)}</span>
          </li>
        ) : null}
      </ul>
      {data.length < 2 ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          {data[0] ? (
            <span className="inline-flex items-center rounded-full bg-[var(--am-blue-100)] px-3 py-1.5 text-[15px] font-extrabold text-[var(--am-blue-700)]">
              <RateValue value={data[0].rate} />
            </span>
          ) : null}
          <p className="max-w-xs text-[12px] font-medium text-[var(--am-text-secondary)]">{tfx(locale, "fx.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={18}
                reversed={locale === "ar"}
              />
              <YAxis
                domain={[(min: number) => Math.floor(min * 0.995 * 10) / 10, (max: number) => Math.ceil(max * 1.005 * 10) / 10]}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={44}
                tickFormatter={(v: number) => v.toFixed(1)}
                orientation={locale === "ar" ? "right" : "left"}
              />
              {current != null ? <ReferenceLine y={current} stroke={AM_CHART_PALETTE.positive} strokeDasharray="5 4" /> : null}
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value) => [`${formatRate(Number(value), locale)} EGP/USD`, tfx(locale, "fx.trend.rate")]}
              />
              <Line
                type="stepAfter"
                dataKey="rate"
                stroke="var(--am-navy-800)"
                strokeWidth={2.25}
                dot={{ r: 3.5, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: "var(--am-navy-800)" }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Movement ─────────────────────────── */

function MovementCard({ hub, onFilter }: { hub: ExchangeRatesHubReport; onFilter: (t: StatusTab) => void }) {
  const { locale } = useLocale();
  const m = hub.movement;
  const order = ["up", "down", "flat"] as const;
  const total = Math.max(1, m.up + m.down + m.flat);
  const net = m.netChange;
  return (
    <DashboardCard
      title={tfx(locale, "fx.move.title")}
      icon={<Waypoints className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[10px] bg-[var(--am-surface-page)] px-2.5 py-2">
          <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tfx(locale, "fx.move.net")}</p>
          <p
            className={cn(
              "text-[15px] font-extrabold tabular-nums",
              net == null ? "text-[var(--am-text-muted)]" : net > 0 ? "text-[var(--am-danger-600)]" : net < 0 ? "text-[var(--am-success-600)]" : "text-[var(--am-text-primary)]",
            )}
            dir="ltr"
          >
            {formatSignedRate(net, locale)}
          </p>
          <p className="text-[10.5px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
            {formatSignedPct(m.netChangePct, locale)}
          </p>
        </div>
        <div className="rounded-[10px] bg-[var(--am-surface-page)] px-2.5 py-2">
          <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tfx(locale, "fx.move.range")}</p>
          <p className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
            {formatRate(m.low, locale)} – {formatRate(m.high, locale)}
          </p>
          <p className="text-[10.5px] text-[var(--am-text-muted)]">EGP/USD</p>
        </div>
      </div>
      <div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
          {order.map((k) =>
            m[k] > 0 ? <span key={k} className="h-full" style={{ width: `${(m[k] / total) * 100}%`, background: RATE_MOVEMENT_COLORS[k] }} /> : null,
          )}
        </div>
        <ul className="mt-2 grid grid-cols-3 gap-1.5">
          {order.map((k) => {
            const Icon = RATE_MOVEMENT_ICONS[k];
            return (
              <li key={k} className="flex items-center gap-1.5 px-0.5">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white" style={{ background: RATE_MOVEMENT_COLORS[k] }} aria-hidden>
                  <Icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-[var(--am-text-secondary)]">{movementLabel(locale, k)}</span>
                <span className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(m[k], locale)}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mt-auto flex flex-col border-t border-[var(--am-border-default)] pt-2">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-muted)]">{tfx(locale, "fx.move.largest")}</p>
        {m.largest ? (
          <Link
            href={exchangeRateDetailsHref(m.largest.rate.id)}
            className="am-focus-ring group flex items-center gap-2 rounded-[7px] px-1 py-1 hover:bg-[var(--am-surface-page)]"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" dir="ltr">
                {formatRate(m.largest.previous?.egpPerUsd, locale)} → {formatRate(m.largest.rate.egpPerUsd, locale)}
              </span>
              <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]">{formatIsoDate(m.largest.rate.effectiveDate, locale)}</span>
            </span>
            <RateChangeBadge pct={m.largest.changePct} movement={m.largest.movement} />
          </Link>
        ) : (
          <p className="px-1 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">{tfx(locale, "fx.move.empty")}</p>
        )}
        {hub.scheduled.length > 0 ? (
          <button
            type="button"
            onClick={() => onFilter("scheduled")}
            className="am-focus-ring mt-1 flex items-center gap-2 rounded-[7px] px-1 py-1 text-start text-[11.5px] font-semibold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
          >
            <CalendarClock className="size-3.5 shrink-0" aria-hidden />
            {tfx(locale, "fx.move.scheduled").replace("{n}", formatCount(hub.scheduled.length, locale))}
          </button>
        ) : null}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Impact ─────────────────────────── */

function ImpactCard({ alignment }: { alignment: AlignmentStats }) {
  const { locale } = useLocale();
  const slices = [
    { id: "aligned", name: tfx(locale, "fx.impact.aligned"), value: alignment.aligned, color: AM_CHART_PALETTE.positive },
    { id: "stale", name: tfx(locale, "fx.impact.stale"), value: alignment.stale, color: AM_CHART_PALETTE.warning },
    { id: "unknown", name: tfx(locale, "fx.impact.unknown"), value: alignment.unknown, color: AM_CHART_PALETTE.benchmark },
  ].filter((s) => s.value > 0);
  const total = alignment.total;
  return (
    <DashboardCard
      title={tfx(locale, "fx.impact.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-3"
    >
      {total === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <svg viewBox="0 0 128 128" className="size-[104px] -rotate-90" aria-hidden>
            <circle cx="64" cy="64" r="42" fill="none" stroke="color-mix(in srgb, var(--am-blue-700) 14%, var(--am-surface-page))" strokeWidth="14" />
          </svg>
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tfx(locale, "fx.impact.empty")}</p>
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
                {formatCount(s.value, locale)} · {Math.round((s.value / total) * 100)}%
              </span>
            ),
          }))}
          centerPrimary={formatCount(total, locale)}
          centerSecondary={tfx(locale, "fx.impact.center")}
          tooltipFormatter={(value) => formatCount(value, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
      <div className="flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] pt-2 text-[11.5px]">
        <span className="font-semibold text-[var(--am-text-secondary)]">
          {tfx(locale, "fx.impact.catalog")}{" "}
          <span className="font-extrabold tabular-nums text-[var(--am-text-primary)]">
            {formatCount(alignment.catalogStale, locale)}/{formatCount(alignment.catalogActive, locale)}
          </span>
        </span>
        <Link href="/automatic-repricing" className="am-focus-ring inline-flex shrink-0 items-center gap-1 rounded font-bold text-[var(--am-blue-700)] hover:underline">
          <Workflow className="size-3.5" aria-hidden />
          {tfx(locale, "fx.impact.cta")}
        </Link>
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Rates table ─────────────────────────── */

function UsageCell({ row }: { row: RateRow }) {
  const { locale } = useLocale();
  if (row.usage.priceChanges === 0) return <span className="text-[11.5px] text-[var(--am-text-muted)]">—</span>;
  return (
    <span className="block text-end">
      <span className="block font-bold tabular-nums text-[var(--am-text-primary)]">
        {formatCount(row.usage.priceChanges, locale)} {tfx(locale, "fx.lines")}
      </span>
      <span className="block text-[11px] tabular-nums text-[var(--am-text-muted)]">
        {formatCount(row.usage.runs, locale)} {tfx(locale, "fx.runs")}
      </span>
    </span>
  );
}

function RatesCard({
  hub,
  tab,
  onTab,
  getExportModel,
  anchorRef,
}: {
  hub: ExchangeRatesHubReport;
  tab: StatusTab;
  onTab: (t: StatusTab) => void;
  getExportModel: (rows: RateRow[]) => DocumentExportModel | null;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visible = hub.periodRows
    .filter((r) => tab === "all" || r.status === tab)
    .filter((r) => {
      if (!q) return true;
      return `${r.rate.id} ${r.rate.egpPerUsd} ${r.rate.effectiveDate} ${r.rate.notes} ${r.rate.createdByNameEn} ${r.rate.createdByNameAr}`
        .toLowerCase()
        .includes(q);
    });

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
      <div className="relative min-w-0 flex-1 basis-[12rem] sm:flex-none">
        <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tfx(locale, "fx.table.search")}
          aria-label={tfx(locale, "fx.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[15rem]"
        />
      </div>
      <DocumentExportMenu getModel={() => getExportModel(visible)} disabled={visible.length === 0} compact align="end" />
    </div>
  );

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={tfx(locale, "fx.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={header}
      >
        <div className="border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={tab}
            onChange={onTab}
            label={tfx(locale, "fx.table.status")}
            options={(["all", "current", "scheduled", "superseded"] as const).map((t) => ({
              id: t,
              label: t === "all" ? tfx(locale, "fx.tab.all") : statusLabel(locale, t),
              color: t === "all" ? undefined : RATE_STATUS_COLORS[t],
              count: t === "all" ? hub.periodRows.length : hub.counts[t],
            }))}
          />
        </div>
        {hub.periodRows.length === 0 ? (
          <EmptyState icon={BadgeDollarSign} label={tfx(locale, "fx.table.empty")} />
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tfx(locale, "fx.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[820px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tfx(locale, "fx.table.rate")}</th>
                    <th className={TH}>{tfx(locale, "fx.table.effective")}</th>
                    <th className={TH}>{tfx(locale, "fx.table.status")}</th>
                    <th className={TH}>{tfx(locale, "fx.table.change")}</th>
                    <th className={cn(TH, "text-end")}>{tfx(locale, "fx.table.days")}</th>
                    <th className={cn(TH, "text-end")}>{tfx(locale, "fx.table.usage")}</th>
                    <th className={TH}>{tfx(locale, "fx.table.recorded")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <RecordTableRow key={r.rate.id}>
                      <td className="relative px-3 py-2.5">
                        <StretchedRecordLink href={exchangeRateDetailsHref(r.rate.id)} label={`${r.rate.id} · ${formatRate(r.rate.egpPerUsd, locale)}`}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                              <BadgeDollarSign className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <RateValue value={r.rate.egpPerUsd} className="font-bold text-[var(--am-text-primary)]" />
                              <span className="flex items-center gap-1.5 text-[11px] text-[var(--am-text-muted)]">
                                <span dir="ltr">{r.rate.id}</span>
                                {r.lockReason ? <LockChip reason={r.lockReason} /> : null}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums text-[var(--am-text-primary)]">
                        {formatIsoDate(r.rate.effectiveDate, locale)}
                      </td>
                      <td className="px-3 py-2.5">
                        <RateStatusPill status={r.status} />
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-2">
                          <RateChangeBadge pct={r.changePct} movement={r.movement} />
                          {r.change != null ? (
                            <span className="text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                              {formatSignedRate(r.change, locale)}
                            </span>
                          ) : null}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]">
                        {r.daysInForce == null ? "—" : formatCount(r.daysInForce, locale)}
                      </td>
                      <td className="px-3 py-2.5">
                        <UsageCell row={r} />
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="block whitespace-nowrap tabular-nums text-[var(--am-text-secondary)]">{formatDateTime(r.rate.createdAt, locale)}</span>
                        <span className="block max-w-[180px] truncate text-[11px] text-[var(--am-text-muted)]">
                          {personName(locale, r.rate.createdByNameEn, r.rate.createdByNameAr)} · {rateSourceLabel(locale, r.rate.source)}
                        </span>
                      </td>
                    </RecordTableRow>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {visible.map((r) => (
                <li key={r.rate.id}>
                  <RecordCardLink href={exchangeRateDetailsHref(r.rate.id)} label={`${r.rate.id} · ${formatRate(r.rate.egpPerUsd, locale)}`} className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <RateValue value={r.rate.egpPerUsd} className="text-[14px] font-extrabold text-[var(--am-text-primary)]" />
                        <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                          {formatIsoDate(r.rate.effectiveDate, locale)} · <span dir="ltr">{r.rate.id}</span>
                        </p>
                      </div>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <RateStatusPill status={r.status} />
                        <RateChangeBadge pct={r.changePct} movement={r.movement} />
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                      <div className="min-w-0">
                        <p className="text-[var(--am-text-muted)]">{tfx(locale, "fx.table.days")}</p>
                        <p className="font-semibold tabular-nums text-[var(--am-text-primary)]">{r.daysInForce == null ? "—" : formatCount(r.daysInForce, locale)}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[var(--am-text-muted)]">{tfx(locale, "fx.table.usage")}</p>
                        <p className="font-semibold tabular-nums text-[var(--am-text-primary)]">{formatCount(r.usage.priceChanges, locale)}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[var(--am-text-muted)]">{tfx(locale, "fx.table.recorded")}</p>
                        <p className="truncate font-semibold text-[var(--am-text-primary)]">{personName(locale, r.rate.createdByNameEn, r.rate.createdByNameAr)}</p>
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

/* ─────────────────────────── Repricing log (TA-28-06) ─────────────────────────── */

export function RunRow({ run, showRate = true }: { run: RepricingRun; showRate?: boolean }) {
  const { locale } = useLocale();
  const href = showRate && run.rateId ? exchangeRateDetailsHref(run.rateId) : priceListDetailsHref(run.priceListId, { tab: "history" });
  return (
    <RecordCardLink href={href} label={`${run.priceListCode} · ${formatDateTime(run.at, locale)}`} className="flex items-center gap-3 px-3.5 py-2.5">
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]" aria-hidden>
        <RefreshCcw className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
            {historySourceLabel(locale, run.source)} · <span dir="ltr">{run.priceListCode}</span>
          </span>
          <span className="shrink-0 text-[12px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
            {run.fx != null ? `${formatRate(run.fx, locale)}` : tfx(locale, "fx.run.noFx")}
          </span>
        </span>
        <span className="flex items-baseline justify-between gap-2 text-[11px] text-[var(--am-text-secondary)]">
          <span className="truncate">
            {formatCount(run.entries.length, locale)} {tfx(locale, "fx.lines")} · {personName(locale, run.userNameEn, run.userNameAr)}
          </span>
          <span className="shrink-0 tabular-nums text-[var(--am-text-muted)]">{formatDateTime(run.at, locale)}</span>
        </span>
      </span>
    </RecordCardLink>
  );
}

function RepricingLogCard({ runs }: { runs: RepricingRun[] }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tfx(locale, "fx.runs.title")}
      icon={<RefreshCcw className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        runs.length > 0 ? (
          <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
            {formatCount(runs.length, locale)}
          </span>
        ) : null
      }
    >
      {runs.length === 0 ? (
        <EmptyState icon={RefreshCcw} label={tfx(locale, "fx.runs.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {runs.slice(0, 7).map((run) => (
            <li key={run.key}>
              <RunRow run={run} />
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Converter & activity ─────────────────────────── */

function ConverterCard({ current }: { current: RateRow | null }) {
  const { locale } = useLocale();
  const [amount, setAmount] = useState("100");
  const [from, setFrom] = useState<"USD" | "EGP">("USD");
  const n = Number(amount.replace(/,/g, "."));
  const valid = amount.trim() !== "" && Number.isFinite(n) && n >= 0;
  const rate = current?.rate.egpPerUsd ?? null;
  const result = valid && rate ? (from === "USD" ? n * rate : n / rate) : null;
  const to = from === "USD" ? "EGP" : "USD";
  return (
    <DashboardCard
      title={tfx(locale, "fx.conv.title")}
      icon={<ArrowLeftRight className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
    >
      {!rate ? (
        <EmptyState icon={Landmark} label={tfx(locale, "fx.kpi.noRate")} />
      ) : (
        <>
          <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{tfx(locale, "fx.conv.amount")}</span>
              <span className="relative">
                <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-[11.5px] font-bold text-[var(--am-text-muted)]" dir="ltr">
                  {from}
                </span>
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputMode="decimal"
                  dir="ltr"
                  aria-label={tfx(locale, "fx.conv.amount")}
                  className="am-focus-ring h-10 w-full rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-12 pe-3 text-[14px] font-bold tabular-nums"
                />
              </span>
            </label>
            <button
              type="button"
              onClick={() => setFrom(to)}
              aria-label={tfx(locale, "fx.conv.swap")}
              className="am-focus-ring inline-flex size-10 items-center justify-center justify-self-center rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)]"
            >
              <ArrowLeftRight className="size-4" aria-hidden />
            </button>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{tfx(locale, "fx.conv.result")}</span>
              <span className="flex h-10 items-center rounded-[10px] bg-[var(--am-blue-100)] px-3 text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                {result != null ? formatMoney2(result, to, locale) : "—"}
              </span>
            </div>
          </div>
          <p className="mt-auto text-[11px] text-[var(--am-text-muted)]">
            {tfx(locale, "fx.conv.basis")} <span className="font-bold text-[var(--am-text-secondary)]" dir="ltr">{formatRate(rate, locale)} EGP/USD</span> ·{" "}
            {formatIsoDate(current!.rate.effectiveDate, locale)}
          </p>
        </>
      )}
    </DashboardCard>
  );
}

function ActivityCard() {
  const { locale } = useLocale();
  const events = useClientActivity()
    .filter((e) => e.entityType === "exchange-rate")
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);
  return (
    <DashboardCard
      title={tfx(locale, "fx.activity.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {events.length === 0 ? (
        <EmptyState icon={History} label={tfx(locale, "fx.activity.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {events.map((e) => (
            <li key={e.id}>
              <RecordCardLink href={exchangeRateDetailsHref(e.entityId)} label={e.entityId} className="flex items-start gap-3 px-3.5 py-2.5">
                <span
                  className={cn(
                    "mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px]",
                    e.action === "create" ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                  )}
                  aria-hidden
                >
                  {e.action === "create" ? <Plus className="size-3.5" /> : <History className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[12px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? e.summaryAr : e.summaryEn}</span>
                  <span className="block text-[11px] text-[var(--am-text-muted)]">
                    {personName(locale, e.actorNameEn, e.actorNameAr)} · {formatDateTime(e.createdAt, locale)}
                  </span>
                </span>
              </RecordCardLink>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function ExchangeRatesOverview() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const rates = useExchangeRates();
  const history = usePriceHistory();
  const lists = usePriceLists();
  const items = useItems();
  const editor = useRateEditor();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [tab, setTab] = useState<StatusTab>("all");
  const [importOpen, setImportOpen] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const today = todayIsoDate();

  const hub = useMemo(
    () => buildExchangeRatesHub({ rates: mounted ? rates : [], history, items, from, to, today }),
    [mounted, rates, history, items, from, to, today],
  );
  const currentRate = hub.current?.rate ?? null;
  const alignment = useMemo(
    () => priceListAlignment(mounted ? lists : [], mounted ? items : [], currentRate),
    [mounted, lists, items, currentRate],
  );

  function filterTable(next: StatusTab) {
    setTab(next);
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const columns = [
    { key: "id", label: tfx(locale, "fx.csv.id") },
    { key: "effective", label: tfx(locale, "fx.table.effective") },
    { key: "rate", label: tfx(locale, "fx.table.rate") },
    { key: "previous", label: tfx(locale, "fx.kpi.previous") },
    { key: "change", label: tfx(locale, "fx.table.change") },
    { key: "changePct", label: `${tfx(locale, "fx.table.change")} %` },
    { key: "status", label: tfx(locale, "fx.table.status") },
    { key: "days", label: tfx(locale, "fx.table.days") },
    { key: "lines", label: tfx(locale, "fx.table.usage") },
    { key: "runs", label: tfx(locale, "fx.runs.title") },
    { key: "recordedAt", label: tfx(locale, "fx.table.recorded") },
    { key: "recordedBy", label: tfx(locale, "fx.csv.user") },
    { key: "source", label: tfx(locale, "fx.csv.source") },
    { key: "notes", label: tfx(locale, "fx.csv.notes") },
  ] as const;

  function cells(r: RateRow): Record<(typeof columns)[number]["key"], string> {
    return {
      id: r.rate.id,
      effective: r.rate.effectiveDate,
      rate: String(r.rate.egpPerUsd),
      previous: r.previous ? String(r.previous.egpPerUsd) : "",
      change: r.change != null ? String(r.change) : "",
      changePct: r.changePct != null ? r.changePct.toFixed(2) : "",
      status: statusLabel(locale, r.status),
      days: r.daysInForce == null ? "" : String(r.daysInForce),
      lines: String(r.usage.priceChanges),
      runs: String(r.usage.runs),
      recordedAt: formatDateTime(r.rate.createdAt, locale),
      recordedBy: personName(locale, r.rate.createdByNameEn, r.rate.createdByNameAr),
      source: rateSourceLabel(locale, r.rate.source),
      notes: r.rate.notes,
    };
  }

  /** Export = rate records in the selected period and status tab. */
  function exportCsv() {
    const list = hub.periodRows.filter((r) => tab === "all" || r.status === tab);
    if (list.length === 0) return;
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [columns.map((c) => cell(c.label)).join(",")];
    for (const r of list) {
      const c = cells(r);
      lines.push(columns.map((col) => cell(c[col.key])).join(","));
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-exchange-rates-${from}-${to}.csv`);
    toast.push(tfx(locale, "fx.toast.exported").replace("{n}", formatCount(list.length, locale)));
  }

  function getExportModel(list: RateRow[]): DocumentExportModel | null {
    return {
      documentId: `EXCHANGE-RATES-${to}`,
      title: tfx(locale, "fx.table.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tfx(locale, "fx.title"),
      locale,
      meta: [
        { label: tfx(locale, "fx.kpi.current"), value: hub.current ? `${formatRate(hub.current.rate.egpPerUsd, locale)} EGP/USD` : "—" },
        { label: tfx(locale, "fx.kpi.effective"), value: hub.current ? formatIsoDate(hub.current.rate.effectiveDate, locale) : "—" },
        { label: tfx(locale, "fx.kpi.updates"), value: formatCount(hub.periodRows.length, locale) },
        { label: tfx(locale, "fx.move.net"), value: formatSignedPct(hub.movement.netChangePct, locale) },
      ],
      columns: [
        { key: "effective", label: tfx(locale, "fx.table.effective") },
        { key: "rate", label: tfx(locale, "fx.table.rate"), align: "end" },
        { key: "change", label: tfx(locale, "fx.table.change"), align: "end" },
        { key: "status", label: tfx(locale, "fx.table.status") },
        { key: "days", label: tfx(locale, "fx.table.days"), align: "end" },
        { key: "lines", label: tfx(locale, "fx.table.usage"), align: "end" },
        { key: "recorded", label: tfx(locale, "fx.table.recorded") },
        { key: "user", label: tfx(locale, "fx.csv.user") },
      ],
      rows: list.map((r) => ({
        cells: {
          effective: formatIsoDate(r.rate.effectiveDate, locale),
          rate: formatRate(r.rate.egpPerUsd, locale),
          change: r.movement === "first" ? movementLabel(locale, "first") : formatSignedPct(r.changePct, locale),
          status: statusLabel(locale, r.status),
          days: r.daysInForce == null ? "—" : r.daysInForce,
          lines: r.usage.priceChanges,
          recorded: formatDateTime(r.rate.createdAt, locale),
          user: personName(locale, r.rate.createdByNameEn, r.rate.createdByNameAr),
        },
      })),
      notes: tfx(locale, "fx.honesty"),
      fileStem: `exchange-rates-${from}-${to}`,
    };
  }

  const exportCount = hub.periodRows.filter((r) => tab === "all" || r.status === tab).length;

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tfx(locale, "fx.title")}
          subtitle={tfx(locale, "fx.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Landmark className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tfx(locale, "fx.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tfx(locale, "fx.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={exportCount === 0} title={(exportCount === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tfx(locale, "fx.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tfx(locale, "fx.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={editor.openCreate}>
                <Plus className="size-3.5" aria-hidden />
                {tfx(locale, "fx.update")}
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow hub={hub} alignment={alignment} />
        </div>
      </div>

      <FxHonestyNote className="relative z-[1]" />

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TrendCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <MovementCard hub={hub} onFilter={filterTable} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ImpactCard alignment={alignment} />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <RatesCard hub={hub} tab={tab} onTab={setTab} getExportModel={getExportModel} anchorRef={tableRef} />
        </div>
        <div className="min-h-0 min-w-0">
          <RepricingLogCard runs={hub.periodRuns} />
        </div>
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <ConverterCard current={hub.current} />
        </div>
        <div className="min-h-0 min-w-0">
          <ActivityCard />
        </div>
      </div>

      {editor.node}

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tfx(locale, "fx.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tfx(locale, "fx.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <Upload className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tfx(locale, "fx.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}
