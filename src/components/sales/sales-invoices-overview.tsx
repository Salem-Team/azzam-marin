"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Printer,
  BarChart3,
  Ban,
  CircleAlert,
  CircleDollarSign,
  ClipboardList,
  Clock3,
  Download,
  FilePenLine,
  FilePlus2,
  FileText,
  HandCoins,
  LineChart as LineChartIcon,
  PieChart as PieIcon,
  Pencil,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  Send,
  Table2,
  TrendingUp,
  Undo2,
  Upload,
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
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { SalesInvoiceFormDialog } from "@/components/sales/sales-invoice-form-dialog";
import { useSalesInvoiceActions } from "@/components/sales/sales-invoice-actions";
import { ReceiptDialog } from "@/components/pos/receipt-dialog";
import { tpos } from "@/i18n/pos";
import { lastReceiptInvoiceId } from "@/lib/pos-print";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { TransactionFeedbackHistoryButton } from "@/components/ui/transaction-feedback";
import { useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tsih, tsihf, type SalesInvoicesHubKey } from "@/i18n/sales-invoices-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useCustomers } from "@/lib/customers-store";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { downloadCsvFile } from "@/lib/download-blob";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { customerDetailsHref, receiptsPaymentsHref, salesInvoiceDetailsHref } from "@/lib/record-routes";
import {
  buildSalesInvoicesHub,
  salesCustomerName,
  type InvoiceSettlementState,
  type SalesInvoiceHubRow,
  type SalesInvoicesHub,
} from "@/lib/sales-invoices-hub";
import {
  getSalesInvoiceById,
  salesInvoiceApprovalGate,
  useSalesInvoices,
  useSalesInvoicesHydrated,
} from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { SalesInvoiceRecord, SalesInvoiceStatus, SalesPaymentMethod } from "@/types/sales";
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

const PAY_COLORS: Record<SalesPaymentMethod, string> = {
  cash: AM_CHART_PALETTE.positive,
  credit: AM_CHART_PALETTE.primary,
  bank_transfer: AM_CHART_PALETTE.warning,
};

const PAY_ICONS: Record<SalesPaymentMethod, typeof Wallet> = {
  cash: Wallet,
  credit: Clock3,
  bank_transfer: CircleDollarSign,
};

export const SETTLE_TONE: Record<InvoiceSettlementState, StatusTone> = {
  draft: "pending",
  cancelled: "out",
  unpaid: "out",
  partial: "low",
  settled: "approved",
};

export const STATUS_TONE: Record<SalesInvoiceStatus, StatusTone> = {
  draft: "pending",
  posted: "inTransit",
  cancelled: "out",
};

function localeTag(locale: Locale) {
  return locale === "ar" ? "ar-EG" : "en-US";
}

function usd(v: number, locale: Locale) {
  return formatMoney(v, "USD", locale);
}

function usdCompact(v: number, locale: Locale) {
  const abs = Math.abs(v);
  if (abs < 1_000) return usd(v, locale);
  const n = abs < 1_000_000 ? `${(v / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}K` : `${(v / 1_000_000).toFixed(1)}M`;
  return `USD ${n}`;
}

function trendLabel(key: string, granularity: "day" | "month", locale: Locale) {
  const d = new Date(`${granularity === "day" ? key : `${key}-01`}T12:00:00Z`);
  return dateTimeFormat(localeTag(locale), {
    ...(granularity === "day" ? { day: "numeric", month: "short" } : { month: "short", year: "2-digit" }),
    numberingSystem: "latn",
    timeZone: "UTC",
  }).format(d);
}

const EMPTY_HUB: SalesInvoicesHub = {
  postedCount: 0,
  netSalesUsd: 0,
  grossSalesUsd: 0,
  discountsUsd: 0,
  returnsUsd: 0,
  avgInvoiceUsd: 0,
  collectedUsd: 0,
  outstandingUsd: 0,
  openCount: 0,
  overdueCount: 0,
  draftCount: 0,
  draftValueUsd: 0,
  cancelledCount: 0,
  grossProfitUsd: null,
  grossMarginPct: null,
  markupPct: null,
  costIncomplete: false,
  fxMissing: 0,
  granularity: "month",
  trend: [],
  paymentMix: [],
  topCustomers: [],
  aging: [],
  openInvoices: [],
  rows: [],
};

