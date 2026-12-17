"use client";

import Link from "next/link";
import { useMemo, type ComponentType, type ReactNode } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowLeft, CircleAlert, Hourglass, Info, LineChart as LineChartIcon, PieChart as PieIcon, Scale } from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { PageFrame } from "@/components/layout/page-frame";
import { InventoryReportActionsProvider } from "@/components/reports/inventory/inventory-report-actions";
import {
  EmptyState,
  SegmentedControl,
  TOOLTIP_STYLE,
  axisCompact,
  periodLabel,
} from "@/components/reports/sales/sales-report-shared";
import { ToastProvider } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tirh, type InventoryReportsHubKey } from "@/i18n/inventory-reports-hub";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { useFiscalYears } from "@/lib/fiscal-years-store";
import { formatCount, formatMoney } from "@/lib/format";
import { useGoodsReceipts } from "@/lib/goods-receipts-store";
import type { StockBalanceStatus } from "@/lib/inventory-overview";
import type { SlowMovingClass } from "@/lib/inventory-reports";
import {
  IDLE_BUCKETS,
  type FlowTotals,
  type InventoryGranularity,
  type InventoryTotals,
  type MovementFlow,
  type MovementSeriesPoint,
  type ReportCurrency,
} from "@/lib/inventory-reports-hub";
import { useStockMovements, useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useStocktakingHydrated, useStocktakingSessions } from "@/lib/stocktaking-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import { numberFormat } from "@/lib/intl-cache";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/* ───────────────────────── Data subscription ───────────────────────── */

/**
 * Subscribes to every store the inventory reports read. `token` changes on
 * any write so selectors recompute; `ready` gates the first client paint so
 * empty SSR snapshots never flash as real zeros.
 */
export function useInventoryReportData(): { ready: boolean; token: readonly unknown[] } {
  const mounted = useClientMounted();
  const itemsReady = useItemsHydrated();
  const warehousesReady = useWarehousesHydrated();
  const countsReady = useStocktakingHydrated();
  const balances = useWarehouseStock();
  const movements = useStockMovements();
  const items = useItems();
  const warehouses = useWarehouses();
  const sessions = useStocktakingSessions();
  const rates = useExchangeRates();
  const years = useFiscalYears();
  const receipts = useGoodsReceipts();
  const invoices = useSalesInvoices();
  const returns = useSalesReturns();
  const token = useMemo(
    () => [balances, movements, items, warehouses, sessions, rates, years, receipts, invoices, returns] as const,
    [balances, movements, items, warehouses, sessions, rates, years, receipts, invoices, returns],
  );
  return { ready: mounted && itemsReady && warehousesReady && countsReady, token };
}

/** TA2-CVP-01-01 — item cost / inventory value visibility (browser mask only, not server authz). */
export function useCanSeeCost(): boolean {
  const mounted = useClientMounted();
  return mounted ? canViewCostClass("item_cost") : false;
}

/* ───────────────────────── Formatting ───────────────────────── */

export function qty(value: number, locale: Locale): string {
  return formatCount(Math.round(value * 1000) / 1000, locale);
}

/** Unit cost keeps cents (USD formatMoney rounds to whole units). */
export function unitMoney(value: number, currency: ReportCurrency, locale: Locale): string {
  const n = numberFormat(locale === "ar" ? "ar-EG" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    numberingSystem: "latn",
  }).format(value);
  if (currency === "EGP") return locale === "ar" ? `${n} ج.م` : `EGP ${n}`;
  return `USD ${n}`;
}

export function money(value: number, currency: ReportCurrency, locale: Locale): string {
  return formatMoney(value, currency, locale);
}

export function warehouseLabel(w: { nameEn: string; nameAr: string } | undefined, locale: Locale, fallback = "—"): string {
  if (!w) return fallback;
  return locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr;
}

export function itemLabel(r: { nameEn: string; nameAr: string }, locale: Locale): string {
  return locale === "ar" ? r.nameAr || r.nameEn : r.nameEn || r.nameAr;
}

