"use client";

import Link from "next/link";
import { useMemo, type ComponentType, type ReactNode } from "react";
import { Bar, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowLeft,
  CircleAlert,
  CircleDollarSign,
  Clock3,
  ClipboardCheck,
  Container,
  Info,
  LineChart as LineChartIcon,
  PieChart as PieIcon,
  Scale,
  Wallet,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { PageFrame } from "@/components/layout/page-frame";
import { FinDialogProvider } from "@/components/reports/financial/fin-dialogs";
import { EmptyState, SegmentedControl, TOOLTIP_STYLE, axisCompact, money, moneyCompact, periodLabel } from "@/components/reports/sales/sales-report-shared";
import { RecordCardLink } from "@/components/ui/record-row";
import { ToastProvider } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tprh, type PurchasingReportsHubKey } from "@/i18n/purchasing-reports-hub";
import { useApprovalRequests, useApprovalRules } from "@/lib/approvals-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { useFiscalYears } from "@/lib/fiscal-years-store";
import { formatCount, formatShare } from "@/lib/format";
import { useGoodsReceipts } from "@/lib/goods-receipts-store";
import { useImportCosts } from "@/lib/import-costs-store";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useItems } from "@/lib/items-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { usePurchaseOrders, usePurchaseOrdersHydrated } from "@/lib/purchase-orders-store";
import type {
  PoFulfilmentReport,
  PurchaseGranularity,
  PurchasePaymentMixRow,
  PurchaseSeriesPoint,
  ReportCurrency,
  ShipmentsReport,
} from "@/lib/purchasing-reports-hub";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { useSuppliers, useSuppliersHydrated } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { ImportCostStatus } from "@/types/import-cost";
import type { ImportShipmentStatus } from "@/types/import-shipment";
import type { PurchasePaymentMethod } from "@/types/purchase-invoice";
import type { PurchaseOrderStatus } from "@/types/purchase-order";

import { PurchasingReportActionsProvider } from "./purchasing-report-actions";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/* ───────────────────────── Data subscription ───────────────────────── */

/**
 * Subscribes to every store the purchasing reports read. `token` changes on
 * any write so selectors recompute; `ready` gates the first client paint so
 * the SSR snapshot (empty stores) never flashes as real zeros.
 */
export function usePurchasingReportData(): { ready: boolean; token: readonly unknown[] } {
  const mounted = useClientMounted();
  const poHydrated = usePurchaseOrdersHydrated();
  const supHydrated = useSuppliersHydrated();
  const invoices = usePurchaseInvoices();
  const orders = usePurchaseOrders();
  const vouchers = useReceiptsPayments();
  const suppliers = useSuppliers();
  const items = useItems();
  const warehouses = useWarehouses();
  const rates = useExchangeRates();
  const years = useFiscalYears();
  const shipments = useImportShipments();
  const costs = useImportCosts();
  const receipts = useGoodsReceipts();
  const rules = useApprovalRules();
  const requests = useApprovalRequests();
  const token = useMemo(
    () => [invoices, orders, vouchers, suppliers, items, warehouses, rates, years, shipments, costs, receipts, rules, requests] as const,
    [invoices, orders, vouchers, suppliers, items, warehouses, rates, years, shipments, costs, receipts, rules, requests],
  );
  return { ready: mounted && poHydrated && supHydrated, token };
}

export interface PurchasingMasks {
  /** TA2-CVP-01-03 supplier commercial terms — purchase values / unit prices. */
  values: boolean;
  /** TA2-CVP-01-01 item cost — landed cost / import charges. */
  landed: boolean;
  /** TA2-CVP-01-05 — treasury actions (supplier payment vouchers). */
  cash: boolean;
}

/** Browser-side masking only — not server authorization (TA2-CVP-02-05). */
export function usePurchasingMasks(): PurchasingMasks {
  const mounted = useClientMounted();
  if (!mounted) return { values: true, landed: true, cash: false };
  return {
    values: canViewCostClass("supplier_commercial"),
    landed: canViewCostClass("item_cost"),
    cash: canViewCostClass("cash_detail"),
  };
}

