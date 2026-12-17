"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, type ComponentType, type ReactNode } from "react";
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
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  CircleAlert,
  Clock3,
  CircleDollarSign,
  Info,
  LineChart as LineChartIcon,
  PieChart as PieIcon,
  Scale,
  Wallet,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { FinDialogProvider } from "@/components/reports/financial/fin-dialogs";
import { SalesReportActionsProvider } from "@/components/reports/sales/sales-report-actions";
import { RecordCardLink } from "@/components/ui/record-row";
import { ToastProvider } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tsrh, type SalesReportsHubKey } from "@/i18n/sales-reports-hub";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useCustomers } from "@/lib/customers-store";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { useFiscalYears } from "@/lib/fiscal-years-store";
import { formatCount, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import type { SalesReportQuery } from "@/lib/record-routes";
import {
  parsePeriodKey,
  type PaymentMixRow,
  type ReportCurrency,
  type SalesGranularity,
  type SalesSeriesPoint,
  type SalesTotals,
} from "@/lib/sales-reports-hub";
import { useSalesInvoices, useSalesInvoicesHydrated } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { salespersonName, useSalespeople } from "@/lib/salespeople-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { SalesPaymentMethod } from "@/types/sales";
import { dateTimeFormat } from "@/lib/intl-cache";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/* ───────────────────────── Data subscription ───────────────────────── */

/**
 * Subscribes to every store the sales reports read. `token` changes on any
 * write so selectors recompute; `ready` gates the first client paint so the
 * SSR snapshot (empty stores) never flashes as real zeros.
 */
export function useSalesReportData(): { ready: boolean; token: readonly unknown[] } {
  const mounted = useClientMounted();
  const hydrated = useSalesInvoicesHydrated();
  const invoices = useSalesInvoices();
  const returns = useSalesReturns();
  const receipts = useReceiptsPayments();
  const customers = useCustomers();
  const items = useItems();
  const warehouses = useWarehouses();
  const rates = useExchangeRates();
  const years = useFiscalYears();
  const token = useMemo(
    () => [invoices, returns, receipts, customers, items, warehouses, rates, years] as const,
    [invoices, returns, receipts, customers, items, warehouses, rates, years],
  );
  return { ready: mounted && hydrated, token };
}

/** TA2-CVP — profitability visibility (browser mask only, not server authz). */
export function useCanSeeProfit(): boolean {
  const mounted = useClientMounted();
  return mounted ? canViewCostClass("profitability") : true;
}

/* ───────────────────────── URL-synced filters ───────────────────────── */

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function rangeFrom(from: string, to: string): DateRangeValue {
  return {
    preset: "custom",
    start: new Date(`${from}T00:00:00`),
    end: new Date(`${to}T23:59:59.999`),
  };
}

export interface ReportFilterState {
  period: DateRangeValue;
  from: string;
  to: string;
  warehouseId: string;
  /** TA3-SLP-04 — salesperson id, "none" for without salesperson, "" for all. */
  salespersonId: string;
  currency: ReportCurrency;
  query: SalesReportQuery;
  setPeriod: (next: DateRangeValue) => void;
  setWarehouse: (id: string) => void;
  setSalesperson: (id: string) => void;
  setCurrency: (c: ReportCurrency) => void;
}

/**
 * Report filters live in the URL (`from`, `to`, `wh`, `cur`) so drill-downs,
 * back links and shared links keep the same scope.
 */
export function useReportFilters(): ReportFilterState {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const rawFrom = params.get("from") ?? "";
  const rawTo = params.get("to") ?? "";
  const warehouseId = params.get("wh") ?? "";
  const salespersonId = params.get("sp") ?? "";
  const currency: ReportCurrency = params.get("cur") === "USD" ? "USD" : "EGP";

  const period = useMemo<DateRangeValue>(() => {
    if (ISO_RE.test(rawFrom) && ISO_RE.test(rawTo) && rawFrom <= rawTo) return rangeFrom(rawFrom, rawTo);
    return resolveDatePreset("thisYear");
  }, [rawFrom, rawTo]);
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  const replace = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v == null || v === "") next.delete(k);
        else next.set(k, v);
      }
      const s = next.toString();
      router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  return {
    period,
    from,
    to,
    warehouseId,
    salespersonId,
    currency,
    query: { from, to, warehouseId: warehouseId || undefined, salespersonId: salespersonId || undefined, currency },
    setPeriod: (next) => replace({ from: isoDateString(next.start), to: isoDateString(next.end) }),
    setWarehouse: (id) => replace({ wh: id || null }),
    setSalesperson: (id) => replace({ sp: id || null }),
    setCurrency: (c) => replace({ cur: c === "EGP" ? null : c }),
  };
}

