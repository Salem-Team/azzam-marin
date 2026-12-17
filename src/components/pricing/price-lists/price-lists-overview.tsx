"use client";

"use no memo";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  BadgeCheck,
  Boxes,
  CircleDollarSign,
  ClipboardList,
  Clock,
  Download,
  History,
  Layers,
  PackageSearch,
  PieChart as PieIcon,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Tags,
  TrendingUp,
  Upload,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PriceListFormDialog } from "@/components/pricing/price-lists/price-list-form-dialog";
import {
  BasisChip,
  basisLabel,
  CURRENCY_COLORS,
  CurrencyChip,
  DeltaBadge,
  EmptyState,
  formatFx,
  formatSignedPct,
  formatUnitPrice,
  HonestyNote,
  ListStatusPill,
  listName,
  partyName,
  PendingStateBadge,
  SegmentedTabs,
  SOURCE_COLORS,
  sourceLabel,
  SourceChip,
  TH,
  THEAD,
  TOOLTIP_STYLE,
} from "@/components/pricing/price-lists/price-lists-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tpl } from "@/i18n/price-lists-hub";
import { useApprovalRequests } from "@/lib/approvals-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { downloadCsvFile } from "@/lib/download-blob";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { usePriceHistory } from "@/lib/price-history-store";
import { buildPriceListsHub, changePct, HISTORY_SOURCES, type PriceListRow, type PriceListsHubReport } from "@/lib/price-lists-overview";
import { usePriceLists } from "@/lib/price-lists-store";
import { itemDetailsHref, priceHistoryEntryDetailsHref, priceListDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { PriceList } from "@/types/pricing";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

function bucketLabel(key: string, bucket: "day" | "month", locale: Locale) {
  if (bucket === "day") return formatIsoDate(key, locale);
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", { month: "short", year: "2-digit" });
}

/* ─────────────────────────── KPIs ─────────────────────────── */

function KpiRow({ hub }: { hub: PriceListsHubReport }) {
  const { locale } = useLocale();
  const tiles = [
    {
      id: "lists",
      icon: Tags,
      tone: "blue" as const,
      label: tpl(locale, "pl.kpi.lists"),
      value: formatCount(hub.listCount, locale),
      footer: `${tpl(locale, "pl.kpi.listsFoot")}: ${formatCount(hub.activeListCount, locale)}`,
    },
    {
      id: "lines",
      icon: Layers,
      tone: "purple" as const,
      label: tpl(locale, "pl.kpi.lines"),
      value: formatCount(hub.lineCount, locale),
      footer: `${tpl(locale, "pl.kpi.linesFoot")}: ${formatCount(hub.scheduledCount, locale)}`,
    },
    {
      id: "coverage",
      icon: PackageSearch,
      tone: hub.coveragePct >= 80 ? ("green" as const) : ("orange" as const),
      label: tpl(locale, "pl.kpi.coverage"),
      value: `${formatCount(hub.coveragePct, locale)}%`,
      footer: `${tpl(locale, "pl.kpi.coverageFoot")}: ${formatCount(hub.unpriced.length, locale)}`,
    },
    {
      id: "changes",
      icon: History,
      tone: "blue" as const,
      label: tpl(locale, "pl.kpi.changes"),
      value: formatCount(hub.stats.count, locale),
      footer: `${tpl(locale, "pl.kpi.changesFoot")}: ${formatCount(hub.stats.itemsAffected, locale)}`,
    },
    {
      id: "avg",
      icon: TrendingUp,
      tone: "purple" as const,
      label: tpl(locale, "pl.kpi.avgChange"),
      value: formatSignedPct(hub.stats.avgChangePct, locale),
      footer: `${tpl(locale, "pl.kpi.avgChangeFoot")}: ${formatCount(hub.stats.up, locale)} / ${formatCount(hub.stats.down, locale)}`,
    },
    {
      id: "pending",
      icon: Clock,
      tone: hub.pendingOpen > 0 ? ("orange" as const) : ("green" as const),
      label: tpl(locale, "pl.kpi.pending"),
      value: formatCount(hub.pendingOpen, locale),
      footer: `${tpl(locale, "pl.kpi.pendingFoot")}: ${formatCount(hub.approvedNotApplied, locale)}`,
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

function CurrencyMixCard({ hub }: { hub: PriceListsHubReport }) {
  const { locale } = useLocale();
  const total = hub.currencyMix.reduce((a, m) => a + m.lines, 0);
  const slices = hub.currencyMix.map((m) => ({ id: m.currency, name: m.currency, value: m.lines, color: CURRENCY_COLORS[m.currency] }));
  return (
    <DashboardCard
      title={tpl(locale, "pl.mix.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <EmptyState icon={PieIcon} label={tpl(locale, "pl.mix.empty")} />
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
          centerSecondary={tpl(locale, "pl.mix.center")}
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

export function ChangeTrendCard({ trend, title }: { trend: PriceListsHubReport["trend"]; title?: string }) {
  const { locale } = useLocale();
  const data = trend.points.map((p) => ({ ...p, label: bucketLabel(p.key, trend.bucket, locale) }));
  const empty = data.every((p) => p.total === 0);
  return (
    <DashboardCard
      title={title ?? tpl(locale, "pl.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {HISTORY_SOURCES.map((s) => (
          <li key={s} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
            <span className="size-2 rounded-full" style={{ background: SOURCE_COLORS[s] }} aria-hidden />
            {sourceLabel(locale, s)}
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
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tpl(locale, "pl.trend.empty")}</p>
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
                allowDecimals={false}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={28}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name) => [formatCount(Number(value), locale), sourceLabel(locale, name as (typeof HISTORY_SOURCES)[number])]}
              />
              {HISTORY_SOURCES.map((s, i) => (
                <Bar
                  key={s}
                  dataKey={s}
                  stackId="src"
                  fill={SOURCE_COLORS[s]}
                  maxBarSize={18}
                  radius={i === HISTORY_SOURCES.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

function FxCard({ hub }: { hub: PriceListsHubReport }) {
  const { locale } = useLocale();
  const rates = useExchangeRates();
  const latest = [...rates].sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || b.createdAt.localeCompare(a.createdAt))[0];
  const previous = latest ? [...rates].filter((r) => r.id !== latest.id && r.effectiveDate <= latest.effectiveDate).sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))[0] : undefined;
  const delta = latest && previous ? changePct(previous.egpPerUsd, latest.egpPerUsd) : null;
  return (
    <DashboardCard
      title={tpl(locale, "pl.fx.title")}
      icon={<CircleDollarSign className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      {!latest ? (
        <EmptyState icon={CircleDollarSign} label={tpl(locale, "pl.fx.none")} />
      ) : (
        <>
          <div className="rounded-[12px] bg-[linear-gradient(110deg,var(--am-navy-900),var(--am-blue-700))] px-3.5 py-3 text-white">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-white/70">{tpl(locale, "pl.fx.perUsd")}</p>
            <p className="mt-0.5 flex items-baseline gap-2">
              <span className="text-[26px] font-extrabold leading-none tabular-nums" dir="ltr">
                {formatFx(latest.egpPerUsd, locale)}
              </span>
              {delta != null ? (
                <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[11px] font-bold tabular-nums" dir="ltr">
                  {formatSignedPct(delta, locale)}
                </span>
              ) : null}
            </p>
            <p className="mt-1.5 text-[11px] text-white/75">
              {tpl(locale, "pl.fx.since")} {formatIsoDate(latest.effectiveDate, locale)} · {tpl(locale, "pl.fx.by")}{" "}
              {partyName(locale, latest.createdByNameEn, latest.createdByNameAr)}
            </p>
          </div>
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-[10px] border px-3 py-2",
              hub.staleEgpLines > 0
                ? "border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_7%,var(--am-surface-raised))]"
                : "border-[var(--am-border-default)] bg-[var(--am-surface-page)]",
            )}
          >
            <span className="text-[20px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(hub.staleEgpLines, locale)}</span>
            <span className="text-[11.5px] font-semibold leading-snug text-[var(--am-text-secondary)]">
              {hub.staleEgpLines > 0 ? tpl(locale, "pl.fx.stale") : tpl(locale, "pl.fx.staleNone")}
            </span>
          </div>
          <div className="mt-auto grid grid-cols-2 gap-2">
            <Link href="/exchange-rates" className="am-btn am-btn--secondary am-btn--sm am-focus-ring justify-center">
              <CircleDollarSign className="size-3.5" aria-hidden />
              {tpl(locale, "pl.fx.rates")}
            </Link>
            <Link href="/automatic-repricing" className="am-btn am-btn--secondary am-btn--sm am-focus-ring justify-center">
              <RefreshCw className="size-3.5" aria-hidden />
              {tpl(locale, "pl.fx.reprice")}
            </Link>
          </div>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Lists table ─────────────────────────── */

type StatusTab = "all" | "active" | "inactive";

function CoverageBar({ pct }: { pct: number }) {
  const { locale } = useLocale();
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
        <span
          className="block h-full rounded-full"
          style={{ width: `${pct}%`, background: pct >= 80 ? "var(--am-success-600)" : pct >= 40 ? "var(--am-blue-700)" : "var(--am-warning-600)" }}
        />
      </span>
      <span className="text-[11.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        {formatCount(pct, locale)}%
      </span>
    </span>
  );
}

function ListsTableCard({
  hub,
  tab,
  onTab,
  getExportModel,
  onNew,
}: {
  hub: PriceListsHubReport;
  tab: StatusTab;
  onTab: (t: StatusTab) => void;
  getExportModel: (rows: PriceListRow[]) => DocumentExportModel;
  onNew: () => void;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visible = hub.rows
    .filter((r) => tab === "all" || r.list.status === tab)
    .filter((r) => !q || `${r.list.code} ${r.list.nameEn} ${r.list.nameAr} ${r.list.notes ?? ""}`.toLowerCase().includes(q))
    .sort((a, b) => (a.list.status === b.list.status ? a.list.code.localeCompare(b.list.code) : a.list.status === "active" ? -1 : 1));
  const counts = { active: hub.rows.filter((r) => r.list.status === "active").length, inactive: hub.rows.filter((r) => r.list.status === "inactive").length };

  return (
    <DashboardCard
      title={tpl(locale, "pl.table.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          <div className="relative min-w-0 flex-1 basis-[12rem] sm:flex-none">
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tpl(locale, "pl.table.search")}
              aria-label={tpl(locale, "pl.table.search")}
              className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[14rem]"
            />
          </div>
          <DocumentExportMenu getModel={() => getExportModel(visible)} disabled={visible.length === 0} compact align="end" />
        </div>
      }
    >
      <div className="border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedTabs
          value={tab}
          onChange={onTab}
          label={tpl(locale, "pl.table.status")}
          options={[
            { id: "all", label: tpl(locale, "pl.tab.all"), count: hub.rows.length },
            { id: "active", label: tpl(locale, "pl.status.active"), count: counts.active, color: "var(--am-success-600)" },
            { id: "inactive", label: tpl(locale, "pl.status.inactive"), count: counts.inactive, color: "var(--am-text-muted)" },
          ]}
        />
      </div>
      {hub.rows.length === 0 ? (
        <EmptyState icon={Tags} label={tpl(locale, "pl.table.empty")}>
          <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onNew}>
            <Plus className="size-3.5" aria-hidden />
            {tpl(locale, "pl.new")}
          </button>
        </EmptyState>
      ) : visible.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tpl(locale, "pl.table.noMatch")}</p>
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[820px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tpl(locale, "pl.table.list")}</th>
                  <th className={TH}>{tpl(locale, "pl.table.basis")}</th>
                  <th className={cn(TH, "text-end")}>{tpl(locale, "pl.table.lines")}</th>
                  <th className={TH}>{tpl(locale, "pl.table.coverage")}</th>
                  <th className={cn(TH, "text-end")}>{tpl(locale, "pl.table.changes")}</th>
                  <th className={TH}>{tpl(locale, "pl.table.updated")}</th>
                  <th className={TH}>{tpl(locale, "pl.table.status")}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <RecordTableRow key={r.list.id}>
                    <td className="relative px-3 py-2.5">
                      <StretchedRecordLink href={priceListDetailsHref(r.list.id)} label={`${r.list.code} · ${listName(locale, r.list)}`}>
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                            <Tags className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5">
                              <span className="truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                                {r.list.code}
                              </span>
                              <CurrencyChip currency={r.list.currency} />
                            </span>
                            <span className="block max-w-[220px] truncate text-[11px] text-[var(--am-text-muted)]">{listName(locale, r.list)}</span>
                          </span>
                        </span>
                      </StretchedRecordLink>
                    </td>
                    <td className="px-3 py-2.5">
                      <BasisChip basis={r.list.basis} />
                    </td>
                    <td className="px-3 py-2.5 text-end">
                      <span className="font-bold tabular-nums text-[var(--am-text-primary)]">{formatCount(r.lines, locale)}</span>
                      {r.pending > 0 ? (
                        <span className="ms-1.5 inline-flex items-center gap-0.5 rounded-full bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] px-1.5 text-[10.5px] font-bold text-[var(--am-warning-600)]">
                          <Clock className="size-3" aria-hidden />
                          {formatCount(r.pending, locale)}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <CoverageBar pct={r.coveragePct} />
                    </td>
                    <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)]">{formatCount(r.changesInPeriod, locale)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[var(--am-text-secondary)]">
                      {formatDateTime(r.lastChangeAt ?? r.list.updatedAt, locale)}
                    </td>
                    <td className="px-3 py-2.5">
                      <ListStatusPill status={r.list.status} />
                    </td>
                  </RecordTableRow>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {visible.map((r) => (
              <li key={r.list.id}>
                <RecordCardLink href={priceListDetailsHref(r.list.id)} label={`${r.list.code} · ${listName(locale, r.list)}`} className="px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5">
                        <span className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                          {r.list.code}
                        </span>
                        <CurrencyChip currency={r.list.currency} />
                      </p>
                      <p className="truncate text-[11.5px] text-[var(--am-text-muted)]">{listName(locale, r.list)}</p>
                    </div>
                    <ListStatusPill status={r.list.status} />
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                    <div className="min-w-0">
                      <p className="text-[var(--am-text-muted)]">{tpl(locale, "pl.table.lines")}</p>
                      <p className="font-bold tabular-nums text-[var(--am-text-primary)]">{formatCount(r.lines, locale)}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[var(--am-text-muted)]">{tpl(locale, "pl.table.coverage")}</p>
                      <CoverageBar pct={r.coveragePct} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[var(--am-text-muted)]">{tpl(locale, "pl.table.basis")}</p>
                      <p className="truncate font-semibold text-[var(--am-text-primary)]">{basisLabel(locale, r.list.basis)}</p>
                    </div>
                  </div>
                </RecordCardLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Side cards ─────────────────────────── */

function RecentChangesCard({ hub }: { hub: PriceListsHubReport }) {
  const { locale } = useLocale();
  const list = hub.changes.slice(0, 7);
  return (
    <DashboardCard
      title={tpl(locale, "pl.recent.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <Link href="/price-history" className="am-focus-ring rounded text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline">
          {tpl(locale, "pl.recent.all")}
        </Link>
      }
    >
      {list.length === 0 ? (
        <EmptyState icon={History} label={tpl(locale, "pl.recent.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((e) => (
            <li key={e.id}>
              <RecordCardLink href={priceHistoryEntryDetailsHref(e.id)} label={`${e.itemCode} · ${e.priceListCode}`} className="flex items-center gap-3 px-3.5 py-2.5">
                <SourceChip source={e.source} compact />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                      {e.itemCode}
                    </span>
                    <span className="shrink-0 text-[12.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {formatUnitPrice(e.newPrice, e.currency, locale)}
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-2 text-[11px] text-[var(--am-text-secondary)]">
                    <span className="truncate">
                      <span dir="ltr">{e.priceListCode}</span> · {formatDateTime(e.at, locale)}
                    </span>
                    <DeltaBadge pct={changePct(e.previousPrice, e.newPrice)} />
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

function ApprovalsCard({ hub }: { hub: PriceListsHubReport }) {
  const { locale } = useLocale();
  const items = useItems();
  const rows = hub.pending.slice(0, 6);
  return (
    <DashboardCard
      title={tpl(locale, "pl.approvals.title")}
      icon={<BadgeCheck className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <Link href="/approvals" className="am-focus-ring rounded text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline">
          {tpl(locale, "pl.approvals.open")}
        </Link>
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={BadgeCheck} label={tpl(locale, "pl.approvals.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((r) => {
            const item = items.find((i) => i.id === r.change.itemId);
            return (
              <li key={r.change.requestId}>
                <RecordCardLink
                  href={priceListDetailsHref(r.list.id, { tab: "pending" })}
                  label={`${r.list.code} · ${item?.itemCode ?? r.change.itemId}`}
                  className="flex items-center gap-3 px-3.5 py-2.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                        <span dir="ltr">{item?.itemCode ?? r.change.itemId}</span>
                        <span className="font-medium text-[var(--am-text-muted)]">
                          {" · "}
                          <span dir="ltr">{r.list.code}</span>
                        </span>
                      </span>
                      <span className="shrink-0 text-[12px] tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        {formatUnitPrice(r.change.previousPrice, r.change.currency, locale)} →{" "}
                        <b className="text-[var(--am-text-primary)]">{formatUnitPrice(r.change.price, r.change.currency, locale)}</b>
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--am-text-muted)]">
                      <span className="truncate">{formatDateTime(r.change.requestedAt, locale)}</span>
                      <PendingStateBadge state={r.state} />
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

function UnpricedCard({ hub }: { hub: PriceListsHubReport }) {
  const { locale } = useLocale();
  const rows = hub.unpriced.slice(0, 6);
  return (
    <DashboardCard
      title={tpl(locale, "pl.gaps.title")}
      icon={<PackageSearch className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        hub.unpriced.length > 0 ? (
          <span className="rounded-full bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-warning-600)]">
            {formatCount(hub.unpriced.length, locale)}
          </span>
        ) : null
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={Boxes} label={tpl(locale, "pl.gaps.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((i) => (
            <li key={i.id}>
              <RecordCardLink href={itemDetailsHref(i.itemCode)} label={i.itemCode} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]" aria-hidden>
                  <Boxes className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                    {i.itemCode}
                  </span>
                  <span className="block truncate text-[11px] text-[var(--am-text-muted)]">{partyName(locale, i.nameEn, i.nameAr)}</span>
                </span>
                <span className="shrink-0 text-end">
                  <span className="block text-[10.5px] text-[var(--am-text-muted)]">{tpl(locale, "pl.gaps.catalog")}</span>
                  <span className="block text-[12px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {i.sellUsd > 0 ? formatUnitPrice(i.sellUsd, "USD", locale) : i.sellEgp > 0 ? formatUnitPrice(i.sellEgp, "EGP", locale) : "—"}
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

export function PriceListsOverview() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const mounted = useClientMounted();
  const lists = usePriceLists();
  const items = useItems();
  const history = usePriceHistory();
  const requests = useApprovalRequests();
  const rates = useExchangeRates();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [tab, setTab] = useState<StatusTab>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  const hub = useMemo(() => {
    void rates;
    const fx = [...rates].sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || b.createdAt.localeCompare(a.createdAt))[0]?.egpPerUsd ?? null;
    return buildPriceListsHub({
      lists: mounted ? lists : [],
      items: mounted ? items : [],
      history: mounted ? history : [],
      requests: new Map(requests.map((r) => [r.id, r] as const)),
      fx,
      window: { from, to },
      today: todayIsoDate(),
    });
  }, [mounted, lists, items, history, requests, rates, from, to]);

  function rowCells(r: PriceListRow) {
    return {
      code: r.list.code,
      name: listName(locale, r.list),
      currency: r.list.currency,
      basis: basisLabel(locale, r.list.basis),
      margin: r.list.defaultMarginPct != null ? `${r.list.defaultMarginPct}%` : "",
      lines: String(r.lines),
      coverage: `${r.coveragePct}%`,
      changes: String(r.changesInPeriod),
      pending: String(r.pending),
      status: tpl(locale, r.list.status === "active" ? "pl.status.active" : "pl.status.inactive"),
      updated: formatDateTime(r.lastChangeAt ?? r.list.updatedAt, locale),
    };
  }

  const columns = [
    { key: "code", label: tpl(locale, "pl.f.code") },
    { key: "name", label: tpl(locale, "pl.table.list") },
    { key: "currency", label: tpl(locale, "pl.table.currency") },
    { key: "basis", label: tpl(locale, "pl.table.basis") },
    { key: "margin", label: tpl(locale, "pl.f.margin") },
    { key: "lines", label: tpl(locale, "pl.table.lines") },
    { key: "coverage", label: tpl(locale, "pl.table.coverage") },
    { key: "changes", label: tpl(locale, "pl.table.changes") },
    { key: "pending", label: tpl(locale, "pl.kpi.pending") },
    { key: "status", label: tpl(locale, "pl.table.status") },
    { key: "updated", label: tpl(locale, "pl.table.updated") },
  ] as const;

  function visibleRows(): PriceListRow[] {
    return hub.rows.filter((r) => tab === "all" || r.list.status === tab);
  }

  function exportCsv() {
    const rows = visibleRows();
    if (rows.length === 0) return;
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [columns.map((c) => cell(c.label)).join(",")];
    for (const r of rows) {
      const cells = rowCells(r);
      lines.push(columns.map((c) => cell(cells[c.key])).join(","));
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-price-lists-${todayIsoDate()}.csv`);
    toast.push(tpl(locale, "pl.toast.exported"));
  }

  function getExportModel(rows: PriceListRow[]): DocumentExportModel {
    return {
      documentId: `PRICE-LISTS-${to}`,
      title: tpl(locale, "pl.table.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tpl(locale, "pl.title"),
      locale,
      meta: [
        { label: tpl(locale, "pl.kpi.lists"), value: formatCount(hub.listCount, locale) },
        { label: tpl(locale, "pl.kpi.lines"), value: formatCount(hub.lineCount, locale) },
        { label: tpl(locale, "pl.kpi.coverage"), value: `${hub.coveragePct}%` },
        { label: tpl(locale, "pl.kpi.changes"), value: formatCount(hub.stats.count, locale) },
      ],
      columns: columns.filter((c) => c.key !== "margin").map((c) => ({
        key: c.key,
        label: c.label,
        align: ["lines", "coverage", "changes", "pending"].includes(c.key) ? ("end" as const) : undefined,
      })),
      rows: rows.map((r) => ({ cells: rowCells(r) })),
      notes: tpl(locale, "pl.honesty"),
      fileStem: `price-lists-${to}`,
    };
  }

  function handleSaved(list: PriceList, mode: "create" | "update") {
    toast.push(tpl(locale, mode === "create" ? "pl.toast.created" : "pl.toast.updated"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tpl(locale, "pl.title")}
          subtitle={tpl(locale, "pl.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Tags className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tpl(locale, "pl.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tpl(locale, "pl.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={visibleRows().length === 0} title={(visibleRows().length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tpl(locale, "pl.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tpl(locale, "pl.export")}</span>
              </button>
              <button
                type="button"
                className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-white px-3 text-[12.5px] font-bold text-[var(--am-navy-900)] shadow-[var(--am-shadow-sm)] hover:bg-white/90"
                onClick={() => setFormOpen(true)}
              >
                <Plus className="size-4" aria-hidden />
                {tpl(locale, "pl.new")}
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
          <CurrencyMixCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ChangeTrendCard trend={hub.trend} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <FxCard hub={hub} />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div ref={tableRef} className="flex min-h-0 min-w-0 scroll-mt-20 flex-col">
          <ListsTableCard hub={hub} tab={tab} onTab={setTab} getExportModel={getExportModel} onNew={() => setFormOpen(true)} />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col">
          <RecentChangesCard hub={hub} />
        </div>
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <ApprovalsCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0">
          <UnpricedCard hub={hub} />
        </div>
      </div>

      <PriceListFormDialog
        open={formOpen}
        editing={null}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
        onOpenRecord={(list) => {
          setFormOpen(false);
          router.push(priceListDetailsHref(list.id));
        }}
      />

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tpl(locale, "pl.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tpl(locale, "pl.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tpl(locale, "pl.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}
