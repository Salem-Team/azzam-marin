"use client";

import { FinDialogProvider } from "@/components/reports/financial/fin-dialogs";
import Link from "next/link";
import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import {
  Archive,
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Hourglass,
  LayoutGrid,
  Search,
  ShieldOff,
  Timer,
  Waves,
} from "lucide-react";

import { KpiTile, type KpiTone } from "@/components/dashboard/kpi-tile";
import { ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider } from "@/components/ui/toast";
import { tfr, type FinancialReportsKey } from "@/i18n/financial-reports";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useCustomers } from "@/lib/customers-store";
import { formatDateRangeLabel, isoDateString, type DateRangeValue } from "@/lib/date-range";
import type { CashFlowClass, FinCurrency } from "@/lib/financial-reports-hub";
import { useFiscalYears } from "@/lib/fiscal-years-store";
import { formatMoney } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

/* ───────────────────────── Data subscription ───────────────────────── */

/**
 * Subscribes to every store the financial reports read. The returned token
 * changes on any write so `useMemo` selectors recompute. `ready` gates the
 * first client paint to match the empty SSR snapshot.
 */
export function useFinanceData(): { ready: boolean; token: readonly unknown[] } {
  const mounted = useClientMounted();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const vouchers = useReceiptsPayments();
  const purchaseInvoices = usePurchaseInvoices();
  const salesInvoices = useSalesInvoices();
  const salesReturns = useSalesReturns();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const token = useMemo(
    () => [mounted, cashboxes, banks, vouchers, purchaseInvoices, salesInvoices, salesReturns, customers, suppliers] as const,
    [mounted, cashboxes, banks, vouchers, purchaseInvoices, salesInvoices, salesReturns, customers, suppliers],
  );
  return { ready: mounted, token };
}

/** TA2-CVP-01-05 — cash / bank detail visibility (browser mask only). */
export function useCashVisible(): boolean {
  const mounted = useClientMounted();
  return mounted ? canViewCostClass("cash_detail") : true;
}

/* ───────────────────────── Report registry ───────────────────────── */

export type FinReportId =
  | "cash-flow"
  | "cash-movement"
  | "bank-movement"
  | "ar-aging"
  | "ap-aging"
  | "customer-statements"
  | "supplier-statements"
  | "legacy-archive";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

export const FIN_REPORTS: readonly {
  id: FinReportId;
  href: string;
  icon: IconType;
  label: FinancialReportsKey;
  short: FinancialReportsKey;
}[] = [
  { id: "cash-flow", href: "/reports/financial/cash-flow", icon: Waves, label: "fr.r.cashFlow", short: "fr.r.cashFlow.short" },
  { id: "cash-movement", href: "/reports/financial/cash-movement", icon: Banknote, label: "fr.r.cashMovement", short: "fr.r.cashMovement.short" },
  { id: "bank-movement", href: "/reports/financial/bank-movement", icon: Building2, label: "fr.r.bankMovement", short: "fr.r.bankMovement.short" },
  { id: "ar-aging", href: "/reports/financial/ar-aging", icon: Hourglass, label: "fr.r.arAging", short: "fr.r.arAging.short" },
  { id: "ap-aging", href: "/reports/financial/ap-aging", icon: Timer, label: "fr.r.apAging", short: "fr.r.apAging.short" },
  {
    id: "customer-statements",
    href: "/reports/financial/customer-statements",
    icon: FileText,
    label: "fr.r.customerStatements",
    short: "fr.r.customerStatements.short",
  },
  {
    id: "supplier-statements",
    href: "/reports/financial/supplier-statements",
    icon: FileSpreadsheet,
    label: "fr.r.supplierStatements",
    short: "fr.r.supplierStatements.short",
  },
  /* CR-LEGACY-ARCHIVE-01 — read-only Quick Systems history (on-premise install). */
  { id: "legacy-archive", href: "/reports/financial/legacy-archive", icon: Archive, label: "fr.r.legacyArchive", short: "fr.r.legacyArchive.short" },
];