function normalizeSearch(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ hub, canSeeProfit }: { hub: SalesInvoicesHub; canSeeProfit: boolean }) {
  const { locale } = useLocale();
  const profitValue = !canSeeProfit
    ? tsih(locale, "sih.masked")
    : hub.grossProfitUsd == null
      ? "—"
      : usd(hub.grossProfitUsd, locale);
  const profitFoot = !canSeeProfit
    ? ""
    : hub.costIncomplete
      ? tsih(locale, "sih.kpi.costIncomplete")
      : hub.grossProfitUsd == null
        ? ""
        : `${tsih(locale, "sih.kpi.margin")} ${hub.grossMarginPct == null ? "—" : formatShare(hub.grossMarginPct, locale)} · ${tsih(locale, "sih.kpi.markup")} ${hub.markupPct == null ? "—" : formatShare(hub.markupPct, locale)}`;
  const tiles = [
    {
      id: "net",
      icon: TrendingUp,
      tone: "blue" as const,
      label: tsih(locale, "sih.kpi.netSales"),
      value: usd(hub.netSalesUsd, locale),
      footer: tsih(locale, "sih.kpi.netSalesFoot"),
    },
    {
      id: "posted",
      icon: ReceiptText,
      tone: "purple" as const,
      label: tsih(locale, "sih.kpi.posted"),
      value: formatCount(hub.postedCount, locale),
      footer: `${tsih(locale, "sih.kpi.avg")}: ${usd(hub.avgInvoiceUsd, locale)}`,
    },
    {
      id: "collected",
      icon: HandCoins,
      tone: "green" as const,
      label: tsih(locale, "sih.kpi.collected"),
      value: usd(hub.collectedUsd, locale),
      footer: tsih(locale, "sih.kpi.collectedFoot"),
    },
    {
      id: "outstanding",
      icon: Clock3,
      tone: hub.overdueCount > 0 ? ("red" as const) : ("orange" as const),
      label: tsih(locale, "sih.kpi.outstanding"),
      value: usd(hub.outstandingUsd, locale),
      footer: `${formatCount(hub.openCount, locale)} ${tsih(locale, "sih.kpi.open")} · ${formatCount(hub.overdueCount, locale)} ${tsih(locale, "sih.kpi.overdue")}`,
      href: "/customer-balances",
    },
    {
      id: "profit",
      icon: BarChart3,
      tone: hub.grossProfitUsd != null && hub.grossProfitUsd < 0 ? ("red" as const) : ("green" as const),
      label: tsih(locale, "sih.kpi.profit"),
      value: profitValue,
      footer: profitFoot,
    },
    {
      id: "drafts",
      icon: FilePenLine,
      tone: "orange" as const,
      label: tsih(locale, "sih.kpi.drafts"),
      value: formatCount(hub.draftCount, locale),
      footer: `${tsih(locale, "sih.kpi.draftsFoot")} · ${usd(hub.draftValueUsd, locale)}`,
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

function TrendCard({ hub }: { hub: SalesInvoicesHub }) {
  const { locale } = useLocale();
  const data = hub.trend.map((p) => ({ ...p, label: trendLabel(p.key, hub.granularity, locale) }));
  const hasData = hub.trend.some((p) => p.sales !== 0 || p.collections !== 0);
  return (
    <DashboardCard
      title={tsih(locale, "sih.trend.title")}
      icon={<LineChartIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={
        <span className="flex items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full" style={{ background: AM_CHART_PALETTE.primary }} aria-hidden />
            {tsih(locale, "sih.trend.sales")}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-0.5 w-3 rounded-full" style={{ background: AM_CHART_PALETTE.positive }} aria-hidden />
            {tsih(locale, "sih.trend.collections")}
          </span>
        </span>
      }
    >
      {!hasData ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[24, 40, 32, 56, 48, 72].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tsih(locale, "sih.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="am-sih-sales" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: "var(--am-chart-primary)", stopOpacity: 0.3 }} />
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
                minTickGap={20}
                reversed={locale === "ar"}
              />
              <YAxis
                tickFormatter={(v: number) => usdCompact(v, locale)}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={70}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                formatter={(value, name) => [
                  usd(Number(value), locale),
                  name === "sales" ? tsih(locale, "sih.trend.sales") : tsih(locale, "sih.trend.collections"),
                ]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Area
                type="monotone"
                dataKey="sales"
                stroke={AM_CHART_PALETTE.primary}
                strokeWidth={2.25}
                fill="url(#am-sih-sales)"
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="collections"
                stroke={AM_CHART_PALETTE.positive}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{ r: 4 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Payment mix ─────────────────────────── */

function PaymentMixCard({ hub }: { hub: SalesInvoicesHub }) {
  const { locale } = useLocale();
  const slices = hub.paymentMix
    .filter((s) => s.valueUsd > 0)
    .map((s) => ({
      id: s.method,
      name: tsih(locale, `sih.pay.${s.method}` as SalesInvoicesHubKey),
      value: s.valueUsd,
      color: PAY_COLORS[s.method],
    }));
  const total = slices.reduce((t, s) => t + s.value, 0);
  return (
    <DashboardCard
      title={tsih(locale, "sih.mix.title")}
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
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tsih(locale, "sih.mix.empty")}</p>
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={hub.paymentMix
            .filter((s) => s.valueUsd > 0)
            .map((s) => ({
              id: s.method,
              label: tsih(locale, `sih.pay.${s.method}` as SalesInvoicesHubKey),
              color: PAY_COLORS[s.method],
              value: (
                <span className="tabular-nums" dir="ltr">
                  {formatShare(total > 0 ? Math.round((s.valueUsd / total) * 1000) / 10 : 0, locale)}
                </span>
              ),
            }))}
          centerPrimary={formatCount(hub.postedCount, locale)}
          centerSecondary={tsih(locale, "sih.mix.invoices")}
          tooltipFormatter={(value) => usd(value, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Operations ─────────────────────────── */

function OperationsCard({ onCreate, canCreate }: { onCreate: () => void; canCreate: boolean }) {
  const { locale } = useLocale();
  const actions: { id: string; label: string; icon: typeof Plus; href?: string; onClick?: () => void; disabled?: boolean }[] = [
    { id: "invoice", label: tsih(locale, "sih.ops.invoice"), icon: FilePlus2, onClick: onCreate, disabled: !canCreate },
    { id: "receipt", label: tsih(locale, "sih.ops.receipt"), icon: HandCoins, href: receiptsPaymentsHref({ create: "receipt" }) },
    { id: "return", label: tsih(locale, "sih.ops.return"), icon: Undo2, href: "/sales-returns" },
    { id: "quotation", label: tsih(locale, "sih.ops.quotation"), icon: FileText, href: "/quotations" },
    { id: "balances", label: tsih(locale, "sih.ops.balances"), icon: Users, href: "/customer-balances" },
    { id: "reports", label: tsih(locale, "sih.ops.reports"), icon: BarChart3, href: "/reports/sales" },
  ];
  const tileClass = cn(
    "group flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] disabled:pointer-events-none disabled:opacity-45",
  );
  return (
    <DashboardCard
      title={tsih(locale, "sih.ops.title")}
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
              <Icon className="size-7 shrink-0 text-[var(--am-blue-700)] am-transition-transform group-hover:scale-[1.06] xl:size-8" aria-hidden />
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
            <button key={a.id} type="button" className={tileClass} onClick={a.onClick} disabled={a.disabled}>
              {content}
            </button>
          );
        })}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Table ─────────────────────────── */

type StatusFilter = "all" | SalesInvoiceStatus;

export interface InvoiceFilters {
  query: string;
  status: StatusFilter;
  collection: "all" | "unpaid" | "partial" | "settled";
  payment: "all" | SalesPaymentMethod;
  customer: string;
  warehouse: string;
  currency: "all" | "USD" | "EGP";
}

const DEFAULT_FILTERS: InvoiceFilters = {
  query: "",
  status: "all",
  collection: "all",
  payment: "all",
  customer: "all",
  warehouse: "all",
  currency: "all",
};

function rowHaystack(row: SalesInvoiceHubRow, locale: Locale, warehouseName: (id: string) => string) {
  const inv = row.invoice;
  return normalizeSearch(
    [
      inv.number,
      inv.notes,
      salesCustomerName(inv.customerId, "en"),
      salesCustomerName(inv.customerId, "ar"),
      warehouseName(inv.warehouseId),
      tsih(locale, `sih.pay.${inv.paymentMethod}` as SalesInvoicesHubKey),
      String(row.fin.total),
      ...inv.lines.flatMap((l) => [l.itemCode, l.descriptionEn, l.descriptionAr]),
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function applyFilters(
  rows: readonly SalesInvoiceHubRow[],
  f: InvoiceFilters,
  locale: Locale,
  warehouseName: (id: string) => string,
) {
  const tokens = normalizeSearch(f.query).split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    const inv = row.invoice;
    if (f.status !== "all" && inv.status !== f.status) return false;
    if (f.collection !== "all" && row.fin.settlement !== f.collection) return false;
    if (f.payment !== "all" && inv.paymentMethod !== f.payment) return false;
    if (f.customer !== "all" && inv.customerId !== f.customer) return false;
    if (f.warehouse !== "all" && inv.warehouseId !== f.warehouse) return false;
    if (f.currency !== "all" && inv.currency !== f.currency) return false;
    if (tokens.length === 0) return true;
    const hay = rowHaystack(row, locale, warehouseName);
    return tokens.every((t) => hay.includes(t));
  });
}

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function StatusCell({ row }: { row: SalesInvoiceHubRow }) {
  const { locale } = useLocale();
  const { fin, invoice: inv } = row;
  if (inv.status !== "posted") {
    return <StatusBadge label={tsih(locale, `sih.status.${inv.status}` as SalesInvoicesHubKey)} tone={STATUS_TONE[inv.status]} />;
  }
  const paidShare = fin.total > 0 ? Math.min(100, ((fin.collected + fin.returnsCredit) / fin.total) * 100) : 0;
  return (
    <div className="flex w-[6.5rem] flex-col gap-1">
      <StatusBadge label={tsih(locale, `sih.settle.${fin.settlement}` as SalesInvoicesHubKey)} tone={SETTLE_TONE[fin.settlement]} />
      <span className="block h-1 w-full overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        <span
          className="block h-full rounded-full"
          style={{
            width: `${Math.max(paidShare, 0)}%`,
            background: fin.settlement === "settled" ? "var(--am-success-600)" : "var(--am-warning-600)",
          }}
        />
      </span>
    </div>
  );
}

function RowActions({
  inv,
  outstanding,
  onEdit,
  onPost,
  onCancel,
}: {
  inv: SalesInvoiceRecord;
  outstanding: boolean;
  onEdit: () => void;
  onPost: () => void;
  onCancel: () => void;
}) {
  const { locale } = useLocale();
  const btn =
    "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors";
  return (
    <div className="flex items-center justify-end gap-0.5">
      {inv.status === "draft" ? (
        <>
          <button type="button" onClick={onEdit} title={tsih(locale, "sih.act.edit")} aria-label={`${tsih(locale, "sih.act.edit")} ${inv.number}`} className={cn(btn, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}>
            <Pencil className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={onPost} title={tsih(locale, "sih.act.post")} aria-label={`${tsih(locale, "sih.act.post")} ${inv.number}`} className={cn(btn, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}>
            <Send className="size-4 rtl:-scale-x-100" aria-hidden />
          </button>
        </>
      ) : null}
      {outstanding ? (
        <Link
          href={receiptsPaymentsHref({ create: "receipt", salesInvoiceId: inv.id })}
          title={tsih(locale, "sih.act.receive")}
          aria-label={`${tsih(locale, "sih.act.receive")} ${inv.number}`}
          className={cn(btn, "hover:bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] hover:text-[var(--am-success-600)]")}
        >
          <HandCoins className="size-4" aria-hidden />
        </Link>
      ) : null}
      {inv.status !== "cancelled" ? (
        <button
          type="button"
          onClick={onCancel}
          title={tsih(locale, "sih.act.cancel")}
          aria-label={`${tsih(locale, "sih.act.cancel")} ${inv.number}`}
          className={cn(btn, "hover:bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)]")}
        >
          <Ban className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

function InvoicesTableCard({
  rows,
  totalRows,
  filters,
  onFilters,
  getExportModel,
  onCreate,
  onEdit,
  onPost,
  onCancel,
}: {
  rows: SalesInvoiceHubRow[];
  totalRows: number;
  filters: InvoiceFilters;
  onFilters: (next: InvoiceFilters) => void;
  getExportModel: () => DocumentExportModel | null;
  onCreate: () => void;
  onEdit: (inv: SalesInvoiceRecord) => void;
  onPost: (inv: SalesInvoiceRecord) => void;
  onCancel: (inv: SalesInvoiceRecord) => void;
}) {
  const { locale, dir } = useLocale();
  const customers = useCustomers();
  const warehouses = useWarehouses();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const filterKey = JSON.stringify(filters);
  const [lastKey, setLastKey] = useState(filterKey);
  if (lastKey !== filterKey) {
    setLastKey(filterKey);
    setPage(1);
  }
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visible = rows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const active = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  const set = (patch: Partial<InvoiceFilters>) => onFilters({ ...filters, ...patch });

  const sums = rows.reduce(
    (t, r) => {
      if (r.invoice.status !== "posted") return t;
      const key = r.invoice.currency;
      t[key].total += r.fin.total;
      t[key].outstanding += r.fin.outstanding;
      return t;
    },
    { USD: { total: 0, outstanding: 0 }, EGP: { total: 0, outstanding: 0 } },
  );

  const th = "px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
  const num = "px-3 py-2.5 text-end tabular-nums whitespace-nowrap";
  const segment = (value: StatusFilter) => (
    <button
      key={value}
      type="button"
      role="radio"
      aria-checked={filters.status === value}
      onClick={() => set({ status: value })}
      className={cn(
        "am-focus-ring h-full rounded-[5px] px-2 text-[11.5px] font-bold am-transition-colors",
        filters.status === value
          ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
          : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
      )}
    >
      {value === "all" ? tsih(locale, "sih.filter.all") : tsih(locale, `sih.status.${value}` as SalesInvoicesHubKey)}
    </button>
  );

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
      <div className="relative min-w-0 basis-full sm:basis-auto">
        <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
        <input
          type="search"
          value={filters.query}
          onChange={(e) => set({ query: e.target.value })}
          placeholder={tsih(locale, "sih.table.search")}
          aria-label={tsih(locale, "sih.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[14rem]"
        />
      </div>
      <div role="radiogroup" aria-label={tsih(locale, "sih.col.status")} className="inline-flex h-8 items-center rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5">
        {(["all", "draft", "posted", "cancelled"] as const).map(segment)}
      </div>
      <DocumentExportMenu getModel={getExportModel} disabled={rows.length === 0} compact align="end" />
    </div>
  );

  const selectClass = "w-[9.5rem] shrink-0";

  return (
    <DashboardCard
      title={tsih(locale, "sih.table.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={header}
    >
      {/* Secondary filters */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--am-border-default)] px-3 py-2">
        <SearchableEntitySelect
          className={selectClass}
          label={tsih(locale, "sih.filter.customer")}
          value={filters.customer}
          onChange={(v) => set({ customer: v })}
          options={[
            { id: "all", label: `${tsih(locale, "sih.filter.customer")}: ${tsih(locale, "sih.filter.all")}` },
            ...customers.map((c) => ({
              id: c.id,
              label: locale === "ar" ? c.nameAr : c.nameEn,
              secondary: c.code,
              keywords: `${c.nameEn} ${c.nameAr} ${c.code}`,
            })),
          ]}
          searchPlaceholder={tsih(locale, "sih.filter.customer")}
        />
        <SearchableEntitySelect
          className={selectClass}
          label={tsih(locale, "sih.filter.collection")}
          value={filters.collection}
          onChange={(v) => set({ collection: v as InvoiceFilters["collection"] })}
          options={[
            { id: "all", label: `${tsih(locale, "sih.filter.collection")}: ${tsih(locale, "sih.filter.all")}` },
            ...(["unpaid", "partial", "settled"] as const).map((s) => ({ id: s, label: tsih(locale, `sih.settle.${s}` as SalesInvoicesHubKey) })),
          ]}
          searchPlaceholder={tsih(locale, "sih.filter.collection")}
        />
        <SearchableEntitySelect
          className={selectClass}
          label={tsih(locale, "sih.filter.payment")}
          value={filters.payment}
          onChange={(v) => set({ payment: v as InvoiceFilters["payment"] })}
          options={[
            { id: "all", label: `${tsih(locale, "sih.filter.payment")}: ${tsih(locale, "sih.filter.all")}` },
            ...(["cash", "credit", "bank_transfer"] as const).map((m) => ({ id: m, label: tsih(locale, `sih.pay.${m}` as SalesInvoicesHubKey) })),
          ]}
          searchPlaceholder={tsih(locale, "sih.filter.payment")}
        />
        <SearchableEntitySelect
          className={selectClass}
          label={tsih(locale, "sih.filter.warehouse")}
          value={filters.warehouse}
          onChange={(v) => set({ warehouse: v })}
          options={[
            { id: "all", label: `${tsih(locale, "sih.filter.warehouse")}: ${tsih(locale, "sih.filter.all")}` },
            ...warehouses.map((w) => ({ id: w.id, label: locale === "ar" ? w.nameAr : w.nameEn, secondary: w.code, keywords: `${w.nameEn} ${w.nameAr} ${w.code}` })),
          ]}
          searchPlaceholder={tsih(locale, "sih.filter.warehouse")}
        />
        <SearchableEntitySelect
          className="w-[7.5rem] shrink-0"
          label={tsih(locale, "sih.filter.currency")}
          value={filters.currency}
          onChange={(v) => set({ currency: v as InvoiceFilters["currency"] })}
          options={[
            { id: "all", label: `${tsih(locale, "sih.filter.currency")}: ${tsih(locale, "sih.filter.all")}` },
            { id: "USD", label: "USD" },
            { id: "EGP", label: "EGP" },
          ]}
          searchPlaceholder={tsih(locale, "sih.filter.currency")}
        />
        <div className="ms-auto flex shrink-0 items-center gap-2">
          <span className="whitespace-nowrap text-[11.5px] font-semibold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
            {tsihf(locale, "sih.table.results", { shown: rows.length, total: totalRows })}
          </span>
          <button type="button" className="am-btn am-btn--ghost am-btn--sm am-focus-ring" onClick={() => onFilters(DEFAULT_FILTERS)} disabled={!active}>
            <RotateCcw className="size-3.5" aria-hidden />
            {tsih(locale, "sih.table.reset")}
          </button>
        </div>
      </div>

      {totalRows === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
            <ReceiptText className="size-6" aria-hidden />
          </span>
          <p className="text-[13px] font-medium text-[var(--am-text-secondary)]">{tsih(locale, "sih.table.empty")}</p>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onCreate}>
            <Plus className="size-4" aria-hidden />
            {tsih(locale, "sih.create")}
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
          <p className="text-[13px] text-[var(--am-text-secondary)]">{tsih(locale, "sih.table.noMatch")}</p>
          <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => onFilters(DEFAULT_FILTERS)}>
            <RotateCcw className="size-3.5" aria-hidden />
            {tsih(locale, "sih.table.reset")}
          </button>
        </div>
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[820px] text-[12.5px]">
              <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
                <tr>
                  <th className={th}>{tsih(locale, "sih.col.number")}</th>
                  <th className={th}>{tsih(locale, "sih.col.customer")}</th>
                  <th className={th}>{tsih(locale, "sih.col.date")}</th>
                  <th className={th}>{tsih(locale, "sih.col.payment")}</th>
                  <th className={th}>{tsih(locale, "sih.col.status")}</th>
                  <th className={cn(th, "text-end")}>{tsih(locale, "sih.col.total")}</th>
                  <th className={cn(th, "text-end")}>{tsih(locale, "sih.col.outstanding")}</th>
                  <th className={cn(th, "w-[120px] text-end")}>
                    <span className="sr-only">{tsih(locale, "sih.col.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const inv = row.invoice;
                  const PayIcon = PAY_ICONS[inv.paymentMethod];
                  const customer = salesCustomerName(inv.customerId, locale);
                  return (
                    <RecordTableRow key={inv.id}>
                      <td className="relative px-3 py-2.5">
                        <StretchedRecordLink href={salesInvoiceDetailsHref(inv.id)} label={`${inv.number} — ${customer}`}>
                          <span className="block whitespace-nowrap font-mono text-[12.5px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                            {inv.number}
                          </span>
                          <span className="block whitespace-nowrap text-[11px] text-[var(--am-text-muted)]">
                            {formatCount(inv.lines.length, locale)} {tsih(locale, "sih.d.kpi.lines")} · {inv.currency}
                            {inv.subInvoice ? <> · <span className="font-bold text-[var(--am-blue-700)]">{tpos(locale, "pos.key.sub")}</span></> : null}
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="max-w-[13rem] px-3 py-2.5">
                        <span className="block truncate font-semibold text-[var(--am-text-primary)]">{customer}</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5" dir="ltr">
                        {formatIsoDate(inv.invoiceDate, locale)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span className="inline-flex items-center gap-1.5">
                          <PayIcon className="size-3.5" style={{ color: PAY_COLORS[inv.paymentMethod] }} aria-hidden />
                          {tsih(locale, `sih.pay.${inv.paymentMethod}` as SalesInvoicesHubKey)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusCell row={row} />
                      </td>
                      <td className={cn(num, "font-semibold text-[var(--am-text-primary)]")} dir="ltr">
                        {formatMoney(row.fin.total, inv.currency, locale)}
                      </td>
                      <td
                        className={cn(num, "font-bold", row.fin.outstanding > 0.009 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")}
                        dir="ltr"
                      >
                        {inv.status === "posted" ? formatMoney(row.fin.outstanding, inv.currency, locale) : "—"}
                      </td>
                      <td className="relative z-[2] px-1.5 py-2" data-row-ignore>
                        <RowActions
                          inv={inv}
                          outstanding={inv.status === "posted" && row.fin.outstanding > 0.009}
                          onEdit={() => onEdit(inv)}
                          onPost={() => onPost(inv)}
                          onCancel={() => onCancel(inv)}
                        />
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
              <tfoot>
                {(["USD", "EGP"] as const)
                  .filter((c) => sums[c].total > 0)
                  .map((c) => (
                    <tr key={c} className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]">
                      <td className="px-3 py-2.5" colSpan={5}>
                        {tsih(locale, "sih.total")} · {tsih(locale, "sih.status.posted")} ({c})
                      </td>
                      <td className={num} dir="ltr">{formatMoney(sums[c].total, c, locale)}</td>
                      <td className={cn(num, "text-[var(--am-danger-600)]")} dir="ltr">{formatMoney(sums[c].outstanding, c, locale)}</td>
                      <td />
                    </tr>
                  ))}
              </tfoot>
            </table>
          </div>

          {/* Mobile: record cards */}
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {visible.map((row) => {
              const inv = row.invoice;
              const customer = salesCustomerName(inv.customerId, locale);
              return (
                <li key={inv.id}>
                  <RecordCardLink href={salesInvoiceDetailsHref(inv.id)} label={`${inv.number} — ${customer}`} className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">{inv.number}</p>
                        <p className="truncate text-[13px] font-semibold text-[var(--am-text-primary)]">{customer}</p>
                        <p className="text-[11px] text-[var(--am-text-muted)]">
                          <span dir="ltr">{formatIsoDate(inv.invoiceDate, locale)}</span> · {tsih(locale, `sih.pay.${inv.paymentMethod}` as SalesInvoicesHubKey)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {formatMoney(row.fin.total, inv.currency, locale)}
                        </span>
                        <StatusBadge
                          label={
                            inv.status === "posted"
                              ? tsih(locale, `sih.settle.${row.fin.settlement}` as SalesInvoicesHubKey)
                              : tsih(locale, `sih.status.${inv.status}` as SalesInvoicesHubKey)
                          }
                          tone={inv.status === "posted" ? SETTLE_TONE[row.fin.settlement] : STATUS_TONE[inv.status]}
                        />
                      </div>
                    </div>
                    {inv.status === "posted" && row.fin.outstanding > 0.009 ? (
                      <p className="mt-1.5 text-[11.5px] font-bold text-[var(--am-danger-600)]">
                        {tsih(locale, "sih.col.outstanding")}: <span dir="ltr">{formatMoney(row.fin.outstanding, inv.currency, locale)}</span>
                      </p>
                    ) : null}
                  </RecordCardLink>
                </li>
              );
            })}
          </ul>

          {rows.length > 10 ? (
            <PaginationBar
              page={safePage}
              pageCount={pageCount}
              pageSize={pageSize}
              pageSizeOptions={[10, 25, 50]}
              onPageChange={setPage}
              onPageSizeChange={(s) => {
                setPageSize(s);
                setPage(1);
              }}
              label={tsih(locale, "sih.table.title")}
              pageSizeLabel={locale === "ar" ? "لكل صفحة" : "Per page"}
              firstLabel={locale === "ar" ? "الأولى" : "First"}
              prevLabel={locale === "ar" ? "السابق" : "Previous"}
              nextLabel={locale === "ar" ? "التالي" : "Next"}
              lastLabel={locale === "ar" ? "الأخيرة" : "Last"}
              dir={dir}
              className="border-t border-[var(--am-border-default)] px-3 py-2"
            />
          ) : null}
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Side cards ─────────────────────────── */

function OpenInvoicesCard({ hub }: { hub: SalesInvoicesHub }) {
  const { locale } = useLocale();
  const agingTotal = hub.aging.reduce((t, b) => t + b.amountUsd, 0);
  const agingColors = [AM_CHART_PALETTE.positive, AM_CHART_PALETTE.warning, "var(--am-danger-600)", "var(--am-navy-800)"];
  return (
    <DashboardCard
      title={tsih(locale, "sih.open.title")}
      icon={<Clock3 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <Link href="/customer-balances" className="text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline">
          {tsih(locale, "sih.viewAll")}
        </Link>
      }
    >
      {hub.openInvoices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-8 text-center">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]">
            <HandCoins className="size-5" aria-hidden />
          </span>
          <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">{tsih(locale, "sih.open.empty")}</p>
        </div>
      ) : (
        <>
          <div className="px-3.5 pt-3">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
              {hub.aging.map((b, i) =>
                b.amountUsd > 0 ? (
                  <span key={b.bucket} style={{ width: `${(b.amountUsd / (agingTotal || 1)) * 100}%`, background: agingColors[i] }} />
                ) : null,
              )}
            </div>
            <dl className="mt-2 grid grid-cols-4 gap-1 text-[10.5px]">
              {hub.aging.map((b, i) => (
                <div key={b.bucket} className="min-w-0">
                  <dt className="flex items-center gap-1 font-semibold text-[var(--am-text-secondary)]">
                    <span className="size-1.5 shrink-0 rounded-full" style={{ background: agingColors[i] }} aria-hidden />
                    <span dir="ltr">{tsih(locale, `sih.aging.${b.bucket}` as SalesInvoicesHubKey)}</span>
                  </dt>
                  <dd className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {usdCompact(b.amountUsd, locale)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <ul className="mt-2 divide-y divide-[var(--am-border-default)] border-t border-[var(--am-border-default)]">
            {hub.openInvoices.slice(0, 6).map(({ invoice: inv, fin }) => (
              <li key={inv.id}>
                <RecordCardLink href={salesInvoiceDetailsHref(inv.id)} label={inv.number} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                      {salesCustomerName(inv.customerId, locale)}
                    </span>
                    <span className="block text-[11px] text-[var(--am-text-muted)]">
                      <span dir="ltr" className="font-mono">{inv.number}</span> · {formatCount(fin.ageDays, locale)} {tsih(locale, "sih.open.days")}
                    </span>
                  </span>
                  <span className={cn("shrink-0 text-[12.5px] font-extrabold tabular-nums", fin.ageDays > 30 ? "text-[var(--am-danger-600)]" : "text-[var(--am-warning-600)]")} dir="ltr">
                    {formatMoney(fin.outstanding, inv.currency, locale)}
                  </span>
                </RecordCardLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

function TopCustomersCard({ hub }: { hub: SalesInvoicesHub }) {
  const { locale } = useLocale();
  const max = Math.max(...hub.topCustomers.map((c) => c.netSalesUsd), 1);
  return (
    <DashboardCard
      title={tsih(locale, "sih.top.title")}
      icon={<Users className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.topCustomers.length === 0 ? (
        <p className="px-4 py-8 text-center text-[12.5px] font-medium text-[var(--am-text-secondary)]">{tsih(locale, "sih.top.empty")}</p>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.topCustomers.map((c, i) => (
            <li key={c.customerId}>
              <RecordCardLink href={customerDetailsHref(c.customerId)} label={salesCustomerName(c.customerId, locale)} className="block px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[11px] font-bold text-[var(--am-blue-700)]">
                      {formatCount(i + 1, locale)}
                    </span>
                    <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{salesCustomerName(c.customerId, locale)}</span>
                  </span>
                  <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {usdCompact(c.netSalesUsd, locale)}
                  </span>
                </div>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span className="block h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${Math.max(4, (c.netSalesUsd / max) * 100)}%` }} />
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

export function SalesInvoicesOverview() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const hydrated = useSalesInvoicesHydrated();
  const invoices = useSalesInvoices();
  const returns = useSalesReturns();
  const receipts = useReceiptsPayments();
  const customers = useCustomers();
  const items = useItems();
  const warehouses = useWarehouses();
  const rates = useExchangeRates();
  void useWarehouseStock();
  const actions = useSalesInvoiceActions();
  const canSeeProfit = mounted ? canViewCostClass("profitability") : true;

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [filters, setFilters] = useState<InvoiceFilters>(DEFAULT_FILTERS);
  const [form, setForm] = useState<{ editing: SalesInvoiceRecord | null; customerId?: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<SalesInvoiceRecord | null>(null);
  function reprintLast() {
    const id = lastReceiptInvoiceId();
    const inv = id ? getSalesInvoiceById(id) : undefined;
    if (!inv) {
      toast.push(tpos(locale, "pos.noLast"), "error");
      return;
    }
    setReceiptInvoice(inv);
  }

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const ready = mounted && hydrated;
  const hub = useMemo(
    () => (ready ? buildSalesInvoicesHub({ from, to }) : EMPTY_HUB),
    // Store snapshots: recompute whenever any linked document changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, from, to, invoices, returns, receipts, customers, items, rates],
  );

  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr : w.nameEn) : id;
  };
  const filtered = applyFilters(hub.rows, filters, locale, warehouseName);
  const canCreate = customers.some((c) => c.status === "active") && warehouses.some((w) => w.status === "active");

  // Deep links: legacy `?si=` opens the record page; `?create=1&customer=` opens the form.
  const handledLink = useRef("");
  const siParam = searchParams.get("si")?.trim() ?? "";
  const createParam = searchParams.get("create") === "1";
  const customerParam = searchParams.get("customer")?.trim() ?? "";
  useEffect(() => {
    if (!ready) return;
    const key = `${siParam}|${createParam}|${customerParam}`;
    if (handledLink.current === key) return;
    handledLink.current = key;
    if (siParam) {
      const inv = getSalesInvoiceById(siParam);
      router.replace(salesInvoiceDetailsHref(inv?.id ?? siParam));
      return;
    }
    if (createParam) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link create once per query
      setForm({ editing: null, customerId: customerParam || undefined });
      router.replace("/sales-invoices", { scroll: false });
    }
  }, [ready, siParam, createParam, customerParam, router]);

  function openCreate() {
    setForm({ editing: null });
  }

  function handlePost(inv: SalesInvoiceRecord) {
    const gate = salesInvoiceApprovalGate(inv);
    if (gate.status === "required" || gate.status === "rejected") {
      actions.requestApproval(inv);
      return;
    }
    actions.requestPost(inv);
  }

  function exportCsv() {
    const headers =
      locale === "ar"
        ? ["الرقم", "التاريخ", "العميل", "المخزن", "الحالة", "الدفع", "التحصيل", "العملة", "الإجمالي", "الخصم", "المرتجعات", "المحصّل", "المتبقي"]
        : ["Number", "Date", "Customer", "Warehouse", "Status", "Payment", "Collection", "Currency", "Total", "Discount", "Returns", "Collected", "Outstanding"];
    const lines = [headers.map(csvCell).join(",")];
    for (const { invoice: inv, fin } of filtered) {
      lines.push(
        [
          inv.number,
          inv.invoiceDate,
          salesCustomerName(inv.customerId, locale),
          warehouseName(inv.warehouseId),
          tsih(locale, `sih.status.${inv.status}` as SalesInvoicesHubKey),
          tsih(locale, `sih.pay.${inv.paymentMethod}` as SalesInvoicesHubKey),
          tsih(locale, `sih.settle.${fin.settlement}` as SalesInvoicesHubKey),
          inv.currency,
          fin.total.toFixed(2),
          fin.discount.toFixed(2),
          fin.returnsCredit.toFixed(2),
          fin.collected.toFixed(2),
          fin.outstanding.toFixed(2),
        ]
          .map(csvCell)
          .join(","),
      );
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-sales-invoices-${todayIsoDate()}.csv`);
    toast.push(tsih(locale, "sih.toast.exported"), "success");
  }

  function getExportModel(): DocumentExportModel | null {
    if (filtered.length === 0) return null;
    return {
      documentId: `SALES-INVOICES-${to}`,
      title: tsih(locale, "sih.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tsih(locale, "sih.table.title"),
      locale,
      meta: [
        { label: tsih(locale, "sih.kpi.netSales"), value: `${usd(hub.netSalesUsd, locale)} (${tsih(locale, "sih.usdEq")})` },
        { label: tsih(locale, "sih.kpi.collected"), value: usd(hub.collectedUsd, locale) },
        { label: tsih(locale, "sih.kpi.outstanding"), value: usd(hub.outstandingUsd, locale) },
      ],
      columns: [
        { key: "number", label: tsih(locale, "sih.col.number") },
        { key: "date", label: tsih(locale, "sih.col.date") },
        { key: "customer", label: tsih(locale, "sih.col.customer") },
        { key: "payment", label: tsih(locale, "sih.col.payment") },
        { key: "status", label: tsih(locale, "sih.col.status") },
        { key: "collection", label: tsih(locale, "sih.col.settlement") },
        { key: "total", label: tsih(locale, "sih.col.total"), align: "end" },
        { key: "outstanding", label: tsih(locale, "sih.col.outstanding"), align: "end" },
      ],
      rows: filtered.map(({ invoice: inv, fin }) => ({
        cells: {
          number: inv.number,
          date: formatIsoDate(inv.invoiceDate, locale),
          customer: salesCustomerName(inv.customerId, locale),
          payment: tsih(locale, `sih.pay.${inv.paymentMethod}` as SalesInvoicesHubKey),
          status: tsih(locale, `sih.status.${inv.status}` as SalesInvoicesHubKey),
          collection: tsih(locale, `sih.settle.${fin.settlement}` as SalesInvoicesHubKey),
          total: formatMoney(fin.total, inv.currency, locale),
          outstanding: inv.status === "posted" ? formatMoney(fin.outstanding, inv.currency, locale) : "—",
        },
      })),
      fileStem: `sales-invoices-${to}`,
    };
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tsih(locale, "sih.title")}
          subtitle={tsih(locale, "sih.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <ReceiptText className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <TransactionFeedbackHistoryButton />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={reprintLast} aria-label={tpos(locale, "pos.reprint")} title={tpos(locale, "pos.reprint")}>
                <Printer className="size-3.5" aria-hidden />
                <span className="hidden xl:inline">{tpos(locale, "pos.reprint")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tsih(locale, "sih.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tsih(locale, "sih.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={filtered.length === 0} title={(filtered.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tsih(locale, "sih.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tsih(locale, "sih.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={openCreate} disabled={!canCreate}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tsih(locale, "sih.create")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow hub={hub} canSeeProfit={canSeeProfit} />
        </div>
      </div>

      {hub.fxMissing > 0 ? (
        <p
          role="status"
          className="relative z-[1] flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]"
        >
          <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
          {formatCount(hub.fxMissing, locale)} {tsih(locale, "sih.fxMissing")}
        </p>
      ) : null}

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TrendCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <PaymentMixCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <OperationsCard onCreate={openCreate} canCreate={canCreate} />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <InvoicesTableCard
            rows={filtered}
            totalRows={hub.rows.length}
            filters={filters}
            onFilters={setFilters}
            getExportModel={getExportModel}
            onCreate={openCreate}
            onEdit={(inv) => setForm({ editing: inv })}
            onPost={handlePost}
            onCancel={actions.requestCancel}
          />
        </div>
        <div className="min-h-0 min-w-0">
          <div className="grid min-h-0 gap-3 md:grid-cols-2 min-[1440px]:flex min-[1440px]:flex-col min-[1440px]:[&>*:last-child]:flex-1">
            <OpenInvoicesCard hub={hub} />
            <TopCustomersCard hub={hub} />
          </div>
        </div>
      </div>

      <SalesInvoiceFormDialog
        open={form != null}
        editing={form?.editing ?? null}
        initial={form?.customerId ? { customerId: form.customerId } : undefined}
        onClose={() => setForm(null)}
        onSaved={(inv, { receipt }) => {
          if (form?.editing) return false;
          router.push(`${salesInvoiceDetailsHref(inv.id)}${receipt ? "?receipt=1" : ""}`);
          return true;
        }}
      />
      {actions.dialog}
      <ReceiptDialog invoice={receiptInvoice} autoPrint onClose={() => setReceiptInvoice(null)} />

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tsih(locale, "sih.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tsih(locale, "sih.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tsih(locale, "sih.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}
