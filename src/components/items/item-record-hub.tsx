"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeftRight,
  BadgePercent,
  Boxes,
  CheckCircle2,
  CircleDollarSign,
  Coins,
  LineChart as LineChartIcon,
  RefreshCcw,
  ShieldCheck,
  Tag,
  Truck,
  Warehouse,
  AlertTriangle,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { ti, type ItemsHubKey } from "@/i18n/items-hub";
import { cn } from "@/lib/cn";
import {
  formatCount,
  formatEgpCompact,
  formatIsoDate,
  formatMoney,
  formatMoneyExact,
  formatShare,
} from "@/lib/format";
import { balancesForCatalogItem } from "@/lib/inventory-cross-module";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { classifyItemStock, type ItemListPricing } from "@/lib/items-overview";
import { warehouseDetailsHref } from "@/lib/record-routes";
import { useWarehouses } from "@/lib/warehouses-store";
import type { CatalogItem } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import { numberFormat } from "@/lib/intl-cache";

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

function formatRate(value: number) {
  return numberFormat("en-US", { maximumFractionDigits: 4 }).format(value);
}

function pct(value: number | null, locale: Locale) {
  return value == null ? "—" : formatShare(Math.round(value * 10) / 10, locale);
}

/* ─────────────────────────── KPI row ─────────────────────────── */

