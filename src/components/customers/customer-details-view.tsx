"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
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
  Activity,
  AlarmClock,
  ArrowLeft,
  BadgeDollarSign,
  BarChart3,
  CalendarClock,
  CircleAlert,
  FilePlus2,
  Globe2,
  History,
  Hourglass,
  Mail,
  MapPin,
  MessageCircle,
  NotebookPen,
  Package,
  Pencil,
  Phone,
  Power,
  ReceiptText,
  Scale,
  ScrollText,
  Trash2,
  TrendingUp,
  Undo2,
  UserRound,
  Wallet,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  BANNER_BUTTON_CLASS,
  BANNER_GHOST_BUTTON_CLASS,
  ModuleBanner,
} from "@/components/dashboard/module-banner";
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { CustomerDialogs, type CustomerDialogKind } from "@/components/customers/customer-dialogs";
import {
  AgingBadge,
  AgingBars,
  splitParts,
  usdCompact,
} from "@/components/customers/customers-overview";
import { PageFrame } from "@/components/layout/page-frame";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tcu, type CustomersKey } from "@/i18n/customers";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import {
  buildCustomerProfile,
  buildCustomerStatement,
  type CurrencyStatement,
  type CustomerProfile,
  type Split,
} from "@/lib/customers-hub";
import { getCustomerById, setCustomerStatus, useCustomers, useCustomersHydrated } from "@/lib/customers-store";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate, formatMoneyExact, formatShare, localeTag } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { useQuotations } from "@/lib/quotations-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  customerDetailsHref,
  itemDetailsHref,
  quotationsHref,
  receiptPaymentDetailsHref,
  receiptsPaymentsHref,
  salesInvoicesHref,
  salesReturnsHref,
  chequeDetailsHref,
  settlementDiscountDetailsHref,
} from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { CustomerRecord } from "@/types/customer";
import type { Locale } from "@/types/i18n";
import { dateTimeFormat } from "@/lib/intl-cache";

const TABS = [
  { id: "overview", icon: UserRound },
  { id: "statement", icon: ScrollText },
  { id: "invoices", icon: ReceiptText },
  { id: "quotations", icon: FilePlus2 },
  { id: "returns", icon: Undo2 },
  { id: "receipts", icon: Wallet },
  { id: "items", icon: Package },
  { id: "profitability", icon: BarChart3 },
  { id: "activity", icon: Activity },
] as const;

type CustomerTab = (typeof TABS)[number]["id"];

function isTab(value: string | null): value is CustomerTab {
  return TABS.some((t) => t.id === value);
}

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

const TH = "px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
const NUM = "px-3 py-2.5 text-end tabular-nums whitespace-nowrap";
const TD = "px-3 py-2.5";
const DATE_INPUT =
  "am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px]";

function nameOf(c: { nameEn: string; nameAr: string }, locale: Locale) {
  return locale === "ar" ? c.nameAr || c.nameEn : c.nameEn || c.nameAr;
}

function hasAmount(s: Split) {
  return s.USD > 0.009 || s.EGP > 0.009;
}

/* ─────────────────────────── Small building blocks ─────────────────────────── */

function EmptyState({ icon: Icon, label, action }: { icon: typeof History; label: string; action?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-4 py-12 text-center">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">{label}</p>
      {action}
    </div>
  );
}

function ProfileRow({ icon: Icon, label, value, ltr }: { icon: typeof Phone; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <p className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value || "—"}
        </p>
      </div>
    </div>
  );
}

function TableCard({
  title,
  icon: Icon,
  action,
  children,
}: {
  title: string;
  icon: typeof History;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DashboardCard
      title={title}
      icon={<Icon className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={action}
    >
      {children}
    </DashboardCard>
  );
}

function ScrollTable({ minWidth, children }: { minWidth: string; children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-x-auto">
      <table className="am-table w-full text-[12.5px]" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
      <tr>{children}</tr>
    </thead>
  );
}

function DocLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="am-focus-ring font-mono font-bold text-[var(--am-blue-700)] hover:underline" dir="ltr">
      {children}
    </Link>
  );
}

function SecondaryAction({ href, icon: Icon, label }: { href: string; icon: typeof History; label: string }) {
  return (
    <Link href={href} className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
      <Icon className="size-3.5" aria-hidden />
      {label}
    </Link>
  );
}

