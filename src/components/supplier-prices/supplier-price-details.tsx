"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  ArrowUpToLine,
  Boxes,
  Building2,
  Calculator,
  CalendarClock,
  FileStack,
  GitCompareArrows,
  History,
  Info,
  Layers,
  LineChart as LineIcon,
  Package,
  Scale,
  Tag,
  Users,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import {
  ChangeBadge,
  documentStatusLabel,
  EmptyState,
  formatSignedPct,
  formatUnitPrice,
  HonestyNote,
  MOVEMENT_COLORS,
  movementLabel,
  partyName,
  resolveItem,
  RestrictedState,
  SegmentedTabs,
  sourceDocumentHref,
  SourceChip,
  TH,
  THEAD,
  TOOLTIP_STYLE,
} from "@/components/supplier-prices/supplier-prices-shared";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tspp, type SupplierPricesKey } from "@/i18n/supplier-prices";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount, formatDateTime, formatEgp, formatIsoDate } from "@/lib/format";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useItemSupplierLinks } from "@/lib/item-suppliers-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { supplierDetailsHref, supplierPurchasePriceDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSpareParts } from "@/lib/spare-parts-store";
import { listSupplierPriceHistory, type SupplierPriceHistoryRow } from "@/lib/supplier-price-history";
import {
  buildPairDetail,
  parseSupplierPricePairId,
  type PriceCurrency,
  type PriceSeries,
} from "@/lib/supplier-prices-overview";
import { useSuppliers, useSuppliersHydrated } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem } from "@/types/catalog";
import type { ItemSupplierLink } from "@/types/item-supplier";
import type { Locale } from "@/types/i18n";
import type { SupplierRecord } from "@/types/supplier";

type DetailTab = "history" | "compare" | "documents";

const TABS: { id: DetailTab; key: SupplierPricesKey; icon: typeof History }[] = [
  { id: "history", key: "spp.d.tab.history", icon: History },
  { id: "compare", key: "spp.d.tab.compare", icon: GitCompareArrows },
  { id: "documents", key: "spp.d.tab.documents", icon: FileStack },
];

function pct(from: number, to: number): number | null {
  return from > 0 ? ((to - from) / from) * 100 : null;
}

function movementFromPct(value: number | null) {
  if (value == null) return "single" as const;
  if (value > 0.5) return "up" as const;
  if (value < -0.5) return "down" as const;
  return "flat" as const;
}

/* ─────────────────────────── Small pieces ─────────────────────────── */

