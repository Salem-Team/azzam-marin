"use client";

"use no memo";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Activity,
  ClipboardCheck,
  ClipboardList,
  Download,
  Flame,
  ListChecks,
  PieChart as PieIcon,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Upload,
  UsersRound,
  X,
  GitCompareArrows,
} from "lucide-react";

import {
  ActorAvatar,
  actorName,
  actorRole,
  entityLabel,
  FIELD_CLASS,
  KindBadge,
  MODULE_COLORS,
  MODULE_ICONS,
  ModuleChip,
  moduleLabel,
  kindLabel,
  ReviewBadge,
  SENSITIVITY_COLORS,
  SensitivityBadge,
  summaryOf,
} from "@/components/audit/audit-shared";
import { AuditReviewDialog } from "@/components/audit/audit-review-dialog";
import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { Pager, TableCard } from "@/components/stock-movements/movements-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { bucketLabel, EmptyState, SEARCH_CLASS, SegmentedTabs, TH, THEAD, TOOLTIP_STYLE } from "@/components/warehouses/warehouses-shared";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tal, type AuditLogHubKey } from "@/i18n/audit-log-hub";
import { currentActivityActor } from "@/lib/activity-actor";
import {
  buildAuditHub,
  buildAuditRows,
  filterAuditRows,
  type AuditHubReport,
  type AuditReviewLike,
  type AuditReviewStatus,
  type AuditRow,
} from "@/lib/audit/audit-log-hub";
import { useAuditReviews, type AuditReview } from "@/lib/audit/audit-review-store";
import {
  ANNEX_OPERATIONS,
  AUDIT_ACTION_KINDS,
  AUDIT_MODULES,
  auditRecordHref,
  type AnnexOperation,
  type AuditActionKind,
  type AuditModule,
  type AuditSensitivity,
} from "@/lib/audit/audit-taxonomy";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { auditEntryDetailsHref } from "@/lib/record-routes";
import { useAllSupplierAudit } from "@/lib/suppliers/supplier-audit";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const PAGE = 20;
type SensFilter = AuditSensitivity | "all";
type ReviewFilter = AuditReviewStatus | "unreviewed" | "all";

function customRange(from: string, to: string): DateRangeValue {
  return { preset: "custom", start: new Date(`${from}T00:00:00`), end: new Date(`${to}T23:59:59`) };
}

/* ─────────────────────────── KPIs ─────────────────────────── */

