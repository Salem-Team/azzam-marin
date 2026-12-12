"use client";

"use no memo";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeDollarSign,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileClock,
  History,
  Landmark,
  LineChart as LineIcon,
  Lock,
  NotebookPen,
  Package,
  Pencil,
  Plus,
  RefreshCcw,
  ShieldCheck,
  Tags,
  UserRound,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { RunRow } from "@/components/pricing/exchange-rates/exchange-rates-overview";
import {
  formatMoney2,
  formatRate,
  formatSignedPct,
  formatSignedRate,
  FxHonestyNote,
  historySourceLabel,
  lockReasonLabel,
  personName,
  RateChangeBadge,
  RateStatusPill,
  rateSourceLabel,
  statusLabel,
} from "@/components/pricing/exchange-rates/exchange-rates-shared";
import { useRateEditor } from "@/components/pricing/exchange-rates/use-rate-editor";
import { EmptyState, TH, THEAD, TOOLTIP_STYLE } from "@/components/supplier-prices/supplier-prices-shared";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tfx, type ExchangeRatesHubKey } from "@/i18n/exchange-rates-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import {
  buildRateRows,
  groupRepricingRuns,
  priceChangesForRate,
  type RateRow,
} from "@/lib/exchange-rates-overview";
import { useExchangeRates, useExchangeRatesHydrated } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate, formatTime } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { usePriceHistory } from "@/lib/price-history-store";
import { exchangeRateDetailsHref, priceHistoryEntryDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { ExchangeRateRecord } from "@/types/exchange-rate";
import type { PriceHistoryEntry } from "@/types/pricing";

type DetailTab = "changes" | "runs" | "activity";

const TABS: { id: DetailTab; key: ExchangeRatesHubKey; icon: typeof History }[] = [
  { id: "changes", key: "fx.d.tab.changes", icon: Tags },
  { id: "runs", key: "fx.d.tab.runs", icon: RefreshCcw },
  { id: "activity", key: "fx.d.tab.activity", icon: History },
];

/* ─────────────────────────── Small pieces ─────────────────────────── */

function InfoRow({ icon: Icon, label, value, hint }: { icon: typeof Clock; label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <div className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]">{value || "—"}</div>
        {hint ? <p className="text-[11px] text-[var(--am-text-muted)]">{hint}</p> : null}
      </div>
    </div>
  );
}

/* ─────────────────────────── Record card ─────────────────────────── */