export function ItemRecordKpiRow({
  item,
  locale,
  pricing,
  approvedRate,
  supplierCount,
  canSeeCost,
  canSeeProfit,
  suppliersHref,
}: {
  item: CatalogItem;
  locale: Locale;
  pricing: ItemListPricing;
  approvedRate: number | null;
  supplierCount: number;
  canSeeCost: boolean;
  canSeeProfit: boolean;
  suppliersHref: string;
}) {
  useWarehouseStock();
  const onHand = resolveItemOnHand(item);
  const health = classifyItemStock(item, onHand);
  const masked = ti(locale, "ih.masked");
  const tiles = [
    {
      id: "onhand",
      icon: Boxes,
      tone:
        health === "out" ? ("red" as const) : health === "below_min" ? ("orange" as const) : health === "ok" ? ("green" as const) : ("blue" as const),
      label: ti(locale, "ih.kpi.onHand"),
      value:
        health === "no_ledger"
          ? ti(locale, "ih.table.noLedger")
          : `${formatCount(onHand.qty, locale)} ${item.unitOfMeasure}`,
      footer: `${ti(locale, "ih.kpi.onHandFoot")}: ${formatCount(item.minStock, locale)}`,
      href: "?tab=inventory",
    },
    {
      id: "sell",
      icon: Tag,
      tone: "blue" as const,
      label: ti(locale, "ih.kpi.sellEgp"),
      value: formatMoney(item.sellEgp, "EGP", locale),
      footer: `${ti(locale, "ih.kpi.sellUsdFoot")}: ${formatMoneyExact(item.sellUsd, "USD", locale)}`,
      href: "?tab=pricing",
    },
    {
      id: "cost",
      icon: Coins,
      tone: pricing.costBasis === "missing" ? ("orange" as const) : ("purple" as const),
      label: ti(locale, "ih.kpi.cost"),
      value: !canSeeCost
        ? masked
        : pricing.unitCostUsd == null
          ? "—"
          : // Unit cost keeps cents — landed 7.6667 showed as "USD 8" (EQ-35).
            formatMoneyExact(pricing.unitCostUsd, "USD", locale),
      footer: ti(locale, `ih.kpi.costBasis.${pricing.costBasis}` as ItemsHubKey),
    },
    {
      id: "markup",
      icon: BadgePercent,
      tone:
        pricing.listMarkupPct != null && pricing.listMarkupPct < 0 ? ("red" as const) : ("green" as const),
      label: ti(locale, "ih.kpi.listMarkup"),
      value: canSeeProfit ? pct(pricing.listMarkupPct, locale) : masked,
      footer: `${ti(locale, "ih.kpi.listMarginFoot")}: ${canSeeProfit ? pct(pricing.listMarginPct, locale) : masked}`,
    },
    {
      id: "fx",
      icon: ArrowLeftRight,
      tone: pricing.egpDrift ? ("orange" as const) : ("blue" as const),
      label: ti(locale, "ih.kpi.fx"),
      value: approvedRate == null ? "—" : formatRate(approvedRate),
      footer: pricing.egpDrift
        ? ti(locale, "ih.pricing.drift")
        : item.excludeFromFxReprice
          ? ti(locale, "ih.pricing.protected")
          : ti(locale, "ih.kpi.fxFoot"),
      href: "/exchange-rates",
    },
    {
      id: "suppliers",
      icon: Truck,
      tone: "purple" as const,
      label: ti(locale, "ih.kpi.suppliers"),
      value: formatCount(supplierCount, locale),
      footer: ti(locale, "ih.kpi.suppliersFoot"),
      href: suppliersHref,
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

/* ─────────────────────────── Pricing (§27 + TA2 §2.2) ─────────────────────────── */

export function ItemPricingCard({
  item,
  locale,
  pricing,
  approvedRate,
  canSeeProfit,
}: {
  item: CatalogItem;
  locale: Locale;
  pricing: ItemListPricing;
  approvedRate: number | null;
  canSeeProfit: boolean;
}) {
  const masked = ti(locale, "ih.masked");
  const status =
    approvedRate == null
      ? { label: ti(locale, "ih.pricing.noRate"), tone: "muted" as const, icon: AlertTriangle }
      : item.excludeFromFxReprice
        ? { label: ti(locale, "ih.pricing.protected"), tone: "muted" as const, icon: ShieldCheck }
        : pricing.egpDrift
          ? { label: ti(locale, "ih.pricing.drift"), tone: "warn" as const, icon: AlertTriangle }
          : { label: ti(locale, "ih.pricing.inSync"), tone: "ok" as const, icon: CheckCircle2 };
  const StatusIcon = status.icon;

  return (
    <DashboardCard
      title={ti(locale, "ih.pricing.formula")}
      icon={<CircleDollarSign className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] px-3 py-3 text-center tabular-nums" dir="ltr">
        <span className="text-[15px] font-extrabold text-[var(--am-text-primary)]">
          {formatMoneyExact(item.sellUsd, "USD", locale)}
        </span>
        <span className="text-[13px] font-bold text-[var(--am-text-muted)]">×</span>
        <span className="text-[15px] font-extrabold text-[var(--am-text-primary)]">
          {approvedRate == null ? "—" : formatRate(approvedRate)}
        </span>
        <span className="text-[13px] font-bold text-[var(--am-text-muted)]">=</span>
        <span className="text-[15px] font-extrabold text-[var(--am-blue-700)]">
          {pricing.expectedSellEgp == null ? "—" : formatMoney(pricing.expectedSellEgp, "EGP", locale)}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-[12px]">
        <div className="min-w-0 rounded-[8px] border border-[var(--am-border-default)] px-2.5 py-2">
          <dt className="truncate text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {ti(locale, "ih.pricing.stored")}
          </dt>
          <dd className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
            {formatMoney(item.sellEgp, "EGP", locale)}
          </dd>
        </div>
        <div className="min-w-0 rounded-[8px] border border-[var(--am-border-default)] px-2.5 py-2">
          <dt className="truncate text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {ti(locale, "ih.pricing.target")}
          </dt>
          <dd className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
            {canSeeProfit ? formatShare(item.targetMarginPct, locale) : masked}
          </dd>
        </div>
        <div className="min-w-0 rounded-[8px] border border-[var(--am-border-default)] px-2.5 py-2">
          <dt className="truncate text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {ti(locale, "ih.pricing.margin")}
          </dt>
          <dd className="truncate font-bold tabular-nums text-[var(--am-success-600)]" dir="ltr">
            {canSeeProfit ? pct(pricing.listMarginPct, locale) : masked}
          </dd>
        </div>
        <div className="min-w-0 rounded-[8px] border border-[var(--am-border-default)] px-2.5 py-2">
          <dt className="truncate text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {ti(locale, "ih.pricing.markup")}
          </dt>
          <dd className="truncate font-bold tabular-nums text-[var(--am-success-600)]" dir="ltr">
            {canSeeProfit ? pct(pricing.listMarkupPct, locale) : masked}
          </dd>
        </div>
      </dl>
      {pricing.costBasis === "missing" ? (
        <p className="text-[11.5px] font-medium text-[var(--am-warning-600)]">{ti(locale, "ih.pricing.unavailable")}</p>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] pt-2.5">
        <span
          className={cn(
            "inline-flex min-w-0 items-center gap-1.5 text-[12px] font-bold",
            status.tone === "ok" && "text-[var(--am-success-600)]",
            status.tone === "warn" && "text-[var(--am-warning-600)]",
            status.tone === "muted" && "text-[var(--am-text-secondary)]",
          )}
        >
          <StatusIcon className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{status.label}</span>
        </span>
        {pricing.egpDrift ? (
          <Link href="/automatic-repricing" className="am-btn am-btn--secondary am-btn--sm am-focus-ring shrink-0">
            <RefreshCcw className="size-3.5" aria-hidden />
            {ti(locale, "ih.pricing.reprice")}
          </Link>
        ) : null}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Stock by warehouse ─────────────────────────── */

export function ItemStockCard({ item, locale }: { item: CatalogItem; locale: Locale }) {
  const balances = useWarehouseStock();
  const warehouses = useWarehouses();
  const rows = balancesForCatalogItem(balances, item.id)
    .slice()
    .sort((a, b) => b.qty - a.qty);
  const onHand = resolveItemOnHand(item);
  const health = classifyItemStock(item, onHand);
  const max = Math.max(1, ...rows.map((r) => r.qty), item.minStock);
  const name = (id: string) => {
    const wh = warehouses.find((w) => w.id === id);
    if (!wh) return id;
    return locale === "ar" ? wh.nameAr : wh.nameEn;
  };

  return (
    <DashboardCard
      title={ti(locale, "ih.stockCard.byWarehouse")}
      icon={<Warehouse className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
      action={
        health === "below_min" || health === "out" ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--am-danger-600)]">
            <AlertTriangle className="size-3.5" aria-hidden />
            {ti(locale, "ih.stockCard.reorder")}
          </span>
        ) : null
      }
    >
      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{ti(locale, "ih.kpi.onHand")}</p>
          <p className="text-[24px] font-extrabold leading-tight tabular-nums text-[var(--am-text-primary)]" dir="ltr">
            {formatCount(onHand.qty, locale)}
            <span className="ms-1 text-[12px] font-semibold text-[var(--am-text-muted)]">{item.unitOfMeasure}</span>
          </p>
        </div>
        <p className="text-[11.5px] font-semibold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
          {formatCount(item.minStock, locale)} {ti(locale, "ih.stockCard.of")}
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-4 text-center">
          <span className="inline-flex size-10 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
            <Warehouse className="size-5" aria-hidden />
          </span>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{ti(locale, "ih.stockCard.empty")}</p>
        </div>
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          {rows.map((r) => (
            <li key={r.warehouseId} className="min-w-0">
              <Link
                href={warehouseDetailsHref(r.warehouseId)}
                className="am-focus-ring block rounded-[6px] px-1 py-0.5 hover:bg-[var(--am-surface-page)]"
              >
                <span className="flex items-baseline justify-between gap-2 text-[12px]">
                  <span className="truncate font-semibold text-[var(--am-text-primary)]">{name(r.warehouseId)}</span>
                  <span className="shrink-0 font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {formatCount(r.qty, locale)}
                  </span>
                </span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                  <span
                    className="block h-full rounded-full bg-[var(--am-blue-700)]"
                    style={{ width: `${Math.max(2, (r.qty / max) * 100)}%` }}
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Price trend (§31) ─────────────────────────── */

export function ItemPriceTrendCard({ item, locale }: { item: CatalogItem; locale: Locale }) {
  const data = useMemo(() => {
    const points = (item.priceHistory ?? [])
      .map((h) => ({ at: h.at, sellEgp: h.sellEgp }))
      .sort((a, b) => a.at.localeCompare(b.at));
    const last = points[points.length - 1];
    if (!last || last.sellEgp !== item.sellEgp || last.at.slice(0, 10) !== item.priceUpdatedAt.slice(0, 10)) {
      points.push({ at: item.priceUpdatedAt, sellEgp: item.sellEgp });
    }
    return points.map((p) => ({ ...p, label: formatIsoDate(p.at.slice(0, 10), locale) }));
  }, [item.priceHistory, item.sellEgp, item.priceUpdatedAt, locale]);

  return (
    <DashboardCard
      title={ti(locale, "ih.pricing.trend")}
      icon={<LineChartIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      {data.length < 2 ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 30, 44, 44, 58, 66].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{ti(locale, "ih.pricing.trendEmpty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="am-item-price" x1="0" y1="0" x2="0" y2="1">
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
                minTickGap={24}
                reversed={locale === "ar"}
              />
              <YAxis
                tickFormatter={(v: number) => formatEgpCompact(v, locale)}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={locale === "ar" ? 84 : 64}
                orientation={locale === "ar" ? "right" : "left"}
                domain={["auto", "auto"]}
              />
              <Tooltip
                formatter={(value) => [formatMoney(Number(value), "EGP", locale), ti(locale, "ih.kpi.sellEgp")]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Area
                type="stepAfter"
                dataKey="sellEgp"
                stroke={AM_CHART_PALETTE.primary}
                strokeWidth={2.25}
                fill="url(#am-item-price)"
                dot={{ r: 3.5, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.primary }}
                activeDot={{ r: 4.5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}
