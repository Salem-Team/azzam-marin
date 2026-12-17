"use client";

"use no memo";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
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
import {
  ArrowDownRight,
  ArrowUpRight,
  ClipboardList,
  Clock3,
  Download,
  FileSpreadsheet,
  Hourglass,
  Layers,
  ListChecks,
  PieChart as PieIcon,
  Plus,
  Search,
  ShieldOff,
  Table2,
  TrendingUp,
  Upload,
  Waypoints,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { BulkUpdateFormDialog } from "@/components/pricing/bulk-updates/bulk-update-form-dialog";
import {
  actorName,
  changeText,
  DIRECTION_COLORS,
  EmptyState,
  formatSignedPct,
  HonestyNote,
  PctBadge,
  reasonLabel,
  REASON_COLORS,
  SCOPE_COLORS,
  scopeKindLabel,
  scopeText,
  ScopeChip,
  SegmentedTabs,
  STATUS_COLORS,
  statusLabel,
  StatusPill,
  TH,
  THEAD,
  TOOLTIP_STYLE,
} from "@/components/pricing/bulk-updates/bulk-updates-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tbx } from "@/i18n/bulk-price-updates-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import {
  buildBulkPriceUpdatesHub,
  bulkJobStats,
  EXCLUDE_REASONS,
  type BulkHubReport,
  type BulkPriceUpdateJobRecord,
} from "@/lib/bulk-price-updates-overview";
import { useBulkPriceUpdateJobs } from "@/lib/bulk-price-updates-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { usePriceLists } from "@/lib/price-lists-store";
import { bulkPriceUpdateDetailsHref, priceListDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { BulkPriceUpdateStatus } from "@/types/pricing";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

type StatusTab = BulkPriceUpdateStatus | "all";

function bucketLabel(key: string, bucket: "day" | "month", locale: Locale) {
  if (bucket === "day") return formatIsoDate(key, locale);
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    year: "2-digit",
  });
}

function jobSearchText(locale: Locale, j: BulkPriceUpdateJobRecord): string {
  return `${j.id} ${j.priceListCode} ${j.reason} ${scopeText(locale, j.scope)} ${j.scope.brands.join(" ")} ${actorName(locale, j.createdBy)}`.toLowerCase();
}

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ hub }: { hub: BulkHubReport }) {
  const { locale } = useLocale();
  const tiles = [
    {
      id: "jobs",
      icon: ClipboardList,
      tone: "blue" as const,
      label: tbx(locale, "bpx.kpi.jobs"),
      value: formatCount(hub.jobs.length, locale),
      footer: `${tbx(locale, "bpx.kpi.jobsFoot")}: ${formatCount(hub.lists.length, locale)}`,
    },
    {
      id: "applied",
      icon: ListChecks,
      tone: "green" as const,
      label: tbx(locale, "bpx.kpi.applied"),
      value: formatCount(hub.appliedLines, locale),
      footer: `${tbx(locale, "bpx.kpi.appliedFoot")}: ${formatCount(hub.counts.applied, locale)}`,
    },
    {
      id: "pending",
      icon: Hourglass,
      tone: "orange" as const,
      label: tbx(locale, "bpx.kpi.pending"),
      value: formatCount(hub.counts.preview, locale),
      footer: `${tbx(locale, "bpx.kpi.pendingFoot")}: ${formatCount(hub.pendingLines, locale)}`,
    },
    {
      id: "raised",
      icon: ArrowUpRight,
      tone: "blue" as const,
      label: tbx(locale, "bpx.kpi.raised"),
      value: formatCount(hub.raisedJobs, locale),
      footer: `${tbx(locale, "bpx.kpi.raisedFoot")}: ${formatSignedPct(hub.avgRaisePct, locale)}`,
    },
    {
      id: "lowered",
      icon: ArrowDownRight,
      tone: "orange" as const,
      label: tbx(locale, "bpx.kpi.lowered"),
      value: formatCount(hub.loweredJobs, locale),
      footer: `${tbx(locale, "bpx.kpi.loweredFoot")}: ${formatSignedPct(hub.avgLowerPct, locale)}`,
    },
    {
      id: "excluded",
      icon: ShieldOff,
      tone: "purple" as const,
      label: tbx(locale, "bpx.kpi.excluded"),
      value: formatCount(hub.excludedTotal, locale),
      footer: `${tbx(locale, "bpx.kpi.excludedFoot")}: ${formatCount(hub.excludedByReason.manual, locale)} · ${formatCount(hub.excludedByReason.flagged, locale)}`,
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

/* ─────────────────────────── Trend ─────────────────────────── */

function TrendCard({ hub }: { hub: BulkHubReport }) {
  const { locale } = useLocale();
  const data = hub.trend.points.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trend.bucket, locale) }));
  const empty = data.every((p) => p.jobs === 0 && p.appliedLines === 0);
  const legend = [
    { key: "jobs", color: "color-mix(in srgb, var(--am-blue-700) 32%, var(--am-surface-page))", label: tbx(locale, "bpx.trend.jobs") },
    { key: "appliedLines", color: "var(--am-navy-800)", label: tbx(locale, "bpx.trend.lines") },
  ];
  return (
    <DashboardCard
      title={tbx(locale, "bpx.trend.title")}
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
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tbx(locale, "bpx.trend.empty")}</p>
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
                yAxisId="jobs"
                allowDecimals={false}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={28}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <YAxis
                yAxisId="lines"
                allowDecimals={false}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={34}
                orientation={locale === "ar" ? "left" : "right"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name) => [formatCount(Number(value), locale), legend.find((l) => l.key === name)?.label ?? String(name)]}
              />
              <Bar yAxisId="jobs" dataKey="jobs" fill="color-mix(in srgb, var(--am-blue-700) 32%, var(--am-surface-page))" radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Line
                yAxisId="lines"
                type="monotone"
                dataKey="appliedLines"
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