function RecordCard({ row }: { row: RateRow }) {
  const { locale } = useLocale();
  const r = row.rate;
  const force =
    row.status === "scheduled"
      ? tfx(locale, "fx.d.startsOn").replace("{date}", formatIsoDate(r.effectiveDate, locale))
      : row.inForceTo
        ? `${formatIsoDate(r.effectiveDate, locale)} → ${formatIsoDate(row.inForceTo, locale)}`
        : `${formatIsoDate(r.effectiveDate, locale)} → ${tfx(locale, "fx.d.now")}`;
  return (
    <DashboardCard
      title={tfx(locale, "fx.d.record")}
      icon={<FileClock className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3 pt-1"
    >
      <div className="divide-y divide-[var(--am-border-default)]">
        <InfoRow icon={CalendarDays} label={tfx(locale, "fx.d.inForce")} value={<span className="tabular-nums">{force}</span>} />
        <InfoRow
          icon={UserRound}
          label={tfx(locale, "fx.d.recorded")}
          value={personName(locale, r.createdByNameEn, r.createdByNameAr)}
          hint={<span className="tabular-nums">{formatDateTime(r.createdAt, locale)} · {rateSourceLabel(locale, r.source)}</span>}
        />
        {r.updatedAt ? (
          <InfoRow
            icon={Pencil}
            label={tfx(locale, "fx.d.edited")}
            value={personName(locale, r.updatedByNameEn, r.updatedByNameAr)}
            hint={<span className="tabular-nums">{formatDateTime(r.updatedAt, locale)}</span>}
          />
        ) : null}
        <InfoRow icon={NotebookPen} label={tfx(locale, "fx.f.notes")} value={r.notes ? <span className="font-medium">{r.notes}</span> : ""} />
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Position chart ─────────────────────────── */

function PositionCard({ rows, row }: { rows: RateRow[]; row: RateRow }) {
  const { locale } = useLocale();
  const data = [...rows].reverse().map((r) => ({
    id: r.rate.id,
    label: formatIsoDate(r.rate.effectiveDate, locale),
    rate: r.rate.egpPerUsd,
  }));
  const self = data.find((d) => d.id === row.rate.id);
  return (
    <DashboardCard
      title={tfx(locale, "fx.d.position")}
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
        <li className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <span className="size-2.5 rounded-full border-2 border-[var(--am-blue-700)] bg-[var(--am-surface-raised)]" aria-hidden />
          {tfx(locale, "fx.d.thisRate")}
        </li>
      </ul>
      {data.length < 2 ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 items-center justify-center text-center lg:min-h-0">
          <p className="max-w-xs text-[12px] font-medium text-[var(--am-text-secondary)]">{tfx(locale, "fx.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [`${formatRate(Number(value), locale)} EGP/USD`, tfx(locale, "fx.trend.rate")]} />
              <Line
                type="stepAfter"
                dataKey="rate"
                stroke="var(--am-navy-800)"
                strokeWidth={2}
                dot={{ r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: "var(--am-navy-800)" }}
                activeDot={{ r: 4.5 }}
              />
              {self ? <ReferenceDot x={self.label} y={self.rate} r={6} fill="var(--am-surface-raised)" stroke="var(--am-blue-700)" strokeWidth={3} /> : null}
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Neighbours & edit rule ─────────────────────────── */

function NeighbourLink({ rate, base, kind }: { rate: ExchangeRateRecord | null; base: ExchangeRateRecord; kind: "previous" | "next" }) {
  const { locale } = useLocale();
  const Icon = kind === "previous" ? ChevronLeft : ChevronRight;
  if (!rate) {
    return (
      <div className="rounded-[10px] border border-dashed border-[var(--am-border-default)] px-3 py-2.5 text-[11.5px] text-[var(--am-text-muted)]">
        {tfx(locale, kind === "previous" ? "fx.d.noPrevious" : "fx.d.noNext")}
      </div>
    );
  }
  const from = kind === "previous" ? rate : base;
  const to = kind === "previous" ? base : rate;
  const pct = from.egpPerUsd > 0 ? ((to.egpPerUsd - from.egpPerUsd) / from.egpPerUsd) * 100 : null;
  return (
    <Link
      href={exchangeRateDetailsHref(rate.id)}
      className="am-focus-ring group flex items-center gap-2.5 rounded-[10px] border border-[var(--am-border-default)] px-3 py-2.5 hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))] hover:bg-[var(--am-surface-page)]"
    >
      <Icon className="size-4 shrink-0 text-[var(--am-text-muted)] group-hover:text-[var(--am-blue-700)] rtl:rotate-180" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tfx(locale, kind === "previous" ? "fx.kpi.previous" : "fx.d.next")}</span>
        <span className="block text-[13px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
          {formatRate(rate.egpPerUsd, locale)}
        </span>
        <span className="block text-[10.5px] tabular-nums text-[var(--am-text-muted)]">{formatIsoDate(rate.effectiveDate, locale)}</span>
      </span>
      <RateChangeBadge pct={pct} movement={pct == null ? "first" : pct > 0.001 ? "up" : pct < -0.001 ? "down" : "flat"} />
    </Link>
  );
}

function NeighboursCard({ row, onEdit }: { row: RateRow; onEdit: () => void }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tfx(locale, "fx.d.neighbours")}
      icon={<CalendarClock className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      <NeighbourLink rate={row.previous} base={row.rate} kind="previous" />
      <NeighbourLink rate={row.next} base={row.rate} kind="next" />
      <div
        className={cn(
          "mt-auto flex items-start gap-2 rounded-[10px] px-3 py-2 text-[11.5px] font-medium",
          row.lockReason
            ? "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]"
            : "bg-[color-mix(in_srgb,var(--am-success-600)_8%,var(--am-surface-raised))] text-[var(--am-text-primary)]",
        )}
      >
        {row.lockReason ? (
          <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
        ) : (
          <ShieldCheck className="mt-px size-3.5 shrink-0 text-[var(--am-success-600)]" aria-hidden />
        )}
        <span className="min-w-0 flex-1">
          {row.lockReason ? lockReasonLabel(locale, row.lockReason) : tfx(locale, "fx.d.editable")}
          <button type="button" onClick={onEdit} className="am-focus-ring ms-1 rounded font-bold text-[var(--am-blue-700)] hover:underline">
            {tfx(locale, row.lockReason ? "fx.d.editNotes" : "fx.d.edit")}
          </button>
        </span>
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Tabs ─────────────────────────── */

function ChangesTab({ entries }: { entries: PriceHistoryEntry[] }) {
  const { locale } = useLocale();
  if (entries.length === 0) {
    return (
      <DashboardCard title={tfx(locale, "fx.d.tab.changes")} icon={<Tags className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="p-0">
        <EmptyState icon={Tags} label={tfx(locale, "fx.d.changes.empty")} />
      </DashboardCard>
    );
  }
  const price = (v: number | null, c: PriceHistoryEntry["currency"]) => (v == null ? "—" : formatMoney2(v, c, locale));
  return (
    <DashboardCard
      title={tfx(locale, "fx.d.tab.changes")}
      icon={<Tags className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="p-0"
      action={
        <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">{formatCount(entries.length, locale)}</span>
      }
    >
      <div className="hidden overflow-x-auto md:block">
        <table className="am-table w-full min-w-[860px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={TH}>{tfx(locale, "fx.d.c.at")}</th>
              <th className={TH}>{tfx(locale, "fx.d.c.item")}</th>
              <th className={TH}>{tfx(locale, "fx.d.c.list")}</th>
              <th className={cn(TH, "text-end")}>{tfx(locale, "fx.d.c.old")}</th>
              <th className={cn(TH, "text-end")}>{tfx(locale, "fx.d.c.new")}</th>
              <th className={TH}>{tfx(locale, "fx.d.c.fx")}</th>
              <th className={TH}>{tfx(locale, "fx.d.c.source")}</th>
              <th className={TH}>{tfx(locale, "fx.csv.user")}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <RecordTableRow key={e.id}>
                <td className="relative whitespace-nowrap px-3 py-2.5 tabular-nums text-[var(--am-text-secondary)]">
                  <StretchedRecordLink href={priceHistoryEntryDetailsHref(e.id)} label={`${e.itemCode} · ${e.priceListCode}`}>
                    {formatDateTime(e.at, locale)}
                  </StretchedRecordLink>
                </td>
                <td className="px-3 py-2.5 font-bold text-[var(--am-text-primary)]" dir="ltr">
                  {e.itemCode}
                </td>
                <td className="px-3 py-2.5 font-semibold text-[var(--am-blue-700)]" dir="ltr">
                  {e.priceListCode}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                  {price(e.previousPrice, e.currency)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {price(e.newPrice, e.currency)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                  {e.previousFxEgpPerUsd != null && e.previousFxEgpPerUsd !== e.newFxEgpPerUsd
                    ? `${formatRate(e.previousFxEgpPerUsd, locale)} → ${formatRate(e.newFxEgpPerUsd, locale)}`
                    : formatRate(e.newFxEgpPerUsd, locale)}
                </td>
                <td className="px-3 py-2.5 text-[var(--am-text-secondary)]">{historySourceLabel(locale, e.source)}</td>
                <td className="px-3 py-2.5 text-[var(--am-text-secondary)]">{personName(locale, e.userNameEn, e.userNameAr)}</td>
              </RecordTableRow>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {entries.map((e) => (
          <li key={e.id}>
            <RecordCardLink href={priceHistoryEntryDetailsHref(e.id)} label={`${e.itemCode} · ${e.priceListCode}`} className="px-3.5 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                    {e.itemCode} · {e.priceListCode}
                  </p>
                  <p className="text-[11px] text-[var(--am-text-muted)]">{formatDateTime(e.at, locale)}</p>
                </div>
                <span className="shrink-0 text-end">
                  <span className="block text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {price(e.newPrice, e.currency)}
                  </span>
                  <span className="block text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                    {price(e.previousPrice, e.currency)}
                  </span>
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--am-text-secondary)]">
                {historySourceLabel(locale, e.source)} · {personName(locale, e.userNameEn, e.userNameAr)}
              </p>
            </RecordCardLink>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}

function RunsTab({ runs }: { runs: ReturnType<typeof groupRepricingRuns> }) {
  const { locale } = useLocale();
  return (
    <DashboardCard title={tfx(locale, "fx.d.tab.runs")} icon={<RefreshCcw className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="p-0">
      {runs.length === 0 ? (
        <EmptyState icon={RefreshCcw} label={tfx(locale, "fx.d.runs.empty")} />
      ) : (
        <ul className="grid gap-px bg-[var(--am-border-default)] lg:grid-cols-2">
          {runs.map((run) => (
            <li key={run.key} className="bg-[var(--am-surface-raised)]">
              <RunRow run={run} showRate={false} />
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function ActivityTab({ rateId }: { rateId: string }) {
  const { locale } = useLocale();
  const events = useClientActivity()
    .filter((e) => e.entityType === "exchange-rate" && e.entityId === rateId)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <DashboardCard title={tfx(locale, "fx.d.tab.activity")} icon={<History className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="p-0">
      {events.length === 0 ? (
        <EmptyState icon={History} label={tfx(locale, "fx.d.activity.empty")} />
      ) : (
        <ol className="divide-y divide-[var(--am-border-default)]">
          {events.map((e) => (
            <li key={e.id} className="flex items-start gap-3 px-3.5 py-3">
              <span
                className={cn(
                  "mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px]",
                  e.action === "create" ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                )}
                aria-hidden
              >
                {e.action === "create" ? <Plus className="size-3.5" /> : <Pencil className="size-3.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? e.summaryAr : e.summaryEn}</p>
                <p className="text-[11px] text-[var(--am-text-muted)]">
                  {personName(locale, e.actorNameEn, e.actorNameAr)} · {personName(locale, e.actorRoleEn, e.actorRoleAr)} ·{" "}
                  <span className="tabular-nums">{formatDateTime(e.createdAt, locale)}</span>
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Body ─────────────────────────── */

function DetailBody({ row, rows }: { row: RateRow; rows: RateRow[] }) {
  const { locale, dir } = useLocale();
  const rates = useExchangeRates();
  const history = usePriceHistory();
  const editor = useRateEditor();
  const [tab, setTab] = useState<DetailTab>("changes");
  const r = row.rate;

  const entries = useMemo(() => priceChangesForRate(r.id, rates, history), [r.id, rates, history]);
  const runs = useMemo(() => groupRepricingRuns(history, rates).filter((run) => run.rateId === r.id), [history, rates, r.id]);
  const activityCount = useClientActivity().filter((e) => e.entityType === "exchange-rate" && e.entityId === r.id).length;

  const kpis = [
    {
      id: "rate",
      icon: BadgeDollarSign,
      tone: "blue" as const,
      label: tfx(locale, "fx.d.kpi.rate"),
      value: formatRate(r.egpPerUsd, locale),
      footer: `${formatMoney2(100, "USD", locale)} = ${formatMoney2(100 * r.egpPerUsd, "EGP", locale)}`,
    },
    {
      id: "change",
      icon: ArrowUpRight,
      tone: row.movement === "up" ? ("red" as const) : row.movement === "down" ? ("green" as const) : ("blue" as const),
      label: tfx(locale, "fx.kpi.change"),
      value: row.previous ? formatSignedPct(row.changePct, locale) : "—",
      footer: row.previous ? `${formatSignedRate(row.change, locale)} EGP · ${formatRate(row.previous.egpPerUsd, locale)}` : tfx(locale, "fx.kpi.noPrevious"),
    },
    {
      id: "days",
      icon: CalendarCheck,
      tone: "purple" as const,
      label: tfx(locale, "fx.table.days"),
      value: row.daysInForce == null ? "—" : formatCount(row.daysInForce, locale),
      footer: row.status === "scheduled" ? tfx(locale, "fx.d.startsOn").replace("{date}", formatIsoDate(r.effectiveDate, locale)) : statusLabel(locale, row.status),
    },
    {
      id: "changes",
      icon: Tags,
      tone: "blue" as const,
      label: tfx(locale, "fx.d.kpi.changes"),
      value: formatCount(row.usage.priceChanges, locale),
      footer: `${formatCount(row.usage.runs, locale)} ${tfx(locale, "fx.runs")}`,
    },
    {
      id: "items",
      icon: Package,
      tone: "purple" as const,
      label: tfx(locale, "fx.d.kpi.items"),
      value: formatCount(row.usage.items, locale),
      footer: `${tfx(locale, "fx.d.kpi.catalog")}: ${formatCount(row.usage.catalogSynced, locale)}`,
    },
    {
      id: "recorded",
      icon: Clock,
      tone: "blue" as const,
      label: tfx(locale, "fx.d.recorded"),
      value: formatIsoDate(r.createdAt.slice(0, 10), locale),
      footer: `${formatTime(r.createdAt, locale)} · ${personName(locale, r.createdByNameEn, r.createdByNameAr)}`,
    },
  ];

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link href="/exchange-rates" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {tfx(locale, "fx.d.back")}
            </Link>
          }
          title={
            <span className="flex flex-wrap items-baseline gap-x-2" dir="ltr">
              <span className="tabular-nums">{formatRate(r.egpPerUsd, locale)}</span>
              <span className="text-[0.6em] font-semibold text-white/80">EGP / USD</span>
            </span>
          }
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <RateStatusPill status={row.status} className="bg-white/90" />
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                <CalendarDays className="size-3" aria-hidden />
                {formatIsoDate(r.effectiveDate, locale)}
              </span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">{rateSourceLabel(locale, r.source)}</span>
              {row.lockReason ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  <Lock className="size-3" aria-hidden />
                  {tfx(locale, "fx.locked")}
                </span>
              ) : null}
              <span className="text-white/70" dir="ltr">
                {r.id}
              </span>
            </span>
          }
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Landmark className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => editor.openEdit(row)}>
                <Pencil className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tfx(locale, row.lockReason ? "fx.d.editNotes" : "fx.d.edit")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={editor.openCreate}>
                <Plus className="size-3.5" aria-hidden />
                {tfx(locale, "fx.update")}
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
            {kpis.map(({ id, ...k }) => (
              <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <FxHonestyNote className="relative z-[1]" />

      <div className="am-ptr-mid-grid relative z-[1]" dir={dir}>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <RecordCard row={row} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <PositionCard rows={rows} row={row} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <NeighboursCard row={row} onEdit={() => editor.openEdit(row)} />
        </div>
      </div>

      <nav
        role="tablist"
        aria-label={tfx(locale, "fx.d.record")}
        className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)] [scrollbar-width:thin]"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          const count = t.id === "changes" ? entries.length : t.id === "runs" ? runs.length : activityCount;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={cn(
                "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-3 py-2 text-[12.5px] font-bold am-transition-colors",
                active
                  ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                  : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]",
              )}
              onClick={() => setTab(t.id)}
            >
              <Icon className="size-3.5" aria-hidden />
              {tfx(locale, t.key)}
              <span className={cn("min-w-[1.25rem] rounded-full px-1 text-center text-[10px] tabular-nums", active ? "bg-white/20" : "bg-[var(--am-surface-page)]")}>
                {count}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="relative z-[1]" role="tabpanel">
        {tab === "changes" ? <ChangesTab entries={entries} /> : null}
        {tab === "runs" ? <RunsTab runs={runs} /> : null}
        {tab === "activity" ? <ActivityTab rateId={r.id} /> : null}
      </div>

      {editor.node}
    </div>
  );
}

/* ─────────────────────────── Entry ─────────────────────────── */

function DetailsInner({ rateId }: { rateId: string }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const hydrated = useExchangeRatesHydrated();
  const rates = useExchangeRates();
  const history = usePriceHistory();
  const items = useItems();
  const today = todayIsoDate();
  const rows = useMemo(() => buildRateRows({ rates, history, items, today }), [rates, history, items, today]);

  if (!mounted || !hydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }
  const row = rows.find((x) => x.rate.id === rateId);
  if (!row) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={Landmark} label={tfx(locale, "fx.d.notFound")} />
        <Link href="/exchange-rates" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tfx(locale, "fx.d.back")}
        </Link>
      </PageFrame>
    );
  }
  return (
    <PageFrame className="am-page--flow gap-3">
      <DetailBody row={row} rows={rows} />
    </PageFrame>
  );
}

export function ExchangeRateDetails({ rateId }: { rateId: string }) {
  return (
    <ToastProvider>
      <DetailsInner rateId={rateId} />
    </ToastProvider>
  );
}
