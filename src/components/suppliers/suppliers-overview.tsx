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
  CircleAlert,
  ClipboardList,
  FileText,
  Globe2,
  History,
  Hourglass,
  PackageCheck,
  Pencil,
  Plus,
  Power,
  ReceiptText,
  Scale,
  Search,
  ShoppingCart,
  Table2,
  Trash2,
  TrendingUp,
  Truck,
  Upload,
  UserPlus,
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
import { CountryFlag } from "@/components/suppliers/country-flag";
import { SupplierDialogs, type SupplierDialogKind } from "@/components/suppliers/supplier-dialogs";
import {
  ApAgingBadge,
  ApAgingBars,
  HubEmptyState,
  HubNotice,
  SplitAmount,
  SupplierAvatar,
  TOOLTIP_STYLE,
  avatarColor,
  monthLabel,
  splitParts,
  supplierName,
  usdCompact,
} from "@/components/suppliers/supplier-hub-ui";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { SUPPLIER_COUNTRY_LABELS } from "@/config/mock-suppliers";
import { ts, tsCount, type SupplierKey } from "@/i18n/suppliers";
import { tsh, type SuppliersHubKey } from "@/i18n/suppliers-hub";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  purchaseInvoiceDetailsHref,
  purchaseInvoicesHref,
  purchaseOrderDetailsHref,
  receiptPaymentDetailsHref,
  receiptsPaymentsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import {
  AP_OVERDUE_BUCKETS,
  buildSuppliersHub,
  hasAmount,
  trendGranularity,
  type SupplierHubRow,
  type SuppliersHub,
} from "@/lib/suppliers-hub";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { SupplierCountryCode } from "@/types/supplier";

const EMPTY_SPLIT = { USD: 0, EGP: 0 };

const EMPTY_HUB = (from: string, to: string): SuppliersHub => ({
  period: { from, to },
  supplierCount: 0,
  activeCount: 0,
  inactiveCount: 0,
  activeInPeriod: 0,
  periodPurchases: 0,
  periodPayments: 0,
  periodInvoiceCount: 0,
  periodPaymentCount: 0,
  paymentRatePct: null,
  outstanding: EMPTY_SPLIT,
  overdue: EMPTY_SPLIT,
  overdueSupplierCount: 0,
  overdueInvoiceCount: 0,
  openOrders: { count: 0, USD: 0, EGP: 0 },
  draftInvoices: 0,
  aging: [],
  trend: [],
  byCountry: [],
  recent: [],
  fxMissing: 0,
  rows: [],
});

export function countryName(code: SupplierCountryCode, locale: Locale) {
  const label = SUPPLIER_COUNTRY_LABELS[code];
  return label ? (locale === "ar" ? label.ar : label.en) : code;
}

/* ─────────────────────────── KPIs ─────────────────────────── */