/* ───────────────────────── Formatting ───────────────────────── */

export function money(value: number, currency: ReportCurrency, locale: Locale): string {
  return formatMoney(value, currency, locale);
}

export function moneyCompact(value: number, currency: ReportCurrency, locale: Locale): string {
  const abs = Math.abs(value);
  if (abs < 1_000) return formatMoney(value, currency, locale);
  const n = abs < 1_000_000 ? `${(value / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}K` : `${(value / 1_000_000).toFixed(1)}M`;
  return currency === "EGP" && locale === "ar" ? `${n} ج.م` : `${currency} ${n}`;
}

export function axisCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(Math.round(value));
}

const G_KEY: Record<SalesGranularity, SalesReportsHubKey> = {
  day: "srh.g.day",
  week: "srh.g.week",
  month: "srh.g.month",
  year: "srh.g.year",
};

export function granularityLabel(locale: Locale, g: SalesGranularity): string {
  return tsrh(locale, G_KEY[g]);
}

export function paymentLabel(locale: Locale, m: SalesPaymentMethod): string {
  return tsrh(locale, `srh.pay.${m}` as SalesReportsHubKey);
}

function dateFmt(locale: Locale, opts: Intl.DateTimeFormatOptions, iso: string): string {
  return dateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    ...opts,
    numberingSystem: "latn",
    timeZone: "UTC",
  }).format(new Date(`${iso}T12:00:00Z`));
}

/** Human label for a period key; `short` for chart axes. */
export function periodLabel(key: string, locale: Locale, style: "long" | "short" = "long"): string {
  const p = parsePeriodKey(key);
  if (!p) return key;
  if (p.granularity === "year") return key;
  if (p.granularity === "month") {
    return dateFmt(locale, style === "short" ? { month: "short", year: "2-digit" } : { month: "long", year: "numeric" }, p.from);
  }
  if (p.granularity === "day") {
    return style === "short" ? dateFmt(locale, { day: "numeric", month: "short" }, p.from) : formatIsoDate(p.from, locale);
  }
  const week = Number(key.slice(6));
  const prefix = locale === "ar" ? "أ" : "W";
  if (style === "short") return `${prefix}${week}`;
  return `${tsrh(locale, "srh.period.week")} ${formatCount(week, locale)} · ${key.slice(0, 4)}`;
}

/** Date span under a period title (weeks / months). */
export function periodSpan(key: string, locale: Locale): string {
  const p = parsePeriodKey(key);
  if (!p || p.granularity === "day") return "";
  return `${formatIsoDate(p.from, locale)} — ${formatIsoDate(p.to, locale)}`;
}

/* ───────────────────────── Page chrome ───────────────────────── */

export function SalesReportPage({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <FinDialogProvider>
        <PageFrame className="am-page--flow gap-3">
          <SalesReportActionsProvider>
            <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
              <div className="am-dash-waves" aria-hidden />
              {children}
            </div>
          </SalesReportActionsProvider>
        </PageFrame>
      </FinDialogProvider>
    </ToastProvider>
  );
}