export function finReport(id: FinReportId) {
  return FIN_REPORTS.find((r) => r.id === id)!;
}

export function partyStatementHref(kind: "customer" | "supplier", partyId: string): string {
  return `/reports/financial/${kind}-statements/${encodeURIComponent(partyId)}`;
}

export function treasuryReportHref(kind: "cash" | "bank", accountId?: string): string {
  const base = kind === "cash" ? "/reports/financial/cash-movement" : "/reports/financial/bank-movement";
  return accountId ? `${base}?account=${encodeURIComponent(accountId)}` : base;
}

/* ───────────────────────── Formatting ───────────────────────── */

export function money(value: number, currency: FinCurrency, locale: Locale): string {
  return formatMoney(value, currency, locale);
}

export function moneyCompact(value: number, currency: FinCurrency, locale: Locale): string {
  const abs = Math.abs(value);
  if (abs < 1_000) return formatMoney(value, currency, locale);
  const unit = abs >= 1_000_000 ? 1_000_000 : 1_000;
  const n = (value / unit).toFixed(abs >= 10 * unit ? 0 : 1);
  const suffix = locale === "ar" ? (unit === 1_000 ? " ألف" : " م") : unit === 1_000 ? "K" : "M";
  if (currency === "EGP") return locale === "ar" ? `${n}${suffix} ج.م` : `EGP ${n}${suffix}`;
  return `USD ${n}${suffix}`;
}

export function partyName(row: { nameEn?: string; nameAr?: string; partyNameEn?: string; partyNameAr?: string }, locale: Locale) {
  const en = row.nameEn ?? row.partyNameEn ?? "";
  const ar = row.nameAr ?? row.partyNameAr ?? "";
  return locale === "ar" ? ar || en : en || ar;
}

export const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

/* ───────────────────────── Controls ───────────────────────── */

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  tone = "default",
  className,
}: {
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (next: T) => void;
  label: string;
  tone?: "default" | "onNavy";
  className?: string;
}) {
  const navy = tone === "onNavy";
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "inline-flex h-8 shrink-0 items-center rounded-[8px] p-0.5",
        navy
          ? "border border-white/35 bg-[rgba(3,31,67,0.62)] backdrop-blur-[2px]"
          : "border border-[var(--am-border-default)] bg-[var(--am-surface-page)]",
        className,
      )}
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
              navy
                ? active
                  ? "bg-white text-[var(--am-navy-900)] shadow-[var(--am-shadow-sm)]"
                  : "text-white/85 hover:text-white"
                : active
                  ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                  : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
            )}
          >
            <span dir="auto">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function CurrencySwitch({
  value,
  onChange,
  tone = "onNavy",
}: {
  value: FinCurrency;
  onChange: (c: FinCurrency) => void;
  tone?: "default" | "onNavy";
}) {
  const { locale } = useLocale();
  return (
    <Segmented
      value={value}
      onChange={onChange}
      tone={tone}
      label={tfr(locale, "fr.currency")}
      options={[
        { id: "USD", label: "USD" },
        { id: "EGP", label: "EGP" },
      ]}
    />
  );
}

const NAVY_FIELD =
  "am-focus-ring h-8 rounded-[8px] border border-white/35 bg-[rgba(3,31,67,0.62)] text-[12px] font-bold text-white backdrop-blur-[2px] am-transition-colors hover:bg-[rgba(3,31,67,0.82)] [color-scheme:dark]";