/* ───────────────────────── Formatting ───────────────────────── */

export function maskedMoney(value: number | null, currency: ReportCurrency, locale: Locale, visible: boolean): string {
  if (!visible) return tprh(locale, "prh.masked");
  if (value == null) return "—";
  return money(value, currency, locale);
}

export function granularityLabel(locale: Locale, g: PurchaseGranularity): string {
  return tprh(locale, `prh.g.${g}` as PurchasingReportsHubKey);
}

export function paymentLabel(locale: Locale, m: PurchasePaymentMethod): string {
  return tprh(locale, `prh.pay.${m}` as PurchasingReportsHubKey);
}

export function nameOf(row: { nameEn: string; nameAr: string }, locale: Locale): string {
  return locale === "ar" ? row.nameAr : row.nameEn;
}

const SHIPMENT_TONE: Record<ImportShipmentStatus, StatusTone> = {
  draft: "pending",
  in_transit: "inTransit",
  arrived: "delivered",
  cleared: "approved",
  closed: "inventory",
  cancelled: "out",
};

export function ShipmentStatusBadge({ status }: { status: ImportShipmentStatus }) {
  const { locale } = useLocale();
  return <StatusBadge label={tprh(locale, `prh.status.${status}` as PurchasingReportsHubKey)} tone={SHIPMENT_TONE[status]} />;
}

const COST_TONE: Record<ImportCostStatus, StatusTone> = { draft: "pending", pending_review: "inTransit", approved: "approved" };

export function CostStatusBadge({ status }: { status: ImportCostStatus | null }) {
  const { locale } = useLocale();
  if (!status) return <StatusBadge label={tprh(locale, "prh.ship.noCost")} tone="out" />;
  return <StatusBadge label={tprh(locale, `prh.cost.${status}` as PurchasingReportsHubKey)} tone={COST_TONE[status]} />;
}

const PO_TONE: Record<PurchaseOrderStatus, StatusTone> = {
  draft: "pending",
  submitted: "pending",
  approved: "inTransit",
  partially_received: "low",
  received: "approved",
  cancelled: "out",
};

export function PoStatusBadge({ status }: { status: PurchaseOrderStatus }) {
  const { locale } = useLocale();
  return <StatusBadge label={tprh(locale, `prh.postatus.${status}` as PurchasingReportsHubKey)} tone={PO_TONE[status]} />;
}

/* ───────────────────────── Page chrome ───────────────────────── */

export function PurchasingReportPage({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <FinDialogProvider>
        <PageFrame className="am-page--flow gap-3">
          <PurchasingReportActionsProvider>
            <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
              <div className="am-dash-waves" aria-hidden />
              {children}
            </div>
          </PurchasingReportActionsProvider>
        </PageFrame>
      </FinDialogProvider>
    </ToastProvider>
  );
}

/** Centered message card for missing records / invalid keys. */
export function PurchasingNotFound({ message, backHref, backLabel }: { message: string; backHref: string; backLabel: string }) {
  return (
    <PurchasingReportPage>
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
    </PurchasingReportPage>
  );
}