export function BannerMark({ icon: Icon }: { icon: IconType }) {
  return (
    <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
      <Icon className="size-6 lg:size-7" aria-hidden />
    </span>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
    >
      <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
      {label}
    </Link>
  );
}

export function ReportHero({
  title,
  subtitle,
  icon,
  eyebrow,
  actions,
  kpis,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon: IconType;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  kpis: ReactNode;
}) {
  return (
    <div className="relative z-[1] shrink-0">
      <ModuleBanner title={title} subtitle={subtitle} leading={<BannerMark icon={icon} />} eyebrow={eyebrow} actions={actions} />
      <div className="am-dash-kpi-overlap relative z-10">{kpis}</div>
    </div>
  );
}

/** White pill link on the navy banner (record file shortcut). */
export const BANNER_LINK_CLASS =
  "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-white/35 bg-[rgba(3,31,67,0.62)] px-3 text-[12.5px] font-bold text-white shadow-[var(--am-shadow-sm)] backdrop-blur-[2px] am-transition-colors hover:bg-[rgba(3,31,67,0.82)]";

const NAVY_FIELD =
  "am-focus-ring h-8 rounded-[8px] border border-white/35 bg-[rgba(3,31,67,0.62)] text-[12px] font-bold text-white backdrop-blur-[2px] am-transition-colors hover:bg-[rgba(3,31,67,0.82)] [color-scheme:dark]";

/** Warehouse scope on the navy banner. */
export function WarehouseSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const warehouses = useWarehouses();
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{tsrh(locale, "srh.warehouse")}</span>
      <select
        value={mounted ? value : ""}
        onChange={(e) => onChange(e.target.value)}
        className={cn(NAVY_FIELD, "max-w-[11rem] appearance-none ps-2.5 pe-7")}
        title={tsrh(locale, "srh.warehouse")}
      >
        <option value="" className="text-[var(--am-text-primary)]">
          {tsrh(locale, "srh.allWarehouses")}
        </option>
        {mounted
          ? warehouses.map((w) => (
              <option key={w.id} value={w.id} className="text-[var(--am-text-primary)]">
                {locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr}
              </option>
            ))
          : null}
      </select>
      <ChevronDown className="pointer-events-none absolute end-2 top-1/2 size-3.5 -translate-y-1/2 text-white/80" aria-hidden />
    </label>
  );
}

/** TA3-SLP-04 — salesperson filter on the navy banner (all / without / one person). */
export function SalespersonSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const people = useSalespeople();
  if (mounted && people.length === 0 && !value) return null;
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{tsrh(locale, "srh.salesperson")}</span>
      <select
        value={mounted ? value : ""}
        onChange={(e) => onChange(e.target.value)}
        className={cn(NAVY_FIELD, "max-w-[11rem] appearance-none ps-2.5 pe-7")}
        title={tsrh(locale, "srh.salesperson")}
      >
        <option value="" className="text-[var(--am-text-primary)]">
          {tsrh(locale, "srh.allSalespeople")}
        </option>
        <option value="none" className="text-[var(--am-text-primary)]">
          {tsrh(locale, "srh.noSalesperson")}
        </option>
        {mounted
          ? people.map((p) => (
              <option key={p.id} value={p.id} className="text-[var(--am-text-primary)]">
                {salespersonName(p, locale)}
              </option>
            ))
          : null}
      </select>
      <ChevronDown className="pointer-events-none absolute end-2 top-1/2 size-3.5 -translate-y-1/2 text-white/80" aria-hidden />
    </label>
  );
}