function KpiRow({ hub, onUnreviewed }: { hub: AuditHubReport; onUnreviewed: () => void }) {
  const { locale } = useLocale();
  const t = hub.totals;
  const diffPct = t.events > 0 ? Math.round((t.withDiff / t.events) * 100) : 0;
  const tiles = [
    {
      id: "events",
      icon: Activity,
      tone: "blue" as const,
      label: tal(locale, "alx.kpi.events"),
      value: formatCount(t.events, locale),
      footer: `${tal(locale, "alx.kpi.eventsFoot")}: ${formatCount(t.records, locale)}`,
    },
    {
      id: "sensitive",
      icon: ShieldAlert,
      tone: t.sensitive > 0 ? ("red" as const) : ("green" as const),
      label: tal(locale, "alx.kpi.sensitive"),
      value: formatCount(t.sensitive, locale),
      footer: (
        <button type="button" className="am-focus-ring rounded hover:text-[var(--am-blue-700)] hover:underline" onClick={onUnreviewed}>
          {tal(locale, "alx.kpi.sensitiveFoot")}: {formatCount(t.pendingSensitive, locale)}
        </button>
      ),
    },
    {
      id: "deletions",
      icon: Trash2,
      tone: "orange" as const,
      label: tal(locale, "alx.kpi.deletions"),
      value: formatCount(t.deletions, locale),
      footer: tal(locale, "alx.kpi.deletionsFoot"),
    },
    {
      id: "diff",
      icon: GitCompareArrows,
      tone: "purple" as const,
      label: tal(locale, "alx.kpi.diff"),
      value: formatCount(t.withDiff, locale),
      footer: `${diffPct}% ${tal(locale, "alx.kpi.diffFoot")}`,
    },
    {
      id: "users",
      icon: UsersRound,
      tone: "blue" as const,
      label: tal(locale, "alx.kpi.users"),
      value: formatCount(t.actors, locale),
      footer: tal(locale, "alx.kpi.usersFoot"),
    },
    {
      id: "reviewed",
      icon: ShieldCheck,
      tone: "green" as const,
      label: tal(locale, "alx.kpi.reviewed"),
      value: formatCount(t.reviewed, locale),
      footer: `${tal(locale, "alx.kpi.reviewedFoot")}: ${formatCount(t.flagged, locale)}`,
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

/* ─────────────────────────── Mid cards ─────────────────────────── */

function TrendCard({ hub }: { hub: AuditHubReport }) {
  const { locale } = useLocale();
  const data = hub.trend.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trendBucket, locale) }));
  const empty = data.every((p) => p.total === 0);
  const names: Record<string, string> = {
    high: tal(locale, "alx.sens.high"),
    medium: tal(locale, "alx.sens.medium"),
    low: tal(locale, "alx.sens.low"),
  };
  const legend = (["high", "medium", "low"] as const).map((s) => ({ key: s, color: SENSITIVITY_COLORS[s], label: names[s]! }));
  return (
    <DashboardCard
      title={tal(locale, "alx.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        <ul className="hidden items-center gap-3 sm:flex">
          {legend.map((l) => (
            <li key={l.key} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <span className="size-2 rounded-full" style={{ background: l.color }} aria-hidden />
              {l.label}
            </li>
          ))}
        </ul>
      }
    >
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 52, 40, 66, 48, 74].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tal(locale, "alx.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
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
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={32}
                allowDecimals={false}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 6%, transparent)" }}
                formatter={(value, name) => [formatCount(Number(value), locale), names[String(name)] ?? String(name)]}
              />
              <Bar dataKey="low" stackId="s" fill={SENSITIVITY_COLORS.low} maxBarSize={20} />
              <Bar dataKey="medium" stackId="s" fill={SENSITIVITY_COLORS.medium} maxBarSize={20} />
              <Bar dataKey="high" stackId="s" fill={SENSITIVITY_COLORS.high} radius={[4, 4, 0, 0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

function ModuleCard({ hub, onPick }: { hub: AuditHubReport; onPick: (m: AuditModule) => void }) {
  const { locale } = useLocale();
  const slices = AUDIT_MODULES.map((m) => ({ id: m, name: moduleLabel(m, locale), value: hub.byModule[m], color: MODULE_COLORS[m] })).filter((s) => s.value > 0);
  return (
    <DashboardCard
      title={tal(locale, "alx.module.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <svg viewBox="0 0 128 128" className="size-[104px] -rotate-90" aria-hidden>
            <circle cx="64" cy="64" r="42" fill="none" stroke="color-mix(in srgb, var(--am-blue-700) 14%, var(--am-surface-page))" strokeWidth="14" />
          </svg>
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tal(locale, "alx.module.empty")}</p>
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: (
              <button
                type="button"
                dir="ltr"
                className="am-focus-ring rounded tabular-nums hover:text-[var(--am-blue-700)] hover:underline"
                onClick={() => onPick(s.id)}
                aria-label={`${s.name}: ${formatCount(s.value, locale)}`}
              >
                {formatCount(s.value, locale)}
              </button>
            ),
          }))}
          centerPrimary={formatCount(hub.totals.events, locale)}
          centerSecondary={tal(locale, "alx.module.center")}
          tooltipFormatter={(v) => formatCount(v, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

function CoverageCard({ hub, active, onPick }: { hub: AuditHubReport; active: AnnexOperation | "all"; onPick: (op: AnnexOperation) => void }) {
  const { locale } = useLocale();
  const covered = hub.coverage.filter((c) => c.count > 0).length;
  const max = Math.max(1, ...hub.coverage.map((c) => c.count));
  return (
    <DashboardCard
      title={tal(locale, "alx.coverage.title")}
      icon={<ListChecks className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
          {covered}/{ANNEX_OPERATIONS.length}
        </span>
      }
    >
      <ul className="max-h-[300px] min-h-0 flex-1 overflow-y-auto px-2 py-1.5 lg:max-h-none">
        {hub.coverage.map((c) => (
          <li key={c.op}>
            <button
              type="button"
              onClick={() => onPick(c.op)}
              aria-pressed={active === c.op}
              className={cn(
                "am-focus-ring flex w-full items-center gap-2 rounded-[7px] px-1.5 py-1 text-start am-transition-colors hover:bg-[var(--am-surface-page)]",
                active === c.op && "bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))]",
              )}
            >
              <span
                className={cn("size-1.5 shrink-0 rounded-full", c.count > 0 ? "bg-[var(--am-success-600)]" : "bg-[var(--am-border-default)]")}
                aria-hidden
              />
              <span className={cn("min-w-0 flex-1 truncate text-[11.5px] font-semibold", c.count > 0 ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")}>
                {tal(locale, `alx.op.${c.op}` as AuditLogHubKey)}
              </span>
              <span className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-[var(--am-surface-page)] sm:block" aria-hidden>
                <span className="block h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${(c.count / max) * 100}%` }} />
              </span>
              <span className="w-7 shrink-0 text-end text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">{c.count > 0 ? formatCount(c.count, locale) : "—"}</span>
            </button>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}

/* ─────────────────────────── Log table ─────────────────────────── */

function ModuleIconChip({ module }: { module: AuditModule }) {
  const { locale } = useLocale();
  const Icon = MODULE_ICONS[module];
  return (
    <span
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] text-white"
      style={{ background: MODULE_COLORS[module] }}
      title={moduleLabel(module, locale)}
    >
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{moduleLabel(module, locale)}</span>
    </span>
  );
}

function RecordCell({ row, hrefFor }: { row: AuditRow; hrefFor: (r: AuditRow) => string | null }) {
  const { locale } = useLocale();
  const e = row.event;
  const href = hrefFor(row);
  return (
    <span className="block min-w-0">
      <span className="block truncate text-[12px] font-semibold text-[var(--am-text-primary)]">{entityLabel(e.entityType, locale)}</span>
      {href ? (
        <Link href={href} className="am-focus-ring relative z-[2] block max-w-[150px] truncate rounded font-mono text-[11px] font-bold text-[var(--am-blue-700)] hover:underline" dir="ltr" data-row-ignore>
          {e.entityId || "—"}
        </Link>
      ) : (
        <span className="block max-w-[150px] truncate font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
          {e.entityId || "—"}
        </span>
      )}
    </span>
  );
}

interface LogProps {
  rows: AuditRow[];
  totalAll: number;
  reviews: ReadonlyMap<string, AuditReview>;
  hrefFor: (r: AuditRow) => string | null;
  query: string;
  setQuery: (v: string) => void;
  sens: SensFilter;
  setSens: (v: SensFilter) => void;
  module: AuditModule | "all";
  setModule: (v: AuditModule | "all") => void;
  kind: AuditActionKind | "all";
  setKind: (v: AuditActionKind | "all") => void;
  actor: string;
  setActor: (v: string) => void;
  op: AnnexOperation | "all";
  setOp: (v: AnnexOperation | "all") => void;
  review: ReviewFilter;
  setReview: (v: ReviewFilter) => void;
  actorOptions: { id: string; label: string; secondary?: string }[];
  countsBySens: Record<AuditSensitivity, number>;
  page: number;
  setPage: (p: number) => void;
  onReview: (r: AuditRow) => void;
  hasFilters: boolean;
  clearFilters: () => void;
  recordChip: React.ReactNode;
}

function LogCard(p: LogProps) {
  const { locale } = useLocale();
  const pageCount = Math.max(1, Math.ceil(p.rows.length / PAGE));
  const safePage = Math.min(p.page, pageCount);
  const paged = p.rows.slice((safePage - 1) * PAGE, safePage * PAGE);

  return (
    <TableCard
      title={tal(locale, "alx.log.title")}
      icon={ScrollText}
      action={
        <div className="relative w-full min-w-0 sm:w-[17rem]">
          <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
          <input
            type="search"
            value={p.query}
            onChange={(e) => p.setQuery(e.target.value)}
            placeholder={tal(locale, "alx.log.search")}
            aria-label={tal(locale, "alx.log.search")}
            className={SEARCH_CLASS}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedTabs
            value={p.sens}
            onChange={p.setSens}
            label={tal(locale, "alx.col.sensitivity")}
            options={[
              { id: "all" as const, label: tal(locale, "alx.log.all") },
              ...(["high", "medium", "low"] as const).map((s) => ({ id: s, label: tal(locale, `alx.sens.${s}` as AuditLogHubKey), count: p.countsBySens[s] })),
            ]}
          />
          {p.recordChip}
          {p.hasFilters ? (
            <button type="button" className="am-focus-ring inline-flex h-8 items-center gap-1 rounded-[7px] px-2 text-[11.5px] font-bold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]" onClick={p.clearFilters}>
              <X className="size-3.5" aria-hidden />
              {tal(locale, "alx.log.clear")}
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-1.5 md:grid-cols-3 xl:grid-cols-5">
          <select value={p.module} onChange={(e) => p.setModule(e.target.value as AuditModule | "all")} aria-label={tal(locale, "alx.col.module")} className={FIELD_CLASS}>
            <option value="all">{tal(locale, "alx.log.allModules")}</option>
            {AUDIT_MODULES.map((m) => (
              <option key={m} value={m}>
                {moduleLabel(m, locale)}
              </option>
            ))}
          </select>
          <select value={p.kind} onChange={(e) => p.setKind(e.target.value as AuditActionKind | "all")} aria-label={tal(locale, "alx.col.action")} className={FIELD_CLASS}>
            <option value="all">{tal(locale, "alx.log.allActions")}</option>
            {AUDIT_ACTION_KINDS.map((k) => (
              <option key={k} value={k}>
                {kindLabel(k, locale)}
              </option>
            ))}
          </select>
          <select value={p.op} onChange={(e) => p.setOp(e.target.value as AnnexOperation | "all")} aria-label={tal(locale, "alx.col.ops")} className={FIELD_CLASS}>
            <option value="all">{tal(locale, "alx.log.allOps")}</option>
            {ANNEX_OPERATIONS.map((o) => (
              <option key={o} value={o}>
                {tal(locale, `alx.op.${o}` as AuditLogHubKey)}
              </option>
            ))}
          </select>
          <select value={p.review} onChange={(e) => p.setReview(e.target.value as ReviewFilter)} aria-label={tal(locale, "alx.col.review")} className={FIELD_CLASS}>
            <option value="all">{tal(locale, "alx.log.allReviews")}</option>
            <option value="unreviewed">{tal(locale, "alx.log.unreviewed")}</option>
            {(["reviewed", "follow_up", "flagged"] as const).map((s) => (
              <option key={s} value={s}>
                {tal(locale, `alx.rv.${s}` as AuditLogHubKey)}
              </option>
            ))}
          </select>
          <div className="col-span-2 min-w-0 md:col-span-1 [&_button]:h-8 [&_button]:text-[12px]">
            <SearchableEntitySelect value={p.actor} onChange={p.setActor} options={p.actorOptions} label={tal(locale, "alx.col.user")} placeholder={tal(locale, "alx.log.allUsers")} />
          </div>
        </div>
      </div>

      {p.totalAll === 0 ? (
        <EmptyState icon={ScrollText} label={tal(locale, "alx.log.empty")} />
      ) : p.rows.length === 0 ? (
        <EmptyState icon={Search} label={tal(locale, "alx.log.noMatch")}>
          <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={p.clearFilters}>
            {tal(locale, "alx.log.clear")}
          </button>
        </EmptyState>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[880px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tal(locale, "alx.col.time")}</th>
                  <th className={TH}>{tal(locale, "alx.col.user")}</th>
                  <th className={TH}>{tal(locale, "alx.col.action")}</th>
                  <th className={TH}>{tal(locale, "alx.col.record")}</th>
                  <th className={TH}>{tal(locale, "alx.col.summary")}</th>
                  <th className={TH}>{tal(locale, "alx.col.review")}</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => {
                  const e = r.event;
                  const rv = p.reviews.get(e.id) ?? null;
                  const name = actorName(e, locale);
                  return (
                    <RecordTableRow key={e.id} className={r.sensitivity === "high" && !rv ? "shadow-[inset_3px_0_0_var(--am-danger-600)] rtl:shadow-[inset_-3px_0_0_var(--am-danger-600)]" : undefined}>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] tabular-nums">
                        <StretchedRecordLink href={auditEntryDetailsHref(e.id)} label={`${tal(locale, "alx.log.open")} ${e.id}`}>
                          <span className="block font-semibold text-[var(--am-blue-700)]">{formatDateTime(e.createdAt, locale)}</span>
                          <span className="block font-mono text-[10.5px] text-[var(--am-text-muted)]" dir="ltr">
                            {e.id}
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <ActorAvatar name={name} size={28} />
                          <span className="min-w-0">
                            <span className="block max-w-[120px] truncate text-[12px] font-bold text-[var(--am-text-primary)]">{name}</span>
                            <span className="block max-w-[120px] truncate text-[10.5px] text-[var(--am-text-muted)]">{actorRole(e, locale) || "—"}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex flex-col items-start gap-1">
                          <KindBadge kind={r.kind} />
                          <SensitivityBadge level={r.sensitivity} />
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <ModuleIconChip module={r.module} />
                          <RecordCell row={r} hrefFor={p.hrefFor} />
                        </span>
                      </td>
                      <td className="min-w-[200px] max-w-[320px] px-3 py-2.5">
                        <span className="line-clamp-2 text-[12px] text-[var(--am-text-primary)]" title={summaryOf(e, locale)} dir="auto">
                          {summaryOf(e, locale)}
                        </span>
                        {r.hasDiff ? (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--am-purple-600)]">
                            <GitCompareArrows className="size-3" aria-hidden />
                            {tal(locale, "alx.col.values")}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex items-center gap-1.5">
                          <ReviewBadge status={rv?.status ?? null} compact />
                          <button
                            type="button"
                            data-row-ignore
                            onClick={() => p.onReview(r)}
                            className="am-focus-ring relative z-[2] inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-[6px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[11px] font-bold text-[var(--am-blue-700)] hover:border-[var(--am-blue-700)]"
                          >
                            <ClipboardCheck className="size-3.5" aria-hidden />
                            {tal(locale, rv ? "alx.log.editReview" : "alx.log.review")}
                          </button>
                        </span>
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {paged.map((r) => {
              const e = r.event;
              const rv = p.reviews.get(e.id) ?? null;
              const name = actorName(e, locale);
              return (
                <li key={e.id}>
                  <RecordCardLink href={auditEntryDetailsHref(e.id)} label={summaryOf(e, locale)} className="flex gap-3 px-3.5 py-3">
                    <ActorAvatar name={name} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="line-clamp-2 text-[13px] font-bold text-[var(--am-text-primary)]" dir="auto">
                          {summaryOf(e, locale)}
                        </span>
                        <ReviewBadge status={rv?.status ?? null} compact />
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <SensitivityBadge level={r.sensitivity} />
                        <KindBadge kind={r.kind} />
                        <ModuleChip module={r.module} className="text-[11px]" />
                      </span>
                      <span className="mt-1 block text-[11px] text-[var(--am-text-muted)]">
                        {name} · <span className="tabular-nums">{formatDateTime(e.createdAt, locale)}</span>
                      </span>
                    </span>
                  </RecordCardLink>
                </li>
              );
            })}
          </ul>
          <Pager page={safePage} pageCount={pageCount} total={p.rows.length} size={PAGE} onPage={p.setPage} />
        </>
      )}
    </TableCard>
  );
}

/* ─────────────────────────── Side cards ─────────────────────────── */

function QueueCard({ hub, onReview, onShowAll }: { hub: AuditHubReport; onReview: (r: AuditRow) => void; onShowAll: () => void }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tal(locale, "alx.queue.title")}
      icon={<ShieldAlert className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        hub.totals.pendingSensitive > 0 ? (
          <span className="rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-danger-600)]">
            {formatCount(hub.totals.pendingSensitive, locale)}
          </span>
        ) : null
      }
    >
      {hub.reviewQueue.length === 0 ? (
        <EmptyState icon={ShieldCheck} label={tal(locale, "alx.queue.empty")} />
      ) : (
        <>
          <ul className="divide-y divide-[var(--am-border-default)]">
            {hub.reviewQueue.map((r) => (
              <li key={r.event.id} className="flex items-center gap-2 px-3.5 py-2.5">
                <Link href={auditEntryDetailsHref(r.event.id)} className="am-focus-ring min-w-0 flex-1 rounded">
                  <span className="line-clamp-2 text-[12px] font-semibold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]" dir="auto">
                    {summaryOf(r.event, locale)}
                  </span>
                  <span className="mt-0.5 block text-[10.5px] text-[var(--am-text-muted)]">
                    {actorName(r.event, locale)} · <span className="tabular-nums">{formatDateTime(r.event.createdAt, locale)}</span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => onReview(r)}
                  aria-label={`${tal(locale, "alx.log.review")} ${r.event.id}`}
                  className="am-focus-ring inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--am-border-default)] text-[var(--am-blue-700)] hover:border-[var(--am-blue-700)]"
                >
                  <ClipboardCheck className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {hub.totals.pendingSensitive > hub.reviewQueue.length ? (
            <button type="button" className="am-focus-ring border-t border-[var(--am-border-default)] px-3.5 py-2 text-start text-[12px] font-bold text-[var(--am-blue-700)] hover:underline" onClick={onShowAll}>
              {tal(locale, "alx.queue.more")}
            </button>
          ) : null}
        </>
      )}
    </DashboardCard>
  );
}

function UsersCard({ hub, onPick }: { hub: AuditHubReport; onPick: (id: string) => void }) {
  const { locale } = useLocale();
  const rows = hub.actors.slice(0, 5);
  const max = Math.max(1, ...rows.map((r) => r.events));
  return (
    <DashboardCard title={tal(locale, "alx.users.title")} icon={<UsersRound className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col p-0">
      {rows.length === 0 ? (
        <EmptyState icon={UsersRound} label={tal(locale, "alx.users.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((a) => {
            const name = actorName({ actorUserId: a.actorId === "unknown" ? "" : a.actorId, actorNameEn: a.nameEn, actorNameAr: a.nameAr }, locale);
            return (
              <li key={a.actorId}>
                <button type="button" onClick={() => onPick(a.actorId)} className="am-focus-ring flex w-full items-center gap-2.5 px-3.5 py-2.5 text-start hover:bg-[var(--am-surface-page)]">
                  <ActorAvatar name={name} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">
                        {formatCount(a.events, locale)} {tal(locale, "alx.users.ops")}
                      </span>
                    </span>
                    <span className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                      <span style={{ width: `${((a.events - a.sensitive) / max) * 100}%`, background: SENSITIVITY_COLORS.low }} />
                      <span style={{ width: `${(a.sensitive / max) * 100}%`, background: SENSITIVITY_COLORS.high }} />
                    </span>
                    <span className="mt-0.5 flex justify-between text-[10.5px] text-[var(--am-text-muted)]">
                      <span className="truncate">{locale === "ar" ? a.roleAr || a.roleEn : a.roleEn || a.roleAr}</span>
                      <span className="shrink-0 font-semibold text-[var(--am-danger-600)]">
                        {formatCount(a.sensitive, locale)} {tal(locale, "alx.users.sensitive")}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

function HotRecordsCard({ hub, onPick }: { hub: AuditHubReport; onPick: (type: string, id: string) => void }) {
  const { locale } = useLocale();
  return (
    <DashboardCard title={tal(locale, "alx.hot.title")} icon={<Flame className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col p-0">
      {hub.hotRecords.length === 0 ? (
        <EmptyState icon={Flame} label={tal(locale, "alx.hot.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.hotRecords.map((r) => (
            <li key={`${r.entityType}-${r.entityId}`}>
              <button type="button" onClick={() => onPick(r.entityType, r.entityId)} className="am-focus-ring flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-start hover:bg-[var(--am-surface-page)]">
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-bold text-[var(--am-text-primary)]">{entityLabel(r.entityType, locale)}</span>
                  <span className="block truncate font-mono text-[10.5px] text-[var(--am-text-muted)]" dir="ltr">
                    {r.entityId}
                  </span>
                </span>
                <span className="shrink-0 text-end">
                  <span className="block text-[12px] font-extrabold tabular-nums text-[var(--am-text-primary)]">
                    {formatCount(r.events, locale)} <span className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tal(locale, "alx.hot.changes")}</span>
                  </span>
                  {r.sensitive > 0 ? (
                    <span className="block text-[10.5px] font-semibold text-[var(--am-danger-600)]">
                      {formatCount(r.sensitive, locale)} {tal(locale, "alx.users.sensitive")}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

function AuditLogHubInner() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const activity = useClientActivity();
  const supplierAudit = useAllSupplierAudit();
  const reviewList = useAuditReviews();
  const items = useItems();

  const deepType = (searchParams.get("type") ?? "").trim();
  const deepRecord = (searchParams.get("record") ?? "").trim();
  const deepActor = (searchParams.get("actor") ?? "").trim();
  const deepReview = (searchParams.get("review") ?? "").trim() as ReviewFilter | "";
  const hasDeep = Boolean(deepRecord || deepActor);

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [periodTouched, setPeriodTouched] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [sens, setSens] = useState<SensFilter>("all");
  const [module, setModule] = useState<AuditModule | "all">("all");
  const [kind, setKind] = useState<AuditActionKind | "all">("all");
  const [op, setOp] = useState<AnnexOperation | "all">("all");
  const [actor, setActor] = useState(deepActor);
  const [review, setReview] = useState<ReviewFilter>(deepReview || "all");
  const [record, setRecord] = useState<{ type: string; id: string } | null>(deepRecord ? { type: deepType, id: deepRecord } : null);
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState<AuditRow | null>(null);

  const session = currentActivityActor();
  const allRows = useMemo(
    () => (mounted ? buildAuditRows(activity, supplierAudit, session) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mounted, activity, supplierAudit],
  );
  const reviews = useMemo(() => new Map(reviewList.map((r) => [r.eventId, r] as const)), [reviewList]);
  const reviewLike = reviews as ReadonlyMap<string, AuditReviewLike>;
  const codeById = useMemo(() => new Map(items.map((i) => [i.id, i.itemCode] as const)), [items]);
  const hrefFor = (r: AuditRow) => auditRecordHref(r.event.entityType, r.event.entityId, { itemCodeById: (id) => codeById.get(id) });

  const today = todayIsoDate();
  const firstDay = allRows.length ? allRows[allRows.length - 1]!.day : today;
  const effectivePeriod = hasDeep && !periodTouched ? customRange(firstDay < today ? firstDay : today, today) : period;
  const from = isoDateString(effectivePeriod.start);
  const to = isoDateString(effectivePeriod.end);

  const hub = useMemo(() => buildAuditHub({ rows: allRows, period: { from, to }, reviews: reviewLike }), [allRows, from, to, reviewLike]);

  const scoped = record ? allRows.filter((r) => r.event.entityId === record.id && (!record.type || r.event.entityType === record.type)) : allRows;
  const filteredNoSens = filterAuditRows(scoped, { period: { from, to }, module, kind, operation: op, actorId: actor || undefined, review, query }, reviewLike);
  const rows = sens === "all" ? filteredNoSens : filteredNoSens.filter((r) => r.sensitivity === sens);
  const countsBySens: Record<AuditSensitivity, number> = { high: 0, medium: 0, low: 0 };
  for (const r of filteredNoSens) countsBySens[r.sensitivity] += 1;

  const actorOptions = useMemo(() => {
    const seen = new Map<string, { id: string; label: string; secondary?: string }>();
    for (const r of allRows) {
      const id = r.event.actorUserId;
      if (!id || seen.has(id)) continue;
      seen.set(id, { id, label: actorName(r.event, locale), secondary: actorRole(r.event, locale) });
    }
    return [{ id: "", label: tal(locale, "alx.log.allUsers") }, ...seen.values()];
  }, [allRows, locale]);

  const hasFilters = Boolean(query || sens !== "all" || module !== "all" || kind !== "all" || op !== "all" || actor || review !== "all" || record);
  function clearFilters() {
    setQuery("");
    setSens("all");
    setModule("all");
    setKind("all");
    setOp("all");
    setActor("");
    setReview("all");
    setRecord(null);
    setPage(1);
  }
  const reset = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };
  function scrollToLog() {
    document.getElementById("alx-log")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function exportCsv() {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header = [
      tal(locale, "alx.col.id"),
      tal(locale, "alx.col.time"),
      tal(locale, "alx.col.user"),
      tal(locale, "alx.d.role"),
      tal(locale, "alx.d.userId"),
      tal(locale, "alx.col.action"),
      "action",
      tal(locale, "alx.col.module"),
      tal(locale, "alx.col.record"),
      "record id",
      tal(locale, "alx.col.summary"),
      tal(locale, "alx.col.sensitivity"),
      tal(locale, "alx.col.ops"),
      tal(locale, "alx.d.before"),
      tal(locale, "alx.d.after"),
      tal(locale, "alx.col.ip"),
      tal(locale, "alx.col.review"),
    ];
    const lines = [header.map(cell).join(",")];
    for (const r of rows) {
      const e = r.event;
      const rv = reviews.get(e.id);
      lines.push(
        [
          e.id,
          formatDateTime(e.createdAt, locale),
          actorName(e, locale),
          actorRole(e, locale),
          e.actorUserId,
          kindLabel(r.kind, locale),
          e.action,
          moduleLabel(r.module, locale),
          entityLabel(e.entityType, locale),
          e.entityId,
          summaryOf(e, locale),
          tal(locale, `alx.sens.${r.sensitivity}` as AuditLogHubKey),
          r.operations.map((o) => tal(locale, `alx.op.${o}` as AuditLogHubKey)).join(" | "),
          e.detailBefore ?? "",
          e.detailAfter ?? "",
          e.ipAddress ?? tal(locale, "alx.ipUnavailable"),
          tal(locale, `alx.rv.${rv?.status ?? "none"}` as AuditLogHubKey),
        ]
          .map(cell)
          .join(","),
      );
    }
    downloadCsvFile(`﻿${lines.join("\n")}`, `azzam-marine-audit-log-${today}.csv`);
    toast.push(tal(locale, "alx.toast.exported"));
  }

  const recordChip = record ? (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-3 pe-1 text-[12px] font-semibold text-[var(--am-text-primary)]">
      <span className="text-[var(--am-text-muted)]">{entityLabel(record.type, locale)}:</span>
      <span dir="ltr" className="font-mono text-[11.5px]">
        {record.id}
      </span>
      <button type="button" className="am-focus-ring inline-flex size-6 items-center justify-center rounded-full hover:bg-[var(--am-surface-page)]" onClick={() => reset(setRecord)(null)} aria-label={tal(locale, "alx.log.clear")}>
        <X className="size-3.5" aria-hidden />
      </button>
    </span>
  ) : null;

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            title={tal(locale, "alx.title")}
            subtitle={tal(locale, "alx.tagline")}
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <ShieldCheck className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <DateRangeFilter
                  value={effectivePeriod}
                  onChange={(v) => {
                    setPeriod(v);
                    setPeriodTouched(true);
                    setPage(1);
                  }}
                  tone="onNavy"
                />
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tal(locale, "alx.import")}>
                  <Upload className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tal(locale, "alx.import")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={rows.length === 0} title={(rows.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tal(locale, "alx.export")}>
                  <Download className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tal(locale, "alx.export")}</span>
                </button>
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <KpiRow
              hub={hub}
              onUnreviewed={() => {
                setSens("high");
                reset(setReview)("unreviewed");
                scrollToLog();
              }}
            />
          </div>
        </div>

        <div className="am-ptr-mid-grid relative z-[1]">
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            <TrendCard hub={hub} />
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            <ModuleCard
              hub={hub}
              onPick={(m) => {
                reset(setModule)(m);
                scrollToLog();
              }}
            />
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            <CoverageCard
              hub={hub}
              active={op}
              onPick={(o) => {
                reset(setOp)(op === o ? "all" : o);
                scrollToLog();
              }}
            />
          </div>
        </div>

        <div className="am-ptr-bottom-grid relative z-[1]">
          <div id="alx-log" className="min-h-0 min-w-0 scroll-mt-4">
            <LogCard
              rows={rows}
              totalAll={allRows.length}
              reviews={reviews}
              hrefFor={hrefFor}
              query={query}
              setQuery={reset(setQuery)}
              sens={sens}
              setSens={reset(setSens)}
              module={module}
              setModule={reset(setModule)}
              kind={kind}
              setKind={reset(setKind)}
              actor={actor}
              setActor={reset(setActor)}
              op={op}
              setOp={reset(setOp)}
              review={review}
              setReview={reset(setReview)}
              actorOptions={actorOptions}
              countsBySens={countsBySens}
              page={page}
              setPage={setPage}
              onReview={setReviewing}
              hasFilters={hasFilters}
              clearFilters={clearFilters}
              recordChip={recordChip}
            />
          </div>
          <div className="flex min-h-0 min-w-0 flex-col gap-3">
            <QueueCard
              hub={hub}
              onReview={setReviewing}
              onShowAll={() => {
                setSens("high");
                reset(setReview)("unreviewed");
                scrollToLog();
              }}
            />
            <UsersCard
              hub={hub}
              onPick={(id) => {
                reset(setActor)(id === "unknown" ? "" : id);
                scrollToLog();
              }}
            />
            <HotRecordsCard
              hub={hub}
              onPick={(type, id) => {
                reset(setRecord)({ type, id });
                scrollToLog();
              }}
            />
          </div>
        </div>

        <p
          role="note"
          className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]"
        >
          {tal(locale, "alx.honesty")}
        </p>
      </div>

      {reviewing ? (
        <AuditReviewDialog
          row={reviewing}
          existing={reviews.get(reviewing.event.id) ?? null}
          onClose={() => setReviewing(null)}
          onSaved={() => toast.push(tal(locale, "alx.toast.reviewSaved"))}
        />
      ) : null}

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tal(locale, "alx.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tal(locale, "alx.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tal(locale, "alx.importUnavailable")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function AuditLogHub() {
  return (
    <ToastProvider>
      <AuditLogHubInner />
    </ToastProvider>
  );
}