export function granularityLabel(locale: Locale, g: InventoryGranularity): string {
  return tirh(locale, `irh.g.${g}` as InventoryReportsHubKey);
}

export function flowLabel(locale: Locale, flow: MovementFlow): string {
  return tirh(locale, `irh.flow.${flow}` as InventoryReportsHubKey);
}

export function slowClassLabel(locale: Locale, c: SlowMovingClass): string {
  return tirh(locale, `irh.class.${c}` as InventoryReportsHubKey);
}

const STATUS_TONE: Record<StockBalanceStatus, StatusTone> = { available: "approved", low: "low", out: "out" };

export function StockStatusBadge({ status }: { status: StockBalanceStatus }) {
  const { locale } = useLocale();
  return <StatusBadge label={tirh(locale, `irh.status.${status}` as InventoryReportsHubKey)} tone={STATUS_TONE[status]} />;
}

const CLASS_TONE: Record<SlowMovingClass, StatusTone> = { slow: "out", no_history: "inventory", no_movement_in_period: "low", active: "approved" };

export function SlowClassBadge({ value }: { value: SlowMovingClass }) {
  const { locale } = useLocale();
  return <StatusBadge label={slowClassLabel(locale, value)} tone={CLASS_TONE[value]} />;
}

const FLOW_TONE: Record<MovementFlow, StatusTone> = {
  receipt: "approved",
  transfer_in: "inTransit",
  adjust_up: "pricing",
  issue: "out",
  transfer_out: "purchase",
  adjust_down: "low",
};

export function FlowBadge({ flow, inferred }: { flow: MovementFlow; inferred?: boolean }) {
  const { locale } = useLocale();
  return (
    <span className="inline-flex items-center gap-1" title={inferred ? tirh(locale, "irh.flow.inferred") : undefined}>
      <StatusBadge label={flowLabel(locale, flow)} tone={FLOW_TONE[flow]} />
      {inferred ? <Info className="size-3 shrink-0 text-[var(--am-warning-600)]" aria-label={tirh(locale, "irh.flow.inferred")} /> : null}
    </span>
  );
}

/** Signed quantity cell (+ green / − red). */
export function SignedQty({ value }: { value: number }) {
  const { locale } = useLocale();
  return (
    <span dir="ltr" className={cn("font-bold tabular-nums", value > 0 ? "text-[var(--am-success-600)]" : value < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-secondary)]")}>
      {value > 0 ? "+" : value < 0 ? "−" : ""}
      {qty(Math.abs(value), locale)}
    </span>
  );
}

/* ───────────────────────── Page chrome ───────────────────────── */

export function InventoryReportPage({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <InventoryReportActionsProvider>
          <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
            <div className="am-dash-waves" aria-hidden />
            {children}
          </div>
        </InventoryReportActionsProvider>
      </PageFrame>
    </ToastProvider>
  );
}

export function InventoryNotFound({ message, backHref, backLabel }: { message: string; backHref: string; backLabel: string }) {
  return (
    <InventoryReportPage>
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
    </InventoryReportPage>
  );
}