export function PurchasingNotes({ fxMissing, draftCount, voidCount }: { fxMissing: number; draftCount: number; voidCount: number }) {
  const { locale } = useLocale();
  const chips: { id: string; tone: "warn" | "info"; text: string }[] = [];
  if (fxMissing > 0) chips.push({ id: "fx", tone: "warn", text: `${formatCount(fxMissing, locale)} ${tprh(locale, "prh.fxMissing")}` });
  if (draftCount + voidCount > 0) {
    chips.push({
      id: "docs",
      tone: "info",
      text: `${tprh(locale, "prh.docStatus")}: ${formatCount(draftCount, locale)} ${tprh(locale, "prh.drafts")} · ${formatCount(voidCount, locale)} ${tprh(locale, "prh.voided")}`,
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

/** Skeleton sized like a mid-row card while stores hydrate. */
export function CardSkeleton() {
  return <div className="h-full min-h-[248px] animate-pulse rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]" aria-hidden />;
}

/* ───────────────────────── Charts ───────────────────────── */

/**
 * Purchases bars + invoice count line. With values masked (TA2-CVP-01-03)
 * bars show units instead of amounts. Bars drill into the period report.
 */
export function PurchaseTrendCard({
  series,
  currency,
  granularity,
  granularities,
  onGranularity,
  onOpen,
  title,
  showValues,
}: {
  series: readonly PurchaseSeriesPoint[];
  currency: ReportCurrency;
  granularity: PurchaseGranularity;
  granularities?: readonly PurchaseGranularity[];
  onGranularity?: (g: PurchaseGranularity) => void;
  onOpen?: (key: string) => void;
  title?: string;
  showValues: boolean;
}) {
  const { locale } = useLocale();
  const rtl = locale === "ar";
  const metric = showValues ? "purchases" : "units";
  const data = series.map((p) => ({ ...p, label: periodLabel(p.key, locale, "short"), full: periodLabel(p.key, locale) }));
  const hasData = series.some((p) => p.invoiceCount > 0);
  const legend = (
    <span className="flex items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
      <span className="inline-flex items-center gap-1">
        <span className="size-2 rounded-sm" style={{ background: AM_CHART_PALETTE.primary }} aria-hidden />
        {tprh(locale, showValues ? "prh.trend.purchases" : "prh.trend.units")}
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="h-0.5 w-3 rounded-full" style={{ background: AM_CHART_PALETTE.warning }} aria-hidden />
        {tprh(locale, "prh.trend.invoices")}
      </span>
    </span>
  );
  return (
    <DashboardCard
      title={title ?? tprh(locale, "prh.trend.title")}
      icon={<LineChartIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        granularities && onGranularity ? (
          <SegmentedControl
            value={granularity}
            onChange={onGranularity}
            label={tprh(locale, "prh.period")}
            options={granularities.map((g) => ({ id: g, label: granularityLabel(locale, g) }))}
          />
        ) : (
          legend
        )
      }
    >
      {!hasData ? (
        <EmptyState message={tprh(locale, "prh.trend.empty")} className="min-h-[var(--am-chart-h-mobile)]" />
      ) : (
        <>
          <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={14} reversed={rtl} />
                <YAxis yAxisId="main" tickFormatter={axisCompact} tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }} axisLine={false} tickLine={false} width={46} orientation={rtl ? "right" : "left"} />
                <YAxis yAxisId="count" allowDecimals={false} tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }} axisLine={false} tickLine={false} width={28} orientation={rtl ? "left" : "right"} />
                <Tooltip
                  cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 7%, transparent)" }}
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(_, payload) => (payload?.[0]?.payload as { full?: string } | undefined)?.full ?? ""}
                  formatter={(value, name) =>
                    name === "purchases"
                      ? [money(Number(value), currency, locale), tprh(locale, "prh.trend.purchases")]
                      : name === "units"
                        ? [formatCount(Number(value), locale), tprh(locale, "prh.trend.units")]
                        : [formatCount(Number(value), locale), tprh(locale, "prh.trend.invoices")]
                  }
                />
                <Bar
                  yAxisId="main"
                  dataKey={metric}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={34}
                  className={onOpen ? "cursor-pointer" : undefined}
                  onClick={(d) => {
                    const key = (d as { payload?: { key?: string } }).payload?.key;
                    if (key && onOpen) onOpen(key);
                  }}
                >
                  {data.map((p) => (
                    <Cell key={p.key} fill={AM_CHART_PALETTE.primary} />
                  ))}
                </Bar>
                <Line yAxisId="count" type="monotone" dataKey="invoiceCount" stroke={AM_CHART_PALETTE.warning} strokeWidth={2} dot={{ r: 2.5, strokeWidth: 0, fill: AM_CHART_PALETTE.warning }} activeDot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartFrame>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {legend}
            {onOpen ? <span className="text-[10.5px] font-medium text-[var(--am-text-muted)]">{tprh(locale, "prh.trend.drill")}</span> : null}
          </div>
        </>
      )}
    </DashboardCard>
  );
}