/** Fiscal-year quick filter (TA2-FY-AC-04) — snaps the period to an FY's dates. */
export function FiscalYearSelect({
  period,
  onPeriod,
}: {
  period: DateRangeValue;
  onPeriod: (next: DateRangeValue) => void;
}) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const years = useFiscalYears();
  if (!mounted || years.length === 0) return null;
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const current = years.find((y) => y.startDate === from && y.endDate === to)?.id ?? "";
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{tfr(locale, "fr.fiscalYear")}</span>
      <select
        value={current}
        onChange={(e) => {
          const fy = years.find((y) => y.id === e.target.value);
          if (!fy) return;
          onPeriod({
            preset: "custom",
            start: new Date(`${fy.startDate}T00:00:00`),
            end: new Date(`${fy.endDate}T23:59:59.999`),
          });
        }}
        className={cn(NAVY_FIELD, "max-w-[11rem] appearance-none ps-2.5 pe-7")}
        title={tfr(locale, "fr.fiscalYear")}
      >
        <option value="" className="text-[var(--am-text-primary)]">
          {tfr(locale, "fr.fiscalYear.none")}
        </option>
        {[...years]
          .sort((a, b) => b.startDate.localeCompare(a.startDate))
          .map((y) => (
            <option key={y.id} value={y.id} className="text-[var(--am-text-primary)]">
              {y.code} · {locale === "ar" ? y.nameAr || y.nameEn : y.nameEn || y.nameAr}
            </option>
          ))}
      </select>
      <ChevronDown className="pointer-events-none absolute end-2 top-1/2 size-3.5 -translate-y-1/2 text-white/80" aria-hidden />
    </label>
  );
}

/** As-of date for aging reports — on the navy banner. */
export function AsOfInput({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const { locale } = useLocale();
  return (
    <label className={cn(NAVY_FIELD, "inline-flex items-center gap-1.5 ps-2.5 pe-1.5")}>
      <span className="text-[11px] font-semibold text-white/80">{tfr(locale, "fr.asOf")}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="h-full bg-transparent text-[12px] font-bold text-white outline-none"
        dir="ltr"
      />
    </label>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const { locale } = useLocale();
  const label = placeholder ?? tfr(locale, "fr.search");
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search
        className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
        aria-hidden
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        className="am-focus-ring h-8 w-full rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[13rem]"
      />
    </div>
  );
}

export function SelectField({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  options: readonly { id: string; label: string }[];
  label: string;
  className?: string;
}) {
  return (
    <label className={cn("relative inline-flex min-w-0", className)}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="am-focus-ring h-8 w-full min-w-0 appearance-none truncate rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-2.5 pe-7 text-[12px] font-semibold text-[var(--am-text-primary)]"
        title={label}
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute end-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
        aria-hidden
      />
    </label>
  );
}

/* ───────────────────────── Badges ───────────────────────── */

const CLASS_TONE: Record<CashFlowClass, string> = {
  customer_collection: "text-[var(--am-success-600)] bg-[color-mix(in_srgb,var(--am-success-600)_13%,var(--am-surface-raised))]",
  other_receipt: "text-[var(--am-success-600)] bg-[color-mix(in_srgb,var(--am-success-600)_9%,var(--am-surface-raised))]",
  supplier_payment: "text-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_11%,var(--am-surface-raised))]",
  other_payment: "text-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_8%,var(--am-surface-raised))]",
  operating_expense: "text-[var(--am-warning-600)] bg-[color-mix(in_srgb,var(--am-warning-600)_12%,var(--am-surface-raised))]",
  loan_proceeds: "text-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))]",
  loan_repayment: "text-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))]",
  partner_contribution: "text-[var(--am-purple-600)] bg-[color-mix(in_srgb,var(--am-purple-600)_12%,var(--am-surface-raised))]",
  partner_withdrawal: "text-[var(--am-purple-600)] bg-[color-mix(in_srgb,var(--am-purple-600)_12%,var(--am-surface-raised))]",
  opening_adjustment: "text-[var(--am-text-secondary)] bg-[var(--am-surface-page)]",
  transfer_in: "text-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_11%,var(--am-surface-raised))]",
  transfer_out: "text-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_11%,var(--am-surface-raised))]",
};

export function FlowClassBadge({ flowClass }: { flowClass: CashFlowClass }) {
  const { locale } = useLocale();
  const Icon = flowClass.startsWith("transfer") ? ArrowLeftRight : flowClass.endsWith("payment") || flowClass === "partner_withdrawal" || flowClass === "operating_expense" || flowClass === "loan_repayment" ? ArrowUpRight : ArrowDownLeft;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold",
        CLASS_TONE[flowClass],
      )}
    >
      <Icon className="size-3 shrink-0 rtl:-scale-x-100" aria-hidden />
      <span className="truncate">{tfr(locale, `fr.class.${flowClass}` as FinancialReportsKey)}</span>
    </span>
  );
}

