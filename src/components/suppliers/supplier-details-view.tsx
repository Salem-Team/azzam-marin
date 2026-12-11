"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  AlarmClock,
  ArrowLeft,
  BadgeDollarSign,
  Building2,
  CalendarClock,
  CalendarDays,
  CircleAlert,
  ClipboardList,
  Contact,
  Copy,
  Eye,
  EyeOff,
  FileClock,
  FolderOpen,
  Globe2,
  Handshake,
  Hash,
  History,
  Hourglass,
  Landmark,
  LayoutDashboard,
  LineChart,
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
  ShoppingCart,
  Tag,
  Trash2,
  TrendingUp,
  UserRound,
  Wallet,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  BANNER_BUTTON_CLASS,
  BANNER_GHOST_BUTTON_CLASS,
  ModuleBanner,
} from "@/components/dashboard/module-banner";
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { PageFrame } from "@/components/layout/page-frame";
import { CountryFlag } from "@/components/suppliers/country-flag";
import { SupplierActivityPanel } from "@/components/suppliers/supplier-activity-panel";
import { SupplierDialogs, type SupplierDialogKind } from "@/components/suppliers/supplier-dialogs";
import { SupplierDocumentsPanel } from "@/components/suppliers/supplier-documents-panel";
import {
  ApAgingBadge,
  ApAgingBars,
  HubEmptyState,
  HubNotice,
  monthLabel,
  splitParts,
  supplierName,
} from "@/components/suppliers/supplier-hub-ui";
import { SupplierRelatedItemsPanel } from "@/components/suppliers/supplier-related-items-panel";
import { PurchasesPaymentsChart, countryName } from "@/components/suppliers/suppliers-overview";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ts, type SupplierKey } from "@/i18n/suppliers";
import { tsh, type SuppliersHubKey } from "@/i18n/suppliers-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatIsoDate, formatMoney, maskAccountNumber } from "@/lib/format";
import { useItemSupplierLinks } from "@/lib/item-suppliers-store";
import { useItems } from "@/lib/items-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  itemDetailsHref,
  purchaseInvoiceDetailsHref,
  purchaseInvoicesHref,
  purchaseOrderDetailsHref,
  receiptPaymentDetailsHref,
  receiptsPaymentsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import {
  listSupplierPriceHistory,
  summarizeSupplierPriceHistory,
  type SupplierPriceHistoryRow,
} from "@/lib/supplier-price-history";
import {
  buildSupplierProfile,
  buildSupplierStatement,
  hasAmount,
  type CurrencyStatement,
  type ProfileInvoiceRow,
  type SupplierProfile,
} from "@/lib/suppliers-hub";
import { useSuppliers, useSuppliersHydrated } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { SupplierRecord } from "@/types/supplier";

const TABS = [
  { id: "overview", icon: LayoutDashboard },
  { id: "profile", icon: Contact },
  { id: "orders", icon: ClipboardList },
  { id: "invoices", icon: ShoppingCart },
  { id: "payments", icon: Wallet },
  { id: "statement", icon: ScrollText },
  { id: "aging", icon: Hourglass },
  { id: "prices", icon: LineChart },
  { id: "items", icon: Package },
  { id: "documents", icon: FolderOpen },
  { id: "activity", icon: Activity },
] as const;

type SupplierTab = (typeof TABS)[number]["id"];

/** Older deep links (`?tab=contact|bank|purchases|history…`) keep working. */
const LEGACY_TABS: Record<string, SupplierTab> = {
  contact: "profile",
  commercial: "profile",
  bank: "profile",
  purchases: "invoices",
  history: "activity",
};

function parseTab(raw: string | null): SupplierTab {
  if (!raw) return "overview";
  if (TABS.some((t) => t.id === raw)) return raw as SupplierTab;
  return LEGACY_TABS[raw] ?? "overview";
}

const TH = "px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
const NUM = "px-3 py-2.5 text-end tabular-nums whitespace-nowrap";
const TD = "px-3 py-2.5";
const DATE_INPUT =
  "am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px]";

const SETTLE_TONE: Record<string, StatusTone> = { paid: "approved", partial: "pending", open: "out" };
const PO_TONE: Record<string, StatusTone> = {
  draft: "inventory",
  submitted: "inTransit",
  approved: "approved",
  partially_received: "pending",
  received: "approved",
  cancelled: "out",
};

/* ─────────────────────────── Building blocks ─────────────────────────── */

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