const PAY_COLORS: Record<PurchasePaymentMethod, string> = {
  credit: AM_CHART_PALETTE.primary,
  cash: AM_CHART_PALETTE.positive,
  bank_transfer: AM_CHART_PALETTE.warning,
};

const PAY_ICONS: Record<PurchasePaymentMethod, IconType> = { credit: Clock3, cash: Wallet, bank_transfer: CircleDollarSign };

/** Credit vs cash vs bank (Annex §6 / §10.4) — credit is payables, not cash (TA2-CFM-02). */
export function PaymentTermsCard({ mix, currency, invoiceCount, showValues }: { mix: readonly PurchasePaymentMixRow[]; currency: ReportCurrency; invoiceCount: number; showValues: boolean }) {
  const { locale } = useLocale();
  const metric = (m: PurchasePaymentMixRow) => (showValues ? m.purchases : m.invoices);
  const live = mix.filter((m) => metric(m) > 0);
  const total = live.reduce((s, m) => s + metric(m), 0);
  return (
    <DashboardCard
      title={tprh(locale, "prh.mix.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-3"
    >
      {live.length === 0 ? (
        <EmptyState icon={PieIcon} message={tprh(locale, "prh.mix.empty")} />
      ) : (
        <>
          <DonutChartPanel
            data={live.map((m) => ({ id: m.method, name: paymentLabel(locale, m.method), value: metric(m), color: PAY_COLORS[m.method] }))}
            legendItems={live.map((m) => ({
              id: m.method,
              label: paymentLabel(locale, m.method),
              color: PAY_COLORS[m.method],
              value: (
                <span className="tabular-nums" dir="ltr">
                  {formatShare(total > 0 ? Math.round((metric(m) / total) * 1000) / 10 : 0, locale)}
                </span>
              ),
            }))}
            centerPrimary={formatCount(invoiceCount, locale)}
            centerSecondary={tprh(locale, "prh.mix.invoices")}
            tooltipFormatter={(value) => (showValues ? money(value, currency, locale) : formatCount(value, locale))}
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
                    {showValues ? moneyCompact(m.purchases, currency, locale) : formatCount(m.invoices, locale)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-[10.5px] leading-snug text-[var(--am-text-muted)]">{tprh(locale, "prh.mix.note")}</p>
        </>
      )}
    </DashboardCard>
  );
}

export interface BridgeInput {
  purchases: number;
  creditPurchases: number;
  settledOnPost: number;
  paidTotal: number;
  outstanding: number | null;
}

/** Posted → returns (none recorded) → net, then AP vs cash split (TA2-CFM-02). */
export function PurchasesBridgeCard({ input, currency, showValues }: { input: BridgeInput; currency: ReportCurrency; showValues: boolean }) {
  const { locale } = useLocale();
  const base = Math.max(input.purchases, input.outstanding ?? 0, input.paidTotal, 1);
  const rows: { id: string; label: string; value: number | null; sign: "+" | "−" | "=" | "·"; color: string; strong?: boolean; note?: string }[] = [
    { id: "gross", label: tprh(locale, "prh.bridge.gross"), value: input.purchases, sign: "+", color: "var(--am-chart-secondary)" },
    { id: "ret", label: tprh(locale, "prh.bridge.returns"), value: null, sign: "−", color: "var(--am-chart-negative)", note: tprh(locale, "prh.bridge.returnsNa") },
    { id: "net", label: tprh(locale, "prh.bridge.net"), value: input.purchases, sign: "=", color: "var(--am-chart-primary)", strong: true },
    { id: "credit", label: tprh(locale, "prh.bridge.credit"), value: input.creditPurchases, sign: "·", color: "var(--am-chart-warning)" },
    { id: "settled", label: tprh(locale, "prh.bridge.settled"), value: input.settledOnPost, sign: "·", color: "var(--am-chart-positive)" },
    { id: "paid", label: tprh(locale, "prh.bridge.paid"), value: input.paidTotal, sign: "·", color: "var(--am-chart-positive)" },
    { id: "out", label: tprh(locale, "prh.bridge.outstanding"), value: input.outstanding, sign: "·", color: "var(--am-chart-negative)", strong: true },
  ];
  return (
    <DashboardCard
      title={tprh(locale, "prh.bridge.title")}
      icon={<Scale className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-1.5 p-3"
    >
      <ul className="flex flex-col gap-1.5" role="list">
        {rows.map((r) => (
          <li key={r.id} className={cn("min-w-0", r.strong && "rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5")}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-[var(--am-text-secondary)]">
                <span className="inline-flex w-3 justify-center font-bold text-[var(--am-text-muted)]" aria-hidden>
                  {r.sign}
                </span>
                <span className={cn("truncate", r.strong && "font-bold text-[var(--am-text-primary)]")}>{r.label}</span>
              </span>
              <span className={cn("shrink-0 tabular-nums", r.strong ? "text-[13.5px] font-extrabold text-[var(--am-text-primary)]" : "text-[12.5px] font-bold text-[var(--am-text-primary)]")} dir={r.note ? undefined : "ltr"}>
                {r.note ? <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{r.note}</span> : maskedMoney(r.value, currency, locale, showValues)}
              </span>
            </div>
            {r.value != null && showValues ? (
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-page))]" aria-hidden>
                <span className="block h-full rounded-full" style={{ width: `${Math.min(100, Math.max(r.value > 0 ? 2 : 0, (Math.abs(r.value) / base) * 100))}%`, background: r.color }} />
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}

/** Ordered → received → invoiced (Annex §6.1). */
export function FulfilmentCard({ po, currency, showValues, action }: { po: PoFulfilmentReport | null; currency: ReportCurrency; showValues: boolean; action?: ReactNode }) {
  const { locale } = useLocale();
  const ordered = po?.orderedQty ?? 0;
  const bars = [
    { id: "ordered", label: tprh(locale, "prh.po.ordered"), qty: ordered, color: "var(--am-chart-secondary)" },
    { id: "received", label: tprh(locale, "prh.po.received"), qty: po?.receivedQty ?? 0, color: "var(--am-chart-positive)" },
    { id: "invoiced", label: tprh(locale, "prh.po.invoiced"), qty: po?.invoicedQty ?? 0, color: "var(--am-chart-primary)" },
  ];
  return (
    <DashboardCard
      title={tprh(locale, "prh.po.title")}
      icon={<ClipboardCheck className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
      action={action}
    >
      {!po || po.rows.length === 0 ? (
        <EmptyState icon={ClipboardCheck} message={tprh(locale, "prh.po.empty")} />
      ) : (
        <>
          <ul className="flex flex-col gap-2" role="list">
            {bars.map((b) => (
              <li key={b.id} className="min-w-0">
                <div className="flex items-baseline justify-between gap-2 text-[12px]">
                  <span className="font-semibold text-[var(--am-text-secondary)]">{b.label}</span>
                  <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {formatCount(b.qty, locale)}
                    {b.id !== "ordered" && ordered > 0 ? <span className="ms-1.5 text-[10.5px] font-semibold text-[var(--am-text-muted)]">{formatShare(Math.round((b.qty / ordered) * 1000) / 10, locale)}</span> : null}
                  </span>
                </div>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span className="block h-full rounded-full" style={{ width: `${ordered > 0 ? Math.min(100, (b.qty / ordered) * 100) : 0}%`, background: b.color }} />
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-auto grid grid-cols-3 gap-1.5">
            {[
              { id: "open", label: tprh(locale, "prh.po.open"), value: formatCount(po.openOrders, locale), tone: "text-[var(--am-text-primary)]" },
              { id: "late", label: tprh(locale, "prh.po.late"), value: formatCount(po.lateOrders, locale), tone: po.lateOrders > 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]" },
              { id: "val", label: tprh(locale, "prh.po.openValue"), value: showValues ? moneyCompact(po.openValue, currency, locale) : tprh(locale, "prh.masked"), tone: "text-[var(--am-text-primary)]" },
            ].map((d) => (
              <div key={d.id} className="min-w-0 rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5">
                <dt className="truncate text-[10.5px] font-semibold text-[var(--am-text-secondary)]">{d.label}</dt>
                <dd className={cn("truncate text-[12.5px] font-extrabold tabular-nums", d.tone)} dir="ltr">
                  {d.value}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </DashboardCard>
  );
}

/** Containers by status + goods / charges / landed (TA2-CSM-06-01/04). */
export function ContainersCard({
  report,
  currency,
  showValues,
  showLanded,
  rowHref,
}: {
  report: ShipmentsReport | null;
  currency: ReportCurrency;
  showValues: boolean;
  showLanded: boolean;
  rowHref: (shipmentId: string) => string;
}) {
  const { locale } = useLocale();
  const statuses = (["draft", "in_transit", "arrived", "cleared", "closed"] as const).filter((s) => (report?.byStatus[s] ?? 0) > 0);
  const watch = (report?.rows ?? []).filter((r) => r.delayedDays > 0 || r.status === "in_transit").slice(0, 3);
  return (
    <DashboardCard
      title={tprh(locale, "prh.ship.title")}
      icon={<Container className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3"
    >
      {!report || report.count === 0 ? (
        <EmptyState icon={Container} message={tprh(locale, "prh.ship.empty")} />
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {statuses.map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--am-surface-page)] py-0.5 pe-2 ps-0.5">
                <ShipmentStatusBadge status={s} />
                <span className="text-[12px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(report.byStatus[s], locale)}</span>
              </span>
            ))}
          </div>
          <dl className="grid grid-cols-3 gap-1.5">
            {[
              { id: "g", label: tprh(locale, "prh.ship.goods"), value: showValues ? moneyCompact(report.goodsValue, currency, locale) : tprh(locale, "prh.masked") },
              { id: "c", label: tprh(locale, "prh.ship.charges"), value: showLanded ? moneyCompact(report.charges, currency, locale) : tprh(locale, "prh.masked") },
              {
                id: "u",
                label: tprh(locale, "prh.ship.uplift"),
                value: showLanded && report.upliftPct != null ? formatShare(report.upliftPct, locale) : showLanded ? "—" : tprh(locale, "prh.masked"),
              },
            ].map((d) => (
              <div key={d.id} className="min-w-0 rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5">
                <dt className="truncate text-[10.5px] font-semibold text-[var(--am-text-secondary)]">{d.label}</dt>
                <dd className="truncate text-[12.5px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {d.value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="text-[11.5px] text-[var(--am-text-secondary)]">
            <span className="font-semibold">{tprh(locale, "prh.ship.received")}:</span>{" "}
            <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
              {formatCount(report.receivedQty, locale)} / {formatCount(report.expectedQty, locale)}
            </span>{" "}
            · {formatCount(report.awaitingCosts, locale)} {tprh(locale, "prh.ship.awaiting")}
          </div>
          {watch.length > 0 ? (
            <ul className="-mx-3 mt-auto divide-y divide-[var(--am-border-default)] border-t border-[var(--am-border-default)]" role="list">
              {watch.map((r) => (
                <li key={r.shipmentId}>
                  <RecordCardLink href={rowHref(r.shipmentId)} label={r.number} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate font-mono text-[12px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                        {r.number}
                        {r.containerNumber ? ` · ${r.containerNumber}` : ""}
                      </span>
                    </span>
                    {r.delayedDays > 0 ? (
                      <StatusBadge label={tprh(locale, "prh.ship.delayedBy", { n: formatCount(r.delayedDays, locale) })} tone="out" />
                    ) : (
                      <ShipmentStatusBadge status={r.status} />
                    )}
                  </RecordCardLink>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </DashboardCard>
  );
}