function RangeInputs({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
}) {
  const { locale } = useLocale();
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
        {tcu(locale, "cu.d.from")}
        <input type="date" className={DATE_INPUT} value={from} max={to} onChange={(e) => e.target.value && onFrom(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
        {tcu(locale, "cu.d.to")}
        <input type="date" className={DATE_INPUT} value={to} min={from} onChange={(e) => e.target.value && onTo(e.target.value)} />
      </label>
    </div>
  );
}

/* ─────────────────────────── Overview tab ─────────────────────────── */

function PositionCard({ profile }: { profile: CustomerProfile }) {
  const { locale } = useLocale();
  const rows: [CustomersKey, Split, string, string][] = [
    ["cu.d.pos.invoiced", profile.invoiced, "var(--am-blue-700)", "+"],
    ["cu.d.pos.returned", profile.returned, "var(--am-warning-600)", "−"],
    ["cu.d.pos.received", profile.received, "var(--am-success-600)", "−"],
  ];
  const base = Math.max(profile.invoiced.USD, profile.received.USD, 1);
  const out = splitParts(profile.outstanding, locale);
  const surplus = hasAmount(profile.creditSurplus);
  return (
    <DashboardCard
      title={tcu(locale, "cu.d.position")}
      icon={<Scale className="size-3.5" aria-hidden />}
      headerTone="tab"
      bodyClassName="flex flex-col gap-2.5 p-3.5"
    >
      {rows.map(([key, split, color, sign]) => {
        const parts = splitParts(split, locale);
        return (
          <div key={key}>
            <div className="flex items-baseline justify-between gap-2 text-[12px]">
              <span className="font-medium text-[var(--am-text-secondary)]">{tcu(locale, key)}</span>
              <span className="text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {sign === "−" && hasAmount(split) ? "− " : ""}
                {parts.primary}
                {parts.secondary ? <span className="ms-1 text-[10.5px] text-[var(--am-text-muted)]">+ {parts.secondary}</span> : null}
              </span>
            </div>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
              <span
                className="block h-full rounded-full"
                style={{ width: `${Math.min((split.USD / base) * 100, 100)}%`, background: color }}
              />
            </span>
          </div>
        );
      })}
      <div className="mt-auto flex items-center justify-between gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-3 py-2.5">
        <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">
          {tcu(locale, surplus && !hasAmount(profile.outstanding) ? "cu.d.pos.surplus" : "cu.d.pos.outstanding")}
        </span>
        <span
          className={cn(
            "text-end text-[16px] font-extrabold tabular-nums",
            hasAmount(profile.overdue)
              ? "text-[var(--am-danger-600)]"
              : surplus && !hasAmount(profile.outstanding)
                ? "text-[var(--am-success-600)]"
                : "text-[var(--am-blue-700)]",
          )}
          dir="ltr"
        >
          {surplus && !hasAmount(profile.outstanding) ? splitParts(profile.creditSurplus, locale).primary : out.primary}
          {out.secondary ? <span className="block text-[11px] font-bold">{out.secondary}</span> : null}
        </span>
      </div>
    </DashboardCard>
  );
}

function TrendCard({ profile }: { profile: CustomerProfile }) {
  const { locale } = useLocale();
  const data = profile.trend.map((p) => ({
    ...p,
    label: dateTimeFormat(localeTag(locale), { month: "short", timeZone: "UTC", numberingSystem: "latn" }).format(new Date(`${p.key}-01T12:00:00Z`)),
  }));
  const empty = data.every((p) => p.sales === 0 && p.collections === 0);
  return (
    <DashboardCard
      title={tcu(locale, "cu.d.trend")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tcu(locale, "cu.usdEq")}</span>}
    >
      {empty ? (
        <EmptyState icon={TrendingUp} label={tcu(locale, "cu.trend.empty")} />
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
                  minTickGap={12}
                  reversed={locale === "ar"}
                />
                <YAxis
                  tickFormatter={(v: number) => usdCompact(v, locale)}
                  tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  orientation={locale === "ar" ? "right" : "left"}
                />
                <Tooltip
                  formatter={(value, name) => [
                    formatMoneyExact(Number(value), "USD", locale),
                    tcu(locale, name === "sales" ? "cu.trend.sales" : "cu.trend.collections"),
                  ]}
                  contentStyle={TOOLTIP_STYLE}
                />
                <Bar dataKey="sales" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Line
                  type="monotone"
                  dataKey="collections"
                  stroke={AM_CHART_PALETTE.positive}
                  strokeWidth={2.25}
                  dot={{ r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.positive }}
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

type RecentRow = { id: string; kind: "invoice" | "return" | "receipt"; number: string; date: string; amount: number; currency: "USD" | "EGP"; href: string };

function RecentCard({ profile }: { profile: CustomerProfile }) {
  const { locale } = useLocale();
  const rows: RecentRow[] = [
    ...profile.invoices.map((i) => ({ id: i.id, kind: "invoice" as const, number: i.number, date: i.date, amount: i.total, currency: i.currency, href: salesInvoicesHref({ highlight: i.id }) })),
    ...profile.returns.map((r) => ({ id: r.id, kind: "return" as const, number: r.number, date: r.date, amount: r.credit, currency: r.currency, href: salesReturnsHref({ highlight: r.id }) })),
    ...profile.receipts.map((v) => ({ id: v.id, kind: "receipt" as const, number: v.number, date: v.date, amount: v.amount, currency: v.currency, href: receiptPaymentDetailsHref(v.id) })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
    .slice(0, 6);
  const tone = {
    invoice: { icon: ReceiptText, color: "var(--am-blue-700)", sign: "+" },
    return: { icon: Undo2, color: "var(--am-warning-600)", sign: "−" },
    receipt: { icon: Wallet, color: "var(--am-success-600)", sign: "−" },
  } as const;
  return (
    <DashboardCard title={tcu(locale, "cu.d.recent")} icon={<History className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col p-0">
      {rows.length === 0 ? (
        <EmptyState icon={History} label={tcu(locale, "cu.d.noTransactions")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((r) => {
            const t = tone[r.kind];
            const Icon = t.icon;
            return (
              <li key={`${r.kind}-${r.id}`}>
                <Link href={r.href} className="am-focus-ring flex items-center justify-between gap-3 px-3.5 py-2.5 am-transition-colors hover:bg-[var(--am-surface-page)]">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]"
                      style={{ color: t.color, background: `color-mix(in srgb, ${t.color} 13%, var(--am-surface-raised))` }}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                        {tcu(locale, `cu.d.kind.${r.kind}` as CustomersKey)}
                      </span>
                      <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                        {r.number} · {formatIsoDate(r.date, locale)}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums" style={{ color: t.color }} dir="ltr">
                    {t.sign}
                    {formatMoneyExact(r.amount, r.currency, locale)}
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

function TopItemsCard({ profile }: { profile: CustomerProfile }) {
  const { locale } = useLocale();
  const top = profile.items.slice(0, 5);
  const max = Math.max(...top.map((i) => i.netSales), 1);
  return (
    <DashboardCard title={tcu(locale, "cu.d.topItems")} icon={<Package className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col p-0">
      {top.length === 0 ? (
        <EmptyState icon={Package} label={tcu(locale, "cu.d.noItems")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {top.map((i) => (
            <li key={i.itemId} className="px-3.5 py-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                    {locale === "ar" ? i.descriptionAr || i.descriptionEn : i.descriptionEn || i.descriptionAr}
                  </span>
                  <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                    {i.itemCode} · {formatCount(i.quantity - i.returnedQty, locale)} {tcu(locale, "cu.d.col.qty")}
                  </span>
                </span>
                <span className="shrink-0 text-[12px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                  {formatMoneyExact(i.netSales, "USD", locale)}
                </span>
              </div>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                <span className="block h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${Math.max((i.netSales / max) * 100, 2)}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function OverviewTab({ customer, profile }: { customer: CustomerRecord; profile: CustomerProfile }) {
  const { locale } = useLocale();
  const hasAging = profile.aging.some((a) => a.invoiceCount > 0);
  return (
    <div className="flex flex-col gap-3">
      <div className="am-ptr-mid-grid">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard title={tcu(locale, "cu.d.profile")} icon={<UserRound className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3.5 pt-1.5">
            <div className="grid divide-y divide-[var(--am-border-default)]">
              <ProfileRow icon={Phone} label={tcu(locale, "cu.f.phone")} value={customer.phone} ltr />
              <ProfileRow icon={MessageCircle} label={tcu(locale, "cu.f.whatsapp")} value={customer.whatsapp} ltr />
              <ProfileRow icon={Mail} label={tcu(locale, "cu.f.email")} value={customer.email} ltr />
              <ProfileRow
                icon={MapPin}
                label={tcu(locale, locale === "ar" ? "cu.f.addressAr" : "cu.f.addressEn")}
                value={locale === "ar" ? customer.addressAr || customer.addressEn : customer.addressEn || customer.addressAr}
              />
              <ProfileRow icon={BadgeDollarSign} label={tcu(locale, "cu.f.taxId")} value={customer.taxId} ltr />
              <ProfileRow icon={Globe2} label={tcu(locale, "cu.f.country")} value={customer.countryCode} ltr />
              {customer.notes ? <ProfileRow icon={NotebookPen} label={tcu(locale, "cu.f.notes")} value={customer.notes} /> : null}
            </div>
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <PositionCard profile={profile} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <TrendCard profile={profile} />
        </div>
      </div>
      <div className="am-ptr-mid-grid">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <RecentCard profile={profile} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard
            title={tcu(locale, "cu.d.agingTitle")}
            icon={<Hourglass className="size-3.5" aria-hidden />}
            headerTone="tab"
            bodyClassName="flex flex-1 flex-col p-3.5"
            action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tcu(locale, "cu.aging.basis")}</span>}
          >
            {hasAging ? <AgingBars aging={profile.aging} /> : <EmptyState icon={Hourglass} label={tcu(locale, "cu.aging.empty")} />}
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <TopItemsCard profile={profile} />
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Statement tab ─────────────────────────── */

function StatementTab({
  customer,
  statements,
  from,
  to,
  onFrom,
  onTo,
}: {
  customer: CustomerRecord;
  statements: CurrencyStatement[];
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
}) {
  const { locale } = useLocale();
  const name = nameOf(customer, locale);

  function getModel(): DocumentExportModel | null {
    if (statements.length === 0) return null;
    return {
      documentId: `SOA-${customer.code}-${to}`,
      title: tcu(locale, "cu.d.stmt.title"),
      subtitle: `${name} · ${customer.code}`,
      kindLabel: tcu(locale, "cu.d.stmt.title"),
      locale,
      meta: [
        { label: tcu(locale, "cu.table.customer"), value: name },
        { label: tcu(locale, "cu.table.code"), value: customer.code },
        { label: tcu(locale, "cu.d.from"), value: formatIsoDate(from, locale) },
        { label: tcu(locale, "cu.d.to"), value: formatIsoDate(to, locale) },
        ...(customer.taxId ? [{ label: tcu(locale, "cu.f.taxId"), value: customer.taxId }] : []),
      ],
      columns: [
        { key: "date", label: tcu(locale, "cu.d.stmt.date") },
        { key: "doc", label: tcu(locale, "cu.d.stmt.document") },
        { key: "ref", label: tcu(locale, "cu.d.stmt.ref") },
        { key: "debit", label: tcu(locale, "cu.d.stmt.debit"), align: "end" },
        { key: "credit", label: tcu(locale, "cu.d.stmt.credit"), align: "end" },
        { key: "balance", label: tcu(locale, "cu.d.stmt.balance"), align: "end" },
      ],
      rows: statements.flatMap((s) => [
        { cells: { date: "", doc: `${tcu(locale, "cu.d.stmt.opening")} (${s.currency})`, ref: "", debit: "", credit: "", balance: formatMoneyExact(s.opening, s.currency, locale) } },
        ...s.entries.map((e) => ({
          cells: {
            date: formatIsoDate(e.date, locale),
            doc: `${tcu(locale, `cu.d.kind.${e.kind}` as CustomersKey)} ${e.number}`,
            ref: e.refNumber ?? "",
            debit: e.debit ? formatMoneyExact(e.debit, s.currency, locale) : "",
            credit: e.credit ? formatMoneyExact(e.credit, s.currency, locale) : "",
            balance: formatMoneyExact(e.balance, s.currency, locale),
          },
        })),
        { cells: { date: "", doc: `${tcu(locale, "cu.d.stmt.closing")} (${s.currency})`, ref: "", debit: formatMoneyExact(s.debit, s.currency, locale), credit: formatMoneyExact(s.credit, s.currency, locale), balance: formatMoneyExact(s.closing, s.currency, locale) } },
      ]),
      totals: statements.map((s) => ({ label: `${tcu(locale, "cu.d.stmt.closing")} ${s.currency}`, value: formatMoneyExact(s.closing, s.currency, locale) })),
      fileStem: `statement-${customer.code}-${to}`,
    };
  }

  return (
    <TableCard
      title={tcu(locale, "cu.d.stmt.title")}
      icon={ScrollText}
      action={
        <div className="flex flex-wrap items-end gap-2">
          <RangeInputs from={from} to={to} onFrom={onFrom} onTo={onTo} />
          <DocumentExportMenu getModel={getModel} disabled={statements.length === 0} compact align="end" />
        </div>
      }
    >
      {statements.length === 0 ? (
        <EmptyState icon={ScrollText} label={tcu(locale, "cu.d.stmt.empty")} />
      ) : (
        <div className="flex flex-col divide-y-4 divide-[var(--am-surface-page)]">
          {statements.map((s) => {
            const tone = s.closing > 0.009 ? "text-[var(--am-blue-700)]" : s.closing < -0.009 ? "text-[var(--am-success-600)]" : "text-[var(--am-text-primary)]";
            return (
              <section key={s.currency} aria-label={s.currency}>
                <div className="grid grid-cols-2 gap-2 border-b border-[var(--am-border-default)] p-3 sm:grid-cols-4">
                  {(
                    [
                      ["cu.d.stmt.opening", s.opening, ""],
                      ["cu.d.stmt.debit", s.debit, "text-[var(--am-text-primary)]"],
                      ["cu.d.stmt.credit", s.credit, "text-[var(--am-success-600)]"],
                      ["cu.d.stmt.closing", s.closing, tone],
                    ] as const
                  ).map(([k, v, cls]) => (
                    <div key={k} className="rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2">
                      <p className="text-[11px] font-semibold text-[var(--am-text-muted)]">
                        {tcu(locale, k)} · {s.currency}
                      </p>
                      <p className={cn("text-[15px] font-extrabold tabular-nums", cls || "text-[var(--am-text-primary)]")} dir="ltr">
                        {formatMoneyExact(v, s.currency, locale)}
                      </p>
                    </div>
                  ))}
                </div>
                <ScrollTable minWidth="720px">
                  <THead>
                    <th className={TH}>{tcu(locale, "cu.d.stmt.date")}</th>
                    <th className={TH}>{tcu(locale, "cu.d.stmt.document")}</th>
                    <th className={TH}>{tcu(locale, "cu.d.stmt.ref")}</th>
                    <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.stmt.debit")}</th>
                    <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.stmt.credit")}</th>
                    <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.stmt.balance")}</th>
                  </THead>
                  <tbody>
                    <tr className="bg-[color-mix(in_srgb,var(--am-blue-700)_3%,var(--am-surface-raised))] font-semibold">
                      <td className={TD} dir="ltr">
                        {formatIsoDate(from, locale)}
                      </td>
                      <td className={TD} colSpan={4}>
                        {tcu(locale, "cu.d.stmt.opening")}
                      </td>
                      <td className={NUM} dir="ltr">
                        {formatMoneyExact(s.opening, s.currency, locale)}
                      </td>
                    </tr>
                    {s.entries.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-6 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                          {tcu(locale, "cu.d.stmt.periodEmpty")}
                        </td>
                      </tr>
                    ) : (
                      s.entries.map((e) => {
                        const href =
                          e.kind === "invoice"
                            ? salesInvoicesHref({ highlight: e.id })
                            : e.kind === "return"
                              ? salesReturnsHref({ highlight: e.id })
                              : e.kind === "discount"
                                ? settlementDiscountDetailsHref(e.id)
                                : e.kind === "cheque" || e.kind === "chequeBounced"
                                  ? chequeDetailsHref(e.id)
                                  : receiptPaymentDetailsHref(e.id);
                        return (
                          <tr key={`${e.kind}-${e.id}`} className="border-t border-[var(--am-border-default)]">
                            <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                              {formatIsoDate(e.date, locale)}
                            </td>
                            <td className={TD}>
                              <span className="me-1.5 text-[var(--am-text-secondary)]">{tcu(locale, `cu.d.kind.${e.kind}` as CustomersKey)}</span>
                              <DocLink href={href}>{e.number}</DocLink>
                            </td>
                            <td className={cn(TD, "font-mono text-[var(--am-text-secondary)]")} dir="ltr">
                              {e.refNumber ?? (e.kind === "receipt" ? tcu(locale, "cu.d.unallocated") : "—")}
                            </td>
                            <td className={NUM} dir="ltr">
                              {e.debit ? formatMoneyExact(e.debit, s.currency, locale) : "—"}
                            </td>
                            <td className={cn(NUM, "text-[var(--am-success-600)]")} dir="ltr">
                              {e.credit ? formatMoneyExact(e.credit, s.currency, locale) : "—"}
                            </td>
                            <td className={cn(NUM, "font-bold")} dir="ltr">
                              {formatMoneyExact(e.balance, s.currency, locale)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]">
                      <td className={TD} dir="ltr">
                        {formatIsoDate(to, locale)}
                      </td>
                      <td className={TD} colSpan={2}>
                        {tcu(locale, "cu.d.stmt.closing")}
                      </td>
                      <td className={NUM} dir="ltr">
                        {formatMoneyExact(s.debit, s.currency, locale)}
                      </td>
                      <td className={NUM} dir="ltr">
                        {formatMoneyExact(s.credit, s.currency, locale)}
                      </td>
                      <td className={cn(NUM, tone)} dir="ltr">
                        {formatMoneyExact(s.closing, s.currency, locale)}
                      </td>
                    </tr>
                  </tfoot>
                </ScrollTable>
              </section>
            );
          })}
        </div>
      )}
    </TableCard>
  );
}

/* ─────────────────────────── Document tabs ─────────────────────────── */

const SETTLE_TONE: Record<string, StatusTone> = { paid: "approved", partial: "pending", open: "out" };
const QUOTE_TONE: Record<string, StatusTone> = { draft: "inventory", sent: "inTransit", accepted: "approved", rejected: "out", expired: "low" };

function InvoicesTab({ profile, customerId, active }: { profile: CustomerProfile; customerId: string; active: boolean }) {
  const { locale } = useLocale();
  return (
    <TableCard
      title={tcu(locale, "cu.d.tab.invoices")}
      icon={ReceiptText}
      action={active ? <SecondaryAction href={`/sales-invoices?create=1&customer=${encodeURIComponent(customerId)}`} icon={FilePlus2} label={tcu(locale, "cu.d.newInvoice")} /> : null}
    >
      {profile.invoices.length === 0 ? (
        <EmptyState icon={ReceiptText} label={tcu(locale, "cu.d.empty.invoices")} />
      ) : (
        <ScrollTable minWidth="900px">
          <THead>
            <th className={TH}>{tcu(locale, "cu.d.col.number")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.date")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.method")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.total")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.discount")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.returned")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.outstanding")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.settlement")}</th>
            <th className={TH}>{tcu(locale, "cu.table.aging")}</th>
            <th className={TH}>
              <span className="sr-only">{tcu(locale, "cu.table.actions")}</span>
            </th>
          </THead>
          <tbody>
            {profile.invoices.map((i) => (
              <tr key={i.id} className="border-t border-[var(--am-border-default)]">
                <td className={TD}>
                  <DocLink href={salesInvoicesHref({ highlight: i.id })}>{i.number}</DocLink>
                </td>
                <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                  {formatIsoDate(i.date, locale)}
                </td>
                <td className={TD}>{tcu(locale, `cu.mix.${i.paymentMethod}` as CustomersKey)}</td>
                <td className={cn(NUM, "font-semibold")} dir="ltr">
                  {formatMoneyExact(i.total, i.currency, locale)}
                </td>
                <td className={cn(NUM, "text-[var(--am-text-secondary)]")} dir="ltr">
                  {i.discount ? formatMoneyExact(i.discount, i.currency, locale) : "—"}
                </td>
                <td className={cn(NUM, "text-[var(--am-warning-600)]")} dir="ltr">
                  {i.returned ? formatMoneyExact(i.returned, i.currency, locale) : "—"}
                </td>
                <td className={cn(NUM, "font-bold", i.outstanding > 0 ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-muted)]")} dir="ltr">
                  {formatMoneyExact(i.outstanding, i.currency, locale)}
                </td>
                <td className={TD}>
                  <StatusBadge label={tcu(locale, `cu.d.settle.${i.settlement}` as CustomersKey)} tone={SETTLE_TONE[i.settlement]!} />
                </td>
                <td className={TD}>
                  <AgingBadge bucket={i.bucket} />
                </td>
                <td className={cn(TD, "text-end")}>
                  {i.outstanding > 0.009 ? (
                    <Link
                      href={receiptsPaymentsHref({ create: "receipt", salesInvoiceId: i.id })}
                      className="am-focus-ring inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-bold text-[var(--am-success-600)] hover:underline"
                    >
                      <Wallet className="size-3.5" aria-hidden />
                      {tcu(locale, "cu.d.receipt")}
                    </Link>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      )}
    </TableCard>
  );
}

function QuotationsTab({ profile, customerId, active }: { profile: CustomerProfile; customerId: string; active: boolean }) {
  const { locale } = useLocale();
  return (
    <TableCard
      title={tcu(locale, "cu.d.tab.quotations")}
      icon={FilePlus2}
      action={active ? <SecondaryAction href={`/quotations?create=1&customer=${encodeURIComponent(customerId)}`} icon={FilePlus2} label={tcu(locale, "cu.d.newQuotation")} /> : null}
    >
      {profile.quotations.length === 0 ? (
        <EmptyState icon={FilePlus2} label={tcu(locale, "cu.d.empty.quotations")} />
      ) : (
        <ScrollTable minWidth="680px">
          <THead>
            <th className={TH}>{tcu(locale, "cu.d.col.number")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.date")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.validUntil")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.status")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.total")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.invoice")}</th>
          </THead>
          <tbody>
            {profile.quotations.map((q) => (
              <tr key={q.id} className="border-t border-[var(--am-border-default)]">
                <td className={TD}>
                  <DocLink href={quotationsHref({ highlight: q.id })}>{q.number}</DocLink>
                </td>
                <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                  {formatIsoDate(q.date, locale)}
                </td>
                <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                  {formatIsoDate(q.validUntil, locale)}
                </td>
                <td className={TD}>
                  {q.convertedInvoiceId ? (
                    <StatusBadge label={tcu(locale, "cu.d.q.converted")} tone="approved" />
                  ) : (
                    <StatusBadge label={tcu(locale, `cu.d.q.${q.status}` as CustomersKey)} tone={QUOTE_TONE[q.status]!} />
                  )}
                </td>
                <td className={cn(NUM, "font-semibold")} dir="ltr">
                  {formatMoneyExact(q.total, q.currency, locale)}
                </td>
                <td className={TD}>
                  {q.convertedInvoiceId ? <DocLink href={salesInvoicesHref({ highlight: q.convertedInvoiceId })}>→</DocLink> : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      )}
    </TableCard>
  );
}

function ReturnsTab({ profile }: { profile: CustomerProfile }) {
  const { locale } = useLocale();
  return (
    <TableCard title={tcu(locale, "cu.d.tab.returns")} icon={Undo2}>
      {profile.returns.length === 0 ? (
        <EmptyState icon={Undo2} label={tcu(locale, "cu.d.empty.returns")} />
      ) : (
        <ScrollTable minWidth="680px">
          <THead>
            <th className={TH}>{tcu(locale, "cu.d.col.number")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.date")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.invoice")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.qty")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.credit")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.reason")}</th>
          </THead>
          <tbody>
            {profile.returns.map((r) => (
              <tr key={r.id} className="border-t border-[var(--am-border-default)]">
                <td className={TD}>
                  <DocLink href={salesReturnsHref({ highlight: r.id })}>{r.number}</DocLink>
                </td>
                <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                  {formatIsoDate(r.date, locale)}
                </td>
                <td className={TD}>
                  <DocLink href={salesInvoicesHref({ highlight: r.invoiceId })}>{r.invoiceNumber}</DocLink>
                </td>
                <td className={NUM} dir="ltr">
                  {formatCount(r.quantity, locale)}
                </td>
                <td className={cn(NUM, "font-bold text-[var(--am-warning-600)]")} dir="ltr">
                  {formatMoneyExact(r.credit, r.currency, locale)}
                </td>
                <td className={cn(TD, "max-w-[18rem] truncate text-[var(--am-text-secondary)]")}>{r.reason || "—"}</td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      )}
    </TableCard>
  );
}

function ReceiptsTab({ profile, customerId, active }: { profile: CustomerProfile; customerId: string; active: boolean }) {
  const { locale } = useLocale();
  const totals = profile.receipts.reduce((t, r) => ({ ...t, [r.currency]: t[r.currency] + r.amount }), { USD: 0, EGP: 0 });
  const parts = splitParts(totals, locale);
  return (
    <TableCard
      title={tcu(locale, "cu.d.tab.receipts")}
      icon={Wallet}
      action={active ? <SecondaryAction href={`/receipts-payments?create=receipt&party=${encodeURIComponent(customerId)}`} icon={Wallet} label={tcu(locale, "cu.d.receipt")} /> : null}
    >
      {profile.receipts.length === 0 ? (
        <EmptyState icon={Wallet} label={tcu(locale, "cu.d.empty.receipts")} />
      ) : (
        <ScrollTable minWidth="620px">
          <THead>
            <th className={TH}>{tcu(locale, "cu.d.col.number")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.date")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.invoice")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.funding")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.amount")}</th>
          </THead>
          <tbody>
            {profile.receipts.map((v) => (
              <tr key={v.id} className="border-t border-[var(--am-border-default)]">
                <td className={TD}>
                  <DocLink href={receiptPaymentDetailsHref(v.id)}>{v.number}</DocLink>
                </td>
                <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                  {formatIsoDate(v.date, locale)}
                </td>
                <td className={TD}>
                  {v.invoiceId && v.invoiceNumber ? (
                    <DocLink href={salesInvoicesHref({ highlight: v.invoiceId })}>{v.invoiceNumber}</DocLink>
                  ) : (
                    <span className="text-[var(--am-text-secondary)]">{tcu(locale, "cu.d.unallocated")}</span>
                  )}
                </td>
                <td className={TD}>{tcu(locale, v.funding === "bank" ? "cu.d.bank" : "cu.d.cashbox")}</td>
                <td className={cn(NUM, "font-bold text-[var(--am-success-600)]")} dir="ltr">
                  {formatMoneyExact(v.amount, v.currency, locale)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold">
              <td className={TD} colSpan={4}>
                {tcu(locale, "cu.table.total")}
              </td>
              <td className={NUM} dir="ltr">
                {parts.primary}
                {parts.secondary ? <span className="block text-[11px] text-[var(--am-text-muted)]">{parts.secondary}</span> : null}
              </td>
            </tr>
          </tfoot>
        </ScrollTable>
      )}
    </TableCard>
  );
}

function ItemsTab({ profile }: { profile: CustomerProfile }) {
  const { locale } = useLocale();
  return (
    <TableCard title={tcu(locale, "cu.d.tab.items")} icon={Package} action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tcu(locale, "cu.usdEq")}</span>}>
      {profile.items.length === 0 ? (
        <EmptyState icon={Package} label={tcu(locale, "cu.d.noItems")} />
      ) : (
        <ScrollTable minWidth="680px">
          <THead>
            <th className={TH}>{tcu(locale, "cu.d.col.item")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.qty")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.returnedQty")}</th>
            <th className={cn(TH, "text-end")}>{tcu(locale, "cu.d.col.netSales")}</th>
            <th className={TH}>{tcu(locale, "cu.d.col.lastDate")}</th>
          </THead>
          <tbody>
            {profile.items.map((i) => (
              <tr key={i.itemId} className="border-t border-[var(--am-border-default)]">
                <td className={TD}>
                  <Link href={itemDetailsHref(i.itemCode)} className="am-focus-ring group block min-w-0">
                    <span className="block truncate font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)] group-hover:underline">
                      {locale === "ar" ? i.descriptionAr || i.descriptionEn : i.descriptionEn || i.descriptionAr}
                    </span>
                    <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                      {i.itemCode}
                    </span>
                  </Link>
                </td>
                <td className={cn(NUM, "font-semibold")} dir="ltr">
                  {formatCount(i.quantity, locale)}
                </td>
                <td className={cn(NUM, i.returnedQty ? "text-[var(--am-warning-600)]" : "text-[var(--am-text-muted)]")} dir="ltr">
                  {i.returnedQty ? formatCount(i.returnedQty, locale) : "—"}
                </td>
                <td className={cn(NUM, "font-bold text-[var(--am-blue-700)]")} dir="ltr">
                  {formatMoneyExact(i.netSales, "USD", locale)}
                </td>
                <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                  {formatIsoDate(i.lastDate, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      )}
    </TableCard>
  );
}

/* ─────────────────────────── Profitability tab (TA2-PFI-02) ─────────────────────────── */

function ProfitabilityTab({
  profile,
  canSee,
  from,
  to,
  onFrom,
  onTo,
}: {
  profile: CustomerProfile;
  canSee: boolean;
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
}) {
  const { locale } = useLocale();
  const p = profile.profitability;
  const usd = (v: number) => formatMoneyExact(v, "USD", locale);
  const steps: { key: CustomersKey; value: number; sign: "" | "−" | "="; strong?: boolean; color?: string }[] = [
    { key: "cu.d.pf.grossSales", value: p.grossSales, sign: "" },
    { key: "cu.d.pf.discounts", value: p.discounts, sign: "−", color: "var(--am-warning-600)" },
    { key: "cu.d.pf.returns", value: p.returns, sign: "−", color: "var(--am-warning-600)" },
    { key: "cu.d.pf.netSales", value: p.netSales, sign: "=", strong: true },
    { key: "cu.d.pf.cogs", value: p.estimatedCogs, sign: "−", color: "var(--am-danger-600)" },
    { key: "cu.d.pf.grossProfit", value: p.grossProfit, sign: "=", strong: true, color: p.grossProfit >= 0 ? "var(--am-success-600)" : "var(--am-danger-600)" },
  ];
  const out = splitParts(profile.outstanding, locale);

  return (
    <DashboardCard
      title={tcu(locale, "cu.d.pf.title")}
      icon={<BarChart3 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="flex flex-col gap-3 p-3.5"
      action={<RangeInputs from={from} to={to} onFrom={onFrom} onTo={onTo} />}
    >
      {!canSee ? (
        <EmptyState icon={BarChart3} label={tcu(locale, "cu.masked")} />
      ) : (
        <>
          {p.costIncomplete || p.fxMissing > 0 ? (
            <p
              role="status"
              className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]"
            >
              <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
              {p.costIncomplete ? tcu(locale, "cu.d.pf.incomplete") : tcu(locale, "cu.fxMissing")}
            </p>
          ) : null}
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <ol className="flex flex-col overflow-hidden rounded-[12px] border border-[var(--am-border-default)]">
              {steps.map((s) => (
                <li
                  key={s.key}
                  className={cn(
                    "flex items-center justify-between gap-3 border-b border-[var(--am-border-default)] px-3.5 py-2.5 last:border-b-0",
                    s.strong && "bg-[var(--am-surface-page)]",
                  )}
                >
                  <span className={cn("flex items-center gap-2 text-[12.5px]", s.strong ? "font-bold text-[var(--am-text-primary)]" : "font-medium text-[var(--am-text-secondary)]")}>
                    <span className="inline-flex w-4 justify-center font-extrabold text-[var(--am-text-muted)]">{s.sign}</span>
                    {tcu(locale, s.key)}
                  </span>
                  <span
                    className={cn("tabular-nums", s.strong ? "text-[15px] font-extrabold" : "text-[13px] font-bold")}
                    style={{ color: s.color ?? "var(--am-text-primary)" }}
                    dir="ltr"
                  >
                    {usd(s.value)}
                  </span>
                </li>
              ))}
            </ol>
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ["cu.d.pf.margin", p.grossMarginPct],
                    ["cu.d.pf.markup", p.markupPct],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3.5 py-3">
                    <p className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">{tcu(locale, k)}</p>
                    <p className="mt-0.5 text-[20px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                      {v == null || p.costIncomplete ? "—" : formatShare(v, locale)}
                    </p>
                  </div>
                ))}
              </div>
              <div className="rounded-[12px] border border-dashed border-[var(--am-border-default)] px-3.5 py-3">
                <p className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">{tcu(locale, "cu.d.pf.netProfit")}</p>
                <p className="mt-0.5 text-[12.5px] font-semibold text-[var(--am-text-secondary)]">{tcu(locale, "cu.d.pf.netNa")}</p>
              </div>
              <div className="rounded-[12px] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] px-3.5 py-3">
                <p className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">{tcu(locale, "cu.d.pf.arSeparate")}</p>
                <p className="mt-0.5 text-[16px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                  {out.primary}
                  {out.secondary ? <span className="ms-1.5 text-[12px] text-[var(--am-text-secondary)]">+ {out.secondary}</span> : null}
                </p>
              </div>
              <p className="text-[11px] text-[var(--am-text-muted)]">
                {tcu(locale, "cu.d.pf.basis")} · {tcu(locale, "cu.usdEq")}
              </p>
            </div>
          </div>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Activity tab ─────────────────────────── */

function ActivityTab({ customerId }: { customerId: string }) {
  const { locale } = useLocale();
  const activity = useClientActivity();
  const rows = activity.filter((e) => e.entityType === "customer" && e.entityId === customerId);
  return (
    <TableCard title={tcu(locale, "cu.d.tab.activity")} icon={Activity}>
      {rows.length === 0 ? (
        <EmptyState icon={Activity} label={tcu(locale, "cu.d.empty.activity")} />
      ) : (
        <ol className="relative flex flex-col gap-0 px-3.5 py-2">
          {rows.map((ev) => (
            <li key={ev.id} className="relative flex gap-3 py-2.5 ps-1">
              <span className="relative z-[1] mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                <CalendarClock className="size-3.5" aria-hidden />
              </span>
              <div className="min-w-0 border-b border-[var(--am-border-default)] pb-2.5">
                <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? ev.summaryAr : ev.summaryEn}</p>
                <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
                  <span dir="ltr">{formatDateTime(ev.createdAt, locale)}</span>
                  {" · "}
                  {locale === "ar" ? ev.actorNameAr : ev.actorNameEn}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </TableCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

function CustomerDetailsInner({ customerId }: { customerId: string }) {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const mounted = useClientMounted();
  const hydrated = useCustomersHydrated();
  const customers = useCustomers();
  const invoices = useSalesInvoices();
  const returns = useSalesReturns();
  const receipts = useReceiptsPayments();
  const quotations = useQuotations();
  const items = useItems();
  const rates = useExchangeRates();
  const ready = mounted && hydrated;
  const canSeeProfit = mounted ? canViewCostClass("profitability") : false;

  const [tab, setTab] = useState<CustomerTab>(() => {
    const raw = searchParams.get("tab");
    return isTab(raw) ? raw : "overview";
  });
  const [dialog, setDialog] = useState<CustomerDialogKind | null>(null);
  const today = todayIsoDate();
  const [from, setFrom] = useState(`${today.slice(0, 4)}-01-01`);
  const [to, setTo] = useState(today);

  const customer = ready ? getCustomerById(customerId) : undefined;

  const profile = useMemo(
    () => (ready && customer ? buildCustomerProfile(customer.id, { profitPeriod: { from, to } }) : null),
    // Store snapshots: recompute on any document change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, customer, from, to, customers, invoices, returns, receipts, quotations, items, rates],
  );
  const statements = useMemo(
    () => (ready && customer ? buildCustomerStatement(customer.id, { from, to }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, customer, from, to, invoices, returns, receipts],
  );

  function selectTab(next: CustomerTab) {
    setTab(next);
    router.replace(customerDetailsHref(customerId, { tab: next }), { scroll: false });
  }

  if (!ready) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
        <div className="am-kpi-grid" data-count="6" data-compact="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-[88px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
          ))}
        </div>
      </PageFrame>
    );
  }

  if (!customer || !profile) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={UserRound} label={tcu(locale, "cu.d.notFound")} />
        <Link href="/customers" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tcu(locale, "cu.d.back")}
        </Link>
      </PageFrame>
    );
  }

  const name = nameOf(customer, locale);
  const active = customer.status === "active";
  const out = splitParts(profile.outstanding, locale);
  const overdue = splitParts(profile.overdue, locale);
  const surplusOnly = hasAmount(profile.creditSurplus) && !hasAmount(profile.outstanding);

  function toggleStatus() {
    setCustomerStatus(customer!.id, active ? "inactive" : "active");
    toast.push(tcu(locale, "cu.toast.status"));
  }

  const kpis = [
    {
      id: "outstanding",
      icon: Scale,
      tone: hasAmount(profile.overdue) ? ("red" as const) : surplusOnly ? ("green" as const) : ("blue" as const),
      label: tcu(locale, surplusOnly ? "cu.d.kpi.surplus" : "cu.d.kpi.outstanding"),
      value: surplusOnly ? splitParts(profile.creditSurplus, locale).primary : out.primary,
      footer: out.secondary ? `+ ${out.secondary}` : hasAmount(profile.outstanding) ? tcu(locale, "cu.kpi.outstandingFoot") : tcu(locale, "cu.d.kpi.settled"),
    },
    {
      id: "invoiced",
      icon: ReceiptText,
      tone: "purple" as const,
      label: tcu(locale, "cu.d.kpi.invoiced"),
      value: splitParts(profile.invoiced, locale).primary,
      footer: `${formatCount(profile.invoiceCount, locale)} ${tcu(locale, "cu.d.kpi.invoices")}`,
    },
    {
      id: "received",
      icon: Wallet,
      tone: "green" as const,
      label: tcu(locale, "cu.d.kpi.received"),
      value: splitParts(profile.received, locale).primary,
      footer: `${formatCount(profile.receiptCount, locale)} ${tcu(locale, "cu.d.kpi.receipts")}`,
    },
    {
      id: "returned",
      icon: Undo2,
      tone: "orange" as const,
      label: tcu(locale, "cu.d.kpi.returned"),
      value: splitParts(profile.returned, locale).primary,
      footer: `${formatCount(profile.returnCount, locale)} ${tcu(locale, "cu.d.kpi.returns")}`,
    },
    {
      id: "overdue",
      icon: AlarmClock,
      tone: "red" as const,
      label: tcu(locale, "cu.d.kpi.overdue"),
      value: overdue.primary,
      footer: overdue.secondary ? `+ ${overdue.secondary}` : tcu(locale, "cu.aging.basis"),
    },
    {
      id: "last",
      icon: CalendarClock,
      tone: "blue" as const,
      label: tcu(locale, "cu.d.kpi.last"),
      value: profile.lastTransaction ? formatIsoDate(profile.lastTransaction, locale) : "—",
      footer: profile.lastTransaction
        ? `${formatCount(profile.openQuotations, locale)} ${tcu(locale, "cu.d.kpi.openQuotes")}`
        : tcu(locale, "cu.d.kpi.lastNone"),
    },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link
                href="/customers"
                className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tcu(locale, "cu.d.back")}
              </Link>
            }
            title={name}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span dir="ltr" className="font-bold text-white">
                  {customer.code}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                    active ? "bg-emerald-400/20 text-emerald-100" : "bg-white/15 text-white/80",
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", active ? "bg-emerald-300" : "bg-white/60")} aria-hidden />
                  {tcu(locale, active ? "cu.status.active" : "cu.status.inactive")}
                </span>
                <span className="text-white/75">
                  {tcu(locale, "cu.d.since")} <span dir="ltr">{formatIsoDate(customer.createdAt, locale)}</span>
                </span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-[20px] font-bold text-white ring-2 ring-white/30 lg:size-14 lg:text-[22px]">
                {name.trim().charAt(0).toUpperCase()}
              </span>
            }
            actions={
              <>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog("edit")} aria-label={tcu(locale, "cu.d.edit")}>
                  <Pencil className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tcu(locale, "cu.d.edit")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog("delete")} aria-label={tcu(locale, "cu.d.delete")}>
                  <Trash2 className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tcu(locale, "cu.d.delete")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={toggleStatus} aria-label={tcu(locale, active ? "cu.d.deactivate" : "cu.d.activate")}>
                  <Power className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tcu(locale, active ? "cu.d.deactivate" : "cu.d.activate")}</span>
                </button>
                <Link
                  href={`/receipts-payments?create=receipt&party=${encodeURIComponent(customer.id)}`}
                  className={BANNER_GHOST_BUTTON_CLASS}
                  aria-label={tcu(locale, "cu.d.receipt")}
                >
                  <Wallet className="size-3.5" aria-hidden />
                  <span className="max-sm:sr-only">{tcu(locale, "cu.d.receipt")}</span>
                </Link>
                {active ? (
                  <Link
                    href={`/sales-invoices?create=1&customer=${encodeURIComponent(customer.id)}`}
                    className={BANNER_BUTTON_CLASS}
                    aria-label={tcu(locale, "cu.d.newInvoice")}
                  >
                    <ReceiptText className="size-3.5" aria-hidden />
                    <span className="max-sm:sr-only">{tcu(locale, "cu.d.newInvoice")}</span>
                  </Link>
                ) : null}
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

        <div
          role="tablist"
          aria-label={name}
          className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)]"
        >
          {TABS.map(({ id, icon: Icon }) => {
            const selected = tab === id;
            const count =
              id === "invoices"
                ? profile.invoiceCount
                : id === "quotations"
                  ? profile.quotationCount
                  : id === "returns"
                    ? profile.returnCount
                    : id === "receipts"
                      ? profile.receiptCount
                      : null;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectTab(id)}
                className={cn(
                  "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-3 py-2 text-[12.5px] font-bold am-transition-colors",
                  selected
                    ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                    : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {tcu(locale, `cu.d.tab.${id}` as CustomersKey)}
                {count != null && count > 0 ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[10.5px] font-extrabold tabular-nums",
                      selected ? "bg-white/20 text-white" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                    )}
                  >
                    {formatCount(count, locale)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="relative z-[1]" dir={dir}>
          {tab === "overview" ? <OverviewTab customer={customer} profile={profile} /> : null}
          {tab === "statement" ? (
            <StatementTab customer={customer} statements={statements} from={from} to={to} onFrom={setFrom} onTo={setTo} />
          ) : null}
          {tab === "invoices" ? <InvoicesTab profile={profile} customerId={customer.id} active={active} /> : null}
          {tab === "quotations" ? <QuotationsTab profile={profile} customerId={customer.id} active={active} /> : null}
          {tab === "returns" ? <ReturnsTab profile={profile} /> : null}
          {tab === "receipts" ? <ReceiptsTab profile={profile} customerId={customer.id} active={active} /> : null}
          {tab === "items" ? <ItemsTab profile={profile} /> : null}
          {tab === "profitability" ? (
            <ProfitabilityTab profile={profile} canSee={canSeeProfit} from={from} to={to} onFrom={setFrom} onTo={setTo} />
          ) : null}
          {tab === "activity" ? <ActivityTab customerId={customer.id} /> : null}
        </div>
      </div>

      <CustomerDialogs
        kind={dialog}
        customerId={customer.id}
        onClose={() => setDialog(null)}
        onDeleted={() => router.push("/customers")}
      />
    </PageFrame>
  );
}

export function CustomerDetailsView({ customerId }: { customerId: string }) {
  return (
    <ToastProvider>
      <CustomerDetailsInner customerId={customerId} />
    </ToastProvider>
  );
}