const BUCKET_TONES = ["var(--am-chart-positive)", "var(--am-chart-primary)", "var(--am-chart-warning)", "color-mix(in srgb, var(--am-chart-warning) 45%, var(--am-chart-negative))", "var(--am-chart-negative)"] as const;

/** Aging bucket colors — green (current) → red (90+). */
export function bucketColor(index: number): string {
  return BUCKET_TONES[Math.min(index, BUCKET_TONES.length - 1)]!;
}

/* ───────────────────────── Empty / restricted ───────────────────────── */

export function FinEmpty({ icon: Icon = LayoutGrid, message, className }: { icon?: IconType; message: string; className?: string }) {
  return (
    <div className={cn("flex flex-1 flex-col items-center justify-center gap-2.5 px-4 py-10 text-center", className)}>
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="max-w-[22rem] text-[12.5px] font-medium text-[var(--am-text-secondary)]">{message}</p>
    </div>
  );
}

export function FinRestricted() {
  const { locale } = useLocale();
  return (
    <section className="flex flex-col items-center justify-center gap-2.5 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-4 py-14 text-center shadow-[var(--am-shadow-card)]">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]">
        <ShieldOff className="size-6" aria-hidden />
      </span>
      <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">{tfr(locale, "fr.maskedCash")}</p>
    </section>
  );
}

/* ───────────────────────── KPI strip ───────────────────────── */

export interface FinKpi {
  id: string;
  icon: IconType;
  tone: KpiTone;
  label: string;
  value: string;
  footer?: ReactNode;
  /** Trailing footer element (e.g. period-over-period chip). */
  footerEnd?: ReactNode;
  valueTone?: KpiTone | "neutral";
  href?: string;
}