function SuppliersKpiRow({ hub }: { hub: SuppliersHub }) {
  const { locale } = useLocale();
  const usd = (v: number) => formatMoney(v, "USD", locale);
  const outstanding = splitParts(hub.outstanding, locale);
  const overdue = splitParts(hub.overdue, locale);
  const openValue = splitParts({ USD: hub.openOrders.USD, EGP: hub.openOrders.EGP }, locale);
  const tiles = [
    {
      id: "suppliers",
      icon: Truck,
      tone: "purple" as const,
      label: tsh(locale, "sh.kpi.suppliers"),
      value: `${formatCount(hub.activeCount, locale)} / ${formatCount(hub.supplierCount, locale)}`,
      footer: `${formatCount(hub.activeInPeriod, locale)} ${tsh(locale, "sh.kpi.suppliersFoot")}`,
    },
    {
      id: "purchases",
      icon: ShoppingCart,
      tone: "blue" as const,
      label: tsh(locale, "sh.kpi.purchases"),
      value: usd(hub.periodPurchases),
      footer: `${formatCount(hub.periodInvoiceCount, locale)} ${tsh(locale, "sh.kpi.purchasesFoot")}`,
    },
    {
      id: "payments",
      icon: Wallet,
      tone: "green" as const,
      label: tsh(locale, "sh.kpi.payments"),
      value: usd(hub.periodPayments),
      footer:
        hub.paymentRatePct == null
          ? tsh(locale, "sh.kpi.paymentRate")
          : `${tsh(locale, "sh.kpi.paymentRate")}: ${formatShare(hub.paymentRatePct, locale)}`,
    },
    {
      id: "outstanding",
      icon: Scale,
      tone: "orange" as const,
      label: tsh(locale, "sh.kpi.outstanding"),
      value: outstanding.primary,
      footer: outstanding.secondary ? `+ ${outstanding.secondary}` : tsh(locale, "sh.kpi.outstandingFoot"),
    },
    {
      id: "overdue",
      icon: AlarmClock,
      tone: "red" as const,
      label: tsh(locale, "sh.kpi.overdue"),
      value: overdue.primary,
      footer: `${formatCount(hub.overdueSupplierCount, locale)} ${tsh(locale, "sh.kpi.overdueFoot")}${
        overdue.secondary ? ` · ${overdue.secondary}` : ""
      }`,
    },
    {
      id: "orders",
      icon: ClipboardList,
      tone: "blue" as const,
      label: tsh(locale, "sh.kpi.openOrders"),
      value: formatCount(hub.openOrders.count, locale),
      footer: `${openValue.primary}${openValue.secondary ? ` + ${openValue.secondary}` : ""} ${tsh(locale, "sh.kpi.openOrdersFoot")}`,
      href: "/purchase-orders",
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

/* ─────────────────────────── Purchases vs payments ─────────────────────────── */

export function PurchasesPaymentsChart({
  data,
  daily,
}: {
  data: { key: string; label: string; purchases: number; payments: number }[];
  daily: boolean;
}) {
  const { locale } = useLocale();
  return (
    <>
      <div className="mb-1 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: AM_CHART_PALETTE.primary }} aria-hidden />
          {tsh(locale, "sh.trend.purchases")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 rounded-full" style={{ background: AM_CHART_PALETTE.positive }} aria-hidden />
          {tsh(locale, "sh.trend.payments")}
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
              minTickGap={14}
              reversed={locale === "ar"}
            />
            <YAxis
              tickFormatter={(v: number) => usdCompact(v, locale)}
              tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
              axisLine={false}
              tickLine={false}
              width={50}
              orientation={locale === "ar" ? "right" : "left"}
            />
            <Tooltip
              formatter={(value, name) => [
                formatMoney(Number(value), "USD", locale),
                tsh(locale, name === "purchases" ? "sh.trend.purchases" : "sh.trend.payments"),
              ]}
              contentStyle={TOOLTIP_STYLE}
              cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 6%, transparent)" }}
            />
            <Bar dataKey="purchases" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={26} />
            <Line
              type="monotone"
              dataKey="payments"
              stroke={AM_CHART_PALETTE.positive}
              strokeWidth={2.25}
              dot={daily ? false : { r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.positive }}
              activeDot={{ r: 4.5 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartFrame>
    </>
  );
}

function TrendCard({ hub }: { hub: SuppliersHub }) {
  const { locale } = useLocale();
  const daily = trendGranularity(hub.period) === "day";
  const data = useMemo(
    () =>
      hub.trend.map((p) => ({
        ...p,
        label: daily ? formatIsoDate(p.key, locale) : monthLabel(p.key, locale),
      })),
    [hub.trend, daily, locale],
  );
  const empty = data.every((p) => p.purchases === 0 && p.payments === 0);
  return (
    <DashboardCard
      title={tsh(locale, "sh.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tsh(locale, "sh.usdEq")}</span>}
    >
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 48, 36, 62, 54, 78].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tsh(locale, "sh.trend.empty")}</p>
        </div>
      ) : (
        <PurchasesPaymentsChart data={data} daily={daily} />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Aging ─────────────────────────── */

function AgingCard({ hub }: { hub: SuppliersHub }) {
  const { locale } = useLocale();
  const empty = hub.aging.every((a) => a.invoiceCount === 0);
  return (
    <DashboardCard
      title={tsh(locale, "sh.aging.title")}
      icon={<Hourglass className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5"
      action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tsh(locale, "sh.aging.basis")}</span>}
    >
      {empty ? (
        <HubEmptyState icon={Hourglass} label={tsh(locale, "sh.aging.empty")} tone="green" />
      ) : (
        <ApAgingBars aging={hub.aging} />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Operations ─────────────────────────── */

function OperationsCard({ onAdd }: { onAdd: () => void }) {
  const { locale } = useLocale();
  const actions: { id: string; label: string; icon: typeof UserPlus; href?: string }[] = [
    { id: "supplier", label: tsh(locale, "sh.ops.supplier"), icon: UserPlus },
    { id: "order", label: tsh(locale, "sh.ops.order"), icon: ClipboardList, href: "/purchase-orders" },
    { id: "invoice", label: tsh(locale, "sh.ops.invoice"), icon: ReceiptText, href: purchaseInvoicesHref({ create: true }) },
    { id: "receipt", label: tsh(locale, "sh.ops.receipt"), icon: PackageCheck, href: "/goods-receipts" },
    { id: "payment", label: tsh(locale, "sh.ops.payment"), icon: Wallet, href: receiptsPaymentsHref({ create: "payment" }) },
    { id: "balances", label: tsh(locale, "sh.ops.balances"), icon: FileText, href: "/supplier-balances" },
  ];
  const tileClass = cn(
    "group flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
  );
  return (
    <DashboardCard
      title={tsh(locale, "sh.ops.title")}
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

const PAGE_SIZES = [10, 25, 50] as const;

function isOverdue(r: SupplierHubRow) {
  return r.worstBucket != null && AP_OVERDUE_BUCKETS.has(r.worstBucket);
}

function RowActions({
  name,
  active,
  onEdit,
  onStatus,
  onRemove,
}: {
  name: string;
  active: boolean;
  onEdit: () => void;
  onStatus: () => void;
  onRemove: () => void;
}) {
  const { locale } = useLocale();
  const btn =
    "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors";
  const statusLabel = tsh(locale, active ? "sh.table.deactivate" : "sh.table.activate");
  return (
    <div className="flex items-center justify-center gap-0.5">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`${tsh(locale, "sh.table.edit")} ${name}`}
        title={tsh(locale, "sh.table.edit")}
        className={cn(btn, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onStatus}
        aria-label={`${statusLabel} ${name}`}
        title={statusLabel}
        className={cn(
          btn,
          active
            ? "hover:bg-[color-mix(in_srgb,var(--am-warning-600)_12%,var(--am-surface-raised))] hover:text-[var(--am-warning-600)]"
            : "hover:bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] hover:text-[var(--am-success-600)]",
        )}
      >
        <Power className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${tsh(locale, "sh.table.remove")} ${name}`}
        title={tsh(locale, "sh.table.remove")}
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

function BalanceCell({ r }: { r: SupplierHubRow }) {
  const { locale } = useLocale();
  if (hasAmount(r.outstanding)) {
    return (
      <SplitAmount
        split={r.outstanding}
        className={isOverdue(r) ? "text-[var(--am-danger-600)]" : "text-[var(--am-blue-700)]"}
      />
    );
  }
  if (hasAmount(r.advance)) {
    return (
      <span className="inline-flex flex-col items-end leading-tight text-[var(--am-success-600)]">
        <SplitAmount split={r.advance} />
        <span className="text-[10.5px] font-semibold">{tsh(locale, "sh.table.advance")}</span>
      </span>
    );
  }
  return (
    <span className="text-[var(--am-text-muted)]" dir="ltr">
      {formatMoney(0, "USD", locale)}
    </span>
  );
}

type RowAction = "edit" | "status" | "remove";

function SuppliersTableCard({
  hub,
  rows,
  query,
  onQuery,
  filter,
  onFilter,
  getExportModel,
  onAdd,
  onRowAction,
  page,
  onPage,
  pageSize,
  onPageSize,
}: {
  hub: SuppliersHub;
  rows: SupplierHubRow[];
  page: number;
  onPage: (p: number) => void;
  pageSize: number;
  onPageSize: (n: number) => void;
  query: string;
  onQuery: (q: string) => void;
  filter: Filter;
  onFilter: (f: Filter) => void;
  getExportModel: () => DocumentExportModel | null;
  onAdd: () => void;
  onRowAction: (kind: RowAction, id: string) => void;
}) {
  const { locale, dir } = useLocale();
  const usd = (v: number) => formatMoney(v, "USD", locale);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const totals = rows.reduce(
    (t, r) => ({
      purchases: t.purchases + r.periodPurchases,
      payments: t.payments + r.periodPayments,
      USD: t.USD + r.outstanding.USD,
      EGP: t.EGP + r.outstanding.EGP,
    }),
    { purchases: 0, payments: 0, USD: 0, EGP: 0 },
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
          onChange={(e) => onQuery(e.target.value)}
          placeholder={tsh(locale, "sh.table.search")}
          aria-label={tsh(locale, "sh.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[15rem]"
        />
      </div>
      <div
        role="radiogroup"
        aria-label={tsh(locale, "sh.table.status")}
        className="inline-flex h-8 max-w-full items-center overflow-x-auto rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
      >
        {(["all", "active", "inactive", "due", "overdue"] as const).map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={filter === f}
            onClick={() => onFilter(f)}
            className={cn(
              "am-focus-ring h-full shrink-0 whitespace-nowrap rounded-[5px] px-2 text-[11.5px] font-bold am-transition-colors",
              filter === f
                ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
            )}
          >
            {tsh(locale, `sh.filter.${f}` as SuppliersHubKey)}
          </button>
        ))}
      </div>
      <DocumentExportMenu getModel={getExportModel} disabled={rows.length === 0} compact align="end" />
    </div>
  );

  const th =
    "px-2.5 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
  const num = "px-2.5 py-2.5 text-end tabular-nums whitespace-nowrap";

  const actionsFor = (r: SupplierHubRow, name: string) => (
    <RowActions
      name={name}
      active={r.status === "active"}
      onEdit={() => onRowAction("edit", r.supplierId)}
      onStatus={() => onRowAction("status", r.supplierId)}
      onRemove={() => onRowAction("remove", r.supplierId)}
    />
  );

  return (
    <DashboardCard
      title={tsh(locale, "sh.table.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={header}
    >
      {hub.rows.length === 0 ? (
        <HubEmptyState
          icon={Truck}
          label={tsh(locale, "sh.table.empty")}
          action={
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onAdd}>
              <Plus className="size-4" aria-hidden />
              {tsh(locale, "sh.add")}
            </button>
          }
        />
      ) : rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tsh(locale, "sh.table.noMatch")}</p>
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[900px] text-[12.5px]">
              <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
                <tr>
                  <th className={th}>{tsh(locale, "sh.table.supplier")}</th>
                  <th className={th}>{tsh(locale, "sh.table.status")}</th>
                  <th className={cn(th, "text-end")}>{tsh(locale, "sh.table.purchases")}</th>
                  <th className={cn(th, "text-end")}>{tsh(locale, "sh.table.payments")}</th>
                  <th className={cn(th, "text-end")}>{tsh(locale, "sh.table.outstanding")}</th>
                  <th className={th}>{tsh(locale, "sh.table.aging")}</th>
                  <th className={cn(th, "text-center")}>{tsh(locale, "sh.table.orders")}</th>
                  <th className={th}>{tsh(locale, "sh.table.last")}</th>
                  <th className={cn(th, "w-[104px] text-center")}>
                    <span className="sr-only">{tsh(locale, "sh.table.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => {
                  const name = supplierName(r, locale);
                  return (
                    <RecordTableRow key={r.supplierId}>
                      <td className="relative px-3 py-2.5">
                        <StretchedRecordLink href={supplierDetailsHref(r.supplierId)} label={`${r.code} — ${name}`}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <SupplierAvatar name={name} seed={r.supplierId} size="sm" />
                            <span className="min-w-0">
                              <span className="block max-w-[15rem] truncate font-bold text-[var(--am-text-primary)]">{name}</span>
                              <span className="flex items-center gap-1.5 text-[11px] text-[var(--am-text-muted)]">
                                <CountryFlag code={r.countryCode} className="size-3.5" />
                                <span dir="ltr">{r.code}</span>
                                <span aria-hidden>·</span>
                                <span className="truncate">{countryName(r.countryCode, locale)}</span>
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          label={tsh(locale, r.status === "active" ? "sh.status.active" : "sh.status.inactive")}
                          tone={r.status === "active" ? "approved" : "inventory"}
                        />
                      </td>
                      <td className={cn(num, "font-semibold text-[var(--am-text-primary)]")} dir="ltr">
                        {usd(r.periodPurchases)}
                      </td>
                      <td className={cn(num, "text-[var(--am-success-600)]")} dir="ltr">
                        {usd(r.periodPayments)}
                      </td>
                      <td className={cn(num, "font-bold")}>
                        <BalanceCell r={r} />
                      </td>
                      <td className="px-3 py-2.5">
                        <ApAgingBadge bucket={r.worstBucket} />
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums">
                        {r.openOrders > 0 ? (
                          <span className="inline-flex min-w-6 justify-center rounded-full bg-[var(--am-blue-100)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--am-blue-700)]">
                            {formatCount(r.openOrders, locale)}
                          </span>
                        ) : (
                          <span className="text-[var(--am-text-muted)]">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[var(--am-text-secondary)]" dir="ltr">
                        {r.lastTransaction ? formatIsoDate(r.lastTransaction, locale) : "—"}
                      </td>
                      <td className="relative z-[2] px-1.5 py-2.5" data-row-ignore>
                        {actionsFor(r, name)}
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]">
                  <td className="px-3 py-2.5" colSpan={2}>
                    {tsh(locale, "sh.table.total")} · {formatCount(rows.length, locale)}
                  </td>
                  <td className={num} dir="ltr">
                    {usd(totals.purchases)}
                  </td>
                  <td className={num} dir="ltr">
                    {usd(totals.payments)}
                  </td>
                  <td className={num}>
                    <SplitAmount split={{ USD: totals.USD, EGP: totals.EGP }} />
                  </td>
                  <td colSpan={4} />
                </tr>
              </tfoot>
            </table>
          </div>

          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {pageRows.map((r) => {
              const name = supplierName(r, locale);
              return (
                <li key={r.supplierId} className="relative">
                  <div className="absolute end-2 top-2 z-[2]">{actionsFor(r, name)}</div>
                  <RecordCardLink href={supplierDetailsHref(r.supplierId)} label={`${r.code} — ${name}`} className="px-3.5 py-3 pe-28">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <SupplierAvatar name={name} seed={r.supplierId} />
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                        <span className="flex items-center gap-1.5 text-[11px] text-[var(--am-text-muted)]">
                          <CountryFlag code={r.countryCode} className="size-3.5" />
                          <span dir="ltr">{r.code}</span>
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              r.status === "active" ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]",
                            )}
                            aria-hidden
                          />
                          {tsh(locale, r.status === "active" ? "sh.status.active" : "sh.status.inactive")}
                        </span>
                      </span>
                    </span>
                  </RecordCardLink>
                  <dl className="grid grid-cols-3 gap-2 px-3.5 pb-3 text-[11px]">
                    <div className="min-w-0">
                      <dt className="text-[var(--am-text-muted)]">{tsh(locale, "sh.table.purchases")}</dt>
                      <dd className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {usd(r.periodPurchases)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[var(--am-text-muted)]">{tsh(locale, "sh.table.outstanding")}</dt>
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
                      <dt className="text-[var(--am-text-muted)]">{tsh(locale, "sh.table.last")}</dt>
                      <dd className="truncate font-semibold text-[var(--am-text-secondary)]" dir="ltr">
                        {r.lastTransaction ? formatIsoDate(r.lastTransaction, locale) : "—"}
                      </dd>
                    </div>
                    {r.worstBucket ? (
                      <div className="col-span-3">
                        <ApAgingBadge bucket={r.worstBucket} />
                      </div>
                    ) : null}
                  </dl>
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
              onPageChange={onPage}
              onPageSizeChange={(n) => {
                onPageSize(n);
                onPage(1);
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

function TopPayablesCard({ hub }: { hub: SuppliersHub }) {
  const { locale } = useLocale();
  const top = hub.rows
    .filter((r) => hasAmount(r.outstanding))
    .sort((a, b) => b.outstanding.USD - a.outstanding.USD || b.outstanding.EGP - a.outstanding.EGP)
    .slice(0, 5);
  const max = Math.max(...top.map((r) => r.outstanding.USD), 1);
  return (
    <DashboardCard
      title={tsh(locale, "sh.top.title")}
      icon={<Scale className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {top.length === 0 ? (
        <HubEmptyState icon={Scale} label={tsh(locale, "sh.top.empty")} tone="green" />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {top.map((r, i) => {
            const name = supplierName(r, locale);
            const parts = splitParts(r.outstanding, locale);
            return (
              <li key={r.supplierId}>
                <Link
                  href={supplierDetailsHref(r.supplierId, { tab: "aging" })}
                  className="am-focus-ring flex items-center gap-2.5 px-3.5 py-2.5 am-transition-colors hover:bg-[var(--am-surface-page)]"
                >
                  <span className="w-4 shrink-0 text-center text-[12px] font-extrabold text-[var(--am-text-muted)]">{i + 1}</span>
                  <SupplierAvatar name={name} seed={r.supplierId} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                      <span
                        className={cn(
                          "shrink-0 text-[12px] font-extrabold tabular-nums",
                          isOverdue(r) ? "text-[var(--am-danger-600)]" : "text-[var(--am-blue-700)]",
                        )}
                        dir="ltr"
                      >
                        {parts.primary}
                      </span>
                    </span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.max((r.outstanding.USD / max) * 100, 4)}%`,
                          background: isOverdue(r) ? "var(--am-danger-600)" : avatarColor(r.supplierId),
                        }}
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

const COUNTRY_COLORS = [
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.benchmark,
  AM_CHART_PALETTE.muted,
] as const;

function SourcingCard({ hub }: { hub: SuppliersHub }) {
  const { locale } = useLocale();
  const top = hub.byCountry.slice(0, 5);
  const rest = hub.byCountry.slice(5);
  const slices = [
    ...top.map((c, i) => ({
      id: c.countryCode,
      name: countryName(c.countryCode, locale),
      value: c.purchases,
      color: COUNTRY_COLORS[i % COUNTRY_COLORS.length]!,
    })),
    ...(rest.length > 0
      ? [
          {
            id: "other",
            name: tsh(locale, "sh.country.other"),
            value: rest.reduce((s, c) => s + c.purchases, 0),
            color: AM_CHART_PALETTE.muted,
          },
        ]
      : []),
  ].filter((s) => s.value > 0);
  return (
    <DashboardCard
      title={tsh(locale, "sh.country.title")}
      icon={<Globe2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center p-3"
    >
      {slices.length === 0 ? (
        <HubEmptyState icon={Globe2} label={tsh(locale, "sh.country.empty")} />
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: (
              <span dir="ltr" className="tabular-nums">
                {usdCompact(s.value, locale)}
              </span>
            ),
          }))}
          centerPrimary={formatCount(hub.activeInPeriod, locale)}
          centerSecondary={tsh(locale, "sh.country.center")}
          tooltipFormatter={(value) => formatMoney(value, "USD", locale)}
          size="sm"
          legendStart
          className="w-full"
        />
      )}
    </DashboardCard>
  );
}

function RecentDocsCard({ hub }: { hub: SuppliersHub }) {
  const { locale } = useLocale();
  const byId = new Map(hub.rows.map((r) => [r.supplierId, r] as const));
  const tone = {
    invoice: { icon: ReceiptText, color: "var(--am-blue-700)", href: purchaseInvoiceDetailsHref },
    payment: { icon: Wallet, color: "var(--am-success-600)", href: receiptPaymentDetailsHref },
    order: { icon: ClipboardList, color: "var(--am-purple-600)", href: purchaseOrderDetailsHref },
  } as const;
  return (
    <DashboardCard
      title={tsh(locale, "sh.recent.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.recent.length === 0 ? (
        <HubEmptyState icon={History} label={tsh(locale, "sh.recent.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.recent.slice(0, 6).map((d) => {
            const t = tone[d.kind];
            const Icon = t.icon;
            const supplier = byId.get(d.supplierId);
            return (
              <li key={`${d.kind}-${d.id}`}>
                <Link
                  href={t.href(d.id)}
                  className="am-focus-ring flex items-center justify-between gap-3 px-3.5 py-2.5 am-transition-colors hover:bg-[var(--am-surface-page)]"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]"
                      style={{ color: t.color, background: `color-mix(in srgb, ${t.color} 13%, var(--am-surface-raised))` }}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                        {supplier ? supplierName(supplier, locale) : d.supplierId}
                      </span>
                      <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                        {tsh(locale, `sh.kind.${d.kind}` as SuppliersHubKey)} ·{" "}
                        <span dir="ltr">
                          {d.number} · {formatIsoDate(d.date, locale)}
                        </span>
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-[12px] font-extrabold tabular-nums" style={{ color: t.color }} dir="ltr">
                    {formatMoney(d.amount, d.currency, locale)}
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

/* ─────────────────────────── Page ─────────────────────────── */

export function SuppliersOverview() {
  const { locale, dir } = useLocale();
  const mounted = useClientMounted();
  const suppliers = useSuppliers();
  const invoices = usePurchaseInvoices();
  const orders = usePurchaseOrders();
  const vouchers = useReceiptsPayments();
  const rates = useExchangeRates();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);
  const [dialog, setDialog] = useState<{ kind: SupplierDialogKind; id?: string } | null>(null);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  const hub = useMemo(
    () => (mounted ? buildSuppliersHub({ from, to }, { suppliers }) : EMPTY_HUB(from, to)),
    // Store snapshots: recompute when any source document changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mounted, from, to, suppliers, invoices, orders, vouchers, rates],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hub.rows
      .filter((r) => {
        if (filter === "active" && r.status !== "active") return false;
        if (filter === "inactive" && r.status !== "inactive") return false;
        if (filter === "due" && !hasAmount(r.outstanding)) return false;
        if (filter === "overdue" && !isOverdue(r)) return false;
        if (!q) return true;
        return `${r.code} ${r.nameEn} ${r.nameAr} ${r.phone} ${r.email} ${r.taxId}`.toLowerCase().includes(q);
      })
      .sort(
        (a, b) =>
          b.outstanding.USD - a.outstanding.USD ||
          b.outstanding.EGP - a.outstanding.EGP ||
          b.periodPurchases - a.periodPurchases ||
          a.code.localeCompare(b.code),
      );
  }, [hub.rows, query, filter]);

  function getExportModel(): DocumentExportModel | null {
    return {
      documentId: `SUPPLIERS-${to}`,
      title: tsh(locale, "sh.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tsh(locale, "sh.table.title"),
      locale,
      meta: [
        { label: tsh(locale, "sh.kpi.suppliers"), value: `${hub.activeCount} / ${hub.supplierCount}` },
        { label: tsh(locale, "sh.kpi.purchases"), value: formatMoney(hub.periodPurchases, "USD", locale) },
        { label: tsh(locale, "sh.kpi.payments"), value: formatMoney(hub.periodPayments, "USD", locale) },
      ],
      columns: [
        { key: "code", label: tsh(locale, "sh.table.code") },
        { key: "supplier", label: tsh(locale, "sh.table.supplier") },
        { key: "status", label: tsh(locale, "sh.table.status") },
        { key: "country", label: tsh(locale, "sh.table.country") },
        { key: "category", label: tsh(locale, "sh.table.category") },
        { key: "purchases", label: tsh(locale, "sh.table.purchases"), align: "end" },
        { key: "payments", label: tsh(locale, "sh.table.payments"), align: "end" },
        { key: "dueUsd", label: `${tsh(locale, "sh.table.outstanding")} USD`, align: "end" },
        { key: "dueEgp", label: `${tsh(locale, "sh.table.outstanding")} EGP`, align: "end" },
        { key: "aging", label: tsh(locale, "sh.table.aging") },
        { key: "orders", label: tsh(locale, "sh.table.orders"), align: "end" },
        { key: "last", label: tsh(locale, "sh.table.last") },
      ],
      rows: rows.map((r) => ({
        cells: {
          code: r.code,
          supplier: supplierName(r, locale),
          status: tsh(locale, r.status === "active" ? "sh.status.active" : "sh.status.inactive"),
          country: countryName(r.countryCode, locale),
          category: ts(locale, `suppliers.category.${r.category}` as SupplierKey),
          purchases: r.periodPurchases,
          payments: r.periodPayments,
          dueUsd: r.outstanding.USD,
          dueEgp: r.outstanding.EGP,
          aging: r.worstBucket ? tsh(locale, `sh.aging.${r.worstBucket}` as SuppliersHubKey) : "—",
          orders: r.openOrders,
          last: r.lastTransaction ? formatIsoDate(r.lastTransaction, locale) : "—",
        },
      })),
      totals: [
        { label: `${tsh(locale, "sh.kpi.outstanding")} USD`, value: formatMoney(hub.outstanding.USD, "USD", locale) },
        { label: `${tsh(locale, "sh.kpi.outstanding")} EGP`, value: formatMoney(hub.outstanding.EGP, "EGP", locale) },
      ],
      fileStem: `suppliers-${to}`,
    };
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tsh(locale, "sh.title")}
          subtitle={tsh(locale, "sh.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Truck className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={() => setDialog({ kind: "import" })}
                aria-label={tsh(locale, "sh.import")}
              >
                <Upload className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tsh(locale, "sh.import")}</span>
              </button>
              <button type="button" onClick={() => setDialog({ kind: "create" })} className={BANNER_BUTTON_CLASS}>
                <Plus className="size-4" aria-hidden />
                <span className="hidden sm:inline">{tsh(locale, "sh.add")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <SuppliersKpiRow hub={hub} />
        </div>
      </div>

      {hub.fxMissing > 0 ? (
        <HubNotice icon={CircleAlert}>
          {tsh(locale, "sh.fxMissing")} ({formatCount(hub.fxMissing, locale)})
        </HubNotice>
      ) : null}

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

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <SuppliersTableCard
            hub={hub}
            rows={rows}
            query={query}
            onQuery={(q) => {
              setQuery(q);
              setPage(1);
            }}
            filter={filter}
            onFilter={(f) => {
              setFilter(f);
              setPage(1);
            }}
            page={page}
            onPage={setPage}
            pageSize={pageSize}
            onPageSize={setPageSize}
            getExportModel={getExportModel}
            onAdd={() => setDialog({ kind: "create" })}
            onRowAction={(kind, id) => setDialog({ kind, id })}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <TopPayablesCard hub={hub} />
          <SourcingCard hub={hub} />
          <RecentDocsCard hub={hub} />
        </div>
      </div>

      <SupplierDialogs kind={dialog?.kind ?? null} supplierId={dialog?.id} onClose={() => setDialog(null)} />
    </div>
  );
}