/* ─────────────────────────── Scope mix ─────────────────────────── */

function ScopeMixCard({ hub }: { hub: BulkHubReport }) {
  const { locale } = useLocale();
  const total = hub.jobs.length;
  const slices = hub.scopeMix.map((s) => ({
    id: s.kind,
    name: scopeKindLabel(locale, s.kind),
    value: s.count,
    color: SCOPE_COLORS[s.kind],
  }));
  return (
    <DashboardCard
      title={tbx(locale, "bpx.mix.title")}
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
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tbx(locale, "bpx.mix.empty")}</p>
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
          centerSecondary={tbx(locale, "bpx.mix.center")}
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

/* ─────────────────────────── Direction ─────────────────────────── */

function DirectionCard({ hub }: { hub: BulkHubReport }) {
  const { locale } = useLocale();
  const total = Math.max(1, hub.raisedJobs + hub.loweredJobs);
  const rows = [
    { id: "raise" as const, icon: ArrowUpRight, count: hub.raisedJobs, avg: hub.avgRaisePct },
    { id: "lower" as const, icon: ArrowDownRight, count: hub.loweredJobs, avg: hub.avgLowerPct },
  ];
  return (
    <DashboardCard
      title={tbx(locale, "bpx.move.title")}
      icon={<Waypoints className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      <div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
          {rows.map((r) =>
            r.count > 0 ? <span key={r.id} className="h-full" style={{ width: `${(r.count / total) * 100}%`, background: DIRECTION_COLORS[r.id] }} /> : null,
          )}
        </div>
        <ul className="mt-2 grid grid-cols-2 gap-1.5">
          {rows.map((r) => {
            const Icon = r.icon;
            return (
              <li key={r.id} className="flex items-center gap-2 rounded-[8px] px-1.5 py-1">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white" style={{ background: DIRECTION_COLORS[r.id] }} aria-hidden>
                  <Icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{tbx(locale, `bpx.dir.${r.id}`)}</span>
                  <span className="block text-[10.5px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                    {tbx(locale, "bpx.move.avg")} {formatSignedPct(r.avg, locale)}
                  </span>
                </span>
                <span className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(r.count, locale)}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex min-h-0 flex-1 flex-col border-t border-[var(--am-border-default)] pt-2">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-muted)]">{tbx(locale, "bpx.move.top")}</p>
        {hub.biggest.length === 0 ? (
          <p className="flex flex-1 items-center justify-center px-2 py-3 text-center text-[11.5px] font-medium text-[var(--am-text-secondary)]">{tbx(locale, "bpx.move.empty")}</p>
        ) : (
          <ul className="flex flex-col">
            {hub.biggest.slice(0, 3).map(({ job, avgPct }) => (
              <li key={job.id}>
                <Link href={bulkPriceUpdateDetailsHref(job.id)} className="am-focus-ring group flex items-center gap-2 rounded-[7px] px-1 py-1 hover:bg-[var(--am-surface-page)]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" dir="ltr">
                      {job.id}
                    </span>
                    <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]">
                      <span dir="ltr">{job.priceListCode}</span> · {scopeText(locale, job.scope)}
                    </span>
                  </span>
                  <PctBadge pct={avgPct} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Jobs table ─────────────────────────── */

function JobsCard({
  hub,
  visible,
  tab,
  onTab,
  query,
  onQuery,
  anchorRef,
}: {
  hub: BulkHubReport;
  visible: BulkPriceUpdateJobRecord[];
  tab: StatusTab;
  onTab: (t: StatusTab) => void;
  query: string;
  onQuery: (q: string) => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={tbx(locale, "bpx.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="relative min-w-0 flex-1 basis-[12rem] sm:flex-none">
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder={tbx(locale, "bpx.table.search")}
              aria-label={tbx(locale, "bpx.table.search")}
              className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[15rem]"
            />
          </div>
        }
      >
        <div className="border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={tab}
            onChange={onTab}
            label={tbx(locale, "bpx.table.status")}
            options={(["all", "preview", "applied", "cancelled"] as const).map((t) => ({
              id: t,
              label: t === "all" ? tbx(locale, "bpx.all") : statusLabel(locale, t),
              color: t === "all" ? undefined : STATUS_COLORS[t],
              count: t === "all" ? undefined : hub.counts[t],
            }))}
          />
        </div>
        {hub.jobs.length === 0 ? (
          <EmptyState icon={ClipboardList} label={tbx(locale, "bpx.table.empty")} />
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tbx(locale, "bpx.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[860px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tbx(locale, "bpx.table.job")}</th>
                    <th className={TH}>{tbx(locale, "bpx.table.change")}</th>
                    <th className={TH}>{tbx(locale, "bpx.table.scope")}</th>
                    <th className={cn(TH, "text-end")}>{tbx(locale, "bpx.table.lines")}</th>
                    <th className={TH}>{tbx(locale, "bpx.table.avg")}</th>
                    <th className={cn(TH, "text-end")}>{tbx(locale, "bpx.table.excluded")}</th>
                    <th className={TH}>{tbx(locale, "bpx.table.status")}</th>
                    <th className={TH}>{tbx(locale, "bpx.table.date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((j) => {
                    const stats = bulkJobStats(j);
                    const href = bulkPriceUpdateDetailsHref(j.id);
                    return (
                      <RecordTableRow key={j.id}>
                        <td className="relative px-3 py-2.5">
                          <StretchedRecordLink href={href} label={`${j.id} · ${j.priceListCode}`}>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                                <Layers className="size-4" />
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                                  {j.id}
                                </span>
                                <span className="block max-w-[180px] truncate font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                  {j.priceListCode}
                                </span>
                              </span>
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className="inline-flex items-center gap-1 whitespace-nowrap font-extrabold tabular-nums"
                            style={{ color: DIRECTION_COLORS[j.direction] }}
                            dir="ltr"
                          >
                            {j.direction === "raise" ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
                            {changeText(locale, j)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <ScopeChip scope={j.scope} />
                        </td>
                        <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)]">{formatCount(stats.lines, locale)}</td>
                        <td className="px-3 py-2.5">
                          <PctBadge pct={stats.avgPct} />
                        </td>
                        <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]">{formatCount(stats.excluded, locale)}</td>
                        <td className="px-3 py-2.5">
                          <StatusPill status={j.status} />
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="block whitespace-nowrap tabular-nums text-[var(--am-text-secondary)]">{formatDateTime(j.createdAt, locale)}</span>
                          <span className="block max-w-[150px] truncate text-[11px] text-[var(--am-text-muted)]">{actorName(locale, j.createdBy)}</span>
                        </td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {visible.map((j) => {
                const stats = bulkJobStats(j);
                return (
                  <li key={j.id}>
                    <RecordCardLink href={bulkPriceUpdateDetailsHref(j.id)} label={`${j.id} · ${j.priceListCode}`} className="px-3.5 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                            {j.id}
                          </p>
                          <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                            <span dir="ltr">{j.priceListCode}</span> · {scopeText(locale, j.scope)}
                          </p>
                        </div>
                        <StatusPill status={j.status} />
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tbx(locale, "bpx.table.change")}</p>
                          <p className="truncate font-extrabold tabular-nums" style={{ color: DIRECTION_COLORS[j.direction] }} dir="ltr">
                            {changeText(locale, j)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tbx(locale, "bpx.table.lines")}</p>
                          <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]">
                            {formatCount(stats.lines, locale)}
                            {stats.excluded > 0 ? <span className="text-[var(--am-text-muted)]"> (−{formatCount(stats.excluded, locale)})</span> : null}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tbx(locale, "bpx.table.date")}</p>
                          <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]">{formatIsoDate(j.createdAt.slice(0, 10), locale)}</p>
                        </div>
                      </div>
                    </RecordCardLink>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </DashboardCard>
    </div>
  );
}

/* ─────────────────────────── Side cards ─────────────────────────── */

function PendingCard({ hub }: { hub: BulkHubReport }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tbx(locale, "bpx.pending.title")}
      icon={<Hourglass className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        hub.pending.length > 0 ? (
          <span className="rounded-full bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-warning-600)]">
            {formatCount(hub.pending.length, locale)}
          </span>
        ) : null
      }
    >
      {hub.pending.length === 0 ? (
        <EmptyState icon={ListChecks} label={tbx(locale, "bpx.pending.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.pending.slice(0, 6).map((j) => {
            const stats = bulkJobStats(j);
            return (
              <li key={j.id}>
                <RecordCardLink href={bulkPriceUpdateDetailsHref(j.id)} label={`${tbx(locale, "bpx.pending.review")} ${j.id}`} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-white"
                    style={{ background: DIRECTION_COLORS[j.direction] }}
                    aria-hidden
                  >
                    {j.direction === "raise" ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                        {j.id}
                      </span>
                      <span className="shrink-0 text-[12px] font-extrabold tabular-nums" style={{ color: DIRECTION_COLORS[j.direction] }} dir="ltr">
                        {changeText(locale, j)}
                      </span>
                    </span>
                    <span className="flex items-baseline justify-between gap-2 text-[11px] text-[var(--am-text-secondary)]">
                      <span className="truncate">
                        <span dir="ltr">{j.priceListCode}</span> · {formatCount(stats.lines, locale)} {tbx(locale, "bpx.lines")}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-[var(--am-text-muted)]">
                        <Clock3 className="size-3" aria-hidden />
                        {formatDateTime(j.updatedAt, locale)}
                      </span>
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

function ListsCard({ hub }: { hub: BulkHubReport }) {
  const { locale } = useLocale();
  const lists = usePriceLists();
  const max = Math.max(1, ...hub.lists.map((l) => l.jobs));
  return (
    <DashboardCard
      title={tbx(locale, "bpx.lists.title")}
      icon={<FileSpreadsheet className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.lists.length === 0 ? (
        <EmptyState icon={FileSpreadsheet} label={tbx(locale, "bpx.lists.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.lists.slice(0, 6).map((u) => {
            const list = lists.find((l) => l.id === u.priceListId);
            const name = list ? (locale === "ar" ? list.nameAr || list.nameEn : list.nameEn || list.nameAr) : "";
            return (
              <li key={u.priceListId}>
                <RecordCardLink href={priceListDetailsHref(u.priceListId)} label={u.priceListCode} className="block px-3.5 py-2.5">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                      <span className="font-mono" dir="ltr">
                        {u.priceListCode}
                      </span>
                      {name ? <span className="font-medium text-[var(--am-text-muted)]"> · {name}</span> : null}
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-[var(--am-text-muted)]">
                      {formatCount(u.jobs, locale)} {tbx(locale, "bpx.jobs")} · {formatCount(u.appliedLines, locale)} {tbx(locale, "bpx.lines")}
                    </span>
                  </span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                      <span className="block h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${(u.jobs / max) * 100}%` }} />
                    </span>
                    <span className="shrink-0 text-[10.5px] tabular-nums text-[var(--am-text-muted)]">
                      {tbx(locale, "bpx.lists.last")} {formatIsoDate(u.lastAt.slice(0, 10), locale)}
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

function ExclusionsCard({ hub }: { hub: BulkHubReport }) {
  const { locale } = useLocale();
  const rows = EXCLUDE_REASONS.map((r) => ({ reason: r, count: hub.excludedByReason[r] })).filter((r) => r.count > 0);
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <DashboardCard
      title={tbx(locale, "bpx.excl.title")}
      icon={<ShieldOff className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        hub.excludedTotal > 0 ? (
          <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
            {formatCount(hub.excludedTotal, locale)}
          </span>
        ) : null
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={ShieldOff} label={tbx(locale, "bpx.excl.empty")} />
      ) : (
        <ul className="flex flex-col gap-3 px-3.5 py-3">
          {rows.map((r) => (
            <li key={r.reason}>
              <span className="flex items-baseline justify-between gap-2 text-[12px]">
                <span className="flex min-w-0 items-center gap-2 font-semibold text-[var(--am-text-primary)]">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: REASON_COLORS[r.reason] }} aria-hidden />
                  <span className="truncate">{reasonLabel(locale, r.reason)}</span>
                </span>
                <span className="shrink-0 font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(r.count, locale)}</span>
              </span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                <span className="block h-full rounded-full" style={{ width: `${(r.count / max) * 100}%`, background: REASON_COLORS[r.reason] }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function BulkUpdatesOverview() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const mounted = useClientMounted();
  const allJobs = useBulkPriceUpdateJobs();
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [tab, setTab] = useState<StatusTab>("all");
  const [query, setQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const hub = useMemo(() => buildBulkPriceUpdatesHub(mounted ? allJobs : [], { from, to }), [mounted, allJobs, from, to]);

  const q = query.trim().toLowerCase();
  const visible = hub.jobs.filter((j) => (tab === "all" || j.status === tab) && (!q || jobSearchText(locale, j).includes(q)));

  function exportCsv() {
    if (visible.length === 0) return;
    const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const header = [
      tbx(locale, "bpx.table.job"),
      tbx(locale, "bpx.table.list"),
      tbx(locale, "bpx.table.change"),
      tbx(locale, "bpx.table.scope"),
      tbx(locale, "bpx.table.status"),
      tbx(locale, "bpx.table.lines"),
      tbx(locale, "bpx.csv.raised"),
      tbx(locale, "bpx.csv.lowered"),
      tbx(locale, "bpx.table.avg"),
      tbx(locale, "bpx.table.excluded"),
      tbx(locale, "bpx.csv.created"),
      tbx(locale, "bpx.csv.createdBy"),
      tbx(locale, "bpx.csv.appliedAt"),
      tbx(locale, "bpx.csv.appliedBy"),
      tbx(locale, "bpx.csv.reason"),
    ];
    const lines = [header.map(cell).join(",")];
    for (const j of visible) {
      const s = bulkJobStats(j);
      lines.push(
        [
          j.id,
          j.priceListCode,
          changeText(locale, j),
          scopeText(locale, j.scope),
          statusLabel(locale, j.status),
          s.lines,
          s.raised,
          s.lowered,
          s.avgPct != null ? s.avgPct.toFixed(2) : "",
          s.excluded,
          formatDateTime(j.createdAt, locale),
          j.createdBy ? actorName(locale, j.createdBy) : "",
          j.appliedAt ? formatDateTime(j.appliedAt, locale) : "",
          j.appliedBy ? actorName(locale, j.appliedBy) : "",
          j.reason,
        ]
          .map(cell)
          .join(","),
      );
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-bulk-price-updates-${todayIsoDate()}.csv`);
    toast.push(tbx(locale, "bpx.toast.exported", { n: formatCount(visible.length, locale) }));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tbx(locale, "bpx.title")}
          subtitle={tbx(locale, "bpx.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Layers className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tbx(locale, "bpx.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tbx(locale, "bpx.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={visible.length === 0} title={(visible.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tbx(locale, "bpx.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tbx(locale, "bpx.export")}</span>
              </button>
              <button
                type="button"
                className={BANNER_BUTTON_CLASS}
                onClick={() => setFormOpen(true)}
              >
                <Plus className="size-3.5" aria-hidden />
                {tbx(locale, "bpx.new")}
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
          <ScopeMixCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TrendCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DirectionCard hub={hub} />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <JobsCard hub={hub} visible={visible} tab={tab} onTab={setTab} query={query} onQuery={setQuery} anchorRef={tableRef} />
        </div>
        <div className="min-h-0 min-w-0">
          <PendingCard hub={hub} />
        </div>
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <ListsCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0">
          <ExclusionsCard hub={hub} />
        </div>
      </div>

      <BulkUpdateFormDialog
        open={formOpen}
        editing={null}
        onClose={() => setFormOpen(false)}
        onSaved={(job) => {
          toast.push(tbx(locale, "bpx.toast.created", { id: job.id }));
          router.push(bulkPriceUpdateDetailsHref(job.id));
        }}
      />

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tbx(locale, "bpx.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tbx(locale, "bpx.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tbx(locale, "bpx.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}