export function FinKpiRow({ tiles }: { tiles: readonly FinKpi[] }) {
  return (
    <div className="am-kpi-grid" data-count={tiles.length} data-compact="true" role="list" aria-label="KPIs">
      {tiles.map(({ id, ...tile }) => (
        <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
          <KpiTile {...tile} valueTone={tile.valueTone ?? (tile.tone === "purple" ? "neutral" : tile.tone)} />
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────── Report navigation ───────────────────────── */

export function FinReportNav({ active }: { active: FinReportId }) {
  const { locale } = useLocale();
  return (
    <nav
      aria-label={tfr(locale, "fr.hub.reports")}
      className="am-fin-nav relative z-[1] -mx-0.5 flex min-w-0 gap-1.5 overflow-x-auto px-0.5 pb-0.5"
    >
      <Link
        href="/reports/financial"
        className="am-focus-ring inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12px] font-bold text-[var(--am-text-secondary)] am-transition-colors hover:border-[var(--am-blue-700)] hover:text-[var(--am-blue-700)]"
      >
        <LayoutGrid className="size-3.5" aria-hidden />
        {tfr(locale, "fr.title")}
      </Link>
      {FIN_REPORTS.map((r) => {
        const Icon = r.icon;
        const on = r.id === active;
        return (
          <Link
            key={r.id}
            href={r.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "am-focus-ring inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold am-transition-colors",
              on
                ? "bg-[var(--am-navy-900)] text-white shadow-[var(--am-shadow-sm)]"
                : "border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:border-[var(--am-blue-700)] hover:text-[var(--am-blue-700)]",
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {tfr(locale, r.short)}
          </Link>
        );
      })}
    </nav>
  );
}

/* ───────────────────────── Page shell ───────────────────────── */

export function FinPageShell({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <FinDialogProvider>
        <PageFrame className="am-page--flow gap-3">
          <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
            <div className="am-dash-waves" aria-hidden />
            {children}
          </div>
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

export function PeriodLabel({ period }: { period: DateRangeValue }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  return (
    <span dir="auto" suppressHydrationWarning>
      {mounted ? formatDateRangeLabel(period, locale) : " "}
    </span>
  );
}

/** Inner report frame: navy banner (back link), overlapping KPIs, report nav. */
export function FinReportFrame({
  report,
  title,
  subtitle,
  backHref = "/reports/financial",
  backLabel,
  actions,
  kpis,
  children,
}: {
  report: FinReportId;
  title?: ReactNode;
  subtitle?: ReactNode;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  kpis?: readonly FinKpi[];
  children: ReactNode;
}) {
  const { locale } = useLocale();
  const meta = finReport(report);
  return (
    <FinPageShell>
      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link
              href={backHref}
              className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
            >
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {backLabel ?? tfr(locale, "fr.back")}
            </Link>
          }
          title={title ?? tfr(locale, meta.label)}
          subtitle={subtitle}
          leading={<BannerMark icon={meta.icon} />}
          actions={actions}
        />
        {kpis ? (
          <div className="am-dash-kpi-overlap relative z-10">
            <FinKpiRow tiles={kpis} />
          </div>
        ) : null}
      </div>
      <FinReportNav active={report} />
      {children}
    </FinPageShell>
  );
}

/* ───────────────────────── Responsive data table ───────────────────────── */

export interface FinColumn<T> {
  id: string;
  header: ReactNode;
  align?: "start" | "end" | "center";
  render: (row: T) => ReactNode;
  className?: string;
  /** Mobile card slot; omitted columns become label/value detail rows. */
  mobile?: "title" | "subtitle" | "value" | "hidden";
}

const TH = "px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
const TD = "px-3 py-2.5 align-middle";

export function FinTable<T>({
  rows,
  columns,
  rowKey,
  rowHref,
  rowLabel,
  footer,
  minWidth = 760,
  pageSize = 25,
  empty,
  className,
}: {
  rows: readonly T[];
  columns: readonly FinColumn<T>[];
  rowKey: (row: T) => string;
  rowHref?: (row: T) => string | null;
  rowLabel?: (row: T) => string;
  /** Rendered inside <tfoot> on desktop and as a summary card on mobile. */
  footer?: { cells: Record<string, ReactNode>; label: ReactNode };
  minWidth?: number;
  pageSize?: number;
  empty?: ReactNode;
  className?: string;
}) {
  const { locale } = useLocale();
  const [limit, setLimit] = useState(pageSize);
  if (rows.length === 0) return <>{empty}</>;
  const shown = rows.slice(0, limit);
  const alignCls = (a?: "start" | "end" | "center") => (a === "end" ? "text-end" : a === "center" ? "text-center" : "text-start");
  const firstLinkCol = columns[0]?.id;

  const titleCol = columns.find((c) => c.mobile === "title") ?? columns[0];
  const subtitleCol = columns.find((c) => c.mobile === "subtitle");
  const valueCol = columns.find((c) => c.mobile === "value");
  const detailCols = columns.filter(
    (c) => c !== titleCol && c !== subtitleCol && c !== valueCol && c.mobile !== "hidden",
  );

  return (
    <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", className)}>
      <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
        <table className="am-table w-full text-[12.5px]" style={{ minWidth }}>
          <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
            <tr>
              {columns.map((c) => (
                <th key={c.id} scope="col" className={cn(TH, alignCls(c.align))}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => {
              const href = rowHref?.(row) ?? null;
              const cells = columns.map((c) => (
                <td
                  key={c.id}
                  className={cn(TD, alignCls(c.align), c.align === "end" && "tabular-nums whitespace-nowrap", c.className, href && c.id === firstLinkCol && "relative")}
                >
                  {href && c.id === firstLinkCol ? (
                    <StretchedRecordLink href={href} label={rowLabel?.(row) ?? rowKey(row)}>
                      {c.render(row)}
                    </StretchedRecordLink>
                  ) : (
                    c.render(row)
                  )}
                </td>
              ));
              return href ? (
                <RecordTableRow key={rowKey(row)}>{cells}</RecordTableRow>
              ) : (
                <tr key={rowKey(row)} className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[var(--am-surface-page)]">
                  {cells}
                </tr>
              );
            })}
          </tbody>
          {footer ? (
            <tfoot>
              <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]">
                {columns.map((c, i) => (
                  <td key={c.id} className={cn(TD, alignCls(c.align), c.align === "end" && "tabular-nums whitespace-nowrap")}>
                    {i === 0 ? footer.label : (footer.cells[c.id] ?? null)}
                  </td>
                ))}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>

      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {shown.map((row) => {
          const href = rowHref?.(row) ?? null;
          const body = (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-bold text-[var(--am-text-primary)]">{titleCol?.render(row)}</div>
                  {subtitleCol ? (
                    <div className="mt-0.5 truncate text-[11.5px] text-[var(--am-text-muted)]">{subtitleCol.render(row)}</div>
                  ) : null}
                </div>
                {valueCol ? (
                  <div className="shrink-0 text-end text-[13.5px] font-extrabold tabular-nums">{valueCol.render(row)}</div>
                ) : null}
              </div>
              {detailCols.length > 0 ? (
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                  {detailCols.map((c) => (
                    <div key={c.id} className="min-w-0">
                      <dt className="truncate text-[var(--am-text-muted)]">{c.header}</dt>
                      <dd className="truncate font-semibold text-[var(--am-text-primary)]">{c.render(row)}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </>
          );
          return (
            <li key={rowKey(row)}>
              {href ? (
                <RecordCardLink href={href} label={rowLabel?.(row) ?? rowKey(row)} className="px-3.5 py-3">
                  {body}
                </RecordCardLink>
              ) : (
                <div className="px-3.5 py-3">{body}</div>
              )}
            </li>
          );
        })}
        {footer ? (
          <li className="bg-[var(--am-surface-page)] px-3.5 py-3">
            <p className="text-[12px] font-bold text-[var(--am-text-primary)]">{footer.label}</p>
            <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              {columns
                .filter((c) => footer.cells[c.id] != null)
                .map((c) => (
                  <div key={c.id} className="min-w-0">
                    <dt className="truncate text-[var(--am-text-muted)]">{c.header}</dt>
                    <dd className="truncate font-bold tabular-nums text-[var(--am-text-primary)]">{footer.cells[c.id]}</dd>
                  </div>
                ))}
            </dl>
          </li>
        ) : null}
      </ul>

      {rows.length > limit ? (
        <div className="flex items-center justify-center border-t border-[var(--am-border-default)] px-3 py-2.5">
          <button
            type="button"
            className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
            onClick={() => setLimit((l) => l + pageSize)}
          >
            {tfr(locale, "fr.showMore")}
            <span className="text-[var(--am-text-muted)]" dir="ltr">
              ({shown.length}/{rows.length})
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Signed amount cell — green inflow, red outflow. */
export function SignedMoney({ value, currency, className }: { value: number; currency: FinCurrency; className?: string }) {
  const { locale } = useLocale();
  return (
    <span
      dir="ltr"
      className={cn(
        "am-text-financial font-semibold tabular-nums",
        value > 0 ? "text-[var(--am-success-600)]" : value < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-secondary)]",
        className,
      )}
    >
      {value > 0 ? "+" : value < 0 ? "−" : ""}
      {money(Math.abs(value), currency, locale)}
    </span>
  );
}

export function Money({ value, currency, className }: { value: number; currency: FinCurrency; className?: string }) {
  const { locale } = useLocale();
  return (
    <span dir="ltr" className={cn("am-text-financial tabular-nums", className)}>
      {money(value, currency, locale)}
    </span>
  );
}