/** Compact note chips: estimate basis, unpriced / FX gaps, inferred signs, open counts. */
export function InventoryNotes({
  totals,
  canSeeCost,
  showCounts = true,
}: {
  totals: Pick<InventoryTotals, "unpricedLines" | "fxMissingLines" | "convertedLines" | "flows" | "openCounts" | "pricedLines">;
  canSeeCost: boolean;
  showCounts?: boolean;
}) {
  const { locale } = useLocale();
  const chips: { id: string; tone: "warn" | "info"; text: string }[] = [];
  if (canSeeCost) {
    if (totals.pricedLines + totals.unpricedLines > 0) chips.push({ id: "est", tone: "info", text: tirh(locale, "irh.note.estimate") });
    const noCost = totals.unpricedLines - totals.fxMissingLines;
    if (noCost > 0) chips.push({ id: "unpriced", tone: "warn", text: `${formatCount(noCost, locale)} ${tirh(locale, "irh.note.unpriced")}` });
    if (totals.fxMissingLines > 0) chips.push({ id: "fx", tone: "warn", text: `${formatCount(totals.fxMissingLines, locale)} ${tirh(locale, "irh.note.fx")}` });
    if (totals.convertedLines > 0) chips.push({ id: "conv", tone: "info", text: `${formatCount(totals.convertedLines, locale)} ${tirh(locale, "irh.note.converted")}` });
  } else {
    chips.push({ id: "hidden", tone: "info", text: tirh(locale, "irh.note.costHidden") });
  }
  if (totals.flows.inferredCount > 0) {
    chips.push({ id: "inf", tone: "warn", text: `${formatCount(totals.flows.inferredCount, locale)} ${tirh(locale, "irh.note.inferred")}` });
  }
  if (showCounts && totals.openCounts > 0) {
    chips.push({ id: "open", tone: "info", text: `${formatCount(totals.openCounts, locale)} ${tirh(locale, "irh.note.openCounts")}` });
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

/* ───────────────────────── Charts ───────────────────────── */

/**
 * Inbound vs outbound bars + closing-quantity line (TA-05-18 stock movement).
 * Bars drill into the period report when `onOpen` is set.
 */
export function MovementTrendCard({
  series,
  granularity,
  granularities,
  onGranularity,
  onOpen,
  title,
  activeKey,
}: {
  series: readonly MovementSeriesPoint[];
  granularity: InventoryGranularity;
  granularities?: readonly InventoryGranularity[];
  onGranularity?: (g: InventoryGranularity) => void;
  onOpen?: (key: string) => void;
  title?: string;
  activeKey?: string;
}) {
  const { locale } = useLocale();
  const rtl = locale === "ar";
  const data = series.map((p) => ({ ...p, outNeg: p.outQty, label: periodLabel(p.key, locale, "short"), full: periodLabel(p.key, locale) }));
  const hasData = series.some((p) => p.count > 0);
  const legend = (
    <span className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
      <span className="inline-flex items-center gap-1">
        <span className="size-2 rounded-sm" style={{ background: AM_CHART_PALETTE.primary }} aria-hidden />
        {tirh(locale, "irh.trend.in")}
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="size-2 rounded-sm" style={{ background: AM_CHART_PALETTE.warning }} aria-hidden />
        {tirh(locale, "irh.trend.out")}
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="h-0.5 w-3 rounded-full" style={{ background: AM_CHART_PALETTE.positive }} aria-hidden />
        {tirh(locale, "irh.trend.closing")}
      </span>
    </span>
  );
  const click = (d: unknown) => {
    const key = (d as { payload?: { key?: string } }).payload?.key;
    if (key && onOpen) onOpen(key);
  };
  return (
    <DashboardCard
      title={title ?? tirh(locale, "irh.trend.title")}
      icon={<LineChartIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        granularities && onGranularity ? (
          <SegmentedControl
            value={granularity}
            onChange={onGranularity}
            label={tirh(locale, "irh.period")}
            options={granularities.map((g) => ({ id: g, label: granularityLabel(locale, g) }))}
          />
        ) : undefined
      }
    >
      {!hasData ? (
        <EmptyState message={tirh(locale, "irh.trend.empty")} className="min-h-[var(--am-chart-h-mobile)]" />
      ) : (
        <>
          <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barGap={2}>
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
                  yAxisId="flow"
                  tickFormatter={axisCompact}
                  allowDecimals={false}
                  tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                  width={40}
                  orientation={rtl ? "right" : "left"}
                />
                <YAxis
                  yAxisId="bal"
                  tickFormatter={axisCompact}
                  allowDecimals={false}
                  tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                  width={40}
                  orientation={rtl ? "left" : "right"}
                />
                <Tooltip
                  cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 7%, transparent)" }}
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(_, payload) => (payload?.[0]?.payload as { full?: string } | undefined)?.full ?? ""}
                  formatter={(value, name) => {
                    const label = name === "inQty" ? "irh.trend.in" : name === "outNeg" ? "irh.trend.out" : "irh.trend.closing";
                    return [qty(Number(value), locale), tirh(locale, label)];
                  }}
                />
                <Bar
                  yAxisId="flow"
                  dataKey="inQty"
                  fill={AM_CHART_PALETTE.primary}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                  className={onOpen ? "cursor-pointer" : undefined}
                  onClick={click}
                  fillOpacity={activeKey ? 0.85 : 1}
                />
                <Bar
                  yAxisId="flow"
                  dataKey="outNeg"
                  fill={AM_CHART_PALETTE.warning}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                  className={onOpen ? "cursor-pointer" : undefined}
                  onClick={click}
                />
                <Line
                  yAxisId="bal"
                  type="monotone"
                  dataKey="closing"
                  stroke={AM_CHART_PALETTE.positive}
                  strokeWidth={2}
                  dot={{ r: 2.5, strokeWidth: 0, fill: AM_CHART_PALETTE.positive }}
                  activeDot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartFrame>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {legend}
            {onOpen ? <span className="text-[10.5px] font-medium text-[var(--am-text-muted)]">{tirh(locale, "irh.trend.drill")}</span> : null}
          </div>
        </>
      )}
    </DashboardCard>
  );
}

