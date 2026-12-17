"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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
  AlarmClock,
  BarChart3,
  CircleAlert,
  CreditCard,
  FilePlus2,
  FileText,
  Hourglass,
  Pencil,
  Plus,
  ReceiptText,
  Scale,
  Search,
  Table2,
  Trash2,
  TrendingUp,
  Trophy,
  Undo2,
  Upload,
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
import {
  BANNER_BUTTON_CLASS,
  BANNER_GHOST_BUTTON_CLASS,
  ModuleBanner,
} from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { CustomerDialogs, type CustomerDialogKind } from "@/components/customers/customer-dialogs";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tcu, type CustomersKey } from "@/i18n/customers";
import { ts, tsCount } from "@/i18n/suppliers";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import {
  buildCustomersHub,
  OVERDUE_BUCKETS,
  trendGranularity,
  type CustomerHubRow,
  type CustomersHub,
  type Split,
} from "@/lib/customers-hub";
import { useCustomers } from "@/lib/customers-store";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatIsoDate, formatMoney, formatShare, localeTag } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { useQuotations } from "@/lib/quotations-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { customerDetailsHref, receiptsPaymentsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { ApAgingBucket } from "@/lib/accounts-payable";
import type { Locale } from "@/types/i18n";
import { numberFormat, dateTimeFormat } from "@/lib/intl-cache";

const AVATAR_COLORS = [
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.benchmark,
  AM_CHART_PALETTE.muted,
] as const;

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

/** Aging tone ramp: current → 90+ days. */
export const AGING_COLORS: Record<ApAgingBucket, string> = {
  not_due: "var(--am-success-600)",
  d1_30: "var(--am-blue-700)",
  d31_60: "var(--am-warning-600)",
  d61_90: "color-mix(in srgb, var(--am-warning-600) 45%, var(--am-danger-600))",
  d90_plus: "var(--am-danger-600)",
};

export function customerName(row: { nameEn: string; nameAr: string }, locale: Locale) {
  return locale === "ar" ? row.nameAr || row.nameEn : row.nameEn || row.nameAr;
}

export function avatarColor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length]!;
}

export function usdCompact(value: number, locale: Locale): string {
  const formatted = numberFormat(localeTag(locale), {
    notation: "compact",
    maximumFractionDigits: 1,
    numberingSystem: "latn",
  }).format(value);
  return `$${formatted}`;
}

/** Primary USD figure plus EGP only when present — currencies never summed. */
export function splitParts(split: Split, locale: Locale): { primary: string; secondary: string | null } {
  if (split.USD <= 0.009 && split.EGP > 0.009) return { primary: formatMoney(split.EGP, "EGP", locale), secondary: null };
  return {
    primary: formatMoney(split.USD, "USD", locale),
    secondary: split.EGP > 0.009 ? formatMoney(split.EGP, "EGP", locale) : null,
  };
}

function SplitAmount({ split, className }: { split: Split; className?: string }) {
  const { locale } = useLocale();
  const { primary, secondary } = splitParts(split, locale);
  return (
    <span className={cn("inline-flex flex-col items-end leading-tight", className)} dir="ltr">
      <span>{primary}</span>
      {secondary ? <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{secondary}</span> : null}
    </span>
  );
}

function Avatar({ name, seed, size = "md" }: { name: string; seed: string; size?: "sm" | "md" }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white",
        size === "sm" ? "size-8 text-[12px]" : "size-9 text-[13px]",
      )}
      style={{ background: avatarColor(seed) }}
      aria-hidden
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function AgingBadge({ bucket }: { bucket: ApAgingBucket | null }) {
  const { locale } = useLocale();
  if (!bucket) return <span className="text-[var(--am-text-muted)]">—</span>;
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold"
      style={{
        color: AGING_COLORS[bucket],
        background: `color-mix(in srgb, ${AGING_COLORS[bucket]} 13%, var(--am-surface-raised))`,
      }}
    >
      <span className="size-1.5 rounded-full" style={{ background: AGING_COLORS[bucket] }} aria-hidden />
      {tcu(locale, `cu.aging.${bucket}` as CustomersKey)}
    </span>
  );
}