/** USD / EGP switch on the navy banner. */
export function CurrencyToggle({ value, onChange }: { value: ReportCurrency; onChange: (c: ReportCurrency) => void }) {
  const { locale } = useLocale();
  return (
    <div
      role="radiogroup"
      aria-label={tsrh(locale, "srh.currency")}
      className="inline-flex h-8 shrink-0 items-center rounded-[8px] border border-white/35 bg-[rgba(3,31,67,0.62)] p-0.5 backdrop-blur-[2px]"
    >
      {(["USD", "EGP"] as const).map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          onClick={() => value !== c && onChange(c)}
          className={cn(
            "am-focus-ring h-full rounded-[6px] px-2.5 text-[11.5px] font-bold am-transition-colors",
            value === c ? "bg-white text-[var(--am-navy-900)] shadow-[var(--am-shadow-sm)]" : "text-white/85 hover:text-white",
          )}
        >
          {c}
        </button>
      ))}
    </div>
  );
}

/** Light segmented control for card headers. */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (next: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex h-8 max-w-full shrink-0 items-center overflow-x-auto rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => !active && onChange(o.id)}
            className={cn(
              "am-focus-ring h-full whitespace-nowrap rounded-[6px] px-2.5 text-[11.5px] font-bold am-transition-colors",
              active
                ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ───────────────────────── Notes / empty ───────────────────────── */

export function ReportNotes({
  fxMissing,
  costIncomplete,
  draftCount,
  cancelledCount,
  showEstimate,
}: {
  fxMissing: number;
  costIncomplete: boolean;
  draftCount: number;
  cancelledCount: number;
  showEstimate: boolean;
}) {
  const { locale } = useLocale();
  const chips: { id: string; tone: "warn" | "info"; text: string }[] = [];
  if (fxMissing > 0) chips.push({ id: "fx", tone: "warn", text: `${formatCount(fxMissing, locale)} ${tsrh(locale, "srh.fxMissing")}` });
  if (showEstimate) {
    chips.push({
      id: "est",
      tone: costIncomplete ? "warn" : "info",
      text: costIncomplete ? `${tsrh(locale, "srh.kpi.costIncomplete")} · ${tsrh(locale, "srh.estimateNote")}` : tsrh(locale, "srh.estimateNote"),
    });
  }
  if (draftCount + cancelledCount > 0) {
    chips.push({
      id: "docs",
      tone: "info",
      text: `${tsrh(locale, "srh.docStatus")}: ${formatCount(draftCount, locale)} ${tsrh(locale, "srh.drafts")} · ${formatCount(cancelledCount, locale)} ${tsrh(locale, "srh.cancelled")}`,
    });
  }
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
          {c.tone === "warn" ? (
            <CircleAlert className="mt-px size-3.5 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
          ) : (
            <Info className="mt-px size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          )}
          <span className="min-w-0">{c.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function EmptyState({ icon: Icon = LineChartIcon, message, className }: { icon?: IconType; message: string; className?: string }) {
  return (
    <div className={cn("flex flex-1 flex-col items-center justify-center gap-2.5 px-4 py-10 text-center", className)}>
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="max-w-[22rem] text-[12.5px] font-medium text-[var(--am-text-secondary)]">{message}</p>
    </div>
  );
}

/** Centered message card for missing records / invalid keys. */
export function NotFoundCard({ message, backHref, backLabel }: { message: string; backHref: string; backLabel: string }) {
  return (
    <SalesReportPage>
      <section className="relative z-[1] flex flex-col items-center justify-center gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-4 py-16 text-center shadow-[var(--am-shadow-card)]">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <CircleAlert className="size-6" aria-hidden />
        </span>
        <p className="text-[13.5px] font-semibold text-[var(--am-text-primary)]">{message}</p>
        <Link href={backHref} className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
          {backLabel}
        </Link>
      </section>
    </SalesReportPage>
  );
}

/** Period-over-period chip for a KPI footer. */
export function DeltaChip({ value, invert = false }: { value: number | null; invert?: boolean }) {
  const { locale } = useLocale();
  if (value == null) return null;
  const up = value > 0;
  const flat = Math.abs(value) < 0.05;
  const good = flat ? null : invert ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums",
        good == null
          ? "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]"
          : good
            ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
            : "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
      )}
      dir="ltr"
      title={tsrh(locale, "srh.kpi.vsPrev")}
    >
      {flat ? null : <Icon className="size-3" aria-hidden />}
      {formatShare(Math.abs(value), locale)}
    </span>
  );
}

/* ───────────────────────── Charts ───────────────────────── */

export const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

/**
 * Net sales bars + invoice count line. Bars drill into the period report
 * when `onOpen` is set (TA-11-01 daily → yearly).
 */
export function SalesTrendCard({
  series,
  currency,
  granularity,
  granularities,
  onGranularity,
  onOpen,
  title,
  activeKey,
}: {
  series: readonly SalesSeriesPoint[];
  currency: ReportCurrency;
  granularity: SalesGranularity;
  granularities?: readonly SalesGranularity[];
  onGranularity?: (g: SalesGranularity) => void;
  onOpen?: (key: string) => void;
  title?: string;
  activeKey?: string;
}) {
  const { locale } = useLocale();
  const rtl = locale === "ar";
  const data = series.map((p) => ({ ...p, label: periodLabel(p.key, locale, "short"), full: periodLabel(p.key, locale) }));
  const hasData = series.some((p) => p.netSales !== 0 || p.invoiceCount > 0);
  const legend = (
    <span className="flex items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
      <span className="inline-flex items-center gap-1">
        <span className="size-2 rounded-sm" style={{ background: AM_CHART_PALETTE.primary }} aria-hidden />
        {tsrh(locale, "srh.trend.net")}
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="h-0.5 w-3 rounded-full" style={{ background: AM_CHART_PALETTE.warning }} aria-hidden />
        {tsrh(locale, "srh.trend.invoices")}
      </span>
    </span>
  );
  return (
    <DashboardCard
      title={title ?? tsrh(locale, "srh.trend.title")}
      icon={<LineChartIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        granularities && onGranularity ? (
          <SegmentedControl
            value={granularity}
            onChange={onGranularity}
            label={tsrh(locale, "srh.period")}
            options={granularities.map((g) => ({ id: g, label: granularityLabel(locale, g) }))}
          />
        ) : (
          legend
        )
      }
    >
      {!hasData ? (
        <EmptyState message={tsrh(locale, "srh.trend.empty")} className="min-h-[var(--am-chart-h-mobile)]" />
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
                  yAxisId="count"
                  allowDecimals={false}
                  tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                  orientation={rtl ? "left" : "right"}
                />
                <Tooltip
                  cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 7%, transparent)" }}
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(_, payload) => (payload?.[0]?.payload as { full?: string } | undefined)?.full ?? ""}
                  formatter={(value, name) =>
                    name === "netSales"
                      ? [money(Number(value), currency, locale), tsrh(locale, "srh.trend.net")]
                      : [formatCount(Number(value), locale), tsrh(locale, "srh.trend.invoices")]
                  }
                />
                <Bar
                  yAxisId="money"
                  dataKey="netSales"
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
                      fill={p.netSales < 0 ? AM_CHART_PALETTE.negative : AM_CHART_PALETTE.primary}
                      fillOpacity={activeKey && activeKey !== p.key ? 0.45 : 1}
                    />
                  ))}
                </Bar>
                <Line
                  yAxisId="count"
                  type="monotone"
                  dataKey="invoiceCount"
                  stroke={AM_CHART_PALETTE.warning}
                  strokeWidth={2}
                  dot={{ r: 2.5, strokeWidth: 0, fill: AM_CHART_PALETTE.warning }}
                  activeDot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartFrame>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {legend}
            {onOpen ? <span className="text-[10.5px] font-medium text-[var(--am-text-muted)]">{tsrh(locale, "srh.trend.drill")}</span> : null}
          </div>
        </>
      )}
    </DashboardCard>
  );
}

