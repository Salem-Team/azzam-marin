"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  CreditCard,
  Download,
  FilePenLine,
  FilePlus2,
  FileStack,
  Hourglass,
  PackageCheck,
  PieChart as PieIcon,
  Plus,
  Receipt,
  Repeat2,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Table2,
  Truck,
  Upload,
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
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { PurchaseInvoiceCreateDialog } from "@/components/purchasing/purchase-invoice-create-dialog";
import { SupplierPaymentDialog } from "@/components/purchasing/supplier-payment-dialog";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import {
  publishTransactionFeedback,
  TransactionFeedbackHistoryButton,
} from "@/components/ui/transaction-feedback";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { purchaseInvoiceErrorMessage } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { tpi, type PurchaseInvoicesHubKey } from "@/i18n/purchase-invoices-hub";
import { useStaleFormGuard } from "@/hooks/use-stale-form-guard";
import { useApprovalRequests, useApprovalRules } from "@/lib/approvals-store";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { buildPurchaseInvoiceDocument } from "@/lib/build-document-models";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatEgp, formatEgpCompact, formatIsoDate, formatMoney } from "@/lib/format";
import { useGoodsReceipts } from "@/lib/goods-receipts-store";
import { useItems } from "@/lib/items-store";
import { getPurchaseInvoiceLinesCsvTemplate } from "@/lib/purchase-invoice-lines-csv";
import {
  buildPurchaseInvoicesDashboard,
  purchaseInvoiceApproval,
  purchaseInvoiceCanPost,
  purchaseInvoiceOverdueDays,
  purchaseInvoicePaymentState,
  purchaseInvoiceReceiveState,
  purchaseInvoiceRemaining,
  type PiApprovalState,
  type PiPaymentState,
  type PiReceiveState,
  type PurchaseInvoicesDashboard,
} from "@/lib/purchase-invoices-hub";
import {
  postPurchaseInvoice,
  purchaseInvoiceCanReceiveGoods,
  purchaseInvoiceTotal,
  PurchaseInvoiceError,
  PURCHASE_INVOICES_STORAGE_KEY,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import { getPurchaseOrderById, usePurchaseOrders } from "@/lib/purchase-orders-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  goodsReceiptsHref,
  purchaseInvoiceDetailsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import { createSubmitLock } from "@/lib/submit-lock";
import { getSupplierById, useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import { nothingToExportTitle } from "@/i18n/ui-reasons";
import { dateTimeFormat } from "@/lib/intl-cache";

/* ─────────────────────────── Shared helpers ─────────────────────────── */

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

export const PI_STATUS_TONE: Record<PurchaseInvoiceRecord["status"], StatusTone> = {
  draft: "pending",
  posted: "approved",
  void: "out",
};

export const PI_PAYMENT_TONE: Record<PiPaymentState, StatusTone> = {
  draft: "inventory",
  unpaid: "pending",
  partial: "inTransit",
  paid: "approved",
  void: "out",
};

export const PI_RECEIVE_TONE: Record<PiReceiveState, StatusTone> = {
  na: "inventory",
  pending: "pending",
  partial: "inTransit",
  done: "approved",
};

export const PI_APPROVAL_TONE: Record<Exclude<PiApprovalState, "not_required">, StatusTone> = {
  required: "low",
  pending: "pending",
  approved: "approved",
  rejected: "out",
};

const MIX_COLORS: Record<PiPaymentState, string> = {
  paid: AM_CHART_PALETTE.positive,
  partial: AM_CHART_PALETTE.primary,
  unpaid: AM_CHART_PALETTE.warning,
  draft: AM_CHART_PALETTE.muted,
  void: AM_CHART_PALETTE.negative,
};

const AGING_COLORS = [
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.warning,
  "color-mix(in srgb, var(--am-chart-warning) 55%, var(--am-chart-negative))",
  AM_CHART_PALETTE.negative,
];

export function supplierName(id: string, locale: Locale): string {
  const s = getSupplierById(id);
  if (!s) return id;
  return locale === "ar" ? s.nameAr || s.nameEn : s.nameEn || s.nameAr;
}

function dueLabel(days: number, locale: Locale) {
  if (days > 0) return tpi(locale, "pih.due.overdue", { n: formatCount(days, locale) });
  if (days === 0) return tpi(locale, "pih.due.today");
  return tpi(locale, "pih.due.in", { n: formatCount(-days, locale) });
}

const EMPTY_DASH: PurchaseInvoicesDashboard = buildPurchaseInvoicesDashboard([], null);

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ dash }: { dash: PurchaseInvoicesDashboard }) {
  const { locale } = useLocale();
  const tiles = [
    {
      id: "purchases",
      icon: Receipt,
      tone: "blue" as const,
      label: tpi(locale, "pih.kpi.purchases"),
      value: formatEgp(dash.purchasesEgp, locale),
      footer: `${tpi(locale, "pih.kpi.purchasesFoot")} · ${formatCount(dash.postedCount, locale)}`,
    },
    {
      id: "outstanding",
      icon: Wallet,
      tone: "purple" as const,
      label: tpi(locale, "pih.kpi.outstanding"),
      value: formatEgp(dash.outstandingEgp, locale),
      footer: tpi(locale, "pih.kpi.outstandingFoot"),
      href: "/supplier-balances",
    },
    {
      id: "overdue",
      icon: CircleAlert,
      tone: dash.overdueCount > 0 ? ("red" as const) : ("green" as const),
      label: tpi(locale, "pih.kpi.overdue"),
      value: formatEgp(dash.overdueEgp, locale),
      footer: `${formatCount(dash.overdueCount, locale)} ${tpi(locale, "pih.kpi.overdueFoot")}`,
    },
    {
      id: "paid",
      icon: CheckCircle2,
      tone: "green" as const,
      label: tpi(locale, "pih.kpi.paid"),
      value: formatEgp(dash.paidEgp, locale),
      footer: tpi(locale, "pih.kpi.paidFoot"),
    },
    {
      id: "drafts",
      icon: FilePenLine,
      tone: "orange" as const,
      label: tpi(locale, "pih.kpi.drafts"),
      value: formatCount(dash.draftCount, locale),
      footer:
        dash.awaitingApprovalCount > 0
          ? `${formatCount(dash.awaitingApprovalCount, locale)} ${tpi(locale, "pih.approval.required")}`
          : `${tpi(locale, "pih.kpi.draftsFoot")} · ${formatEgpCompact(dash.draftValueEgp, locale)}`,
    },
    {
      id: "receiving",
      icon: Truck,
      tone: "blue" as const,
      label: tpi(locale, "pih.kpi.receiving"),
      value: formatCount(dash.pendingReceiveCount, locale),
      footer: tpi(locale, "pih.kpi.receivingFoot"),
      href: "/goods-receipts",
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

function TrendCard({ dash }: { dash: PurchaseInvoicesDashboard }) {
  const { locale } = useLocale();
  const data = useMemo(
    () =>
      dash.trend.map((p) => ({
        ...p,
        label:
          dash.trendGranularity === "day"
            ? dateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
                day: "numeric",
                month: "short",
                numberingSystem: "latn",
              }).format(new Date(`${p.key}T12:00:00Z`))
            : dateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
                month: "short",
                year: "2-digit",
                numberingSystem: "latn",
              }).format(new Date(`${p.key}-15T12:00:00Z`)),
      })),
    [dash.trend, dash.trendGranularity, locale],
  );
  const hasData = dash.trend.some((p) => p.posted > 0 || p.draft > 0);
  return (
    <DashboardCard
      title={tpi(locale, "pih.trend.title")}
      icon={<BarChart3 className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={
        <span className="flex items-center gap-2.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full" style={{ background: AM_CHART_PALETTE.primary }} aria-hidden />
            {tpi(locale, "pih.trend.posted")}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full" style={{ background: AM_CHART_PALETTE.benchmark }} aria-hidden />
            {tpi(locale, "pih.trend.draft")}
          </span>
        </span>
      }
    >
      {!hasData ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[28, 46, 34, 62, 50, 74].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tpi(locale, "pih.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }} barCategoryGap="22%">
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
                tickFormatter={(v: number) => formatEgpCompact(v, locale)}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={locale === "ar" ? 84 : 64}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 6%, transparent)" }}
                formatter={(value, name) => [
                  formatEgp(Number(value), locale),
                  name === "posted" ? tpi(locale, "pih.trend.posted") : tpi(locale, "pih.trend.draft"),
                ]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Bar dataKey="posted" stackId="pi" fill={AM_CHART_PALETTE.primary} maxBarSize={28} />
              <Bar dataKey="draft" stackId="pi" fill={AM_CHART_PALETTE.benchmark} radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Payment mix ─────────────────────────── */

function PaymentMixCard({ dash }: { dash: PurchaseInvoicesDashboard }) {
  const { locale } = useLocale();
  const slices = dash.paymentMix
    .filter((m) => m.count > 0)
    .map((m) => ({
      id: m.state,
      name: tpi(locale, `pih.pay.${m.state}` as PurchaseInvoicesHubKey),
      value: m.count,
      color: MIX_COLORS[m.state],
      amount: m.amountEgp,
    }));
  return (
    <DashboardCard
      title={tpi(locale, "pih.mix.title")}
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
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tpi(locale, "pih.mix.empty")}</p>
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: <span dir="ltr">{formatCount(s.value, locale)}</span>,
          }))}
          centerPrimary={formatCount(dash.count, locale)}
          centerSecondary={tpi(locale, "pih.mix.center")}
          tooltipFormatter={(value, _name, payload) =>
            `${formatCount(value, locale)} · ${formatEgp((payload as unknown as { amount: number }).amount ?? 0, locale)}`
          }
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Aging ─────────────────────────── */

function AgingCard({ dash }: { dash: PurchaseInvoicesDashboard }) {
  const { locale } = useLocale();
  const max = Math.max(...dash.aging.map((a) => a.amountEgp), 1);
  return (
    <DashboardCard
      title={tpi(locale, "pih.aging.title")}
      icon={<Scale className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5"
      href="/supplier-balances"
      hrefLabel={tpi(locale, "pih.aging.title")}
    >
      {dash.outstandingEgp <= 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]">
            <CheckCircle2 className="size-5" aria-hidden />
          </span>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tpi(locale, "pih.aging.empty")}</p>
        </div>
      ) : (
        <>
          {dash.aging.map((a, i) => (
            <div key={a.bucket}>
              <div className="flex items-baseline justify-between gap-2 text-[12px]">
                <span className="font-medium text-[var(--am-text-secondary)]">
                  {tpi(locale, `pih.aging.${a.bucket}` as PurchaseInvoicesHubKey)}
                  {a.count > 0 ? (
                    <span className="ms-1 text-[10.5px] text-[var(--am-text-muted)]" dir="ltr">
                      ({formatCount(a.count, locale)})
                    </span>
                  ) : null}
                </span>
                <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {formatEgp(a.amountEgp, locale)}
                </span>
              </div>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${(a.amountEgp / max) * 100}%`, background: AGING_COLORS[i] }}
                />
              </span>
            </div>
          ))}
          <div className="mt-auto flex items-center justify-between gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-3 py-2.5">
            <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{tpi(locale, "pih.aging.total")}</span>
            <span className="text-[16px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
              {formatEgp(dash.outstandingEgp, locale)}
            </span>
          </div>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Quick actions ─────────────────────────── */

function QuickActionsCard({ onCreate, onConvert }: { onCreate: () => void; onConvert: () => void }) {
  const { locale } = useLocale();
  const actions: { id: string; label: string; icon: typeof Plus; onClick?: () => void; href?: string }[] = [
    { id: "create", label: tpi(locale, "pih.actions.create"), icon: FilePlus2, onClick: onCreate },
    { id: "convert", label: tpi(locale, "pih.actions.convert"), icon: Repeat2, onClick: onConvert },
    { id: "receive", label: tpi(locale, "pih.actions.receive"), icon: PackageCheck, href: "/goods-receipts" },
    { id: "payments", label: tpi(locale, "pih.actions.payments"), icon: CreditCard, href: "/receipts-payments" },
    { id: "balances", label: tpi(locale, "pih.actions.balances"), icon: Wallet, href: "/supplier-balances" },
    { id: "approvals", label: tpi(locale, "pih.actions.approvals"), icon: ShieldCheck, href: "/approvals" },
  ];
  const tileClass = cn(
    "group flex min-h-[74px] min-w-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
  );
  return (
    <DashboardCard
      title={tpi(locale, "pih.actions.title")}
      icon={<Zap className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="h-auto min-h-0"
      bodyClassName="p-3"
    >
      <div className="grid grid-cols-3 gap-2">
        {actions.map((a) => {
          const Icon = a.icon;
          const body = (
            <>
              <Icon className="size-6 shrink-0 text-[var(--am-blue-700)] am-transition-transform group-hover:scale-[1.06]" aria-hidden />
              <span className="line-clamp-2 max-w-full px-0.5 text-[11px] font-bold leading-tight text-[var(--am-text-primary)]">
                {a.label}
              </span>
            </>
          );
          return a.href ? (
            <Link key={a.id} href={a.href} className={tileClass}>
              {body}
            </Link>
          ) : (
            <button key={a.id} type="button" className={tileClass} onClick={a.onClick}>
              {body}
            </button>
          );
        })}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Due list (TA2-SAN due invoices) ─────────────────────────── */

function DueCard({ dash }: { dash: PurchaseInvoicesDashboard }) {
  const { locale } = useLocale();
  const rows = dash.dueRows.slice(0, 6);
  return (
    <DashboardCard
      title={tpi(locale, "pih.due.title")}
      icon={<CalendarClock className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]">
            <CheckCircle2 className="size-5" aria-hidden />
          </span>
          <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">{tpi(locale, "pih.due.empty")}</p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map(({ invoice, remaining, overdueDays }) => {
            const late = overdueDays > 0;
            return (
              <li key={invoice.id}>
                <RecordCardLink
                  href={purchaseInvoiceDetailsHref(invoice.id)}
                  label={`${invoice.number} — ${supplierName(invoice.supplierId, locale)}`}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        "inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]",
                        late
                          ? "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
                          : "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
                      )}
                    >
                      {late ? <CircleAlert className="size-4" aria-hidden /> : <Hourglass className="size-4" aria-hidden />}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                        {supplierName(invoice.supplierId, locale)}
                      </span>
                      <span className="block text-[11px] text-[var(--am-text-muted)]">
                        <span dir="ltr">{invoice.number}</span>
                        {" · "}
                        <span className={late ? "font-semibold text-[var(--am-danger-600)]" : undefined}>
                          {dueLabel(overdueDays, locale)}
                        </span>
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {formatMoney(remaining, invoice.currency, locale)}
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

/* ─────────────────────────── Invoices table ─────────────────────────── */

type StatusFilter = "all" | PurchaseInvoiceRecord["status"];

function RowActions({
  inv,
  onPost,
  onPay,
  onEdit,
}: {
  inv: PurchaseInvoiceRecord;
  onPost: (id: string) => void;
  onPay: (inv: PurchaseInvoiceRecord) => void;
  onEdit: (inv: PurchaseInvoiceRecord) => void;
}) {
  // Reads approvals / receipts / PO stores by invoice — skip compiler memoization.
  "use no memo";
  const { locale } = useLocale();
  const btn =
    "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]";
  const canPost = purchaseInvoiceCanPost(inv);
  const needsApproval = inv.status === "draft" && !canPost;
  return (
    <div className="flex items-center justify-end gap-0.5">
      {inv.status === "draft" ? (
        <button type="button" className={btn} onClick={() => onEdit(inv)} title={tpi(locale, "pih.row.edit")} aria-label={`${tpi(locale, "pih.row.edit")} ${inv.number}`}>
          <FilePenLine className="size-4" aria-hidden />
        </button>
      ) : null}
      {canPost ? (
        <button type="button" className={btn} onClick={() => onPost(inv.id)} title={tpi(locale, "pih.row.post")} aria-label={`${tpi(locale, "pih.row.post")} ${inv.number}`}>
          <Send className="size-4" aria-hidden />
        </button>
      ) : null}
      {needsApproval ? (
        <Link href={purchaseInvoiceDetailsHref(inv.id)} className={btn} title={tpi(locale, "pih.approval.required")} aria-label={`${tpi(locale, "pih.approval.required")} ${inv.number}`}>
          <ShieldCheck className="size-4" aria-hidden />
        </Link>
      ) : null}
      {purchaseInvoiceCanReceiveGoods(inv) ? (
        <Link href={goodsReceiptsHref({ po: inv.purchaseOrderId })} className={btn} title={tpi(locale, "pih.row.receive")} aria-label={`${tpi(locale, "pih.row.receive")} ${inv.number}`}>
          <PackageCheck className="size-4" aria-hidden />
        </Link>
      ) : null}
      {inv.status === "posted" && inv.outstandingAmount > 0.009 ? (
        <button type="button" className={btn} onClick={() => onPay(inv)} title={tpi(locale, "pih.row.pay")} aria-label={`${tpi(locale, "pih.row.pay")} ${inv.number}`}>
          <CreditCard className="size-4" aria-hidden />
        </button>
      ) : null}
      <DocumentExportMenu compact align="end" getModel={() => buildPurchaseInvoiceDocument(inv, locale)} />
    </div>
  );
}

function InvoicesTableCard({
  rows,
  allCount,
  query,
  onQuery,
  status,
  onStatus,
  supplier,
  onSupplier,
  currency,
  onCurrency,
  highlightId,
  getExportModel,
  onCreate,
  onPost,
  onPay,
  onEdit,
}: {
  rows: PurchaseInvoiceRecord[];
  allCount: number;
  query: string;
  onQuery: (v: string) => void;
  status: StatusFilter;
  onStatus: (v: StatusFilter) => void;
  supplier: string;
  onSupplier: (v: string) => void;
  currency: string;
  onCurrency: (v: string) => void;
  highlightId: string;
  getExportModel: () => DocumentExportModel | null;
  onCreate: () => void;
  onPost: (id: string) => void;
  onPay: (inv: PurchaseInvoiceRecord) => void;
  onEdit: (inv: PurchaseInvoiceRecord) => void;
}) {
  // Reads approvals / receipts / PO stores by invoice — skip compiler memoization.
  "use no memo";
  const { locale } = useLocale();
  const suppliers = useSuppliers();

  const totals = rows.reduce(
    (t, inv) => {
      if (inv.status === "void") return t;
      const c = inv.currency;
      t[c].total += purchaseInvoiceTotal(inv);
      t[c].remaining += purchaseInvoiceRemaining(inv);
      t[c].used = true;
      return t;
    },
    { EGP: { total: 0, remaining: 0, used: false }, USD: { total: 0, remaining: 0, used: false } },
  );
  const totalCurrencies = (["EGP", "USD"] as const).filter((c) => totals[c].used);

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 lg:w-auto">
      <div className="relative min-w-0 basis-full sm:basis-auto">
        <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={tpi(locale, "pih.table.search")}
          aria-label={tpi(locale, "pih.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[13rem]"
        />
      </div>
      <div
        role="radiogroup"
        aria-label={tpi(locale, "pih.table.status")}
        className="inline-flex h-8 items-center rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
      >
        {(["all", "draft", "posted", "void"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={status === s}
            onClick={() => onStatus(s)}
            className={cn(
              "am-focus-ring h-full rounded-[5px] px-2 text-[11.5px] font-bold am-transition-colors",
              status === s
                ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
            )}
          >
            {s === "all" ? tpi(locale, "pih.filter.all") : tpi(locale, `pih.status.${s}`)}
          </button>
        ))}
      </div>
      <div className="w-[11rem] min-w-0">
        <SearchableEntitySelect
          label={tpi(locale, "pih.filter.supplier")}
          value={supplier}
          onChange={onSupplier}
          options={[
            { id: "all", label: tpi(locale, "pih.filter.allSuppliers") },
            ...suppliers.map((s) => ({
              id: s.id,
              label: locale === "ar" ? s.nameAr : s.nameEn,
              secondary: s.code,
              keywords: `${s.nameEn} ${s.nameAr} ${s.code}`,
            })),
          ]}
          placeholder={tpi(locale, "pih.filter.allSuppliers")}
          searchPlaceholder={to(locale, "po.supplierSearch")}
          emptyLabel={to(locale, "po.supplierEmpty")}
        />
      </div>
      <div
        role="radiogroup"
        aria-label={tpi(locale, "pih.filter.currency")}
        className="inline-flex h-8 items-center rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
      >
        {(["all", "EGP", "USD"] as const).map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={currency === c}
            onClick={() => onCurrency(c)}
            className={cn(
              "am-focus-ring h-full rounded-[5px] px-2 text-[11.5px] font-bold am-transition-colors",
              currency === c
                ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
            )}
          >
            {c === "all" ? tpi(locale, "pih.filter.all") : c}
          </button>
        ))}
      </div>
      <TransactionFeedbackHistoryButton />
      <DocumentExportMenu getModel={getExportModel} disabled={rows.length === 0} compact align="end" />
    </div>
  );

  const th = "px-2.5 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
  const num = "px-2.5 py-2.5 text-end tabular-nums whitespace-nowrap";

  return (
    <DashboardCard
      title={tpi(locale, "pih.table.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={header}
    >
      {allCount === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
            <FileStack className="size-6" aria-hidden />
          </span>
          <p className="text-[13px] font-medium text-[var(--am-text-secondary)]">{tpi(locale, "pih.table.empty")}</p>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onCreate}>
            <Plus className="size-4" aria-hidden />
            {tpi(locale, "pih.add")}
          </button>
        </div>
      ) : rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tpi(locale, "pih.table.noMatch")}</p>
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[980px] text-[12.5px]">
              <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
                <tr>
                  <th className={th}>{tpi(locale, "pih.table.invoice")}</th>
                  <th className={th}>{tpi(locale, "pih.table.supplier")}</th>
                  <th className={th}>{tpi(locale, "pih.table.date")}</th>
                  <th className={th}>{tpi(locale, "pih.table.due")}</th>
                  <th className={cn(th, "text-end")}>{tpi(locale, "pih.table.total")}</th>
                  <th className={cn(th, "text-end")}>{tpi(locale, "pih.table.remaining")}</th>
                  <th className={th}>{tpi(locale, "pih.table.payment")}</th>
                  <th className={th}>{tpi(locale, "pih.table.receiving")}</th>
                  <th className={th}>{tpi(locale, "pih.table.status")}</th>
                  <th className={cn(th, "w-[150px] text-end")}>
                    <span className="sr-only">{tpi(locale, "pih.table.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((inv) => {
                  const name = supplierName(inv.supplierId, locale);
                  const pay = purchaseInvoicePaymentState(inv);
                  const recv = purchaseInvoiceReceiveState(inv);
                  const overdue = purchaseInvoiceOverdueDays(inv);
                  const approval = purchaseInvoiceApproval(inv).state;
                  return (
                    <RecordTableRow
                      key={inv.id}
                      className={cn(highlightId === inv.id && "bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))]")}
                    >
                      <td className="relative px-3 py-2.5" data-pi-id={inv.id}>
                        <StretchedRecordLink href={purchaseInvoiceDetailsHref(inv.id)} label={`${inv.number} — ${name}`}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                              <Receipt className="size-4" aria-hidden />
                            </span>
                            <span className="min-w-0">
                              <span className="block whitespace-nowrap font-mono font-bold text-[var(--am-text-primary)]" dir="ltr">
                                {inv.number}
                              </span>
                              <span className="block whitespace-nowrap text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                {inv.supplierInvoiceNumber || "—"}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="max-w-[14rem] truncate px-2.5 py-2.5 font-semibold text-[var(--am-text-primary)]">{name}</td>
                      <td className="px-2.5 py-2.5 whitespace-nowrap" dir="ltr">
                        {formatIsoDate(inv.invoiceDate, locale)}
                      </td>
                      <td className="px-2.5 py-2.5 whitespace-nowrap">
                        <span dir="ltr">{formatIsoDate(inv.dueDate, locale)}</span>
                        {overdue != null && overdue > 0 ? (
                          <span className="block text-[10.5px] font-bold text-[var(--am-danger-600)]">{dueLabel(overdue, locale)}</span>
                        ) : null}
                      </td>
                      <td className={cn(num, "font-semibold text-[var(--am-text-primary)]")} dir="ltr">
                        {formatMoney(purchaseInvoiceTotal(inv), inv.currency, locale)}
                      </td>
                      <td className={cn(num, "font-bold", pay === "paid" || pay === "void" ? "text-[var(--am-text-muted)]" : "text-[var(--am-blue-700)]")} dir="ltr">
                        {formatMoney(purchaseInvoiceRemaining(inv), inv.currency, locale)}
                      </td>
                      <td className="px-2.5 py-2.5">
                        <StatusBadge label={tpi(locale, `pih.pay.${pay}`)} tone={PI_PAYMENT_TONE[pay]} />
                      </td>
                      <td className="px-2.5 py-2.5">
                        {recv === "na" ? (
                          <span className="text-[var(--am-text-muted)]">—</span>
                        ) : (
                          <StatusBadge label={tpi(locale, `pih.recv.${recv}`)} tone={PI_RECEIVE_TONE[recv]} />
                        )}
                      </td>
                      <td className="px-2.5 py-2.5">
                        <span className="flex flex-col items-start gap-1">
                          <StatusBadge label={tpi(locale, `pih.status.${inv.status}`)} tone={PI_STATUS_TONE[inv.status]} />
                          {inv.status === "draft" && approval !== "not_required" ? (
                            <StatusBadge label={tpi(locale, `pih.approval.${approval}`)} tone={PI_APPROVAL_TONE[approval]} />
                          ) : null}
                        </span>
                      </td>
                      <td className="relative z-[2] px-1.5 py-2.5" data-row-ignore>
                        <RowActions inv={inv} onPost={onPost} onPay={onPay} onEdit={onEdit} />
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
              {totalCurrencies.length > 0 ? (
                <tfoot>
                  {totalCurrencies.map((c) => (
                    <tr key={c} className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]">
                      <td className="px-3 py-2.5" colSpan={4}>
                        {tpi(locale, "pih.d.lines.subtotal")} · <span dir="ltr">{c}</span>
                      </td>
                      <td className={num} dir="ltr">{formatMoney(totals[c].total, c, locale)}</td>
                      <td className={cn(num, "text-[var(--am-blue-700)]")} dir="ltr">{formatMoney(totals[c].remaining, c, locale)}</td>
                      <td colSpan={4} />
                    </tr>
                  ))}
                </tfoot>
              ) : null}
            </table>
          </div>

          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {rows.map((inv) => {
              const name = supplierName(inv.supplierId, locale);
              const pay = purchaseInvoicePaymentState(inv);
              return (
                <li key={inv.id} className="relative">
                  <RecordCardLink href={purchaseInvoiceDetailsHref(inv.id)} label={`${inv.number} — ${name}`} className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                        <span className="block text-[11px] text-[var(--am-text-muted)]">
                          <span dir="ltr" className="font-mono">{inv.number}</span>
                          {" · "}
                          <span dir="ltr">{formatIsoDate(inv.invoiceDate, locale)}</span>
                        </span>
                      </span>
                      <StatusBadge label={tpi(locale, `pih.status.${inv.status}`)} tone={PI_STATUS_TONE[inv.status]} />
                    </div>
                    <dl className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
                      <div className="min-w-0">
                        <dt className="text-[var(--am-text-muted)]">{tpi(locale, "pih.table.total")}</dt>
                        <dd className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {formatMoney(purchaseInvoiceTotal(inv), inv.currency, locale)}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[var(--am-text-muted)]">{tpi(locale, "pih.table.remaining")}</dt>
                        <dd className="truncate font-bold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                          {formatMoney(purchaseInvoiceRemaining(inv), inv.currency, locale)}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[var(--am-text-muted)]">{tpi(locale, "pih.table.payment")}</dt>
                        <dd className="mt-0.5">
                          <StatusBadge label={tpi(locale, `pih.pay.${pay}`)} tone={PI_PAYMENT_TONE[pay]} />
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

/* ─────────────────────────── Page ─────────────────────────── */

function Inner() {
  // Reads approvals / receipts / PO stores by invoice — skip compiler memoization.
  "use no memo";
  const { locale, dir } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const submitLock = useRef(createSubmitLock());
  const autoOpenedPo = useRef<string | null>(null);
  const autoOpenedCreate = useRef(false);

  const invoices = usePurchaseInvoices();
  const cashboxes = useCashboxes();
  const bankAccounts = useBankAccounts();
  const suppliers = useSuppliers();
  const items = useItems();
  const warehouses = useWarehouses();
  // Derived views read these stores — subscribe so the hub refreshes on change.
  const purchaseOrders = usePurchaseOrders();
  const receipts = useGoodsReceipts();
  const vouchers = useReceiptsPayments();
  const approvalRules = useApprovalRules();
  const approvalRequests = useApprovalRequests();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [currencyFilter, setCurrencyFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createPoId, setCreatePoId] = useState("");
  const [createMode, setCreateMode] = useState<"direct" | "matched">("direct");
  const [payInvoice, setPayInvoice] = useState<PurchaseInvoiceRecord | null>(null);
  const [editInvoice, setEditInvoice] = useState<PurchaseInvoiceRecord | null>(null);

  const requestedPoId = searchParams.get("po")?.trim() ?? "";
  const highlightId = searchParams.get("pi")?.trim() ?? "";
  const createRequested = searchParams.get("create") === "1";
  const { externalUpdate, acknowledgeExternal, isStaleForSave } = useStaleFormGuard(
    PURCHASE_INVOICES_STORAGE_KEY,
    createOpen || editInvoice != null,
  );

  const from = isoDateString(period.start);
  const until = isoDateString(period.end);

  const dash = useMemo(
    () => (mounted ? buildPurchaseInvoicesDashboard(invoices, { from, to: until }) : EMPTY_DASH),
    // Store revisions feed derived values (receipts, payments, approvals, FX).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mounted, invoices, from, until, purchaseOrders, receipts, vouchers, approvalRules, approvalRequests],
  );

  const filtered = useMemo(() => {
    if (!mounted) return [];
    const q = query.trim().toLowerCase();
    return invoices
      .filter((inv) => {
        if (inv.invoiceDate < from || inv.invoiceDate > until) return false;
        if (supplierFilter !== "all" && inv.supplierId !== supplierFilter) return false;
        if (statusFilter !== "all" && inv.status !== statusFilter) return false;
        if (currencyFilter !== "all" && inv.currency !== currencyFilter) return false;
        if (!q) return true;
        const s = getSupplierById(inv.supplierId);
        const po = getPurchaseOrderById(inv.purchaseOrderId);
        return [inv.number, inv.supplierInvoiceNumber, s?.code, s?.nameEn, s?.nameAr, po?.number]
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.number.localeCompare(a.number));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, invoices, from, until, supplierFilter, statusFilter, currencyFilter, query, purchaseOrders, receipts, vouchers, approvalRequests]);

  function openCreate(mode: "direct" | "matched", poId = "") {
    setCreatePoId(poId);
    setCreateMode(mode);
    setCreateOpen(true);
  }

  function openCreateForPo(poId: string): boolean {
    const po = getPurchaseOrderById(poId);
    if (!po) return false;
    openCreate("matched", po.id);
    return true;
  }

  useEffect(() => {
    if (!requestedPoId) {
      autoOpenedPo.current = null;
      return;
    }
    if (autoOpenedPo.current === requestedPoId) return;
    const opened = openCreateForPo(requestedPoId);
    if (!opened) return;
    autoOpenedPo.current = requestedPoId;
    router.replace("/purchase-invoices", { scroll: false });
    // openCreateForPo only sets local dialog state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedPoId, router]);

  useEffect(() => {
    if (!createRequested || requestedPoId) return;
    if (autoOpenedCreate.current) return;
    autoOpenedCreate.current = true;
    openCreate("direct");
    router.replace("/purchase-invoices", { scroll: false });
  }, [createRequested, requestedPoId, router]);

  useEffect(() => {
    if (!highlightId) return;
    const el = document.querySelector(`[data-pi-id="${highlightId}"]`);
    if (el instanceof HTMLElement) el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [highlightId, filtered]);

  function treasuryLabel(inv: PurchaseInvoiceRecord): string {
    if (inv.cashboxId) {
      const box = cashboxes.find((row) => row.id === inv.cashboxId);
      return box ? `${box.code} — ${locale === "ar" ? box.nameAr : box.nameEn}` : inv.cashboxId;
    }
    if (inv.bankAccountId) {
      const account = bankAccounts.find((row) => row.id === inv.bankAccountId);
      return account ? `${account.code} — ${locale === "ar" ? account.nameAr : account.nameEn}` : inv.bankAccountId;
    }
    return "—";
  }

  function exportCsv() {
    const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
    const lines = [
      "number,supplier_ref,supplier,po,origin,treasury,payment_method,date,due,status,payment_state,receiving,currency,total,remaining",
    ];
    for (const inv of filtered) {
      const s = getSupplierById(inv.supplierId);
      lines.push(
        [
          inv.number,
          inv.supplierInvoiceNumber,
          s?.code ?? inv.supplierId,
          getPurchaseOrderById(inv.purchaseOrderId)?.number ?? inv.purchaseOrderId,
          inv.origin,
          treasuryLabel(inv),
          inv.paymentMethod ?? "credit",
          inv.invoiceDate,
          inv.dueDate,
          inv.status,
          purchaseInvoicePaymentState(inv),
          purchaseInvoiceReceiveState(inv),
          inv.currency,
          String(purchaseInvoiceTotal(inv)),
          String(purchaseInvoiceRemaining(inv)),
        ]
          .map((v) => esc(String(v ?? "")))
          .join(","),
      );
    }
    const blob = new Blob([`﻿${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purchase-invoices-${from}_${until}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(to(locale, "ops.saveSuccess"));
  }

  function getExportModel(): DocumentExportModel | null {
    if (filtered.length === 0) return null;
    return {
      documentId: `PI-LIST-${until}`,
      title: tpi(locale, "pih.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(until, locale)}`,
      kindLabel: tpi(locale, "pih.table.title"),
      locale,
      meta: [
        { label: tpi(locale, "pih.kpi.purchases"), value: formatEgp(dash.purchasesEgp, locale) },
        { label: tpi(locale, "pih.kpi.outstanding"), value: formatEgp(dash.outstandingEgp, locale) },
        { label: tpi(locale, "pih.kpi.overdue"), value: formatEgp(dash.overdueEgp, locale) },
      ],
      columns: [
        { key: "number", label: tpi(locale, "pih.table.invoice") },
        { key: "supplier", label: tpi(locale, "pih.table.supplier") },
        { key: "date", label: tpi(locale, "pih.table.date") },
        { key: "due", label: tpi(locale, "pih.table.due") },
        { key: "total", label: tpi(locale, "pih.table.total"), align: "end" },
        { key: "remaining", label: tpi(locale, "pih.table.remaining"), align: "end" },
        { key: "payment", label: tpi(locale, "pih.table.payment") },
        { key: "status", label: tpi(locale, "pih.table.status") },
      ],
      rows: filtered.map((inv) => ({
        cells: {
          number: inv.number,
          supplier: supplierName(inv.supplierId, locale),
          date: formatIsoDate(inv.invoiceDate, locale),
          due: formatIsoDate(inv.dueDate, locale),
          total: formatMoney(purchaseInvoiceTotal(inv), inv.currency, locale),
          remaining: formatMoney(purchaseInvoiceRemaining(inv), inv.currency, locale),
          payment: tpi(locale, `pih.pay.${purchaseInvoicePaymentState(inv)}`),
          status: tpi(locale, `pih.status.${inv.status}`),
        },
      })),
      notes: tpi(locale, "pih.d.s.cashNote"),
      fileStem: `purchase-invoices-${from}_${until}`,
    };
  }

  function handleUpdated(updated: PurchaseInvoiceRecord) {
    toast.push(tpi(locale, "pih.f.updated", { number: updated.number }), "success", { durationMs: 1800 });
    publishTransactionFeedback({
      tone: "success",
      titleEn: "Purchase invoice draft updated",
      titleAr: "تم تعديل مسودة فاتورة الشراء",
      reference: updated.number,
      entityType: "purchase-invoice",
      entityId: updated.id,
      detailEn: `Total: ${formatMoney(purchaseInvoiceTotal(updated), updated.currency, "en")}`,
      detailAr: `الإجمالي: ${formatMoney(purchaseInvoiceTotal(updated), updated.currency, "ar")}`,
    });
  }

  function handleCreated(created: PurchaseInvoiceRecord) {
    const po = getPurchaseOrderById(created.purchaseOrderId);
    const total = purchaseInvoiceTotal(created);
    const method = created.paymentMethod ?? "credit";
    const needsApproval = !purchaseInvoiceCanPost(created);
    const settlementEn =
      method === "cash"
        ? "Supplier payment: cash on post."
        : method === "bank_transfer"
          ? "Supplier payment: bank transfer on post."
          : "Supplier payment: on account — pay after posting.";
    const settlementAr =
      method === "cash"
        ? "سداد المورد: نقداً عند الترحيل."
        : method === "bank_transfer"
          ? "سداد المورد: تحويل بنكي عند الترحيل."
          : "سداد المورد: آجل — بعد الترحيل.";
    toast.push(to(locale, "ops.saveSuccess"), "success", { durationMs: 1800 });
    publishTransactionFeedback({
      tone: "success",
      sticky: true,
      titleEn: "Purchase invoice draft created",
      titleAr: "تم إنشاء مسودة فاتورة الشراء",
      reference: created.number,
      entityType: "purchase-invoice",
      entityId: created.id,
      detailEn: [
        po ? `Linked PO: ${po.number}` : null,
        `Total: ${formatMoney(total, created.currency, "en")}`,
        settlementEn,
        "Inventory was not increased — receive goods next.",
        needsApproval ? "Above the approval threshold — submit for approval before posting." : "Post the invoice when ready to update AP.",
      ]
        .filter(Boolean)
        .join("\n"),
      detailAr: [
        po ? `أمر الشراء المرتبط: ${po.number}` : null,
        `الإجمالي: ${formatMoney(total, created.currency, "ar")}`,
        settlementAr,
        "لم يُزد المخزون — استلم البضائع بعد ذلك.",
        needsApproval ? "القيمة تتجاوز حد الموافقة — أرسلها للموافقة قبل الترحيل." : "رحّل الفاتورة عند الجاهزية لتحديث ذمم المورد.",
      ]
        .filter(Boolean)
        .join("\n"),
      actions: [
        { id: "view", labelEn: "View invoice", labelAr: "عرض الفاتورة", href: purchaseInvoiceDetailsHref(created.id), primary: true },
        ...(purchaseInvoiceCanReceiveGoods(created)
          ? [{ id: "receive", labelEn: "Receive goods", labelAr: "استلام البضائع", href: goodsReceiptsHref({ po: created.purchaseOrderId }) }]
          : []),
        { id: "list", labelEn: "Stay on list", labelAr: "البقاء في القائمة" },
      ],
    });
  }

  function post(id: string) {
    if (!submitLock.current.tryAcquire()) return;
    try {
      const current = invoices.find((i) => i.id === id);
      if (current && !purchaseInvoiceCanPost(current)) {
        router.push(purchaseInvoiceDetailsHref(id));
        return;
      }
      const posted = postPurchaseInvoice(id);
      const supplier = getSupplierById(posted.supplierId);
      const total = purchaseInvoiceTotal(posted);
      toast.push(tpi(locale, "pih.posted"), "success", { durationMs: 1800 });
      publishTransactionFeedback({
        tone: "success",
        sticky: true,
        titleEn: "Purchase invoice posted",
        titleAr: "تم ترحيل فاتورة الشراء",
        reference: posted.number,
        entityType: "purchase-invoice",
        entityId: posted.id,
        detailEn: [
          `Supplier: ${supplier ? supplier.nameEn : posted.supplierId}`,
          `Outstanding: ${formatMoney(posted.outstandingAmount, posted.currency, "en")}`,
          `Total: ${formatMoney(total, posted.currency, "en")}`,
          `Treasury: ${treasuryLabel(posted)}`,
          posted.settlementPaymentId ? "Settled from that account." : "Account is saved for a later payment.",
          "Stock was not increased again.",
        ].join("\n"),
        detailAr: [
          `المورد: ${supplier ? supplier.nameAr : posted.supplierId}`,
          `المتبقي: ${formatMoney(posted.outstandingAmount, posted.currency, "ar")}`,
          `الإجمالي: ${formatMoney(total, posted.currency, "ar")}`,
          `الخزينة: ${treasuryLabel(posted)}`,
          posted.settlementPaymentId ? "تم السداد من هذا الحساب." : "الحساب محفوظ لسداد لاحق.",
          "لم يُزد المخزون مرة أخرى.",
        ].join("\n"),
        actions: [
          { id: "view", labelEn: "View invoice", labelAr: "عرض الفاتورة", href: purchaseInvoiceDetailsHref(posted.id) },
          ...(purchaseInvoiceCanReceiveGoods(posted)
            ? [{ id: "receive", labelEn: "Receive goods", labelAr: "استلام البضائع", href: goodsReceiptsHref({ po: posted.purchaseOrderId }) }]
            : []),
          ...(posted.outstandingAmount > 0.009
            ? [{ id: "pay", labelEn: "Pay supplier", labelAr: "سداد المورد", href: purchaseInvoiceDetailsHref(posted.id), primary: true }]
            : []),
          {
            id: "supplier",
            labelEn: "Supplier statement",
            labelAr: "كشف حساب المورد",
            href: supplierDetailsHref(posted.supplierId, { tab: "statement" }),
          },
        ],
      });
    } catch (e) {
      toast.push(
        e instanceof PurchaseInvoiceError ? purchaseInvoiceErrorMessage(locale, e.code) : to(locale, "ops.saveError"),
        "error",
        { persistent: true },
      );
    } finally {
      submitLock.current.release();
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            title={tpi(locale, "pih.title")}
            subtitle={tpi(locale, "pih.tagline")}
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <Receipt className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tpi(locale, "pih.import")}>
                  <Upload className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tpi(locale, "pih.import")}</span>
                </button>
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={exportCsv}
                  disabled={filtered.length === 0} title={(filtered.length === 0) ? nothingToExportTitle(locale) : undefined}
                  aria-label={tpi(locale, "pih.export")}
                >
                  <Download className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tpi(locale, "pih.export")}</span>
                </button>
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => openCreate("direct")}>
                  <Plus className="size-4" aria-hidden />
                  <span className="max-sm:sr-only">{tpi(locale, "pih.add")}</span>
                </button>
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <KpiRow dash={dash} />
          </div>
        </div>

        {dash.fxMissingCount > 0 ? (
          <p
            role="status"
            className="relative z-[1] flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]"
          >
            <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
            {tpi(locale, "pih.fxMissing")}
          </p>
        ) : null}

        <div className="am-ptr-mid-grid am-fin-mid-grid relative z-[1]">
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            <TrendCard dash={dash} />
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            <PaymentMixCard dash={dash} />
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            <AgingCard dash={dash} />
          </div>
        </div>

        <div className="am-ptr-bottom-grid relative z-[1]">
          <div className="min-h-0 min-w-0">
            <InvoicesTableCard
              rows={filtered}
              allCount={mounted ? invoices.length : 0}
              query={query}
              onQuery={setQuery}
              status={statusFilter}
              onStatus={setStatusFilter}
              supplier={supplierFilter}
              onSupplier={setSupplierFilter}
              currency={currencyFilter}
              onCurrency={setCurrencyFilter}
              highlightId={highlightId}
              getExportModel={getExportModel}
              onCreate={() => openCreate("direct")}
              onPost={post}
              onPay={setPayInvoice}
              onEdit={setEditInvoice}
            />
          </div>
          <div className="min-h-0 min-w-0">
            <div className="flex h-full min-h-0 flex-col gap-3">
              <QuickActionsCard onCreate={() => openCreate("direct")} onConvert={() => openCreate("matched")} />
              <DueCard dash={dash} />
            </div>
          </div>
        </div>
      </div>

      <ModalDialog open={importOpen} onClose={() => setImportOpen(false)} title={tpi(locale, "pih.import")}>
        <p className="text-[13px] leading-relaxed">{tpi(locale, "pih.importHow")}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="am-btn am-btn--secondary am-focus-ring"
            onClick={() =>
              downloadCsvFile(getPurchaseInvoiceLinesCsvTemplate(), "purchase-invoice-lines-template.csv")
            }
          >
            <Download className="size-4" aria-hidden />
            {tpi(locale, "pih.importTemplate")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary am-focus-ring"
            onClick={() => {
              setImportOpen(false);
              openCreate("direct");
            }}
          >
            <Plus className="size-4" aria-hidden />
            {tpi(locale, "pih.add")}
          </button>
        </div>
      </ModalDialog>

      {createOpen ? (
        <PurchaseInvoiceCreateDialog
          key={`pi-create-${createMode}-${createPoId || "new"}`}
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
          suppliers={suppliers}
          items={items}
          warehouses={warehouses}
          initialPoId={createPoId}
          initialMode={createMode}
          externalUpdate={externalUpdate}
          onAcknowledgeExternal={acknowledgeExternal}
          isStaleForSave={isStaleForSave}
        />
      ) : null}

      {editInvoice ? (
        <PurchaseInvoiceCreateDialog
          key={`pi-edit-${editInvoice.id}`}
          open
          editInvoice={editInvoice}
          onClose={() => setEditInvoice(null)}
          onCreated={handleCreated}
          onUpdated={handleUpdated}
          suppliers={suppliers}
          items={items}
          warehouses={warehouses}
          externalUpdate={externalUpdate}
          onAcknowledgeExternal={acknowledgeExternal}
          isStaleForSave={isStaleForSave}
        />
      ) : null}

      <SupplierPaymentDialog open={payInvoice != null} invoice={payInvoice} onClose={() => setPayInvoice(null)} />
    </PageFrame>
  );
}

export function PurchaseInvoicesDirectory() {
  return (
    <ToastProvider>
      <Suspense
        fallback={
          <PageFrame>
            <PageSurface fill={false} className="min-h-[160px] animate-pulse">
              <span className="sr-only">Loading</span>
            </PageSurface>
          </PageFrame>
        }
      >
        <Inner />
      </Suspense>
    </ToastProvider>
  );
}