const HEALTH_COLORS = {
  available: AM_CHART_PALETTE.positive,
  low: AM_CHART_PALETTE.warning,
  out: AM_CHART_PALETTE.negative,
} as const;

/** Available / low / out by item (consolidated balance vs minimum, TA-05-14). */
export function StockHealthCard({ health }: { health: InventoryTotals["health"] }) {
  const { locale } = useLocale();
  const ids = ["available", "low", "out"] as const;
  const total = ids.reduce((s, id) => s + health[id], 0);
  const live = ids.filter((id) => health[id] > 0);
  return (
    <DashboardCard
      title={tirh(locale, "irh.health.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-3"
    >
      {total === 0 ? (
        <EmptyState icon={PieIcon} message={tirh(locale, "irh.health.empty")} />
      ) : (
        <>
          <DonutChartPanel
            data={live.map((id) => ({ id, name: tirh(locale, `irh.health.${id}`), value: health[id], color: HEALTH_COLORS[id] }))}
            legendItems={live.map((id) => ({
              id,
              label: tirh(locale, `irh.health.${id}`),
              color: HEALTH_COLORS[id],
              value: (
                <span className="tabular-nums" dir="ltr">
                  {formatCount(health[id], locale)}
                </span>
              ),
            }))}
            centerPrimary={formatCount(total, locale)}
            centerSecondary={tirh(locale, "irh.health.items")}
            tooltipFormatter={(value) => formatCount(value, locale)}
            size="sm"
            legendStart
            className="min-h-0 w-full flex-1"
          />
          <ul className="grid grid-cols-3 gap-1.5" role="list">
            {ids.map((id) => (
              <li key={id} className="min-w-0 rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5">
                <span className="flex items-center gap-1 text-[10.5px] font-semibold text-[var(--am-text-secondary)]">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: HEALTH_COLORS[id] }} aria-hidden />
                  <span className="truncate">{tirh(locale, `irh.health.${id}`)}</span>
                </span>
                <span className="block truncate text-[12px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {total > 0 ? `${Math.round((health[id] / total) * 100)}%` : "0%"}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

/** Opening + inflows − outflows = closing (reconciles with the ledger). */
export function QuantityBridgeCard({ opening, closing, flows }: { opening: number; closing: number; flows: FlowTotals }) {
  const { locale } = useLocale();
  const base = Math.max(1, Math.abs(opening), Math.abs(closing), flows.inQty, flows.outQty);
  const rows: { id: string; label: string; value: number; sign: "+" | "−" | "="; color: string; strong?: boolean }[] = [
    { id: "open", label: tirh(locale, "irh.bridge.opening"), value: opening, sign: "=", color: "var(--am-chart-muted)", strong: true },
    { id: "rec", label: tirh(locale, "irh.bridge.receipts"), value: flows.receipts, sign: "+", color: "var(--am-chart-primary)" },
    { id: "tin", label: tirh(locale, "irh.bridge.transfersIn"), value: flows.transfersIn, sign: "+", color: "var(--am-chart-secondary)" },
    { id: "aup", label: tirh(locale, "irh.bridge.adjustUp"), value: flows.adjustUp, sign: "+", color: "var(--am-chart-positive)" },
    { id: "iss", label: tirh(locale, "irh.bridge.issues"), value: flows.issues, sign: "−", color: "var(--am-chart-warning)" },
    { id: "tout", label: tirh(locale, "irh.bridge.transfersOut"), value: flows.transfersOut, sign: "−", color: "var(--am-chart-benchmark)" },
    { id: "adn", label: tirh(locale, "irh.bridge.adjustDown"), value: flows.adjustDown, sign: "−", color: "var(--am-chart-negative)" },
    { id: "close", label: tirh(locale, "irh.bridge.closing"), value: closing, sign: "=", color: "var(--am-chart-primary)", strong: true },
  ];
  return (
    <DashboardCard
      title={tirh(locale, "irh.bridge.title")}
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
              <span className={cn("shrink-0 tabular-nums text-[var(--am-text-primary)]", r.strong ? "text-[13.5px] font-extrabold" : "text-[12.5px] font-bold")} dir="ltr">
                {qty(r.value, locale)}
              </span>
            </div>
            {!r.strong ? (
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

const IDLE_COLORS = ["var(--am-chart-positive)", "var(--am-chart-primary)", "var(--am-chart-warning)", "var(--am-chart-negative)", "var(--am-chart-muted)"] as const;

/** Stock age buckets by days since the last movement (slow-moving signal, TA-05-15). */
export function IdleAgingCard({
  idle,
  currency,
  canSeeCost,
}: {
  idle: InventoryTotals["idle"];
  currency: ReportCurrency;
  canSeeCost: boolean;
}) {
  const { locale } = useLocale();
  const metric = (b: (typeof IDLE_BUCKETS)[number]) => (canSeeCost ? idle[b].value : idle[b].qty);
  const max = Math.max(1, ...IDLE_BUCKETS.map(metric));
  const any = IDLE_BUCKETS.some((b) => idle[b].lines > 0);
  return (
    <DashboardCard
      title={tirh(locale, "irh.idle.title")}
      icon={<Hourglass className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-2 p-3"
      action={<span className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tirh(locale, canSeeCost ? "irh.byValue" : "irh.byQty")}</span>}
    >
      {!any ? (
        <EmptyState icon={Hourglass} message={tirh(locale, "irh.health.empty")} />
      ) : (
        <ul className="flex flex-col gap-2.5" role="list">
          {IDLE_BUCKETS.map((b, i) => (
            <li key={b} className="min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-[var(--am-text-secondary)]">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: IDLE_COLORS[i] }} aria-hidden />
                  <span className="truncate">{tirh(locale, `irh.idle.${b}` as InventoryReportsHubKey)}</span>
                  <span className="shrink-0 text-[10.5px] text-[var(--am-text-muted)]">
                    {formatCount(idle[b].lines, locale)} {tirh(locale, "irh.idle.lines")}
                  </span>
                </span>
                <span className="shrink-0 text-[12.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {canSeeCost ? money(idle[b].value, currency, locale) : qty(idle[b].qty, locale)}
                </span>
              </div>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                <span className="block h-full rounded-full" style={{ width: `${metric(b) > 0 ? Math.max(3, (metric(b) / max) * 100) : 0}%`, background: IDLE_COLORS[i] }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/** Label / value list card (item stock profile). */
export function FactsCard({ title, icon: Icon, rows }: { title: string; icon: IconType; rows: readonly { id: string; label: string; value: ReactNode }[] }) {
  return (
    <DashboardCard
      title={title}
      icon={<Icon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      <dl className="divide-y divide-[var(--am-border-default)]">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <dt className="min-w-0 truncate text-[12px] font-semibold text-[var(--am-text-secondary)]">{r.label}</dt>
            <dd className="min-w-0 shrink-0 text-end text-[12.5px] font-bold text-[var(--am-text-primary)]">{r.value}</dd>
          </div>
        ))}
      </dl>
    </DashboardCard>
  );
}