const EMPTY_SPLIT: Split = { USD: 0, EGP: 0 };

const EMPTY_HUB = (from: string, to: string): CustomersHub => ({
  period: { from, to },
  customerCount: 0,
  activeCount: 0,
  inactiveCount: 0,
  newInPeriod: 0,
  periodNetSales: 0,
  periodCollections: 0,
  periodInvoiceCount: 0,
  collectionRatePct: null,
  outstanding: EMPTY_SPLIT,
  creditSurplus: EMPTY_SPLIT,
  overdue: EMPTY_SPLIT,
  overdueCustomerCount: 0,
  openQuotations: { count: 0, USD: 0, EGP: 0 },
  profitability: {
    grossSales: 0,
    discounts: 0,
    returns: 0,
    netSales: 0,
    estimatedCogs: 0,
    grossProfit: 0,
    grossMarginPct: null,
    markupPct: null,
    costIncomplete: false,
    fxMissing: 0,
    netProfit: null,
  },
  aging: [],
  trend: [],
  paymentMix: [],
  fxMissing: 0,
  rows: [],
});

/* ─────────────────────────── Banner + KPIs ─────────────────────────── */

function CustomersKpiRow({ hub, canSeeProfit }: { hub: CustomersHub; canSeeProfit: boolean }) {
  const { locale } = useLocale();
  const usd = (v: number) => formatMoney(v, "USD", locale);
  const outstanding = splitParts(hub.outstanding, locale);
  const overdue = splitParts(hub.overdue, locale);
  const p = hub.profitability;
  const tiles = [
    {
      id: "customers",
      icon: Users,
      tone: "purple" as const,
      label: tcu(locale, "cu.kpi.customers"),
      value: `${formatCount(hub.activeCount, locale)} / ${formatCount(hub.customerCount, locale)}`,
      footer: `+${formatCount(hub.newInPeriod, locale)} ${tcu(locale, "cu.kpi.customersFoot")}`,
    },
    {
      id: "sales",
      icon: TrendingUp,
      tone: "blue" as const,
      label: tcu(locale, "cu.kpi.sales"),
      value: usd(hub.periodNetSales),
      footer: `${formatCount(hub.periodInvoiceCount, locale)} ${tcu(locale, "cu.kpi.salesFoot")}`,
    },
    {
      id: "collections",
      icon: Wallet,
      tone: "green" as const,
      label: tcu(locale, "cu.kpi.collections"),
      value: usd(hub.periodCollections),
      footer:
        hub.collectionRatePct == null
          ? tcu(locale, "cu.kpi.collectionRate")
          : `${tcu(locale, "cu.kpi.collectionRate")}: ${formatShare(hub.collectionRatePct, locale)}`,
    },
    {
      id: "outstanding",
      icon: Scale,
      tone: "orange" as const,
      label: tcu(locale, "cu.kpi.outstanding"),
      value: outstanding.primary,
      footer: outstanding.secondary ? `+ ${outstanding.secondary}` : tcu(locale, "cu.kpi.outstandingFoot"),
    },
    {
      id: "overdue",
      icon: AlarmClock,
      tone: "red" as const,
      label: tcu(locale, "cu.kpi.overdue"),
      value: overdue.primary,
      footer: `${formatCount(hub.overdueCustomerCount, locale)} ${tcu(locale, "cu.kpi.overdueFoot")}${
        overdue.secondary ? ` · ${overdue.secondary}` : ""
      }`,
    },
    {
      id: "profit",
      icon: BarChart3,
      tone: "green" as const,
      label: tcu(locale, "cu.kpi.profit"),
      value: canSeeProfit ? usd(p.grossProfit) : tcu(locale, "cu.masked"),
      footer: !canSeeProfit
        ? tcu(locale, "cu.kpi.margin")
        : p.costIncomplete
          ? tcu(locale, "cu.kpi.costIncomplete")
          : `${tcu(locale, "cu.kpi.margin")}: ${p.grossMarginPct == null ? "—" : formatShare(p.grossMarginPct, locale)}`,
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

/* ─────────────────────────── Sales vs collections ─────────────────────────── */

function TrendCard({ hub }: { hub: CustomersHub }) {
  const { locale } = useLocale();
  const daily = trendGranularity(hub.period) === "day";
  const data = useMemo(
    () =>
      hub.trend.map((p) => {
        const iso = daily ? p.key : `${p.key}-01`;
        const label = daily
          ? formatIsoDate(iso, locale)
          : dateTimeFormat(localeTag(locale), { month: "short", year: "2-digit", timeZone: "UTC", numberingSystem: "latn" }).format(
              new Date(`${iso}T12:00:00Z`),
            );
        return { ...p, label };
      }),
    [hub.trend, daily, locale],
  );
  const empty = data.every((p) => p.sales === 0 && p.collections === 0);
  return (
    <DashboardCard
      title={tcu(locale, "cu.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tcu(locale, "cu.usdEq")}</span>}
    >
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 48, 36, 62, 54, 78].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tcu(locale, "cu.trend.empty")}</p>
        </div>
      ) : (
        <>
          <div className="mb-1 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px]" style={{ background: AM_CHART_PALETTE.primary }} aria-hidden />
              {tcu(locale, "cu.trend.sales")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 rounded-full" style={{ background: AM_CHART_PALETTE.positive }} aria-hidden />
              {tcu(locale, "cu.trend.collections")}
            </span>
          </div>
          <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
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
                  tickFormatter={(v: number) => usdCompact(v, locale)}
                  tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                  orientation={locale === "ar" ? "right" : "left"}
                />
                <Tooltip
                  formatter={(value, name) => [
                    formatMoney(Number(value), "USD", locale),
                    tcu(locale, name === "sales" ? "cu.trend.sales" : "cu.trend.collections"),
                  ]}
                  contentStyle={TOOLTIP_STYLE}
                  cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 6%, transparent)" }}
                />
                <Bar dataKey="sales" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Line
                  type="monotone"
                  dataKey="collections"
                  stroke={AM_CHART_PALETTE.positive}
                  strokeWidth={2.25}
                  dot={daily ? false : { r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.positive }}
                  activeDot={{ r: 4.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartFrame>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Debt aging ─────────────────────────── */

export function AgingBars({
  aging,
  compact = false,
}: {
  aging: { bucket: ApAgingBucket; USD: number; EGP: number; invoiceCount: number; usdEq?: number }[];
  compact?: boolean;
}) {
  const { locale } = useLocale();
  const max = Math.max(...aging.map((a) => a.usdEq ?? a.USD), 1);
  return (
    <ul className={cn("flex flex-col", compact ? "gap-2" : "flex-1 justify-between gap-2.5")}>
      {aging.map((a) => {
        const value = a.usdEq ?? a.USD;
        const parts = splitParts({ USD: a.USD, EGP: a.EGP }, locale);
        return (
          <li key={a.bucket} className="min-w-0">
            <div className="flex items-baseline justify-between gap-2 text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--am-text-secondary)]">
                <span className="size-2 rounded-full" style={{ background: AGING_COLORS[a.bucket] }} aria-hidden />
                {tcu(locale, `cu.aging.${a.bucket}` as CustomersKey)}
                {a.invoiceCount > 0 ? (
                  <span className="text-[10.5px] font-medium text-[var(--am-text-muted)]">
                    · {formatCount(a.invoiceCount, locale)} {tcu(locale, "cu.aging.invoices")}
                  </span>
                ) : null}
              </span>
              <span className="text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {parts.primary}
                {parts.secondary ? (
                  <span className="ms-1 text-[10.5px] font-semibold text-[var(--am-text-muted)]">+ {parts.secondary}</span>
                ) : null}
              </span>
            </div>
            <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
              <span
                className="block h-full rounded-full am-transition-colors"
                style={{ width: `${value > 0 ? Math.max((value / max) * 100, 3) : 0}%`, background: AGING_COLORS[a.bucket] }}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function AgingCard({ hub }: { hub: CustomersHub }) {
  const { locale } = useLocale();
  const empty = hub.aging.every((a) => a.invoiceCount === 0);
  return (
    <DashboardCard
      title={tcu(locale, "cu.aging.title")}
      icon={<Hourglass className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5"
      action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tcu(locale, "cu.aging.basis")}</span>}
    >
      {empty ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]">
            <Hourglass className="size-5" aria-hidden />
          </span>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tcu(locale, "cu.aging.empty")}</p>
        </div>
      ) : (
        <AgingBars aging={hub.aging} />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Operations ─────────────────────────── */

function OperationsCard({ onAdd }: { onAdd: () => void }) {
  const { locale } = useLocale();
  const actions: { id: string; label: string; icon: typeof UserPlus; href?: string }[] = [
    { id: "customer", label: tcu(locale, "cu.ops.customer"), icon: UserPlus },
    { id: "quotation", label: tcu(locale, "cu.ops.quotation"), icon: FilePlus2, href: "/quotations?create=1" },
    { id: "invoice", label: tcu(locale, "cu.ops.invoice"), icon: ReceiptText, href: "/sales-invoices?create=1" },
    { id: "receipt", label: tcu(locale, "cu.ops.receipt"), icon: Wallet, href: receiptsPaymentsHref({ create: "receipt" }) },
    { id: "return", label: tcu(locale, "cu.ops.return"), icon: Undo2, href: "/sales-returns" },
    { id: "balances", label: tcu(locale, "cu.ops.balances"), icon: FileText, href: "/customer-balances" },
  ];
  const tileClass = cn(
    "group flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
  );
  return (
    <DashboardCard
      title={tcu(locale, "cu.ops.title")}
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
          return a.href ? (
            <Link key={a.id} href={a.href} className={tileClass}>
              {content}
            </Link>
          ) : (
            <button key={a.id} type="button" className={tileClass} onClick={onAdd}>
              {content}
            </button>
          );
        })}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Table ─────────────────────────── */

type Filter = "all" | "active" | "inactive" | "due" | "overdue";

function hasBalance(r: CustomerHubRow) {
  return r.outstanding.USD > 0.009 || r.outstanding.EGP > 0.009;
}

function isOverdue(r: CustomerHubRow) {
  return r.worstBucket != null && OVERDUE_BUCKETS.has(r.worstBucket);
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
        aria-label={`${tcu(locale, "cu.d.edit")} ${name}`}
        title={tcu(locale, "cu.d.edit")}
        className={cn(btn, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`${tcu(locale, "cu.d.delete")} ${name}`}
        title={tcu(locale, "cu.d.delete")}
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

const PAGE_SIZES = [10, 25, 50] as const;

function CustomersTableCard({
  hub,
  rows,
  query,
  onQuery,
  filter,
  onFilter,
  getExportModel,
  onAdd,
  onRowAction,
}: {
  hub: CustomersHub;
  rows: CustomerHubRow[];
  query: string;
  onQuery: (q: string) => void;
  filter: Filter;
  onFilter: (f: Filter) => void;
  getExportModel: () => DocumentExportModel | null;
  onAdd: () => void;
  onRowAction: (kind: "edit" | "delete", id: string) => void;
}) {
  const { locale, dir } = useLocale();
  const usd = (v: number) => formatMoney(v, "USD", locale);
  // Paged like suppliers: rendering every customer at once froze slow PCs.
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const totals = rows.reduce(
    (t, r) => ({
      sales: t.sales + r.periodNetSales,
      collections: t.collections + r.periodCollections,
      USD: t.USD + r.outstanding.USD,
      EGP: t.EGP + r.outstanding.EGP,
    }),
    { sales: 0, collections: 0, USD: 0, EGP: 0 },
  );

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
          onChange={(e) => {
            onQuery(e.target.value);
            setPage(1);
          }}
          placeholder={tcu(locale, "cu.table.search")}
          aria-label={tcu(locale, "cu.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[14rem]"
        />
      </div>
      <div
        role="radiogroup"
        aria-label={tcu(locale, "cu.table.status")}
        className="inline-flex h-8 max-w-full items-center overflow-x-auto rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
      >
        {(["all", "active", "inactive", "due", "overdue"] as const).map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={filter === f}
            onClick={() => {
              onFilter(f);
              setPage(1);
            }}
            className={cn(
              "am-focus-ring h-full shrink-0 whitespace-nowrap rounded-[5px] px-2 text-[11.5px] font-bold am-transition-colors",
              filter === f
                ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
            )}
          >
            {tcu(locale, `cu.filter.${f}` as CustomersKey)}
          </button>
        ))}
      </div>
      <DocumentExportMenu getModel={getExportModel} disabled={rows.length === 0} compact align="end" />
    </div>
  );

  const th =
    "px-2.5 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
  const num = "px-2.5 py-2.5 text-end tabular-nums whitespace-nowrap";

  return (
    <DashboardCard
      title={tcu(locale, "cu.table.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={header}
    >
      {hub.rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
            <Users className="size-6" aria-hidden />
          </span>
          <p className="text-[13px] font-medium text-[var(--am-text-secondary)]">{tcu(locale, "cu.table.empty")}</p>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onAdd}>
            <Plus className="size-4" aria-hidden />
            {tcu(locale, "cu.add")}
          </button>
        </div>
      ) : rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tcu(locale, "cu.table.noMatch")}</p>
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[920px] text-[12.5px]">
              <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
                <tr>
                  <th className={th}>{tcu(locale, "cu.table.customer")}</th>
                  <th className={th}>{tcu(locale, "cu.table.status")}</th>
                  <th className={th}>{tcu(locale, "cu.table.phone")}</th>
                  <th className={cn(th, "text-end")}>{tcu(locale, "cu.table.sales")}</th>
                  <th className={cn(th, "text-end")}>{tcu(locale, "cu.table.collections")}</th>
                  <th className={cn(th, "text-end")}>{tcu(locale, "cu.table.outstanding")}</th>
                  <th className={th}>{tcu(locale, "cu.table.aging")}</th>
                  <th className={th}>{tcu(locale, "cu.table.last")}</th>
                  <th className={cn(th, "w-[72px] text-center")}>
                    <span className="sr-only">{tcu(locale, "cu.table.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => {
                  const name = customerName(r, locale);
                  const due = hasBalance(r);
                  const surplus = r.creditSurplus.USD > 0.009 || r.creditSurplus.EGP > 0.009;
                  return (
                    <RecordTableRow key={r.customerId}>
                      <td className="relative px-3 py-2.5">
                        <StretchedRecordLink href={customerDetailsHref(r.customerId)} label={`${r.code} — ${name}`}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Avatar name={name} seed={r.customerId} size="sm" />
                            <span className="min-w-0">
                              <span className="block max-w-[15rem] truncate font-bold text-[var(--am-text-primary)]">{name}</span>
                              <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                {r.code} · {r.countryCode}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          label={tcu(locale, r.status === "active" ? "cu.status.active" : "cu.status.inactive")}
                          tone={r.status === "active" ? "approved" : "inventory"}
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[var(--am-text-secondary)]" dir="ltr">
                        {r.phone || "—"}
                      </td>
                      <td className={cn(num, "font-semibold text-[var(--am-text-primary)]")} dir="ltr">
                        {usd(r.periodNetSales)}
                      </td>
                      <td className={cn(num, "text-[var(--am-success-600)]")} dir="ltr">
                        {usd(r.periodCollections)}
                      </td>
                      <td className={cn(num, "font-bold")}>
                        {due ? (
                          <SplitAmount
                            split={r.outstanding}
                            className={isOverdue(r) ? "text-[var(--am-danger-600)]" : "text-[var(--am-blue-700)]"}
                          />
                        ) : surplus ? (
                          <span className="inline-flex flex-col items-end leading-tight text-[var(--am-success-600)]">
                            <SplitAmount split={r.creditSurplus} />
                            <span className="text-[10.5px] font-semibold">{tcu(locale, "cu.table.surplus")}</span>
                          </span>
                        ) : (
                          <span className="text-[var(--am-text-muted)]" dir="ltr">
                            {usd(0)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <AgingBadge bucket={r.worstBucket} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[var(--am-text-secondary)]" dir="ltr">
                        {r.lastTransaction ? formatIsoDate(r.lastTransaction, locale) : "—"}
                      </td>
                      <td className="relative z-[2] px-1.5 py-2.5" data-row-ignore>
                        <RowActions
                          name={name}
                          onEdit={() => onRowAction("edit", r.customerId)}
                          onDelete={() => onRowAction("delete", r.customerId)}
                        />
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]">
                  <td className="px-3 py-2.5" colSpan={3}>
                    {tcu(locale, "cu.table.total")} · {formatCount(rows.length, locale)}
                  </td>
                  <td className={num} dir="ltr">
                    {usd(totals.sales)}
                  </td>
                  <td className={num} dir="ltr">
                    {usd(totals.collections)}
                  </td>
                  <td className={num}>
                    <SplitAmount split={{ USD: totals.USD, EGP: totals.EGP }} />
                  </td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>

          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {pageRows.map((r) => {
              const name = customerName(r, locale);
              return (
                <li key={r.customerId} className="relative">
                  <div className="absolute end-2 top-2 z-[2]">
                    <RowActions
                      name={name}
                      onEdit={() => onRowAction("edit", r.customerId)}
                      onDelete={() => onRowAction("delete", r.customerId)}
                    />
                  </div>
                  <RecordCardLink href={customerDetailsHref(r.customerId)} label={`${r.code} — ${name}`} className="px-3.5 py-3 pe-20">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={name} seed={r.customerId} />
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                        <span className="flex items-center gap-1.5 text-[11px] text-[var(--am-text-muted)]">
                          <span dir="ltr">{r.code}</span>
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              r.status === "active" ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]",
                            )}
                            aria-hidden
                          />
                          {tcu(locale, r.status === "active" ? "cu.status.active" : "cu.status.inactive")}
                        </span>
                      </span>
                    </span>
                    <dl className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
                      <div className="min-w-0">
                        <dt className="text-[var(--am-text-muted)]">{tcu(locale, "cu.table.sales")}</dt>
                        <dd className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {usd(r.periodNetSales)}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[var(--am-text-muted)]">{tcu(locale, "cu.table.outstanding")}</dt>
                        <dd
                          className={cn(
                            "truncate font-bold tabular-nums",
                            isOverdue(r) ? "text-[var(--am-danger-600)]" : "text-[var(--am-blue-700)]",
                          )}
                          dir="ltr"
                        >
                          {splitParts(r.outstanding, locale).primary}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[var(--am-text-muted)]">{tcu(locale, "cu.table.last")}</dt>
                        <dd className="truncate font-semibold text-[var(--am-text-secondary)]" dir="ltr">
                          {r.lastTransaction ? formatIsoDate(r.lastTransaction, locale) : "—"}
                        </dd>
                      </div>
                    </dl>
                    {r.worstBucket ? (
                      <div className="mt-2">
                        <AgingBadge bucket={r.worstBucket} />
                      </div>
                    ) : null}
                  </RecordCardLink>
                </li>
              );
            })}
          </ul>
          {rows.length > PAGE_SIZES[0] ? (
            <PaginationBar
              page={safePage}
              pageCount={pageCount}
              pageSize={pageSize}
              pageSizeOptions={PAGE_SIZES}
              onPageChange={setPage}
              onPageSizeChange={(n) => {
                setPageSize(n);
                setPage(1);
              }}
              label={tsCount(locale, "suppliers.showingRange", {
                from: (safePage - 1) * pageSize + 1,
                to: Math.min(safePage * pageSize, rows.length),
                count: rows.length,
              })}
              pageSizeLabel={ts(locale, "suppliers.pageSize")}
              firstLabel={ts(locale, "suppliers.pagination.first")}
              prevLabel={ts(locale, "suppliers.pagination.prev")}
              nextLabel={ts(locale, "suppliers.pagination.next")}
              lastLabel={ts(locale, "suppliers.pagination.last")}
              dir={dir}
              className="mt-auto shrink-0 border-t border-[var(--am-border-default)]"
              showPageNumbers
            />
          ) : null}
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Side cards ─────────────────────────── */

function TopCustomersCard({ hub }: { hub: CustomersHub }) {
  const { locale } = useLocale();
  const top = [...hub.rows]
    .filter((r) => r.periodNetSales > 0.009)
    .sort((a, b) => b.periodNetSales - a.periodNetSales)
    .slice(0, 5);
  const max = Math.max(...top.map((r) => r.periodNetSales), 1);
  return (
    <DashboardCard
      title={tcu(locale, "cu.top.title")}
      icon={<Trophy className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {top.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-8 text-center">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
            <Trophy className="size-5" aria-hidden />
          </span>
          <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">{tcu(locale, "cu.top.empty")}</p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {top.map((r, i) => {
            const name = customerName(r, locale);
            return (
              <li key={r.customerId}>
                <Link
                  href={customerDetailsHref(r.customerId)}
                  className="am-focus-ring flex items-center gap-2.5 px-3.5 py-2.5 am-transition-colors hover:bg-[var(--am-surface-page)]"
                >
                  <span className="w-4 shrink-0 text-center text-[12px] font-extrabold text-[var(--am-text-muted)]">{i + 1}</span>
                  <Avatar name={name} seed={r.customerId} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                      <span className="shrink-0 text-[12px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                        {usdCompact(r.periodNetSales, locale)}
                      </span>
                    </span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${(r.periodNetSales / max) * 100}%`, background: avatarColor(r.customerId) }}
                      />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

const MIX_COLORS = {
  cash: AM_CHART_PALETTE.positive,
  credit: AM_CHART_PALETTE.warning,
  bank_transfer: AM_CHART_PALETTE.primary,
} as const;

function PaymentMixCard({ hub }: { hub: CustomersHub }) {
  const { locale } = useLocale();
  const slices = hub.paymentMix
    .filter((m) => m.count > 0)
    .map((m) => ({
      id: m.method,
      name: tcu(locale, `cu.mix.${m.method}` as CustomersKey),
      value: m.amount > 0 ? m.amount : m.count,
      color: MIX_COLORS[m.method],
      count: m.count,
    }));
  return (
    <DashboardCard
      title={tcu(locale, "cu.mix.title")}
      icon={<CreditCard className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center p-3"
    >
      {slices.length === 0 ? (
        <p className="py-8 text-center text-[12.5px] font-medium text-[var(--am-text-secondary)]">{tcu(locale, "cu.mix.empty")}</p>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: (
              <span dir="ltr" className="tabular-nums">
                {usdCompact(s.value, locale)} · {formatCount(s.count, locale)}
              </span>
            ),
          }))}
          centerPrimary={formatCount(hub.periodInvoiceCount, locale)}
          centerSecondary={tcu(locale, "cu.mix.center")}
          tooltipFormatter={(value) => formatMoney(value, "USD", locale)}
          size="sm"
          legendStart
          className="w-full"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function CustomersOverview() {
  const { locale, dir } = useLocale();
  const mounted = useClientMounted();
  const customers = useCustomers();
  const invoices = useSalesInvoices();
  const returns = useSalesReturns();
  const receipts = useReceiptsPayments();
  const quotations = useQuotations();
  const items = useItems();
  const rates = useExchangeRates();
  const canSeeProfit = mounted ? canViewCostClass("profitability") : false;

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [dialog, setDialog] = useState<{ kind: CustomerDialogKind; id?: string } | null>(null);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  const hub = useMemo(
    () => (mounted ? buildCustomersHub({ from, to }, { customers }) : EMPTY_HUB(from, to)),
    // Store snapshots: recompute when any source document changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mounted, from, to, customers, invoices, returns, receipts, quotations, items, rates],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hub.rows
      .filter((r) => {
        if (filter === "active" && r.status !== "active") return false;
        if (filter === "inactive" && r.status !== "inactive") return false;
        if (filter === "due" && !hasBalance(r)) return false;
        if (filter === "overdue" && !isOverdue(r)) return false;
        if (!q) return true;
        return `${r.code} ${r.nameEn} ${r.nameAr} ${r.phone} ${r.email} ${r.taxId}`.toLowerCase().includes(q);
      })
      .sort(
        (a, b) =>
          b.outstanding.USD - a.outstanding.USD ||
          b.periodNetSales - a.periodNetSales ||
          a.code.localeCompare(b.code),
      );
  }, [hub.rows, query, filter]);

  function getExportModel(): DocumentExportModel | null {
    return {
      documentId: `CUSTOMERS-${to}`,
      title: tcu(locale, "cu.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tcu(locale, "cu.table.title"),
      locale,
      meta: [
        { label: tcu(locale, "cu.kpi.customers"), value: `${hub.activeCount} / ${hub.customerCount}` },
        { label: tcu(locale, "cu.kpi.sales"), value: formatMoney(hub.periodNetSales, "USD", locale) },
        { label: tcu(locale, "cu.kpi.collections"), value: formatMoney(hub.periodCollections, "USD", locale) },
      ],
      columns: [
        { key: "code", label: tcu(locale, "cu.table.code") },
        { key: "customer", label: tcu(locale, "cu.table.customer") },
        { key: "status", label: tcu(locale, "cu.table.status") },
        { key: "phone", label: tcu(locale, "cu.table.phone") },
        { key: "country", label: tcu(locale, "cu.table.country") },
        { key: "sales", label: tcu(locale, "cu.table.sales"), align: "end" },
        { key: "collections", label: tcu(locale, "cu.table.collections"), align: "end" },
        { key: "dueUsd", label: `${tcu(locale, "cu.table.outstanding")} USD`, align: "end" },
        { key: "dueEgp", label: `${tcu(locale, "cu.table.outstanding")} EGP`, align: "end" },
        { key: "aging", label: tcu(locale, "cu.table.aging") },
        { key: "last", label: tcu(locale, "cu.table.last") },
      ],
      rows: rows.map((r) => ({
        cells: {
          code: r.code,
          customer: customerName(r, locale),
          status: tcu(locale, r.status === "active" ? "cu.status.active" : "cu.status.inactive"),
          phone: r.phone,
          country: r.countryCode,
          sales: r.periodNetSales,
          collections: r.periodCollections,
          dueUsd: r.outstanding.USD,
          dueEgp: r.outstanding.EGP,
          aging: r.worstBucket ? tcu(locale, `cu.aging.${r.worstBucket}` as CustomersKey) : "—",
          last: r.lastTransaction ? formatIsoDate(r.lastTransaction, locale) : "—",
        },
      })),
      totals: [
        { label: `${tcu(locale, "cu.kpi.outstanding")} USD`, value: formatMoney(hub.outstanding.USD, "USD", locale) },
        { label: `${tcu(locale, "cu.kpi.outstanding")} EGP`, value: formatMoney(hub.outstanding.EGP, "EGP", locale) },
      ],
      fileStem: `customers-${to}`,
    };
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tcu(locale, "cu.title")}
          subtitle={tcu(locale, "cu.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Users className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={() => setDialog({ kind: "import" })}
                aria-label={tcu(locale, "cu.import")}
              >
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tcu(locale, "cu.import")}</span>
              </button>
              <button type="button" onClick={() => setDialog({ kind: "create" })} className={BANNER_BUTTON_CLASS}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tcu(locale, "cu.add")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <CustomersKpiRow hub={hub} canSeeProfit={canSeeProfit} />
        </div>
      </div>

      {hub.fxMissing > 0 ? (
        <p
          role="status"
          className="relative z-[1] flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]"
        >
          <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
          {tcu(locale, "cu.fxMissing")} ({formatCount(hub.fxMissing, locale)})
        </p>
      ) : null}

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <CustomersTableCard
            hub={hub}
            rows={rows}
            query={query}
            onQuery={setQuery}
            filter={filter}
            onFilter={setFilter}
            getExportModel={getExportModel}
            onAdd={() => setDialog({ kind: "create" })}
            onRowAction={(kind, id) => setDialog({ kind, id })}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <TopCustomersCard hub={hub} />
          <PaymentMixCard hub={hub} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TrendCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <AgingCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <OperationsCard onAdd={() => setDialog({ kind: "create" })} />
        </div>
      </div>

      <CustomerDialogs kind={dialog?.kind ?? null} customerId={dialog?.id} onClose={() => setDialog(null)} />
    </div>
  );
}