function InfoRow({ icon: Icon, label, value, ltr }: { icon: typeof Tag; label: string; value: ReactNode; ltr?: boolean }) {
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

/* ─────────────────────────── Trend chart ─────────────────────────── */

function PriceTrendCard({ series }: { series: PriceSeries }) {
  const { locale } = useLocale();
  const data = series.points.map((p) => ({
    date: p.date,
    label: formatIsoDate(p.date, locale),
    price: p.unitPrice,
    doc: p.rows[0]?.sourceDocumentNumber ?? "",
  }));
  const single = data.length < 2;
  return (
    <DashboardCard
      title={tspp(locale, "spp.d.chart.title")}
      icon={<LineIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <li className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <span className="size-2 rounded-full bg-[var(--am-navy-800)]" aria-hidden />
          {tspp(locale, "spp.d.chart.price")}
        </li>
        <li className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <span className="h-0.5 w-3 border-t-2 border-dashed border-[var(--am-warning-600)]" aria-hidden />
          {tspp(locale, "spp.d.chart.avg")} <span dir="ltr">{formatUnitPrice(series.weightedAvg, series.currency, locale)}</span>
        </li>
      </ul>
      {single ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--am-blue-100)] px-3 py-1.5 text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
            {formatUnitPrice(series.last.unitPrice, series.currency, locale)}
          </span>
          <p className="max-w-xs text-[12px] font-medium text-[var(--am-text-secondary)]">{tspp(locale, "spp.d.chart.single")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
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
                domain={[(min: number) => Math.max(0, min * 0.95), (max: number) => max * 1.05]}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={48}
                tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(v < 10 ? 1 : 0))}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <ReferenceLine y={series.weightedAvg} stroke={AM_CHART_PALETTE.warning} strokeDasharray="5 4" />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value) => [formatUnitPrice(Number(value), series.currency, locale), tspp(locale, "spp.d.chart.price")]}
                labelFormatter={(label, payload) => {
                  const doc = payload?.[0]?.payload?.doc as string | undefined;
                  return doc ? `${label} · ${doc}` : String(label);
                }}
              />
              <Line
                type="stepAfter"
                dataKey="price"
                stroke="var(--am-navy-800)"
                strokeWidth={2.25}
                dot={{ r: 3.5, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: "var(--am-navy-800)" }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Price context (TA2-SPH-02-06) ─────────────────────────── */

function ContextRow({
  label,
  value,
  hint,
  emphasis,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  emphasis?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <span className="min-w-0">
        <span className={cn("block text-[12px]", emphasis ? "font-bold text-[var(--am-text-primary)]" : "font-medium text-[var(--am-text-secondary)]")}>
          {label}
        </span>
        {hint ? <span className="block text-[10.5px] text-[var(--am-text-muted)]">{hint}</span> : null}
      </span>
      <span
        className={cn("shrink-0 tabular-nums", emphasis ? "text-[15px] font-extrabold text-[var(--am-text-primary)]" : "text-[13px] font-bold text-[var(--am-text-primary)]")}
        dir="ltr"
      >
        {value}
      </span>
    </div>
  );
}

function PriceContextCard({
  series,
  item,
  link,
  canSeeItemCost,
}: {
  series: PriceSeries;
  item: CatalogItem | undefined;
  link: ItemSupplierLink | undefined;
  canSeeItemCost: boolean;
}) {
  const { locale } = useLocale();
  const agreed = link && link.purchasePrice != null && link.currency === series.currency ? link.purchasePrice : null;
  const variance = agreed != null ? pct(agreed, series.last.unitPrice) : null;
  const hidden = <span className="text-[12px] font-semibold text-[var(--am-text-muted)]">{tspp(locale, "spp.d.context.hidden")}</span>;
  const usd = (v: number | null | undefined) => formatUnitPrice(v ?? null, "USD", locale);
  return (
    <DashboardCard
      title={tspp(locale, "spp.d.context.title")}
      icon={<Scale className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3 pt-1"
    >
      <div className="divide-y divide-[var(--am-border-default)]">
        <ContextRow
          emphasis
          label={tspp(locale, "spp.d.context.purchase")}
          hint={formatIsoDate(series.last.date, locale)}
          value={formatUnitPrice(series.last.unitPrice, series.currency, locale)}
        />
        {agreed != null ? (
          <ContextRow
            label={tspp(locale, "spp.d.context.agreed")}
            hint={
              <span className="inline-flex items-center gap-1">
                {tspp(locale, "spp.d.context.variance")}
                <ChangeBadge pct={variance} movement={movementFromPct(variance)} />
              </span>
            }
            value={formatUnitPrice(agreed, series.currency, locale)}
          />
        ) : (
          <p className="py-2 text-[11.5px] text-[var(--am-text-muted)]">{tspp(locale, "spp.d.context.noLink")}</p>
        )}
        <ContextRow label={tspp(locale, "spp.d.context.cost")} value={canSeeItemCost ? usd(item?.costUsd) : hidden} />
        <ContextRow
          label={tspp(locale, "spp.d.context.landed")}
          hint={canSeeItemCost && item?.lastLandedCostAt ? formatIsoDate(item.lastLandedCostAt, locale) : undefined}
          value={canSeeItemCost ? usd(item?.lastLandedCostUsd) : hidden}
        />
        <ContextRow
          label={tspp(locale, "spp.d.context.sell")}
          value={
            item ? (
              <span className="flex flex-col items-end">
                <span>{usd(item.sellUsd)}</span>
                <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{formatEgp(item.sellEgp, locale)}</span>
              </span>
            ) : (
              "—"
            )
          }
        />
      </div>
      <p className="mt-auto flex items-start gap-1.5 pt-2 text-[10.5px] font-medium text-[var(--am-text-muted)]">
        <Info className="mt-px size-3 shrink-0" aria-hidden />
        {tspp(locale, "spp.d.context.note")}
      </p>
    </DashboardCard>
  );
}

/* ─────────────────────────── Peers ─────────────────────────── */

function PeersCard({ series, peers }: { series: PriceSeries; peers: PriceSeries[] }) {
  const { locale } = useLocale();
  const best = peers[0]?.last.unitPrice ?? series.last.unitPrice;
  const max = Math.max(1, ...peers.map((p) => p.last.unitPrice));
  return (
    <DashboardCard
      title={tspp(locale, "spp.d.peers.title")}
      icon={<Users className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      {peers.length < 2 ? (
        <EmptyState icon={Users} label={tspp(locale, "spp.d.peers.empty")} />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {peers.slice(0, 6).map((p, i) => {
            const isThis = p.supplierId === series.supplierId;
            const vs = pct(best, p.last.unitPrice);
            return (
              <li key={p.key}>
                <Link
                  href={supplierPurchasePriceDetailsHref(p.itemId, p.supplierId, p.currency)}
                  aria-current={isThis ? "page" : undefined}
                  className={cn(
                    "am-focus-ring group block rounded-[8px] px-1.5 py-1",
                    isThis ? "bg-[var(--am-blue-100)]" : "hover:bg-[var(--am-surface-page)]",
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2 text-[12px]">
                    <span className="min-w-0 truncate font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]">
                      {partyName(locale, p.supplierNameEn, p.supplierNameAr)}
                      {isThis ? <span className="ms-1.5 text-[10.5px] font-bold text-[var(--am-blue-700)]">· {tspp(locale, "spp.d.peers.this")}</span> : null}
                    </span>
                    <span className="shrink-0 font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {formatUnitPrice(p.last.unitPrice, p.currency, locale)}
                    </span>
                  </span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.max(6, (p.last.unitPrice / max) * 100)}%`,
                          background: i === 0 ? "var(--am-success-600)" : "color-mix(in srgb, var(--am-blue-700) 45%, var(--am-surface-page))",
                        }}
                      />
                    </span>
                    <span className="w-16 shrink-0 text-end text-[10.5px] font-bold tabular-nums" dir="ltr">
                      {i === 0 ? (
                        <span className="text-[var(--am-success-600)]">{tspp(locale, "spp.d.peers.cheapest")}</span>
                      ) : (
                        <span className="text-[var(--am-danger-600)]">{formatSignedPct(vs, locale)}</span>
                      )}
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

/* ─────────────────────────── Tabs ─────────────────────────── */

function HistoryTab({ series }: { series: PriceSeries }) {
  const { locale } = useLocale();
  // Each row belongs to one price point; change is measured point-to-point.
  const pointOf = new Map<string, number>();
  series.points.forEach((p, i) => p.rows.forEach((r) => pointOf.set(r.id, i)));

  function changeCell(row: SupplierPriceHistoryRow) {
    const index = pointOf.get(row.id) ?? 0;
    const point = series.points[index]!;
    if (point.rows[0]?.id !== row.id) {
      return (
        <span className="text-[11px] text-[var(--am-text-muted)]">
          {tspp(locale, "spp.d.h.sameAs")} <span dir="ltr">{point.rows[0]?.sourceDocumentNumber}</span>
        </span>
      );
    }
    if (index === 0) return <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{tspp(locale, "spp.d.h.firstPrice")}</span>;
    const change = pct(series.points[index - 1]!.unitPrice, point.unitPrice);
    return <ChangeBadge pct={change} movement={movementFromPct(change)} />;
  }

  function recorded(row: SupplierPriceHistoryRow) {
    const by = row.recordedByNameEn || row.recordedByNameAr ? partyName(locale, row.recordedByNameEn, row.recordedByNameAr) : tspp(locale, "spp.d.derived");
    return (
      <>
        <span className="block tabular-nums text-[var(--am-text-secondary)]">{formatDateTime(row.recordedAt, locale)}</span>
        <span className="block text-[11px] text-[var(--am-text-muted)]">{by}</span>
      </>
    );
  }

  return (
    <DashboardCard
      title={tspp(locale, "spp.d.tab.history")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="p-0"
      action={
        <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
          {formatCount(series.rows.length, locale)}
        </span>
      }
    >
      <div className="hidden overflow-x-auto md:block">
        <table className="am-table w-full min-w-[860px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={TH}>{tspp(locale, "spp.d.h.date")}</th>
              <th className={TH}>{tspp(locale, "spp.d.h.source")}</th>
              <th className={TH}>{tspp(locale, "spp.d.h.doc")}</th>
              <th className={cn(TH, "text-end")}>{tspp(locale, "spp.d.h.qty")}</th>
              <th className={cn(TH, "text-end")}>{tspp(locale, "spp.d.h.price")}</th>
              <th className={cn(TH, "text-end")}>{tspp(locale, "spp.d.h.lineTotal")}</th>
              <th className={TH}>{tspp(locale, "spp.d.h.change")}</th>
              <th className={TH}>{tspp(locale, "spp.d.h.recorded")}</th>
            </tr>
          </thead>
          <tbody>
            {series.rows.map((r) => (
              <RecordTableRow key={r.id}>
                <td className="relative whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums text-[var(--am-text-primary)]">
                  <StretchedRecordLink href={sourceDocumentHref(r)} label={r.sourceDocumentNumber}>
                    {formatIsoDate(r.effectiveDate, locale)}
                  </StretchedRecordLink>
                </td>
                <td className="px-3 py-2.5">
                  <SourceChip source={r.source} />
                </td>
                <td className="px-3 py-2.5">
                  <span className="block font-bold text-[var(--am-blue-700)]" dir="ltr">
                    {r.sourceDocumentNumber}
                  </span>
                  <span className="block text-[11px] text-[var(--am-text-muted)]">{documentStatusLabel(locale, r.sourceDocumentStatus)}</span>
                </td>
                <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(r.quantity, locale)}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {formatUnitPrice(r.unitPrice, r.currency, locale)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                  {formatUnitPrice(r.unitPrice * r.quantity, r.currency, locale)}
                </td>
                <td className="px-3 py-2.5">{changeCell(r)}</td>
                <td className="px-3 py-2.5">{recorded(r)}</td>
              </RecordTableRow>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {series.rows.map((r) => (
          <li key={r.id}>
            <RecordCardLink href={sourceDocumentHref(r)} label={r.sourceDocumentNumber} className="px-3.5 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                    {r.sourceDocumentNumber}
                  </p>
                  <p className="text-[11px] text-[var(--am-text-muted)]">
                    {formatIsoDate(r.effectiveDate, locale)} · {formatCount(r.quantity, locale)}
                  </p>
                </div>
                <span className="shrink-0 text-end">
                  <span className="block text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {formatUnitPrice(r.unitPrice, r.currency, locale)}
                  </span>
                  <span className="mt-0.5 block">{changeCell(r)}</span>
                </span>
              </div>
              <SourceChip source={r.source} className="mt-2 text-[11.5px]" />
            </RecordCardLink>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}

function CompareTab({ series, peers }: { series: PriceSeries; peers: PriceSeries[] }) {
  const { locale } = useLocale();
  const best = peers[0]?.last.unitPrice ?? series.last.unitPrice;
  return (
    <DashboardCard
      title={tspp(locale, "spp.d.tab.compare")}
      icon={<GitCompareArrows className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="p-0"
    >
      {peers.length < 2 ? (
        <EmptyState icon={Users} label={tspp(locale, "spp.d.peers.empty")} />
      ) : (
        <div className="overflow-x-auto">
          <table className="am-table w-full min-w-[760px] text-[12.5px]">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{tspp(locale, "spp.d.c.supplier")}</th>
                <th className={cn(TH, "text-end")}>{tspp(locale, "spp.d.c.last")}</th>
                <th className={TH}>{tspp(locale, "spp.d.peers.vsBest")}</th>
                <th className={TH}>{tspp(locale, "spp.d.c.trend")}</th>
                <th className={cn(TH, "text-end")}>{tspp(locale, "spp.d.c.min")}</th>
                <th className={cn(TH, "text-end")}>{tspp(locale, "spp.d.c.avg")}</th>
                <th className={cn(TH, "text-end")}>{tspp(locale, "spp.d.c.obs")}</th>
                <th className={TH}>{tspp(locale, "spp.d.c.lastDate")}</th>
              </tr>
            </thead>
            <tbody>
              {peers.map((p, i) => {
                const isThis = p.supplierId === series.supplierId;
                const vs = pct(best, p.last.unitPrice);
                return (
                  <RecordTableRow key={p.key} className={isThis ? "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]" : undefined}>
                    <td className="relative px-3 py-2.5">
                      <StretchedRecordLink
                        href={supplierPurchasePriceDetailsHref(p.itemId, p.supplierId, p.currency)}
                        label={partyName(locale, p.supplierNameEn, p.supplierNameAr)}
                      >
                        <span className="block truncate font-bold text-[var(--am-text-primary)]">
                          {partyName(locale, p.supplierNameEn, p.supplierNameAr)}
                        </span>
                        <span className="block text-[11px] text-[var(--am-text-muted)]">
                          <span dir="ltr">{p.supplierCode || "—"}</span>
                          {isThis ? <span className="ms-1.5 font-bold text-[var(--am-blue-700)]">· {tspp(locale, "spp.d.peers.this")}</span> : null}
                        </span>
                      </StretchedRecordLink>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {formatUnitPrice(p.last.unitPrice, p.currency, locale)}
                    </td>
                    <td className="px-3 py-2.5">
                      {i === 0 ? (
                        <span className="rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_13%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold text-[var(--am-success-600)]">
                          {tspp(locale, "spp.d.peers.cheapest")}
                        </span>
                      ) : (
                        <span className="text-[12px] font-bold tabular-nums text-[var(--am-danger-600)]" dir="ltr">
                          {formatSignedPct(vs, locale)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <ChangeBadge pct={p.changePct} movement={p.movement} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                      {formatUnitPrice(p.min, p.currency, locale)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                      {formatUnitPrice(p.avg, p.currency, locale)}
                    </td>
                    <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(p.rows.length, locale)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-[var(--am-text-secondary)]">{formatIsoDate(p.last.date, locale)}</td>
                  </RecordTableRow>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}

function DocumentsTab({ series }: { series: PriceSeries }) {
  const { locale } = useLocale();
  const docs = new Map<string, { row: SupplierPriceHistoryRow; qty: number; lines: number }>();
  for (const r of series.rows) {
    const key = `${r.source}:${r.sourceDocumentId}`;
    const d = docs.get(key);
    if (d) {
      d.qty += r.quantity;
      d.lines += 1;
    } else docs.set(key, { row: r, qty: r.quantity, lines: 1 });
  }
  return (
    <DashboardCard
      title={tspp(locale, "spp.d.tab.documents")}
      icon={<FileStack className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="p-0"
    >
      <ul className="grid gap-px bg-[var(--am-border-default)] sm:grid-cols-2 xl:grid-cols-3">
        {[...docs.values()].map(({ row, qty, lines }) => (
          <li key={`${row.source}:${row.sourceDocumentId}`} className="bg-[var(--am-surface-raised)]">
            <RecordCardLink href={sourceDocumentHref(row)} label={row.sourceDocumentNumber} className="flex h-full flex-col gap-2 px-3.5 py-3">
              <span className="flex items-start justify-between gap-2">
                <SourceChip source={row.source} className="text-[12px]" />
                <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--am-text-secondary)]">
                  {documentStatusLabel(locale, row.sourceDocumentStatus)}
                </span>
              </span>
              <span className="text-[14px] font-extrabold text-[var(--am-text-primary)]" dir="ltr">
                {row.sourceDocumentNumber}
              </span>
              <span className="grid grid-cols-3 gap-2 text-[11px]">
                <span className="min-w-0">
                  <span className="block text-[var(--am-text-muted)]">{tspp(locale, "spp.d.h.date")}</span>
                  <span className="block font-semibold tabular-nums text-[var(--am-text-primary)]">{formatIsoDate(row.effectiveDate, locale)}</span>
                </span>
                <span className="min-w-0">
                  <span className="block text-[var(--am-text-muted)]">{tspp(locale, "spp.d.h.qty")}</span>
                  <span className="block font-semibold tabular-nums text-[var(--am-text-primary)]">
                    {formatCount(qty, locale)}
                    {lines > 1 ? <span className="text-[var(--am-text-muted)]"> ({lines})</span> : null}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block text-[var(--am-text-muted)]">{tspp(locale, "spp.d.h.price")}</span>
                  <span className="block truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {formatUnitPrice(row.unitPrice, row.currency, locale)}
                  </span>
                </span>
              </span>
            </RecordCardLink>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}

/* ─────────────────────────── Body ─────────────────────────── */

function DetailBody({
  itemId,
  supplierId,
  item,
  supplier,
  series,
  allSeries,
  peers,
  link,
  canSeeItemCost,
  onCurrency,
}: {
  itemId: string;
  supplierId: string;
  item: CatalogItem | undefined;
  supplier: SupplierRecord | undefined;
  series: PriceSeries | null;
  allSeries: PriceSeries[];
  peers: PriceSeries[];
  link: ItemSupplierLink | undefined;
  canSeeItemCost: boolean;
  onCurrency: (c: PriceCurrency) => void;
}) {
  const { locale, dir } = useLocale();
  const spareList = useSpareParts();
  const itemList = useItems();
  const [tab, setTab] = useState<DetailTab>("history");
  const items = useMemo(() => new Map(itemList.map((i) => [i.id, i] as const)), [itemList]);
  const spares = useMemo(() => new Map(spareList.map((s) => [s.itemId, s] as const)), [spareList]);
  const itemCode = item?.itemCode ?? series?.itemCode ?? itemId;
  const ref = resolveItem(locale, itemId, itemCode, items, spares);
  const supplierLabel = supplier
    ? partyName(locale, supplier.nameEn, supplier.nameAr)
    : series
      ? partyName(locale, series.supplierNameEn, series.supplierNameAr)
      : supplierId;

  const kpis = series
    ? [
        {
          id: "last",
          icon: Tag,
          tone: "blue" as const,
          label: tspp(locale, "spp.d.kpi.last"),
          value: formatUnitPrice(series.last.unitPrice, series.currency, locale),
          footer: `${formatIsoDate(series.last.date, locale)} · ${series.last.rows[0]?.sourceDocumentNumber ?? ""}`,
        },
        {
          id: "change",
          icon: ArrowUpRight,
          tone: series.movement === "up" ? ("red" as const) : series.movement === "down" ? ("green" as const) : ("blue" as const),
          label: tspp(locale, "spp.d.kpi.change"),
          value: series.previous ? formatSignedPct(series.changePct, locale) : "—",
          footer: series.previous
            ? `${tspp(locale, "spp.d.kpi.changeFoot")}: ${formatUnitPrice(series.previous.unitPrice, series.currency, locale)}`
            : tspp(locale, "spp.d.kpi.noPrevious"),
        },
        {
          id: "min",
          icon: ArrowDownToLine,
          tone: "green" as const,
          label: tspp(locale, "spp.d.kpi.min"),
          value: formatUnitPrice(series.min, series.currency, locale),
          footer: `${tspp(locale, "spp.d.sinceFirst")}: ${formatSignedPct(series.sinceFirstPct, locale)}`,
        },
        {
          id: "max",
          icon: ArrowUpToLine,
          tone: "orange" as const,
          label: tspp(locale, "spp.d.kpi.max"),
          value: formatUnitPrice(series.max, series.currency, locale),
          footer: `${tspp(locale, "spp.d.h.firstPrice")}: ${formatUnitPrice(series.first.unitPrice, series.currency, locale)}`,
        },
        {
          id: "avg",
          icon: Calculator,
          tone: "purple" as const,
          label: tspp(locale, "spp.d.kpi.avg"),
          value: formatUnitPrice(series.avg, series.currency, locale),
          footer: `${tspp(locale, "spp.d.kpi.avgFoot")}: ${formatUnitPrice(series.weightedAvg, series.currency, locale)}`,
        },
        {
          id: "qty",
          icon: Package,
          tone: "blue" as const,
          label: tspp(locale, "spp.d.kpi.qty"),
          value: formatCount(series.totalQty, locale),
          footer: `${tspp(locale, "spp.d.kpi.qtyFoot")}: ${formatCount(series.points.length, locale)} · ${formatCount(series.rows.length, locale)} ${tspp(locale, "spp.obs")}`,
        },
      ]
    : [];

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link href="/supplier-purchase-prices" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {tspp(locale, "spp.d.back")}
            </Link>
          }
          title={
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span dir="ltr">{itemCode}</span>
              {ref.name ? <span className="text-[0.8em] font-semibold text-white/85">{ref.name}</span> : null}
            </span>
          }
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                <Building2 className="size-3" aria-hidden />
                {supplierLabel}
              </span>
              {series ? (
                <>
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white" dir="ltr">
                    {series.currency}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                    <span className="size-1.5 rounded-full" style={{ background: MOVEMENT_COLORS[series.movement] }} aria-hidden />
                    {movementLabel(locale, series.movement)}
                  </span>
                </>
              ) : null}
              {ref.partNumber ? (
                <span className="text-white/70" dir="ltr">
                  {ref.partNumber}
                </span>
              ) : null}
            </span>
          }
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Layers className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              {allSeries.length > 1 && series ? (
                <span className="rounded-[8px] bg-white/10 p-0.5">
                  <SegmentedTabs
                    value={series.currency}
                    onChange={onCurrency}
                    label={tspp(locale, "spp.d.currency")}
                    options={allSeries.map((s) => ({ id: s.currency, label: s.currency }))}
                  />
                </span>
              ) : null}
              {ref.href ? (
                <Link href={ref.href} className={BANNER_GHOST_BUTTON_CLASS}>
                  <Boxes className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tspp(locale, "spp.d.openItem")}</span>
                </Link>
              ) : null}
              {supplier ? (
                <Link href={supplierDetailsHref(supplier.id, { tab: "prices" })} className={BANNER_GHOST_BUTTON_CLASS}>
                  <Building2 className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tspp(locale, "spp.d.openSupplier")}</span>
                </Link>
              ) : null}
            </>
          }
        />
        {series ? (
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
              {kpis.map(({ id, ...k }) => (
                <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <HonestyNote className="relative z-[1]" />

      {!series ? (
        <div className="relative z-[1] rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
          <EmptyState icon={History} label={tspp(locale, "spp.d.noHistory")} />
        </div>
      ) : (
        <>
          <div className="am-ptr-mid-grid relative z-[1]" dir={dir}>
            <div className="min-h-0 min-w-0 [&_>_*]:h-full">
              <PriceContextCard series={series} item={item} link={link} canSeeItemCost={canSeeItemCost} />
            </div>
            <div className="min-h-0 min-w-0 [&_>_*]:h-full">
              <PriceTrendCard series={series} />
            </div>
            <div className="min-h-0 min-w-0 [&_>_*]:h-full">
              <PeersCard series={series} peers={peers} />
            </div>
          </div>

          {link ? (
            <div className="relative z-[1] grid grid-cols-1 gap-x-4 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3.5 py-1 shadow-[var(--am-shadow-card)] sm:grid-cols-3">
              <InfoRow icon={Tag} label={tspp(locale, "spp.d.supplierCode")} value={link.supplierItemCode} ltr />
              <InfoRow
                icon={CalendarClock}
                label={tspp(locale, "spp.d.leadTime")}
                value={link.leadTimeDays != null ? `${formatCount(link.leadTimeDays, locale)} ${tspp(locale, "spp.d.days")}` : ""}
              />
              <InfoRow icon={Package} label={tspp(locale, "spp.d.moq")} value={link.minimumOrderQuantity != null ? formatCount(link.minimumOrderQuantity, locale) : ""} />
            </div>
          ) : null}

          <nav
            role="tablist"
            aria-label={tspp(locale, "spp.d.tab.history")}
            className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)] [scrollbar-width:thin]"
          >
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              const count = t.id === "history" ? series.rows.length : t.id === "compare" ? peers.length : new Set(series.rows.map((r) => `${r.source}:${r.sourceDocumentId}`)).size;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={cn(
                    "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-3 py-2 text-[12.5px] font-bold am-transition-colors",
                    active
                      ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                      : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]",
                  )}
                  onClick={() => setTab(t.id)}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {tspp(locale, t.key)}
                  <span className={cn("min-w-[1.25rem] rounded-full px-1 text-center text-[10px] tabular-nums", active ? "bg-white/20" : "bg-[var(--am-surface-page)]")}>
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="relative z-[1]" role="tabpanel">
            {tab === "history" ? <HistoryTab series={series} /> : null}
            {tab === "compare" ? <CompareTab series={series} peers={peers} /> : null}
            {tab === "documents" ? <DocumentsTab series={series} /> : null}
          </div>
        </>
      )}
    </div>
  );
}

/* ─────────────────────────── Entry ─────────────────────────── */

function NotFound({ locale }: { locale: Locale }) {
  return (
    <PageFrame className="am-page--flow gap-3">
      <EmptyState icon={Layers} label={tspp(locale, "spp.d.notFound")} />
      <Link href="/supplier-purchase-prices" className="am-btn am-btn--secondary am-focus-ring mx-auto">
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
        {tspp(locale, "spp.d.back")}
      </Link>
    </PageFrame>
  );
}

export function SupplierPriceDetails({ pairId }: { pairId: string }) {
  const { locale } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const persona = useDemoPersona();
  const itemsHydrated = useItemsHydrated();
  const suppliersHydrated = useSuppliersHydrated();
  const purchaseOrders = usePurchaseOrders();
  const purchaseInvoices = usePurchaseInvoices();
  const shipments = useImportShipments();
  const itemList = useItems();
  const supplierList = useSuppliers();
  const links = useItemSupplierLinks();
  const parsed = parseSupplierPricePairId(pairId);
  const canView = canViewCostClass("supplier_commercial", persona);

  const detail = useMemo(() => {
    if (!mounted || !parsed || !canView) return null;
    void purchaseOrders;
    void purchaseInvoices;
    void shipments;
    void supplierList;
    const rows = listSupplierPriceHistory({ itemId: parsed.itemId });
    return buildPairDetail(rows, parsed.itemId, parsed.supplierId);
  }, [mounted, parsed?.itemId, parsed?.supplierId, canView, purchaseOrders, purchaseInvoices, shipments, supplierList]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!mounted || !itemsHydrated || !suppliersHydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }
  if (!canView) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <RestrictedState />
      </PageFrame>
    );
  }
  if (!parsed || !detail) return <NotFound locale={locale} />;

  const item = itemList.find((i) => i.id === parsed.itemId);
  const supplier = supplierList.find((s) => s.id === parsed.supplierId);
  if (detail.series.length === 0 && (!item || !supplier)) return <NotFound locale={locale} />;

  const wanted = searchParams.get("cur");
  const series = detail.series.find((s) => s.currency === wanted) ?? detail.series[0] ?? null;
  const link = links.find((l) => l.itemId === parsed.itemId && l.supplierId === parsed.supplierId && l.status === "active");

  return (
    <PageFrame className="am-page--flow gap-3">
      <DetailBody
        itemId={parsed.itemId}
        supplierId={parsed.supplierId}
        item={item}
        supplier={supplier}
        series={series}
        allSeries={detail.series}
        peers={series ? detail.peers[series.currency] : []}
        link={link}
        canSeeItemCost={canViewCostClass("item_cost", persona)}
        onCurrency={(c) => router.replace(supplierPurchasePriceDetailsHref(parsed.itemId, parsed.supplierId, c))}
      />
    </PageFrame>
  );
}
