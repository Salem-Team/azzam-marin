"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CalendarClock,
  CircleAlert,
  CalendarRange,
  HandCoins,
  Landmark,
  LineChart as LineChartIcon,
  Pencil,
  PieChart as PieIcon,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  Zap,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import { PartnerDialogs, type PartnerDialogKind } from "@/components/partners/partner-dialogs";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tp } from "@/i18n/partners";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatEgp, formatEgpCompact, formatIsoDate, formatShare } from "@/lib/format";
import {
  buildPartnersCapitalDashboard,
  listProfitDistributions,
  setOwnershipMethod,
  usePartnersHydrated,
  usePartnersRevision,
} from "@/lib/partners-capital-store";
import { partnerDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { OwnershipMethod, PartnerCapitalSummaryRow, PartnersCapitalDashboard } from "@/types/partner-capital";
import { hiddenForRoleTitle } from "@/i18n/ui-reasons";

const SLICE_COLORS = [
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.muted,
  AM_CHART_PALETTE.benchmark,
] as const;

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

function partnerName(row: { nameEn: string; nameAr: string }, locale: Locale) {
  return locale === "ar" ? row.nameAr || row.nameEn : row.nameEn || row.nameAr;
}

type Money = (value: number) => string;

const EMPTY_DASHBOARD: PartnersCapitalDashboard = {
  partnerCount: 0,
  activeCount: 0,
  totalCapital: 0,
  ownershipMethod: "capital_pro_rata",
  ownershipTotal: 0,
  totalAllocatedProfit: 0,
  totalDistributed: 0,
  totalWithdrawals: 0,
  totalOutstanding: 0,
  fxMissingCount: 0,
  capitalTimeline: [],
  rows: [],
};

/* ─────────────────────────── Banner ─────────────────────────── */

function PartnersBanner({
  period,
  onPeriod,
  onAdd,
}: {
  period: DateRangeValue;
  onPeriod: (next: DateRangeValue) => void;
  onAdd: () => void;
}) {
  const { locale } = useLocale();
  return (
    <ModuleBanner
      title={tp(locale, "ptr.title")}
      subtitle={tp(locale, "ptr.tagline")}
      leading={
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
          <Landmark className="size-6 lg:size-7" aria-hidden />
        </span>
      }
      actions={
        <>
          <DateRangeFilter value={period} onChange={onPeriod} tone="onNavy" />
          <button type="button" onClick={onAdd} className={BANNER_BUTTON_CLASS}>
            <Plus className="size-4" aria-hidden />
            <span className="max-sm:sr-only">{tp(locale, "ptr.addPartner")}</span>
          </button>
        </>
      }
    />
  );
}

/* ─────────────────────────── KPI strip ─────────────────────────── */

function PartnersKpiRow({ dash, money }: { dash: PartnersCapitalDashboard; money: Money }) {
  const { locale } = useLocale();
  const ownershipOk = dash.partnerCount === 0 || Math.abs(dash.ownershipTotal - 100) <= 0.05;
  const tiles = [
    {
      id: "capital",
      icon: Landmark,
      tone: "blue" as const,
      label: tp(locale, "ptr.kpi.capital"),
      value: money(dash.totalCapital),
      footer: tp(locale, "ptr.kpi.capitalFoot"),
    },
    {
      id: "partners",
      icon: Users,
      tone: "purple" as const,
      label: tp(locale, "ptr.kpi.partners"),
      value: `${formatCount(dash.activeCount, locale)} / ${formatCount(dash.partnerCount, locale)}`,
      footer: tp(locale, "ptr.kpi.partnersFoot"),
    },
    {
      id: "ownership",
      icon: Scale,
      tone: ownershipOk ? ("green" as const) : ("red" as const),
      label: tp(locale, "ptr.kpi.ownership"),
      value: formatShare(dash.ownershipTotal, locale),
      footer: ownershipOk ? tp(locale, "ptr.kpi.ownershipOk") : tp(locale, "ptr.kpi.ownershipGap"),
    },
    {
      id: "entitlement",
      icon: HandCoins,
      tone: "green" as const,
      label: tp(locale, "ptr.kpi.entitlement"),
      value: money(dash.totalAllocatedProfit),
      footer: tp(locale, "ptr.kpi.entitlementFoot"),
    },
    {
      id: "paid",
      icon: ArrowUpFromLine,
      tone: "orange" as const,
      label: tp(locale, "ptr.kpi.paid"),
      value: money(dash.totalDistributed),
      footer: `${tp(locale, "ptr.kpi.paidFoot")}: ${money(dash.totalWithdrawals)}`,
    },
    {
      id: "outstanding",
      icon: Wallet,
      tone: dash.totalOutstanding < 0 ? ("red" as const) : ("blue" as const),
      label: tp(locale, "ptr.kpi.outstanding"),
      value: money(dash.totalOutstanding),
      footer: tp(locale, "ptr.kpi.outstandingFoot"),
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

/* ─────────────────────────── Ownership donut ─────────────────────────── */

function OwnershipCard({
  dash,
  canSee,
  onSchedule,
  onMethod,
}: {
  dash: PartnersCapitalDashboard;
  canSee: boolean;
  onSchedule: () => void;
  onMethod: (m: OwnershipMethod) => void;
}) {
  const { locale } = useLocale();
  const slices = dash.rows
    .filter((r) => (r.ownershipPercent ?? 0) > 0)
    .sort((a, b) => (b.ownershipPercent ?? 0) - (a.ownershipPercent ?? 0))
    .map((r, i) => ({
      id: r.partnerId,
      name: partnerName(r, locale),
      value: r.ownershipPercent ?? 0,
      color: SLICE_COLORS[i % SLICE_COLORS.length]!,
    }));

  const methodSwitch = (
    <div
      role="radiogroup"
      aria-label={tp(locale, "ptr.ownership.title")}
      className="inline-flex rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
    >
      {(["capital_pro_rata", "manual_schedule"] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={dash.ownershipMethod === m}
          onClick={() => dash.ownershipMethod !== m && onMethod(m)}
          className={cn(
            "am-focus-ring rounded-[5px] px-2 py-0.5 text-[11px] font-bold am-transition-colors",
            dash.ownershipMethod === m
              ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
              : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
          )}
        >
          {tp(locale, m === "capital_pro_rata" ? "ptr.ownership.proRata" : "ptr.ownership.manual")}
        </button>
      ))}
    </div>
  );

  return (
    <DashboardCard
      title={tp(locale, "ptr.ownership.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
      action={methodSwitch}
    >
      {!canSee ? (
        <p className="py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">{tp(locale, "ptr.masked")}</p>
      ) : slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <div className="relative size-[104px]" aria-hidden>
            <svg viewBox="0 0 128 128" className="size-full -rotate-90">
              <circle
                cx="64"
                cy="64"
                r="42"
                fill="none"
                stroke="color-mix(in srgb, var(--am-blue-700) 14%, var(--am-surface-page))"
                strokeWidth="14"
              />
            </svg>
          </div>
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">
            {tp(locale, "ptr.ownership.empty")}
          </p>
          {dash.ownershipMethod === "manual_schedule" && dash.partnerCount > 0 ? (
            <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={onSchedule}>
              <CalendarClock className="size-3.5" aria-hidden />
              {tp(locale, "ptr.ownership.setSchedule")}
            </button>
          ) : null}
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: <span dir="ltr">{formatShare(s.value, locale)}</span>,
          }))}
          centerPrimary={formatShare(dash.ownershipTotal, locale)}
          centerSecondary={`${formatCount(slices.length, locale)} ${tp(locale, "ptr.ownership.center")}`}
          tooltipFormatter={(value) => formatShare(value, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Capital history ─────────────────────────── */

function CapitalHistoryCard({
  dash,
  canSee,
  until,
}: {
  dash: PartnersCapitalDashboard;
  canSee: boolean;
  until: string;
}) {
  const { locale } = useLocale();
  const data = useMemo(() => {
    const points = dash.capitalTimeline.map((p) => ({ ...p, label: formatIsoDate(p.date, locale) }));
    // Anchor the step line at zero the day before the first movement.
    if (points.length > 0) {
      const first = new Date(`${points[0]!.date}T00:00:00`);
      first.setDate(first.getDate() - 1);
      const iso = isoDateString(first);
      points.unshift({ date: iso, capital: 0, label: formatIsoDate(iso, locale) });
      // Carry the latest level to the period end (capped at today) so the step is visible.
      const today = isoDateString(new Date());
      const end = until < today ? until : today;
      const last = points[points.length - 1]!;
      if (last.date < end) points.push({ date: end, capital: last.capital, label: formatIsoDate(end, locale) });
    }
    return points;
  }, [dash.capitalTimeline, locale, until]);
  return (
    <DashboardCard
      title={tp(locale, "ptr.history.title")}
      icon={<LineChartIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={
        <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tp(locale, "ptr.egpBase")}</span>
      }
    >
      {!canSee ? (
        <p className="py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">{tp(locale, "ptr.masked")}</p>
      ) : data.length === 0 ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[20, 34, 34, 52, 60, 78].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tp(locale, "ptr.history.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="am-ptr-capital" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: "var(--am-chart-primary)", stopOpacity: 0.32 }} />
                  <stop offset="100%" style={{ stopColor: "var(--am-chart-primary)", stopOpacity: 0.02 }} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={24}
                reversed={locale === "ar"}
              />
              <YAxis
                tickFormatter={(v: number) => formatEgpCompact(v, locale)}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={locale === "ar" ? 84 : 64}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                formatter={(value) => [formatEgp(Number(value), locale), tp(locale, "ptr.history.capital")]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Area
                type="stepAfter"
                dataKey="capital"
                stroke={AM_CHART_PALETTE.primary}
                strokeWidth={2.25}
                fill="url(#am-ptr-capital)"
                dot={{ r: 3.5, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.primary }}
                activeDot={{ r: 4.5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Operations ─────────────────────────── */

function OperationsCard({
  dash,
  onOpen,
}: {
  dash: PartnersCapitalDashboard;
  onOpen: (kind: PartnerDialogKind) => void;
}) {
  const { locale } = useLocale();
  const hasPartners = dash.partnerCount > 0;
  const actions: {
    id: string;
    label: string;
    icon: typeof UserPlus;
    kind?: PartnerDialogKind;
    href?: string;
    disabled?: boolean;
  }[] = [
    { id: "partner", label: tp(locale, "ptr.actions.partner"), icon: UserPlus, kind: "partner" },
    {
      id: "contribution",
      label: tp(locale, "ptr.actions.contribution"),
      icon: ArrowDownToLine,
      kind: "contribution",
      disabled: dash.activeCount === 0,
    },
    {
      id: "withdrawal",
      label: tp(locale, "ptr.actions.withdrawal"),
      icon: ArrowUpFromLine,
      kind: "withdrawal",
      disabled: !hasPartners,
    },
    {
      id: "distribution",
      label: tp(locale, "ptr.actions.distribution"),
      icon: HandCoins,
      kind: "distribution",
      disabled: !hasPartners,
    },
    dash.ownershipMethod === "manual_schedule"
      ? {
          id: "schedule",
          label: tp(locale, "ptr.actions.schedule"),
          icon: CalendarClock,
          kind: "schedule",
          disabled: !hasPartners,
        }
      : { id: "approvals", label: tp(locale, "ptr.actions.approvals"), icon: ShieldCheck, href: "/approvals" },
    { id: "fiscal-years", label: tp(locale, "ptr.actions.fiscalYears"), icon: CalendarRange, href: "/fiscal-years" },
  ];

  const tileClass = cn(
    "group flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
    "disabled:pointer-events-none disabled:opacity-45",
  );

  return (
    <DashboardCard
      title={tp(locale, "ptr.actions.title")}
      icon={<Zap className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-2 sm:gap-2.5">
        {actions.map((a) => {
          const Icon = a.icon;
          const content = (
            <>
              <Icon
                className="size-7 shrink-0 text-[var(--am-blue-700)] am-transition-transform group-hover:scale-[1.06] xl:size-8"
                aria-hidden
              />
              <span className="line-clamp-2 max-w-full px-0.5 text-[11px] font-bold leading-tight text-[var(--am-text-primary)] sm:text-[12px]">
                {a.label}
              </span>
            </>
          );
          if (a.href && !a.disabled) {
            return (
              <Link key={a.id} href={a.href} className={tileClass}>
                {content}
              </Link>
            );
          }
          return (
            <button
              key={a.id}
              type="button"
              className={tileClass}
              disabled={a.disabled}
              onClick={() => a.kind && onOpen(a.kind)}
            >
              {content}
            </button>
          );
        })}
      </div>
    </DashboardCard>
  );
}

function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  const { locale } = useLocale();
  const btn =
    "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors";
  return (
    <div className="flex items-center justify-center gap-0.5">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`${tp(locale, "ptr.crud.edit")} ${name}`}
        title={tp(locale, "ptr.crud.edit")}
        className={cn(btn, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`${tp(locale, "ptr.crud.delete")} ${name}`}
        title={tp(locale, "ptr.crud.delete")}
        className={cn(
          btn,
          "hover:bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)]",
        )}
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/* ─────────────────────────── Partners table ─────────────────────────── */

type StatusFilter = "all" | "active" | "inactive";

function PartnersTableCard({
  dash,
  money,
  canSee,
  getExportModel,
  onAdd,
  onRowAction,
}: {
  dash: PartnersCapitalDashboard;
  money: Money;
  canSee: boolean;
  getExportModel: () => DocumentExportModel | null;
  onAdd: () => void;
  onRowAction: (kind: "edit" | "delete", partnerId: string) => void;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dash.rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (!q) return true;
      return `${r.partnerCode} ${r.nameEn} ${r.nameAr}`.toLowerCase().includes(q);
    });
  }, [dash.rows, query, status]);

  const totals = rows.reduce(
    (t, r) => ({
      capital: t.capital + r.capital,
      ownership: t.ownership + (r.ownershipPercent ?? 0),
      allocated: t.allocated + r.allocatedProfit,
      paid: t.paid + r.distributed,
      withdrawals: t.withdrawals + r.withdrawals,
      outstanding: t.outstanding + r.outstandingDue,
      balance: t.balance + r.closingBalance,
    }),
    { capital: 0, ownership: 0, allocated: 0, paid: 0, withdrawals: 0, outstanding: 0, balance: 0 },
  );

  const pct = (v: number | null) =>
    !canSee ? tp(locale, "ptr.masked") : v == null ? "—" : formatShare(v, locale);

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
      <div className="relative min-w-0 basis-full sm:basis-auto">
        <Search
          className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tp(locale, "ptr.table.search")}
          aria-label={tp(locale, "ptr.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[13rem]"
        />
      </div>
      <div
        role="radiogroup"
        aria-label={tp(locale, "ptr.table.status")}
        className="inline-flex h-8 items-center rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
      >
        {(["all", "active", "inactive"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={status === s}
            onClick={() => setStatus(s)}
            className={cn(
              "am-focus-ring h-full rounded-[5px] px-2 text-[11.5px] font-bold am-transition-colors",
              status === s
                ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
            )}
          >
            {tp(locale, `ptr.status.${s}`)}
          </button>
        ))}
      </div>
      <DocumentExportMenu getModel={getExportModel} disabled={!canSee || rows.length === 0} disabledReason={!canSee ? hiddenForRoleTitle(locale) : undefined} compact align="end" />
    </div>
  );

  const th = "px-2.5 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
  const num = "px-2.5 py-2.5 text-end tabular-nums whitespace-nowrap";

  return (
    <DashboardCard
      title={tp(locale, "ptr.table.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={header}
    >
      {dash.rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
            <Users className="size-6" aria-hidden />
          </span>
          <p className="text-[13px] font-medium text-[var(--am-text-secondary)]">{tp(locale, "ptr.table.empty")}</p>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onAdd}>
            <Plus className="size-4" aria-hidden />
            {tp(locale, "ptr.addPartner")}
          </button>
        </div>
      ) : rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">
          {tp(locale, "ptr.table.noMatch")}
        </p>
      ) : (
        <>
          {/* Desktop / tablet: full ledger table */}
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[860px] text-[12.5px]">
              <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
                <tr>
                  <th className={th}>{tp(locale, "ptr.table.partner")}</th>
                  <th className={th}>{tp(locale, "ptr.table.status")}</th>
                  <th className={cn(th, "text-end")}>{tp(locale, "ptr.table.capital")}</th>
                  <th className={cn(th, "min-w-[130px]")}>{tp(locale, "ptr.table.ownership")}</th>
                  <th className={cn(th, "text-end")}>{tp(locale, "ptr.table.entitlement")}</th>
                  <th className={cn(th, "text-end")}>{tp(locale, "ptr.table.paid")}</th>
                  <th className={cn(th, "text-end")}>{tp(locale, "ptr.table.withdrawals")}</th>
                  <th className={cn(th, "text-end")}>{tp(locale, "ptr.table.outstanding")}</th>
                  <th className={cn(th, "text-end")}>{tp(locale, "ptr.table.balance")}</th>
                  <th className={cn(th, "w-[72px] text-center")}>
                    <span className="sr-only">{tp(locale, "ptr.crud.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const name = partnerName(r, locale);
                  return (
                    <RecordTableRow key={r.partnerId}>
                      <td className="relative px-3 py-2.5">
                        <StretchedRecordLink href={partnerDetailsHref(r.partnerId)} label={`${r.partnerCode} — ${name}`}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white"
                              style={{ background: SLICE_COLORS[i % SLICE_COLORS.length] }}
                              aria-hidden
                            >
                              {name.trim().charAt(0).toUpperCase()}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate font-bold text-[var(--am-text-primary)]">{name}</span>
                              <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                {r.partnerCode}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          label={tp(locale, r.status === "active" ? "ptr.status.active" : "ptr.status.inactive")}
                          tone={r.status === "active" ? "approved" : "inventory"}
                        />
                      </td>
                      <td className={cn(num, "font-semibold text-[var(--am-text-primary)]")} dir="ltr">
                        {money(r.capital)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="h-1.5 min-w-[44px] flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                            <span
                              className="block h-full rounded-full"
                              style={{
                                width: canSee ? `${Math.min(r.ownershipPercent ?? 0, 100)}%` : "0%",
                                background: SLICE_COLORS[i % SLICE_COLORS.length],
                              }}
                            />
                          </span>
                          <span className="w-14 shrink-0 text-end font-bold tabular-nums" dir="ltr">
                            {pct(r.ownershipPercent)}
                          </span>
                        </div>
                      </td>
                      <td className={cn(num, "text-[var(--am-success-600)]")} dir="ltr">
                        {money(r.allocatedProfit)}
                      </td>
                      <td className={num} dir="ltr">
                        {money(r.distributed)}
                      </td>
                      <td className={num} dir="ltr">
                        {money(r.withdrawals)}
                      </td>
                      <td
                        className={cn(
                          num,
                          "font-bold",
                          r.outstandingDue < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-blue-700)]",
                        )}
                        dir="ltr"
                      >
                        {money(r.outstandingDue)}
                      </td>
                      <td className={cn(num, "font-semibold text-[var(--am-text-primary)]")} dir="ltr">
                        {money(r.closingBalance)}
                      </td>
                      <td className="relative z-[2] px-1.5 py-2.5" data-row-ignore>
                        <RowActions name={name} onEdit={() => onRowAction("edit", r.partnerId)} onDelete={() => onRowAction("delete", r.partnerId)} />
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]">
                  <td className="px-3 py-2.5" colSpan={2}>
                    {tp(locale, "ptr.table.total")}
                  </td>
                  <td className={num} dir="ltr">{money(totals.capital)}</td>
                  <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">{pct(totals.ownership)}</td>
                  <td className={num} dir="ltr">{money(totals.allocated)}</td>
                  <td className={num} dir="ltr">{money(totals.paid)}</td>
                  <td className={num} dir="ltr">{money(totals.withdrawals)}</td>
                  <td className={num} dir="ltr">{money(totals.outstanding)}</td>
                  <td className={num} dir="ltr">{money(totals.balance)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Mobile: record cards */}
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {rows.map((r, i) => {
              const name = partnerName(r, locale);
              return (
                <li key={r.partnerId} className="relative">
                  <div className="absolute end-2 top-2 z-[2]">
                    <RowActions name={name} onEdit={() => onRowAction("edit", r.partnerId)} onDelete={() => onRowAction("delete", r.partnerId)} />
                  </div>
                  <RecordCardLink href={partnerDetailsHref(r.partnerId)} label={`${r.partnerCode} — ${name}`} className="px-3.5 py-3 pe-20">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white"
                          style={{ background: SLICE_COLORS[i % SLICE_COLORS.length] }}
                          aria-hidden
                        >
                          {name.trim().charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                          <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                            {r.partnerCode}
                          </span>
                        </span>
                      </span>
                      <span className="text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                        {pct(r.ownershipPercent)}
                      </span>
                    </div>
                    <dl className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
                      <div className="min-w-0">
                        <dt className="text-[var(--am-text-muted)]">{tp(locale, "ptr.table.capital")}</dt>
                        <dd className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {money(r.capital)}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[var(--am-text-muted)]">{tp(locale, "ptr.table.entitlement")}</dt>
                        <dd className="truncate font-bold tabular-nums text-[var(--am-success-600)]" dir="ltr">
                          {money(r.allocatedProfit)}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[var(--am-text-muted)]">{tp(locale, "ptr.table.outstanding")}</dt>
                        <dd className="truncate font-bold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                          {money(r.outstandingDue)}
                        </dd>
                      </div>
                    </dl>
                  </RecordCardLink>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Distributions ─────────────────────────── */

function DistributionsCard({ money, onApprove, canApprove }: { money: Money; onApprove: () => void; canApprove: boolean }) {
  const { locale } = useLocale();
  usePartnersRevision();
  const mounted = useClientMounted();
  const list = (mounted ? [...listProfitDistributions()] : []).sort((a, b) => b.distributionDate.localeCompare(a.distributionDate));
  return (
    <DashboardCard
      title={tp(locale, "ptr.dist.title")}
      icon={<HandCoins className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        canApprove ? (
          <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={onApprove}>
            <Plus className="size-3.5" aria-hidden />
            {tp(locale, "ptr.actions.distribution")}
          </button>
        ) : null
      }
    >
      {list.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]">
            <HandCoins className="size-5" aria-hidden />
          </span>
          <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">{tp(locale, "ptr.dist.empty")}</p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]">
                  <HandCoins className="size-[18px]" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                    {d.fiscalYearCode}
                  </p>
                  <p className="text-[11px] text-[var(--am-text-muted)]">
                    <span dir="ltr">{formatIsoDate(d.distributionDate, locale)}</span>
                    {" · "}
                    {formatCount(d.lines.length, locale)} {tp(locale, "ptr.dist.partners")}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-[13px] font-extrabold tabular-nums text-[var(--am-success-600)]" dir="ltr">
                {money(d.distributableProfit)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function PartnersOverview() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const hydrated = usePartnersHydrated();
  const revision = usePartnersRevision();
  const mounted = useClientMounted();
  const canSee = mounted ? canViewCostClass("partner_capital") : true;
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [dialog, setDialog] = useState<{ kind: PartnerDialogKind; partnerId?: string } | null>(null);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  // Gate on mount: SSR has no localStorage, so the first client paint must
  // match the empty server snapshot before ledger data is read.
  const ready = mounted && hydrated;
  const dash = useMemo(
    () => (ready ? buildPartnersCapitalDashboard({ from, to }) : EMPTY_DASHBOARD),
    // revision: recompute on any ledger write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [from, to, revision, ready],
  );

  const money: Money = (v) => (canSee ? formatEgp(v, locale) : tp(locale, "ptr.masked"));

  function changeMethod(m: OwnershipMethod) {
    setOwnershipMethod(m);
    toast.push(tp(locale, "ptr.toast.method"));
    if (m === "manual_schedule" && dash.partnerCount > 0) setDialog({ kind: "schedule" });
  }

  function getExportModel(): DocumentExportModel | null {
    if (!canSee) return null;
    return {
      documentId: `PARTNERS-${to}`,
      title: tp(locale, "ptr.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tp(locale, "ptr.table.title"),
      locale,
      meta: [
        { label: tp(locale, "ptr.kpi.capital"), value: formatEgp(dash.totalCapital, locale) },
        { label: tp(locale, "ptr.kpi.ownership"), value: formatShare(dash.ownershipTotal, locale) },
        {
          label: tp(locale, "ptr.ownership.title"),
          value: tp(locale, dash.ownershipMethod === "capital_pro_rata" ? "ptr.ownership.proRata" : "ptr.ownership.manual"),
        },
      ],
      columns: [
        { key: "code", label: tp(locale, "ptr.table.code") },
        { key: "partner", label: tp(locale, "ptr.table.partner") },
        { key: "status", label: tp(locale, "ptr.table.status") },
        { key: "capital", label: tp(locale, "ptr.table.capital"), align: "end" },
        { key: "ownership", label: tp(locale, "ptr.table.ownership"), align: "end" },
        { key: "allocated", label: tp(locale, "ptr.table.entitlement"), align: "end" },
        { key: "paid", label: tp(locale, "ptr.table.paid"), align: "end" },
        { key: "withdrawals", label: tp(locale, "ptr.table.withdrawals"), align: "end" },
        { key: "outstanding", label: tp(locale, "ptr.table.outstanding"), align: "end" },
        { key: "balance", label: tp(locale, "ptr.table.balance"), align: "end" },
      ],
      rows: dash.rows.map((r: PartnerCapitalSummaryRow) => ({
        cells: {
          code: r.partnerCode,
          partner: partnerName(r, locale),
          status: tp(locale, r.status === "active" ? "ptr.status.active" : "ptr.status.inactive"),
          capital: r.capital,
          ownership: r.ownershipPercent == null ? "—" : formatShare(r.ownershipPercent, locale),
          allocated: r.allocatedProfit,
          paid: r.distributed,
          withdrawals: r.withdrawals,
          outstanding: r.outstandingDue,
          balance: r.closingBalance,
        },
      })),
      totals: [
        { label: tp(locale, "ptr.kpi.entitlement"), value: formatEgp(dash.totalAllocatedProfit, locale) },
        { label: tp(locale, "ptr.kpi.paid"), value: formatEgp(dash.totalDistributed, locale) },
        { label: tp(locale, "ptr.kpi.outstanding"), value: formatEgp(dash.totalOutstanding, locale) },
      ],
      notes: tp(locale, "ptr.cashflowNote"),
      fileStem: `partners-${to}`,
    };
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <PartnersBanner period={period} onPeriod={setPeriod} onAdd={() => setDialog({ kind: "partner" })} />
        <div className="am-dash-kpi-overlap relative z-10">
          <PartnersKpiRow dash={dash} money={money} />
        </div>
      </div>

      {dash.fxMissingCount > 0 ? (
        <p
          role="status"
          className="relative z-[1] flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]"
        >
          <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
          {tp(locale, "ptr.fxMissing")} ({formatCount(dash.fxMissingCount, locale)})
        </p>
      ) : null}

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <OwnershipCard
            dash={dash}
            canSee={canSee}
            onSchedule={() => setDialog({ kind: "schedule" })}
            onMethod={changeMethod}
          />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <CapitalHistoryCard dash={dash} canSee={canSee} until={to} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <OperationsCard dash={dash} onOpen={(kind) => setDialog({ kind })} />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <PartnersTableCard
            dash={dash}
            money={money}
            canSee={canSee}
            getExportModel={getExportModel}
            onAdd={() => setDialog({ kind: "partner" })}
            onRowAction={(kind, partnerId) => setDialog({ kind, partnerId })}
          />
        </div>
        <div className="min-h-0 min-w-0">
          <DistributionsCard
            money={money}
            canApprove={dash.partnerCount > 0}
            onApprove={() => setDialog({ kind: "distribution" })}
          />
        </div>
      </div>

      <PartnerDialogs
        kind={dialog?.kind ?? null}
        partnerId={dialog?.partnerId}
        rows={dash.rows}
        onClose={() => setDialog(null)}
        onOpen={(kind, partnerId) => setDialog({ kind, partnerId })}
      />
    </div>
  );
}