const PAY_COLORS: Record<SalesPaymentMethod, string> = {
  cash: AM_CHART_PALETTE.positive,
  credit: AM_CHART_PALETTE.primary,
  bank_transfer: AM_CHART_PALETTE.warning,
};

const PAY_ICONS: Record<SalesPaymentMethod, IconType> = {
  cash: Wallet,
  credit: Clock3,
  bank_transfer: CircleDollarSign,
};

/** Cash vs credit vs bank transfer (Annex 01 §9.2) — credit is not cash (TA2-CFM-01). */
export function PaymentMixCard({ mix, currency, invoiceCount }: { mix: readonly PaymentMixRow[]; currency: ReportCurrency; invoiceCount: number }) {
  const { locale } = useLocale();
  const live = mix.filter((m) => m.netSales > 0);
  const total = live.reduce((s, m) => s + m.netSales, 0);
  return (
    <DashboardCard
      title={tsrh(locale, "srh.mix.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-3"
    >
      {live.length === 0 ? (
        <EmptyState icon={PieIcon} message={tsrh(locale, "srh.mix.empty")} />
      ) : (
        <>
          <DonutChartPanel
            data={live.map((m) => ({ id: m.method, name: paymentLabel(locale, m.method), value: m.netSales, color: PAY_COLORS[m.method] }))}
            legendItems={live.map((m) => ({
              id: m.method,
              label: paymentLabel(locale, m.method),
              color: PAY_COLORS[m.method],
              value: (
                <span className="tabular-nums" dir="ltr">
                  {formatShare(total > 0 ? Math.round((m.netSales / total) * 1000) / 10 : 0, locale)}
                </span>
              ),
            }))}
            centerPrimary={formatCount(invoiceCount, locale)}
            centerSecondary={tsrh(locale, "srh.mix.invoices")}
            tooltipFormatter={(value) => money(value, currency, locale)}
            size="sm"
            legendStart
            className="min-h-0 w-full flex-1"
          />
          <ul className="grid grid-cols-3 gap-1.5" role="list">
            {mix.map((m) => {
              const Icon = PAY_ICONS[m.method];
              return (
                <li key={m.method} className="min-w-0 rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5">
                  <span className="flex items-center gap-1 text-[10.5px] font-semibold text-[var(--am-text-secondary)]">
                    <Icon className="size-3 shrink-0" aria-hidden />
                    <span className="truncate">{paymentLabel(locale, m.method)}</span>
                  </span>
                  <span className="block truncate text-[12px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {moneyCompact(m.netSales, currency, locale)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-[10.5px] leading-snug text-[var(--am-text-muted)]">{tsrh(locale, "srh.mix.creditNote")}</p>
        </>
      )}
    </DashboardCard>
  );
}

/** Gross → discounts → returns → net, then estimated COGS / gross profit (TA2-PFI). */
export function NetSalesBridgeCard({
  totals,
  currency,
  canSeeProfit,
}: {
  totals: SalesTotals;
  currency: ReportCurrency;
  canSeeProfit: boolean;
}) {
  const { locale } = useLocale();
  const base = Math.max(totals.gross, 1);
  const rows: { id: string; label: string; value: number | null; sign: "+" | "−" | "="; color: string; strong?: boolean; note?: string }[] = [
    { id: "gross", label: tsrh(locale, "srh.bridge.gross"), value: totals.gross, sign: "+", color: "var(--am-chart-secondary)" },
    { id: "disc", label: tsrh(locale, "srh.bridge.discounts"), value: totals.discounts, sign: "−", color: "var(--am-chart-warning)", note: totals.discountPct > 0 ? formatShare(totals.discountPct, locale) : undefined },
    { id: "ret", label: tsrh(locale, "srh.bridge.returns"), value: totals.returns, sign: "−", color: "var(--am-chart-negative)", note: totals.returnRatePct > 0 ? formatShare(totals.returnRatePct, locale) : undefined },
    { id: "net", label: tsrh(locale, "srh.bridge.net"), value: totals.netSales, sign: "=", color: "var(--am-chart-primary)", strong: true },
  ];
  if (canSeeProfit) {
    rows.push(
      { id: "cogs", label: tsrh(locale, "srh.bridge.cogs"), value: totals.cogs, sign: "−", color: "var(--am-chart-muted)" },
      {
        id: "gp",
        label: tsrh(locale, "srh.bridge.profit"),
        value: totals.grossProfit,
        sign: "=",
        color: totals.grossProfit != null && totals.grossProfit < 0 ? "var(--am-chart-negative)" : "var(--am-chart-positive)",
        strong: true,
        note: totals.grossMarginPct != null ? `${tsrh(locale, "srh.kpi.margin")} ${formatShare(totals.grossMarginPct, locale)}` : undefined,
      },
    );
  }
  return (
    <DashboardCard
      title={tsrh(locale, "srh.bridge.title")}
      icon={<Scale className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-2 p-3"
    >
      <ul className="flex flex-col gap-2" role="list">
        {rows.map((r) => (
          <li key={r.id} className={cn("min-w-0", r.strong && "rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5")}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-[var(--am-text-secondary)]">
                <span className="inline-flex w-3 justify-center font-bold text-[var(--am-text-muted)]" aria-hidden>
                  {r.sign}
                </span>
                <span className={cn("truncate", r.strong && "font-bold text-[var(--am-text-primary)]")}>{r.label}</span>
                {r.note ? <span className="shrink-0 text-[10.5px] font-semibold text-[var(--am-text-muted)]" dir="ltr">{r.note}</span> : null}
              </span>
              <span
                className={cn("shrink-0 tabular-nums", r.strong ? "text-[13.5px] font-extrabold text-[var(--am-text-primary)]" : "text-[12.5px] font-bold text-[var(--am-text-primary)]")}
                dir="ltr"
              >
                {r.value == null ? "—" : money(r.value, currency, locale)}
              </span>
            </div>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-page))]" aria-hidden>
              <span
                className="block h-full rounded-full"
                style={{ width: `${r.value == null ? 0 : Math.min(100, Math.max(r.value > 0 ? 2 : 0, (Math.abs(r.value) / base) * 100))}%`, background: r.color }}
              />
            </span>
          </li>
        ))}
      </ul>
      {canSeeProfit && totals.costIncomplete ? (
        <p className="text-[10.5px] font-medium text-[var(--am-warning-600)]">{tsrh(locale, "srh.kpi.costIncomplete")}</p>
      ) : null}
    </DashboardCard>
  );
}

export interface RankedRow {
  id: string;
  label: string;
  sub?: string;
  value: number;
  display: string;
  href?: string;
}

/** Ranked bar list (top customers / items / warehouses) with record drill-down. */
export function RankedListCard({
  title,
  icon: Icon,
  rows,
  emptyMessage,
  action,
}: {
  title: string;
  icon: IconType;
  rows: readonly RankedRow[];
  emptyMessage: string;
  action?: ReactNode;
}) {
  const { locale } = useLocale();
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return (
    <DashboardCard
      title={title}
      icon={<Icon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={action}
    >
      {rows.length === 0 ? (
        <EmptyState icon={Icon} message={emptyMessage} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]" role="list">
          {rows.map((r, i) => {
            const body = (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[11px] font-bold text-[var(--am-blue-700)]">
                      {formatCount(i + 1, locale)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{r.label}</span>
                      {r.sub ? (
                        <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]" dir="auto">
                          {r.sub}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {r.display}
                  </span>
                </div>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${Math.max(3, (Math.abs(r.value) / max) * 100)}%`, background: r.value < 0 ? "var(--am-danger-600)" : "var(--am-blue-700)" }}
                  />
                </span>
              </>
            );
            return (
              <li key={r.id}>
                {r.href ? (
                  <RecordCardLink href={r.href} label={r.label} className="px-3.5 py-2.5">
                    {body}
                  </RecordCardLink>
                ) : (
                  <div className="px-3.5 py-2.5">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}