function ProfileRow({ icon: Icon, label, value, ltr }: { icon: typeof Phone; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <div className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

function RangeInputs({ from, to, onFrom, onTo }: { from: string; to: string; onFrom: (v: string) => void; onTo: (v: string) => void }) {
  const { locale } = useLocale();
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
        {tsh(locale, "sh.d.from")}
        <input type="date" className={DATE_INPUT} value={from} max={to} onChange={(e) => e.target.value && onFrom(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
        {tsh(locale, "sh.d.to")}
        <input type="date" className={DATE_INPUT} value={to} min={from} onChange={(e) => e.target.value && onTo(e.target.value)} />
      </label>
    </div>
  );
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function websiteHref(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

function ContactLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
      {children}
    </a>
  );
}

/* ─────────────────────────── Overview tab ─────────────────────────── */

function ContactCard({ supplier }: { supplier: SupplierRecord }) {
  const { locale } = useLocale();
  const address = locale === "ar" ? supplier.addressAr || supplier.addressEn : supplier.addressEn || supplier.addressAr;
  return (
    <DashboardCard title={tsh(locale, "sh.d.profile")} icon={<UserRound className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3.5 pt-1.5">
      <div className="grid divide-y divide-[var(--am-border-default)]">
        <ProfileRow
          icon={Phone}
          label={tsh(locale, "sh.f.phone")}
          value={supplier.phone ? <ContactLink href={`tel:${supplier.phone.replace(/\s+/g, "")}`}>{supplier.phone}</ContactLink> : null}
          ltr
        />
        <ProfileRow
          icon={MessageCircle}
          label={tsh(locale, "sh.f.whatsapp")}
          value={
            supplier.whatsapp && digitsOnly(supplier.whatsapp) ? (
              <ContactLink href={`https://wa.me/${digitsOnly(supplier.whatsapp)}`}>{supplier.whatsapp}</ContactLink>
            ) : null
          }
          ltr
        />
        <ProfileRow
          icon={Mail}
          label={tsh(locale, "sh.f.email")}
          value={supplier.email ? <ContactLink href={`mailto:${supplier.email}`}>{supplier.email}</ContactLink> : null}
          ltr
        />
        {supplier.contactPerson ? <ProfileRow icon={UserRound} label={tsh(locale, "sh.f.contactPerson")} value={supplier.contactPerson} /> : null}
        <ProfileRow
          icon={Globe2}
          label={tsh(locale, "sh.f.country")}
          value={
            <span className="inline-flex items-center gap-1.5">
              <CountryFlag code={supplier.countryCode} className="size-4" />
              {countryName(supplier.countryCode, locale)}
            </span>
          }
        />
        {address ? <ProfileRow icon={MapPin} label={tsh(locale, "sh.f.address")} value={address} /> : null}
        <ProfileRow icon={Handshake} label={tsh(locale, "sh.f.paymentTerms")} value={supplier.paymentTerms} />
      </div>
    </DashboardCard>
  );
}

function PositionCard({ profile }: { profile: SupplierProfile }) {
  const { locale } = useLocale();
  const rows: [SuppliersHubKey, SupplierProfile["purchased"], string, string][] = [
    ["sh.d.pos.purchased", profile.purchased, "var(--am-blue-700)", "+"],
    ["sh.d.pos.paid", profile.paid, "var(--am-success-600)", "−"],
  ];
  const base = Math.max(profile.purchased.USD, profile.paid.USD, 1);
  const out = splitParts(profile.outstanding, locale);
  const advanceOnly = hasAmount(profile.advance) && !hasAmount(profile.outstanding);
  return (
    <DashboardCard title={tsh(locale, "sh.d.position")} icon={<Scale className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col gap-3 p-3.5">
      {rows.map(([key, split, color, sign]) => {
        const parts = splitParts(split, locale);
        return (
          <div key={key}>
            <div className="flex items-baseline justify-between gap-2 text-[12px]">
              <span className="font-medium text-[var(--am-text-secondary)]">{tsh(locale, key)}</span>
              <span className="text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {sign === "−" && hasAmount(split) ? "− " : ""}
                {parts.primary}
                {parts.secondary ? <span className="ms-1 text-[10.5px] text-[var(--am-text-muted)]">+ {parts.secondary}</span> : null}
              </span>
            </div>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
              <span className="block h-full rounded-full" style={{ width: `${Math.min((split.USD / base) * 100, 100)}%`, background: color }} />
            </span>
          </div>
        );
      })}
      <dl className="grid grid-cols-2 gap-2 text-[11.5px]">
        <div className="rounded-[9px] bg-[var(--am-surface-page)] px-2.5 py-2">
          <dt className="text-[var(--am-text-muted)]">{tsh(locale, "sh.d.kpi.avgDays")}</dt>
          <dd className="font-bold tabular-nums text-[var(--am-text-primary)]">
            {profile.averagePaymentDays == null ? "—" : `${formatCount(profile.averagePaymentDays, locale)} ${tsh(locale, "sh.d.days")}`}
          </dd>
        </div>
        <div className="rounded-[9px] bg-[var(--am-surface-page)] px-2.5 py-2">
          <dt className="text-[var(--am-text-muted)]">{tsh(locale, "sh.d.kpi.openOrders")}</dt>
          <dd className="font-bold tabular-nums text-[var(--am-text-primary)]">{formatCount(profile.openOrders.count, locale)}</dd>
        </div>
      </dl>
      <div className="mt-auto flex items-center justify-between gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-3 py-2.5">
        <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">
          {tsh(locale, advanceOnly ? "sh.d.pos.advance" : "sh.d.pos.outstanding")}
        </span>
        <span
          className={cn(
            "text-end text-[16px] font-extrabold tabular-nums",
            hasAmount(profile.overdue)
              ? "text-[var(--am-danger-600)]"
              : advanceOnly
                ? "text-[var(--am-success-600)]"
                : "text-[var(--am-blue-700)]",
          )}
          dir="ltr"
        >
          {advanceOnly ? splitParts(profile.advance, locale).primary : out.primary}
          {!advanceOnly && out.secondary ? <span className="block text-[11px] font-bold">{out.secondary}</span> : null}
        </span>
      </div>
    </DashboardCard>
  );
}

function TrendCard({ profile }: { profile: SupplierProfile }) {
  const { locale } = useLocale();
  const data = profile.trend.map((p) => ({ ...p, label: monthLabel(p.key, locale, false) }));
  const empty = data.every((p) => p.purchases === 0 && p.payments === 0);
  return (
    <DashboardCard
      title={tsh(locale, "sh.d.trend")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tsh(locale, "sh.usdEq")}</span>}
    >
      {empty ? <HubEmptyState icon={TrendingUp} label={tsh(locale, "sh.trend.empty")} /> : <PurchasesPaymentsChart data={data} daily={false} />}
    </DashboardCard>
  );
}

type RecentRow = { id: string; kind: "invoice" | "payment" | "order"; number: string; date: string; amount: number; currency: "USD" | "EGP"; href: string };

function RecentCard({ profile }: { profile: SupplierProfile }) {
  const { locale } = useLocale();
  const rows: RecentRow[] = [
    ...profile.invoices
      .filter((i) => i.status === "posted")
      .map((i) => ({ id: i.id, kind: "invoice" as const, number: i.number, date: i.date, amount: i.total, currency: i.currency, href: purchaseInvoiceDetailsHref(i.id) })),
    ...profile.payments.map((v) => ({ id: v.id, kind: "payment" as const, number: v.number, date: v.date, amount: v.amount, currency: v.currency, href: receiptPaymentDetailsHref(v.id) })),
    ...profile.orders
      .filter((o) => o.status !== "draft" && o.status !== "cancelled")
      .map((o) => ({ id: o.id, kind: "order" as const, number: o.number, date: o.date, amount: o.total, currency: o.currency, href: purchaseOrderDetailsHref(o.id) })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
    .slice(0, 6);
  const tone = {
    invoice: { icon: ReceiptText, color: "var(--am-blue-700)", sign: "+" },
    payment: { icon: Wallet, color: "var(--am-success-600)", sign: "−" },
    order: { icon: ClipboardList, color: "var(--am-purple-600)", sign: "" },
  } as const;
  return (
    <DashboardCard title={tsh(locale, "sh.d.recent")} icon={<History className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col p-0">
      {rows.length === 0 ? (
        <HubEmptyState icon={History} label={tsh(locale, "sh.d.noTransactions")} />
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
                        {tsh(locale, `sh.kind.${r.kind}` as SuppliersHubKey)}
                      </span>
                      <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                        {r.number} · {formatIsoDate(r.date, locale)}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums" style={{ color: t.color }} dir="ltr">
                    {t.sign}
                    {formatMoney(r.amount, r.currency, locale)}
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

function OpenOrdersCard({ profile }: { profile: SupplierProfile }) {
  const { locale } = useLocale();
  const open = profile.orders.filter((o) => o.openValue > 0.009 || o.status === "submitted" || o.status === "approved").slice(0, 5);
  return (
    <DashboardCard title={tsh(locale, "sh.d.openOrders")} icon={<ClipboardList className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col p-0">
      {open.length === 0 ? (
        <HubEmptyState icon={ClipboardList} label={tsh(locale, "sh.d.noOpenOrders")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {open.map((o) => (
            <li key={o.id}>
              <Link href={purchaseOrderDetailsHref(o.id)} className="am-focus-ring block px-3.5 py-2.5 am-transition-colors hover:bg-[var(--am-surface-page)]">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block font-mono text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                      {o.number}
                    </span>
                    <span className="block text-[11px] text-[var(--am-text-muted)]">
                      {tsh(locale, `sh.d.po.${o.status}` as SuppliersHubKey)} · <span dir="ltr">{formatIsoDate(o.expectedDate, locale)}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-[12px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                    {formatMoney(o.openValue, o.currency, locale)}
                  </span>
                </span>
                <span className="mt-1.5 flex items-center gap-2">
                  <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                    <span className="block h-full rounded-full bg-[var(--am-success-600)]" style={{ width: `${o.receivedPct}%` }} />
                  </span>
                  <span className="shrink-0 text-[10.5px] font-bold tabular-nums text-[var(--am-text-secondary)]">
                    {formatCount(Math.round(o.receivedPct), locale)}% {tsh(locale, "sh.d.received")}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function OverviewTab({ supplier, profile }: { supplier: SupplierRecord; profile: SupplierProfile }) {
  const { locale } = useLocale();
  const hasAging = profile.aging.some((a) => a.invoiceCount > 0);
  return (
    <div className="flex flex-col gap-3">
      <div className="am-ptr-mid-grid">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <ContactCard supplier={supplier} />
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
            title={tsh(locale, "sh.aging.title")}
            icon={<Hourglass className="size-3.5" aria-hidden />}
            headerTone="tab"
            bodyClassName="flex flex-1 flex-col p-3.5"
            action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tsh(locale, "sh.aging.basis")}</span>}
          >
            {hasAging ? <ApAgingBars aging={profile.aging} /> : <HubEmptyState icon={Hourglass} label={tsh(locale, "sh.aging.empty")} tone="green" />}
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <OpenOrdersCard profile={profile} />
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Supplier data tab ─────────────────────────── */

function BankAccountValue({ iban }: { iban: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  const [shown, setShown] = useState(false);
  if (!iban) return <>—</>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className="font-mono" dir="ltr">
        {shown ? iban : maskAccountNumber(iban)}
      </span>
      <button
        type="button"
        className="am-focus-ring inline-flex size-6 items-center justify-center rounded-[6px] text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-blue-700)]"
        onClick={() => setShown((v) => !v)}
        aria-label={tsh(locale, shown ? "sh.f.hide" : "sh.f.show")}
        title={tsh(locale, shown ? "sh.f.hide" : "sh.f.show")}
      >
        {shown ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
      </button>
      <button
        type="button"
        className="am-focus-ring inline-flex size-6 items-center justify-center rounded-[6px] text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-blue-700)]"
        onClick={() => {
          void navigator.clipboard?.writeText(iban).then(() => toast.push(tsh(locale, "sh.toast.copied")));
        }}
        aria-label={tsh(locale, "sh.f.copy")}
        title={tsh(locale, "sh.f.copy")}
      >
        <Copy className="size-3.5" aria-hidden />
      </button>
    </span>
  );
}

function ProfileTab({ supplier, onEdit }: { supplier: SupplierRecord; onEdit: () => void }) {
  const { locale } = useLocale();
  const website = supplier.website ? websiteHref(supplier.website) : null;
  const notes = locale === "ar" ? supplier.notesAr || supplier.notesEn : supplier.notesEn || supplier.notesAr;
  const editAction = (
    <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={onEdit}>
      <Pencil className="size-3.5" aria-hidden />
      {tsh(locale, "sh.d.edit")}
    </button>
  );
  const card = (title: SuppliersHubKey, icon: typeof Phone, children: ReactNode, action?: ReactNode) => {
    const Icon = icon;
    return (
      <DashboardCard title={tsh(locale, title)} icon={<Icon className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3.5 pt-1.5" action={action}>
        <div className="grid divide-y divide-[var(--am-border-default)]">{children}</div>
      </DashboardCard>
    );
  };
  return (
    <div className="grid gap-3 md:grid-cols-2 [&_>_*]:h-full">
      {card(
        "sh.d.sec.identity",
        Building2,
        <>
          <ProfileRow icon={Hash} label={tsh(locale, "sh.f.code")} value={supplier.code} ltr />
          <ProfileRow icon={Building2} label={tsh(locale, "sh.f.nameEn")} value={supplier.nameEn} ltr />
          <ProfileRow icon={Building2} label={tsh(locale, "sh.f.nameAr")} value={supplier.nameAr} />
          <ProfileRow
            icon={Globe2}
            label={tsh(locale, "sh.f.country")}
            value={
              <span className="inline-flex items-center gap-1.5">
                <CountryFlag code={supplier.countryCode} className="size-4" />
                {countryName(supplier.countryCode, locale)}
              </span>
            }
          />
          <ProfileRow icon={Tag} label={tsh(locale, "sh.f.category")} value={ts(locale, `suppliers.category.${supplier.category}` as SupplierKey)} />
          <ProfileRow icon={BadgeDollarSign} label={tsh(locale, "sh.f.taxId")} value={supplier.taxId} ltr />
          {supplier.foundedYear ? <ProfileRow icon={CalendarDays} label={tsh(locale, "sh.f.founded")} value={String(supplier.foundedYear)} ltr /> : null}
        </>,
        editAction,
      )}
      {card(
        "sh.d.sec.contact",
        Contact,
        <>
          <ProfileRow icon={UserRound} label={tsh(locale, "sh.f.contactPerson")} value={supplier.contactPerson} />
          <ProfileRow
            icon={Phone}
            label={tsh(locale, "sh.f.phone")}
            value={supplier.phone ? <ContactLink href={`tel:${supplier.phone.replace(/\s+/g, "")}`}>{supplier.phone}</ContactLink> : null}
            ltr
          />
          <ProfileRow
            icon={MessageCircle}
            label={tsh(locale, "sh.f.whatsapp")}
            value={
              supplier.whatsapp && digitsOnly(supplier.whatsapp) ? (
                <ContactLink href={`https://wa.me/${digitsOnly(supplier.whatsapp)}`}>{supplier.whatsapp}</ContactLink>
              ) : null
            }
            ltr
          />
          <ProfileRow
            icon={Mail}
            label={tsh(locale, "sh.f.email")}
            value={supplier.email ? <ContactLink href={`mailto:${supplier.email}`}>{supplier.email}</ContactLink> : null}
            ltr
          />
          <ProfileRow icon={Globe2} label={tsh(locale, "sh.f.website")} value={website ? <ContactLink href={website}>{supplier.website}</ContactLink> : null} ltr />
          <ProfileRow
            icon={MapPin}
            label={tsh(locale, "sh.f.address")}
            value={locale === "ar" ? supplier.addressAr || supplier.addressEn : supplier.addressEn || supplier.addressAr}
          />
        </>,
      )}
      {card(
        "sh.d.sec.bank",
        Landmark,
        <>
          <ProfileRow icon={Landmark} label={tsh(locale, "sh.f.bankName")} value={supplier.bank.bankName} />
          <ProfileRow icon={UserRound} label={tsh(locale, "sh.f.accountName")} value={supplier.bank.accountName} />
          <ProfileRow icon={Hash} label={tsh(locale, "sh.f.iban")} value={<BankAccountValue iban={supplier.bank.iban} />} />
          <ProfileRow icon={Hash} label={tsh(locale, "sh.f.swift")} value={supplier.bank.swift} ltr />
          <ProfileRow icon={BadgeDollarSign} label={tsh(locale, "sh.f.currency")} value={supplier.bank.currency || "USD"} ltr />
        </>,
      )}
      {card(
        "sh.d.sec.commercial",
        Handshake,
        <>
          <ProfileRow
            icon={Power}
            label={tsh(locale, "sh.table.status")}
            value={
              <StatusBadge
                label={tsh(locale, supplier.status === "active" ? "sh.status.active" : "sh.status.inactive")}
                tone={supplier.status === "active" ? "approved" : "inventory"}
              />
            }
          />
          <ProfileRow icon={Handshake} label={tsh(locale, "sh.f.paymentTerms")} value={supplier.paymentTerms} />
          <ProfileRow icon={NotebookPen} label={tsh(locale, "sh.f.notes")} value={notes} />
        </>,
      )}
    </div>
  );
}

/* ─────────────────────────── Purchase orders tab ─────────────────────────── */

function OrdersTab({ profile, active }: { profile: SupplierProfile; active: boolean }) {
  const { locale } = useLocale();
  return (
    <TableCard
      title={tsh(locale, "sh.d.tab.orders")}
      icon={ClipboardList}
      action={active ? <SecondaryAction href="/purchase-orders" icon={ClipboardList} label={tsh(locale, "sh.d.newOrder")} /> : null}
    >
      {profile.orders.length === 0 ? (
        <HubEmptyState icon={ClipboardList} label={tsh(locale, "sh.d.empty.orders")} />
      ) : (
        <ScrollTable minWidth="900px">
          <THead>
            <th className={TH}>{tsh(locale, "sh.d.col.number")}</th>
            <th className={TH}>{tsh(locale, "sh.d.col.date")}</th>
            <th className={TH}>{tsh(locale, "sh.d.col.expected")}</th>
            <th className={TH}>{tsh(locale, "sh.d.col.status")}</th>
            <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.total")}</th>
            <th className={TH}>{tsh(locale, "sh.d.col.received")}</th>
            <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.openValue")}</th>
            <th className={cn(TH, "text-center")}>{tsh(locale, "sh.d.col.invoices")}</th>
          </THead>
          <tbody>
            {profile.orders.map((o) => (
              <tr key={o.id} className="border-t border-[var(--am-border-default)]">
                <td className={TD}>
                  <DocLink href={purchaseOrderDetailsHref(o.id)}>{o.number}</DocLink>
                </td>
                <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                  {formatIsoDate(o.date, locale)}
                </td>
                <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                  {formatIsoDate(o.expectedDate, locale)}
                </td>
                <td className={TD}>
                  <StatusBadge label={tsh(locale, `sh.d.po.${o.status}` as SuppliersHubKey)} tone={PO_TONE[o.status]!} />
                </td>
                <td className={cn(NUM, "font-semibold")} dir="ltr">
                  {formatMoney(o.total, o.currency, locale)}
                </td>
                <td className={cn(TD, "min-w-[140px]")}>
                  <span className="flex items-center gap-2">
                    <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                      <span className="block h-full rounded-full bg-[var(--am-success-600)]" style={{ width: `${o.receivedPct}%` }} />
                    </span>
                    <span className="w-9 shrink-0 text-end text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">
                      {formatCount(Math.round(o.receivedPct), locale)}%
                    </span>
                  </span>
                </td>
                <td className={cn(NUM, o.openValue > 0 ? "font-bold text-[var(--am-blue-700)]" : "text-[var(--am-text-muted)]")} dir="ltr">
                  {o.openValue > 0 ? formatMoney(o.openValue, o.currency, locale) : "—"}
                </td>
                <td className={cn(TD, "text-center tabular-nums")}>{o.invoiceCount > 0 ? formatCount(o.invoiceCount, locale) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      )}
    </TableCard>
  );
}

/* ─────────────────────────── Purchases (invoices) tab ─────────────────────────── */

function InvoiceStatusCell({ i }: { i: ProfileInvoiceRow }) {
  const { locale } = useLocale();
  if (i.status === "draft") return <StatusBadge label={tsh(locale, "sh.d.inv.draft")} tone="inventory" />;
  if (i.status === "void") return <StatusBadge label={tsh(locale, "sh.d.inv.void")} tone="out" />;
  return <StatusBadge label={tsh(locale, `sh.d.settle.${i.settlement ?? "open"}` as SuppliersHubKey)} tone={SETTLE_TONE[i.settlement ?? "open"]!} />;
}

function InvoicesTab({ profile, active }: { profile: SupplierProfile; active: boolean }) {
  const { locale } = useLocale();
  return (
    <TableCard
      title={tsh(locale, "sh.d.tab.invoices")}
      icon={ShoppingCart}
      action={active ? <SecondaryAction href={purchaseInvoicesHref({ create: true })} icon={ReceiptText} label={tsh(locale, "sh.d.newInvoice")} /> : null}
    >
      {profile.invoices.length === 0 ? (
        <HubEmptyState icon={ShoppingCart} label={tsh(locale, "sh.d.empty.invoices")} />
      ) : (
        <>
          {profile.draftInvoiceCount > 0 ? (
            <div className="border-b border-[var(--am-border-default)] p-2.5">
              <HubNotice icon={FileClock}>{tsh(locale, "sh.d.draftNote")}</HubNotice>
            </div>
          ) : null}
          <ScrollTable minWidth="1040px">
            <THead>
              <th className={TH}>{tsh(locale, "sh.d.col.number")}</th>
              <th className={TH}>{tsh(locale, "sh.d.col.supplierRef")}</th>
              <th className={TH}>{tsh(locale, "sh.d.col.date")}</th>
              <th className={TH}>{tsh(locale, "sh.d.col.due")}</th>
              <th className={TH}>{tsh(locale, "sh.d.col.po")}</th>
              <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.total")}</th>
              <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.paid")}</th>
              <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.outstanding")}</th>
              <th className={TH}>{tsh(locale, "sh.d.col.settlement")}</th>
              <th className={TH}>{tsh(locale, "sh.table.aging")}</th>
              <th className={TH}>
                <span className="sr-only">{tsh(locale, "sh.table.actions")}</span>
              </th>
            </THead>
            <tbody>
              {profile.invoices.map((i) => {
                const posted = i.status === "posted";
                return (
                  <tr key={i.id} className={cn("border-t border-[var(--am-border-default)]", !posted && "text-[var(--am-text-secondary)]")}>
                    <td className={TD}>
                      <DocLink href={purchaseInvoiceDetailsHref(i.id)}>{i.number}</DocLink>
                    </td>
                    <td className={cn(TD, "font-mono text-[var(--am-text-secondary)]")} dir="ltr">
                      {i.supplierInvoiceNumber || "—"}
                    </td>
                    <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                      {formatIsoDate(i.date, locale)}
                    </td>
                    <td className={cn(TD, "whitespace-nowrap", i.daysOverdue > 0 && "font-bold text-[var(--am-danger-600)]")} dir="ltr">
                      {formatIsoDate(i.dueDate, locale)}
                    </td>
                    <td className={TD}>
                      {i.purchaseOrderId && i.purchaseOrderNumber ? <DocLink href={purchaseOrderDetailsHref(i.purchaseOrderId)}>{i.purchaseOrderNumber}</DocLink> : "—"}
                    </td>
                    <td className={cn(NUM, "font-semibold", posted && "text-[var(--am-text-primary)]")} dir="ltr">
                      {formatMoney(i.total, i.currency, locale)}
                    </td>
                    <td className={cn(NUM, posted ? "text-[var(--am-success-600)]" : "")} dir="ltr">
                      {posted && i.paid > 0 ? formatMoney(i.paid, i.currency, locale) : "—"}
                    </td>
                    <td className={cn(NUM, "font-bold", i.outstanding > 0 ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-muted)]")} dir="ltr">
                      {posted ? formatMoney(i.outstanding, i.currency, locale) : "—"}
                    </td>
                    <td className={TD}>
                      <InvoiceStatusCell i={i} />
                    </td>
                    <td className={TD}>
                      <ApAgingBadge bucket={i.bucket} />
                    </td>
                    <td className={cn(TD, "text-end")}>
                      {posted && i.outstanding > 0.009 ? (
                        <Link
                          href={receiptsPaymentsHref({ create: "payment", purchaseInvoiceId: i.id })}
                          className="am-focus-ring inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-bold text-[var(--am-success-600)] hover:underline"
                        >
                          <Wallet className="size-3.5" aria-hidden />
                          {tsh(locale, "sh.d.payInvoice")}
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </ScrollTable>
        </>
      )}
    </TableCard>
  );
}

/* ─────────────────────────── Payments tab ─────────────────────────── */

function PaymentsTab({ profile, supplierId }: { profile: SupplierProfile; supplierId: string }) {
  const { locale } = useLocale();
  const totals = profile.payments.reduce((t, r) => ({ ...t, [r.currency]: t[r.currency] + r.amount }), { USD: 0, EGP: 0 });
  const parts = splitParts(totals, locale);
  return (
    <TableCard
      title={tsh(locale, "sh.d.tab.payments")}
      icon={Wallet}
      action={<SecondaryAction href={`/receipts-payments?create=payment&party=${encodeURIComponent(supplierId)}`} icon={Wallet} label={tsh(locale, "sh.d.pay")} />}
    >
      {profile.payments.length === 0 ? (
        <HubEmptyState icon={Wallet} label={tsh(locale, "sh.d.empty.payments")} />
      ) : (
        <ScrollTable minWidth="640px">
          <THead>
            <th className={TH}>{tsh(locale, "sh.d.col.number")}</th>
            <th className={TH}>{tsh(locale, "sh.d.col.date")}</th>
            <th className={TH}>{tsh(locale, "sh.d.col.invoice")}</th>
            <th className={TH}>{tsh(locale, "sh.d.col.funding")}</th>
            <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.amount")}</th>
          </THead>
          <tbody>
            {profile.payments.map((v) => (
              <tr key={v.id} className="border-t border-[var(--am-border-default)]">
                <td className={TD}>
                  <DocLink href={receiptPaymentDetailsHref(v.id)}>{v.number}</DocLink>
                </td>
                <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                  {formatIsoDate(v.date, locale)}
                </td>
                <td className={TD}>
                  {v.invoiceId && v.invoiceNumber ? (
                    <DocLink href={purchaseInvoiceDetailsHref(v.invoiceId)}>{v.invoiceNumber}</DocLink>
                  ) : (
                    <span className="text-[var(--am-text-secondary)]">{tsh(locale, "sh.d.unallocated")}</span>
                  )}
                </td>
                <td className={TD}>
                  <span className="inline-flex items-center gap-1.5 text-[var(--am-text-secondary)]">
                    {v.funding === "bank" ? <Landmark className="size-3.5" aria-hidden /> : <Wallet className="size-3.5" aria-hidden />}
                    {tsh(locale, v.funding === "bank" ? "sh.d.bank" : "sh.d.cashbox")}
                  </span>
                </td>
                <td className={cn(NUM, "font-bold text-[var(--am-success-600)]")} dir="ltr">
                  {formatMoney(v.amount, v.currency, locale)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold">
              <td className={TD} colSpan={4}>
                {tsh(locale, "sh.table.total")}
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

/* ─────────────────────────── Statement tab ─────────────────────────── */

function StatementTab({
  supplier,
  statements,
  from,
  to,
  onFrom,
  onTo,
}: {
  supplier: SupplierRecord;
  statements: CurrencyStatement[];
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
}) {
  const { locale } = useLocale();
  const name = supplierName(supplier, locale);

  function getModel(): DocumentExportModel | null {
    if (statements.length === 0) return null;
    return {
      documentId: `SOA-${supplier.code}-${to}`,
      title: tsh(locale, "sh.d.stmt.title"),
      subtitle: `${name} · ${supplier.code}`,
      kindLabel: tsh(locale, "sh.d.stmt.title"),
      locale,
      meta: [
        { label: tsh(locale, "sh.table.supplier"), value: name },
        { label: tsh(locale, "sh.table.code"), value: supplier.code },
        { label: tsh(locale, "sh.d.from"), value: formatIsoDate(from, locale) },
        { label: tsh(locale, "sh.d.to"), value: formatIsoDate(to, locale) },
        ...(supplier.taxId ? [{ label: tsh(locale, "sh.f.taxId"), value: supplier.taxId }] : []),
      ],
      columns: [
        { key: "date", label: tsh(locale, "sh.d.stmt.date") },
        { key: "doc", label: tsh(locale, "sh.d.stmt.document") },
        { key: "ref", label: tsh(locale, "sh.d.stmt.ref") },
        { key: "purchases", label: tsh(locale, "sh.d.stmt.purchases"), align: "end" },
        { key: "payments", label: tsh(locale, "sh.d.stmt.payments"), align: "end" },
        { key: "balance", label: tsh(locale, "sh.d.stmt.balance"), align: "end" },
      ],
      rows: statements.flatMap((s) => [
        {
          cells: {
            date: "",
            doc: `${tsh(locale, "sh.d.stmt.opening")} (${s.currency})`,
            ref: "",
            purchases: "",
            payments: "",
            balance: formatMoney(s.opening, s.currency, locale),
          },
        },
        ...s.entries.map((e) => ({
          cells: {
            date: formatIsoDate(e.date, locale),
            doc: `${tsh(locale, `sh.kind.${e.kind}` as SuppliersHubKey)} ${e.number}`,
            ref: e.refNumber ?? "",
            purchases: e.purchases ? formatMoney(e.purchases, s.currency, locale) : "",
            payments: e.payments ? formatMoney(e.payments, s.currency, locale) : "",
            balance: formatMoney(e.balance, s.currency, locale),
          },
        })),
        {
          cells: {
            date: "",
            doc: `${tsh(locale, "sh.d.stmt.closing")} (${s.currency})`,
            ref: "",
            purchases: formatMoney(s.purchases, s.currency, locale),
            payments: formatMoney(s.payments, s.currency, locale),
            balance: formatMoney(s.closing, s.currency, locale),
          },
        },
      ]),
      totals: statements.map((s) => ({ label: `${tsh(locale, "sh.d.stmt.closing")} ${s.currency}`, value: formatMoney(s.closing, s.currency, locale) })),
      fileStem: `supplier-statement-${supplier.code}-${to}`,
    };
  }

  return (
    <TableCard
      title={tsh(locale, "sh.d.stmt.title")}
      icon={ScrollText}
      action={
        <div className="flex flex-wrap items-end gap-2">
          <RangeInputs from={from} to={to} onFrom={onFrom} onTo={onTo} />
          <DocumentExportMenu getModel={getModel} disabled={statements.length === 0} compact align="end" />
        </div>
      }
    >
      {statements.length === 0 ? (
        <HubEmptyState icon={ScrollText} label={tsh(locale, "sh.d.stmt.empty")} />
      ) : (
        <div className="flex flex-col divide-y-4 divide-[var(--am-surface-page)]">
          {statements.map((s) => {
            const tone =
              s.closing > 0.009 ? "text-[var(--am-blue-700)]" : s.closing < -0.009 ? "text-[var(--am-success-600)]" : "text-[var(--am-text-primary)]";
            return (
              <section key={s.currency} aria-label={s.currency}>
                <div className="grid grid-cols-2 gap-2 border-b border-[var(--am-border-default)] p-3 sm:grid-cols-4">
                  {(
                    [
                      ["sh.d.stmt.opening", s.opening, ""],
                      ["sh.d.stmt.purchases", s.purchases, "text-[var(--am-text-primary)]"],
                      ["sh.d.stmt.payments", s.payments, "text-[var(--am-success-600)]"],
                      ["sh.d.stmt.closing", s.closing, tone],
                    ] as const
                  ).map(([k, v, cls]) => (
                    <div key={k} className="rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2">
                      <p className="text-[11px] font-semibold text-[var(--am-text-muted)]">
                        {tsh(locale, k)} · {s.currency}
                      </p>
                      <p className={cn("text-[15px] font-extrabold tabular-nums", cls || "text-[var(--am-text-primary)]")} dir="ltr">
                        {formatMoney(v, s.currency, locale)}
                      </p>
                    </div>
                  ))}
                </div>
                <ScrollTable minWidth="720px">
                  <THead>
                    <th className={TH}>{tsh(locale, "sh.d.stmt.date")}</th>
                    <th className={TH}>{tsh(locale, "sh.d.stmt.document")}</th>
                    <th className={TH}>{tsh(locale, "sh.d.stmt.ref")}</th>
                    <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.stmt.purchases")}</th>
                    <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.stmt.payments")}</th>
                    <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.stmt.balance")}</th>
                  </THead>
                  <tbody>
                    <tr className="bg-[color-mix(in_srgb,var(--am-blue-700)_3%,var(--am-surface-raised))] font-semibold">
                      <td className={TD} dir="ltr">
                        {formatIsoDate(from, locale)}
                      </td>
                      <td className={TD} colSpan={4}>
                        {tsh(locale, "sh.d.stmt.opening")}
                      </td>
                      <td className={NUM} dir="ltr">
                        {formatMoney(s.opening, s.currency, locale)}
                      </td>
                    </tr>
                    {s.entries.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-6 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                          {tsh(locale, "sh.d.stmt.periodEmpty")}
                        </td>
                      </tr>
                    ) : (
                      s.entries.map((e) => (
                        <tr key={`${e.kind}-${e.id}`} className="border-t border-[var(--am-border-default)]">
                          <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                            {formatIsoDate(e.date, locale)}
                          </td>
                          <td className={TD}>
                            <span className="me-1.5 text-[var(--am-text-secondary)]">{tsh(locale, `sh.kind.${e.kind}` as SuppliersHubKey)}</span>
                            <DocLink href={e.kind === "invoice" ? purchaseInvoiceDetailsHref(e.id) : receiptPaymentDetailsHref(e.id)}>{e.number}</DocLink>
                          </td>
                          <td className={cn(TD, "font-mono text-[var(--am-text-secondary)]")} dir="ltr">
                            {e.refNumber ?? (e.kind === "payment" ? tsh(locale, "sh.d.unallocated") : "—")}
                          </td>
                          <td className={NUM} dir="ltr">
                            {e.purchases ? formatMoney(e.purchases, s.currency, locale) : "—"}
                          </td>
                          <td className={cn(NUM, "text-[var(--am-success-600)]")} dir="ltr">
                            {e.payments ? formatMoney(e.payments, s.currency, locale) : "—"}
                          </td>
                          <td className={cn(NUM, "font-bold")} dir="ltr">
                            {formatMoney(e.balance, s.currency, locale)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]">
                      <td className={TD} dir="ltr">
                        {formatIsoDate(to, locale)}
                      </td>
                      <td className={TD} colSpan={2}>
                        {tsh(locale, "sh.d.stmt.closing")}
                      </td>
                      <td className={NUM} dir="ltr">
                        {formatMoney(s.purchases, s.currency, locale)}
                      </td>
                      <td className={NUM} dir="ltr">
                        {formatMoney(s.payments, s.currency, locale)}
                      </td>
                      <td className={cn(NUM, tone)} dir="ltr">
                        {formatMoney(s.closing, s.currency, locale)}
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

/* ─────────────────────────── Aging tab ─────────────────────────── */

function AgingTab({ profile }: { profile: SupplierProfile }) {
  const { locale } = useLocale();
  const open = profile.invoices
    .filter((i) => i.status === "posted" && i.outstanding > 0.009)
    .sort((a, b) => b.daysOverdue - a.daysOverdue || a.dueDate.localeCompare(b.dueDate));
  const hasAging = profile.aging.some((a) => a.invoiceCount > 0);
  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <DashboardCard
        title={tsh(locale, "sh.d.aging.summary")}
        icon={<Hourglass className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto"
        bodyClassName="flex flex-col p-3.5"
        action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tsh(locale, "sh.aging.basis")}</span>}
      >
        {hasAging ? <ApAgingBars aging={profile.aging} compact /> : <HubEmptyState icon={Hourglass} label={tsh(locale, "sh.aging.empty")} tone="green" />}
      </DashboardCard>
      <TableCard title={tsh(locale, "sh.d.aging.byInvoice")} icon={AlarmClock}>
        {open.length === 0 ? (
          <HubEmptyState icon={AlarmClock} label={tsh(locale, "sh.aging.empty")} tone="green" />
        ) : (
          <ScrollTable minWidth="720px">
            <THead>
              <th className={TH}>{tsh(locale, "sh.d.col.invoice")}</th>
              <th className={TH}>{tsh(locale, "sh.d.col.date")}</th>
              <th className={TH}>{tsh(locale, "sh.d.col.due")}</th>
              <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.overdue")}</th>
              <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.outstanding")}</th>
              <th className={TH}>{tsh(locale, "sh.table.aging")}</th>
              <th className={TH}>
                <span className="sr-only">{tsh(locale, "sh.table.actions")}</span>
              </th>
            </THead>
            <tbody>
              {open.map((i) => (
                <tr key={i.id} className="border-t border-[var(--am-border-default)]">
                  <td className={TD}>
                    <DocLink href={purchaseInvoiceDetailsHref(i.id)}>{i.number}</DocLink>
                  </td>
                  <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                    {formatIsoDate(i.date, locale)}
                  </td>
                  <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                    {formatIsoDate(i.dueDate, locale)}
                  </td>
                  <td className={cn(NUM, i.daysOverdue > 0 ? "font-bold text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")}>
                    {i.daysOverdue > 0 ? formatCount(i.daysOverdue, locale) : "—"}
                  </td>
                  <td className={cn(NUM, "font-bold text-[var(--am-blue-700)]")} dir="ltr">
                    {formatMoney(i.outstanding, i.currency, locale)}
                  </td>
                  <td className={TD}>
                    <ApAgingBadge bucket={i.bucket} />
                  </td>
                  <td className={cn(TD, "text-end")}>
                    <Link
                      href={receiptsPaymentsHref({ create: "payment", purchaseInvoiceId: i.id })}
                      className="am-focus-ring inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-bold text-[var(--am-success-600)] hover:underline"
                    >
                      <Wallet className="size-3.5" aria-hidden />
                      {tsh(locale, "sh.d.payInvoice")}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </ScrollTable>
        )}
      </TableCard>
    </div>
  );
}

/* ─────────────────────────── Price history tab (TA2-SPH) ─────────────────────────── */

function PricesTab({ rows, canSee }: { rows: SupplierPriceHistoryRow[]; canSee: boolean }) {
  const { locale } = useLocale();
  const items = useItems();
  const [itemId, setItemId] = useState("all");
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i] as const)), [items]);
  const itemName = (id: string, code: string) => {
    const it = itemsById.get(id);
    if (!it) return code;
    return (locale === "ar" ? it.nameAr || it.nameEn : it.nameEn || it.nameAr) || code;
  };
  const options = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of rows) if (!seen.has(r.itemId)) seen.set(r.itemId, r.itemCode);
    return [
      { id: "all", label: tsh(locale, "sh.d.prices.allItems") },
      ...[...seen.entries()].map(([id, code]) => ({ id, label: itemName(id, code), secondary: code, keywords: code })),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, locale, itemsById]);
  const visible = itemId === "all" ? rows : rows.filter((r) => r.itemId === itemId);
  const stats = summarizeSupplierPriceHistory(visible);
  const money = (v: number | null, currency: "USD" | "EGP" | "mixed") =>
    v == null ? "—" : currency === "mixed" ? "—" : formatMoney(v, currency, locale);

  return (
    <TableCard
      title={tsh(locale, "sh.d.prices.title")}
      icon={LineChart}
      action={
        rows.length > 0 && canSee ? (
          <SearchableEntitySelect
            label={tsh(locale, "sh.d.col.item")}
            className="w-full sm:w-[16rem]"
            value={itemId}
            onChange={setItemId}
            options={options}
          />
        ) : null
      }
    >
      <p className="border-b border-[var(--am-border-default)] px-3.5 py-2 text-[11.5px] text-[var(--am-text-secondary)]">
        {tsh(locale, "sh.d.prices.note")}
      </p>
      {!canSee ? (
        <HubEmptyState icon={LineChart} label={tsh(locale, "sh.masked")} />
      ) : rows.length === 0 ? (
        <HubEmptyState icon={LineChart} label={tsh(locale, "sh.d.prices.empty")} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 border-b border-[var(--am-border-default)] p-3 sm:grid-cols-5">
            {(
              [
                ["sh.d.prices.last", stats.last ? formatMoney(stats.last.unitPrice, stats.last.currency, locale) : "—"],
                ["sh.d.prices.min", money(stats.min, stats.currency)],
                ["sh.d.prices.max", money(stats.max, stats.currency)],
                ["sh.d.prices.avg", money(stats.avg, stats.currency)],
                ["sh.d.prices.count", formatCount(stats.count, locale)],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2">
                <p className="text-[11px] font-semibold text-[var(--am-text-muted)]">{tsh(locale, k)}</p>
                <p className="text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {v}
                </p>
              </div>
            ))}
          </div>
          {stats.currency === "mixed" ? (
            <p className="px-3.5 pt-2 text-[11.5px] font-medium text-[var(--am-warning-600)]">{tsh(locale, "sh.d.prices.mixed")}</p>
          ) : null}
          <ScrollTable minWidth="760px">
            <THead>
              <th className={TH}>{tsh(locale, "sh.d.col.date")}</th>
              <th className={TH}>{tsh(locale, "sh.d.col.item")}</th>
              <th className={TH}>{tsh(locale, "sh.d.col.source")}</th>
              <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.qty")}</th>
              <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.unitPrice")}</th>
            </THead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id} className="border-t border-[var(--am-border-default)]">
                  <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                    {formatIsoDate(r.effectiveDate, locale)}
                  </td>
                  <td className={TD}>
                    <Link href={itemDetailsHref(r.itemCode)} className="am-focus-ring group block min-w-0">
                      <span className="block max-w-[18rem] truncate font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)] group-hover:underline">
                        {itemName(r.itemId, r.itemCode)}
                      </span>
                      <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                        {r.itemCode}
                      </span>
                    </Link>
                  </td>
                  <td className={TD}>
                    <span className="me-1.5 text-[var(--am-text-secondary)]">{tsh(locale, `sh.d.src.${r.source}` as SuppliersHubKey)}</span>
                    <span className="font-mono text-[12px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                      {r.sourceDocumentNumber}
                    </span>
                  </td>
                  <td className={NUM} dir="ltr">
                    {formatCount(r.quantity, locale)}
                  </td>
                  <td className={cn(NUM, "font-bold text-[var(--am-blue-700)]")} dir="ltr">
                    {formatMoney(r.unitPrice, r.currency, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </ScrollTable>
        </>
      )}
    </TableCard>
  );
}

/* ─────────────────────────── Items tab ─────────────────────────── */

function ItemsTab({ profile, supplierId, canSee }: { profile: SupplierProfile; supplierId: string; canSee: boolean }) {
  const { locale } = useLocale();
  return (
    <div className="flex flex-col gap-3">
      <TableCard
        title={tsh(locale, "sh.d.items.supplied")}
        icon={Package}
        action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tsh(locale, "sh.usdEq")}</span>}
      >
        {profile.items.length === 0 ? (
          <HubEmptyState icon={Package} label={tsh(locale, "sh.d.noItems")} />
        ) : (
          <ScrollTable minWidth="760px">
            <THead>
              <th className={TH}>{tsh(locale, "sh.d.col.item")}</th>
              <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.qty")}</th>
              <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.value")}</th>
              <th className={cn(TH, "text-end")}>{tsh(locale, "sh.d.col.lastPrice")}</th>
              <th className={cn(TH, "text-center")}>{tsh(locale, "sh.d.col.invoices")}</th>
              <th className={TH}>{tsh(locale, "sh.d.col.lastDate")}</th>
            </THead>
            <tbody>
              {profile.items.map((i) => (
                <tr key={i.itemId} className="border-t border-[var(--am-border-default)]">
                  <td className={TD}>
                    <Link href={itemDetailsHref(i.itemCode)} className="am-focus-ring group block min-w-0">
                      <span className="block max-w-[20rem] truncate font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)] group-hover:underline">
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
                  <td className={cn(NUM, "font-bold text-[var(--am-blue-700)]")} dir="ltr">
                    {formatMoney(i.value, "USD", locale)}
                  </td>
                  <td className={NUM} dir="ltr">
                    {canSee ? formatMoney(i.lastUnitPrice, i.lastCurrency, locale) : tsh(locale, "sh.masked")}
                  </td>
                  <td className={cn(TD, "text-center tabular-nums")}>{formatCount(i.invoiceCount, locale)}</td>
                  <td className={cn(TD, "whitespace-nowrap")} dir="ltr">
                    {formatIsoDate(i.lastDate, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </ScrollTable>
        )}
      </TableCard>
      <SupplierRelatedItemsPanel supplierId={supplierId} locale={locale} />
    </div>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

function SupplierDetailsInner({ supplierId }: { supplierId: string }) {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const mounted = useClientMounted();
  const hydrated = useSuppliersHydrated();
  const suppliers = useSuppliers();
  const invoices = usePurchaseInvoices();
  const orders = usePurchaseOrders();
  const vouchers = useReceiptsPayments();
  const rates = useExchangeRates();
  const itemLinks = useItemSupplierLinks();
  const ready = mounted && hydrated;
  const canSeePrices = mounted ? canViewCostClass("supplier_commercial") : false;

  const [tab, setTab] = useState<SupplierTab>(() => parseTab(searchParams.get("tab")));
  const [dialog, setDialog] = useState<SupplierDialogKind | null>(null);
  const today = todayIsoDate();
  const [from, setFrom] = useState(`${today.slice(0, 4)}-01-01`);
  const [to, setTo] = useState(today);

  const supplier = ready ? suppliers.find((s) => s.id === supplierId) : undefined;

  const profile = useMemo(
    () => (ready && supplier ? buildSupplierProfile(supplier.id) : null),
    // Store snapshots: recompute on any document change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, supplier, invoices, orders, vouchers, rates],
  );
  const statements = useMemo(
    () => (ready && supplier ? buildSupplierStatement(supplier.id, { from, to }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, supplier, from, to, invoices, vouchers],
  );
  const priceRows = useMemo(
    () => (ready && supplier ? listSupplierPriceHistory({ supplierId: supplier.id }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, supplier, invoices, orders],
  );
  const linkedItemCount = itemLinks.filter((l) => l.supplierId === supplierId).length;

  function selectTab(next: SupplierTab) {
    setTab(next);
    router.replace(supplierDetailsHref(supplierId, next === "overview" ? undefined : { tab: next }), { scroll: false });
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

  if (!supplier || !profile) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <HubEmptyState icon={Building2} label={tsh(locale, "sh.d.notFound")} />
        <p className="text-center font-mono text-[12px] text-[var(--am-text-secondary)]" dir="ltr">
          {supplierId}
        </p>
        <Link href="/suppliers" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tsh(locale, "sh.d.back")}
        </Link>
      </PageFrame>
    );
  }

  const name = supplierName(supplier, locale);
  const active = supplier.status === "active";
  const out = splitParts(profile.outstanding, locale);
  const overdue = splitParts(profile.overdue, locale);
  const advanceOnly = hasAmount(profile.advance) && !hasAmount(profile.outstanding);
  const openValue = splitParts({ USD: profile.openOrders.USD, EGP: profile.openOrders.EGP }, locale);
  const pastDueCount = profile.invoices.filter((i) => i.daysOverdue > 0).length;

  const kpis = [
    {
      id: "outstanding",
      icon: Scale,
      tone: hasAmount(profile.overdue) ? ("red" as const) : advanceOnly ? ("green" as const) : ("blue" as const),
      label: tsh(locale, advanceOnly ? "sh.d.kpi.advance" : "sh.d.kpi.outstanding"),
      value: advanceOnly ? splitParts(profile.advance, locale).primary : out.primary,
      footer: out.secondary
        ? `+ ${out.secondary}`
        : hasAmount(profile.outstanding)
          ? tsh(locale, "sh.kpi.outstandingFoot")
          : tsh(locale, "sh.d.kpi.settled"),
    },
    {
      id: "purchased",
      icon: ShoppingCart,
      tone: "purple" as const,
      label: tsh(locale, "sh.d.kpi.purchased"),
      value: splitParts(profile.purchased, locale).primary,
      footer: `${formatCount(profile.invoiceCount, locale)} ${tsh(locale, "sh.d.kpi.invoices")}`,
    },
    {
      id: "paid",
      icon: Wallet,
      tone: "green" as const,
      label: tsh(locale, "sh.d.kpi.paid"),
      value: splitParts(profile.paid, locale).primary,
      footer: `${formatCount(profile.paymentCount, locale)} ${tsh(locale, "sh.d.kpi.payments")}`,
    },
    {
      id: "overdue",
      icon: AlarmClock,
      tone: "red" as const,
      label: tsh(locale, "sh.d.kpi.overdue"),
      value: overdue.primary,
      footer: overdue.secondary
        ? `+ ${overdue.secondary}`
        : `${formatCount(pastDueCount, locale)} ${tsh(locale, "sh.d.kpi.invoices")}`,
    },
    {
      id: "orders",
      icon: ClipboardList,
      tone: "orange" as const,
      label: tsh(locale, "sh.d.kpi.openOrders"),
      value: formatCount(profile.openOrders.count, locale),
      footer: `${openValue.primary}${openValue.secondary ? ` + ${openValue.secondary}` : ""} ${tsh(locale, "sh.kpi.openOrdersFoot")}`,
    },
    {
      id: "last",
      icon: CalendarClock,
      tone: "blue" as const,
      label: tsh(locale, "sh.d.kpi.last"),
      value: profile.lastTransaction ? formatIsoDate(profile.lastTransaction, locale) : "—",
      footer:
        profile.averagePaymentDays != null
          ? `${tsh(locale, "sh.d.kpi.avgDays")}: ${formatCount(profile.averagePaymentDays, locale)} ${tsh(locale, "sh.d.days")}`
          : profile.lastTransaction
            ? `${formatCount(profile.orderCount, locale)} ${tsh(locale, "sh.d.kpi.orders")}`
            : tsh(locale, "sh.d.kpi.lastNone"),
    },
  ];

  const counts: Partial<Record<SupplierTab, number>> = {
    orders: profile.orderCount,
    invoices: profile.invoices.length,
    payments: profile.paymentCount,
    aging: profile.invoices.filter((i) => i.status === "posted" && i.outstanding > 0.009).length,
    prices: priceRows.length,
    items: profile.items.length || linkedItemCount,
  };

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link
                href="/suppliers"
                className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tsh(locale, "sh.d.back")}
              </Link>
            }
            title={name}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span dir="ltr" className="font-bold text-white">
                  {supplier.code}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                    active ? "bg-emerald-400/20 text-emerald-100" : "bg-white/15 text-white/80",
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", active ? "bg-emerald-300" : "bg-white/60")} aria-hidden />
                  {tsh(locale, active ? "sh.status.active" : "sh.status.inactive")}
                </span>
                <span className="inline-flex items-center gap-1 text-white/80">
                  <CountryFlag code={supplier.countryCode} className="size-3.5" />
                  {countryName(supplier.countryCode, locale)}
                </span>
                <span className="text-white/70">· {ts(locale, `suppliers.category.${supplier.category}` as SupplierKey)}</span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-[20px] font-bold text-white ring-2 ring-white/30 lg:size-14 lg:text-[22px]">
                {name.trim().charAt(0).toUpperCase()}
              </span>
            }
            actions={
              <>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog("edit")} aria-label={tsh(locale, "sh.d.edit")}>
                  <Pencil className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tsh(locale, "sh.d.edit")}</span>
                </button>
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={() => setDialog("status")}
                  aria-label={tsh(locale, active ? "sh.d.deactivate" : "sh.d.activate")}
                >
                  <Power className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tsh(locale, active ? "sh.d.deactivate" : "sh.d.activate")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog("remove")} aria-label={tsh(locale, "sh.d.delete")}>
                  <Trash2 className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tsh(locale, "sh.d.delete")}</span>
                </button>
                <Link
                  href={`/receipts-payments?create=payment&party=${encodeURIComponent(supplier.id)}`}
                  className={BANNER_GHOST_BUTTON_CLASS}
                  aria-label={tsh(locale, "sh.d.pay")}
                >
                  <Wallet className="size-3.5" aria-hidden />
                  <span className="hidden sm:inline">{tsh(locale, "sh.d.pay")}</span>
                </Link>
                {active ? (
                  <Link href={purchaseInvoicesHref({ create: true })} className={BANNER_BUTTON_CLASS} aria-label={tsh(locale, "sh.d.newInvoice")}>
                    <ReceiptText className="size-3.5" aria-hidden />
                    <span className="hidden sm:inline">{tsh(locale, "sh.d.newInvoice")}</span>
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

        {!active ? <HubNotice icon={CircleAlert}>{tsh(locale, "sh.d.inactiveNote")}</HubNotice> : null}
        {profile.fxMissing > 0 ? (
          <HubNotice icon={CircleAlert}>
            {tsh(locale, "sh.fxMissing")} ({formatCount(profile.fxMissing, locale)})
          </HubNotice>
        ) : null}

        <div
          role="tablist"
          aria-label={name}
          className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)] [scrollbar-width:thin]"
        >
          {TABS.map(({ id, icon: Icon }) => {
            const selected = tab === id;
            const count = counts[id];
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
                {tsh(locale, `sh.d.tab.${id}` as SuppliersHubKey)}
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

        <div className="relative z-[1]" dir={dir} role="tabpanel">
          {tab === "overview" ? <OverviewTab supplier={supplier} profile={profile} /> : null}
          {tab === "profile" ? <ProfileTab supplier={supplier} onEdit={() => setDialog("edit")} /> : null}
          {tab === "orders" ? <OrdersTab profile={profile} active={active} /> : null}
          {tab === "invoices" ? <InvoicesTab profile={profile} active={active} /> : null}
          {tab === "payments" ? <PaymentsTab profile={profile} supplierId={supplier.id} /> : null}
          {tab === "statement" ? (
            <StatementTab supplier={supplier} statements={statements} from={from} to={to} onFrom={setFrom} onTo={setTo} />
          ) : null}
          {tab === "aging" ? <AgingTab profile={profile} /> : null}
          {tab === "prices" ? <PricesTab rows={priceRows} canSee={canSeePrices} /> : null}
          {tab === "items" ? <ItemsTab profile={profile} supplierId={supplier.id} canSee={canSeePrices} /> : null}
          {tab === "documents" ? (
            <TableCard title={tsh(locale, "sh.d.tab.documents")} icon={FolderOpen}>
              <div className="p-3 sm:p-4">
                <SupplierDocumentsPanel
                  supplierId={supplier.id}
                  locale={locale}
                  onToast={(message, tone) => toast.push(message, tone === "error" ? "error" : "success")}
                />
              </div>
            </TableCard>
          ) : null}
          {tab === "activity" ? (
            <TableCard title={tsh(locale, "sh.d.tab.activity")} icon={Activity}>
              <div className="p-3 sm:p-4">
                <SupplierActivityPanel supplier={supplier} locale={locale} />
              </div>
            </TableCard>
          ) : null}
        </div>
      </div>

      <SupplierDialogs kind={dialog} supplierId={supplier.id} onClose={() => setDialog(null)} onDeleted={() => router.push("/suppliers")} />
    </PageFrame>
  );
}

export function SupplierDetailsView({ supplierId }: { supplierId: string }) {
  return (
    <ToastProvider>
      <SupplierDetailsInner supplierId={supplierId} />
    </ToastProvider>
  );
}
