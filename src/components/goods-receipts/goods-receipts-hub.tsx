"use client";

"use no memo";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlarmClock,
  Boxes,
  CircleDollarSign,
  ClipboardList,
  Download,
  Hourglass,
  PackageCheck,
  PackageOpen,
  PieChart,
  Plus,
  Search,
  ShieldCheck,
  Table2,
  TrendingUp,
  Truck,
  Upload,
  Warehouse,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { GoodsReceiptFormDialog, type GoodsReceiptFormMode } from "@/components/goods-receipts/goods-receipt-form-dialog";
import {
  exportReceiptsCsv,
  money,
  ReceiptStatusBadge,
  ReceiveProgress,
  SourceChip,
  whLabel,
  type WhMap,
} from "@/components/goods-receipts/goods-receipts-shared";
import { PageFrame } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { bucketLabel, EmptyState, SEARCH_CLASS, SegmentedTabs, SELECT_CLASS, TH, THEAD, TOOLTIP_STYLE, WAREHOUSE_SERIES, warehouseName } from "@/components/warehouses/warehouses-shared";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tgr, type GoodsReceiptsHubKey } from "@/i18n/goods-receipts-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import { useGoodsReceipts } from "@/lib/goods-receipts-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { usePurchaseOrders, usePurchaseOrdersHydrated } from "@/lib/purchase-orders-store";
import {
  buildGoodsReceiptsHub,
  filterReceiptDocuments,
  type GoodsReceiptsHubReport,
  type PendingReceiptSource,
  type ReceiptDocument,
  type ReceiptStatusFilter,
} from "@/lib/purchasing/goods-receipts-hub";
import { goodsReceiptDetailsHref } from "@/lib/record-routes";
import { useSuppliers, useSuppliersHydrated } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const PAGE_SIZE = 12;

/* ─────────────────────────── KPIs ─────────────────────────── */

function valueLabel(t: GoodsReceiptsHubReport["totals"], locale: "en" | "ar"): { value: string; footer: string } {
  if (t.valueUsd > 0 && t.valueEgp > 0) return { value: money(t.valueUsd, "USD", locale), footer: `+ ${money(t.valueEgp, "EGP", locale)}` };
  if (t.valueEgp > 0) return { value: money(t.valueEgp, "EGP", locale), footer: tgr(locale, "grh.kpi.valueFoot") };
  return { value: money(t.valueUsd, "USD", locale), footer: tgr(locale, "grh.kpi.valueFoot") };
}

function KpiRow({ hub }: { hub: GoodsReceiptsHubReport }) {
  const { locale } = useLocale();
  const t = hub.totals;
  const v = valueLabel(t, locale);
  const tiles = [
    { id: "receipts", icon: PackageCheck, tone: "blue" as const, label: tgr(locale, "grh.kpi.receipts"), value: formatCount(t.receipts, locale), footer: tgr(locale, "grh.kpi.receiptsFoot", { n: formatCount(t.reversed, locale) }) },
    { id: "units", icon: Boxes, tone: "green" as const, label: tgr(locale, "grh.kpi.units"), value: formatCount(t.units, locale), footer: tgr(locale, "grh.kpi.unitsFoot", { n: formatCount(t.lines, locale) }) },
    { id: "value", icon: CircleDollarSign, tone: "purple" as const, label: tgr(locale, "grh.kpi.value"), value: v.value, footer: v.footer },
    { id: "pending", icon: Hourglass, tone: "orange" as const, label: tgr(locale, "grh.kpi.pending"), value: formatCount(t.pendingSources, locale), footer: tgr(locale, "grh.kpi.pendingFoot", { n: formatCount(t.pendingUnits, locale) }) },
    {
      id: "overdue",
      icon: AlarmClock,
      tone: t.overdueSources > 0 ? ("red" as const) : ("green" as const),
      label: tgr(locale, "grh.kpi.overdue"),
      value: formatCount(t.overdueSources, locale),
      footer: tgr(locale, t.overdueSources > 0 ? "grh.kpi.overdueBad" : "grh.kpi.overdueOk"),
    },
    {
      id: "acceptance",
      icon: ShieldCheck,
      tone: t.damaged > 0 ? ("orange" as const) : ("green" as const),
      label: tgr(locale, "grh.kpi.acceptance"),
      value: t.acceptanceRate === null ? "—" : formatShare(Math.round(t.acceptanceRate * 1000) / 10, locale),
      footer: tgr(locale, "grh.kpi.acceptanceFoot", { n: formatCount(t.damaged, locale) }),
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

/* ─────────────────────────── Awaiting receipt ─────────────────────────── */

function PendingCard({ pending, whById, onReceive }: { pending: PendingReceiptSource[]; whById: WhMap; onReceive: (poId: string) => void }) {
  const { locale } = useLocale();
  const shown = pending.slice(0, 6);
  return (
    <DashboardCard
      title={tgr(locale, "grh.pending.title")}
      icon={<Hourglass className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        pending.length ? (
          <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">{formatCount(pending.length, locale)}</span>
        ) : null
      }
    >
      {shown.length === 0 ? (
        <EmptyState icon={ShieldCheck} label={tgr(locale, "grh.pending.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] overflow-y-auto">
          {shown.map((p) => (
            <li key={p.source.purchaseOrderId} className="flex flex-col gap-1.5 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <SourceChip source={p.source} link className="text-[12px]" />
                <button
                  type="button"
                  className="am-focus-ring inline-flex h-7 shrink-0 items-center gap-1 rounded-[8px] bg-[var(--am-blue-700)] px-2.5 text-[11px] font-bold text-white hover:brightness-110"
                  onClick={() => onReceive(p.source.purchaseOrderId)}
                >
                  <PackageCheck className="size-3.5" aria-hidden />
                  {tgr(locale, "grh.pending.receive")}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11.5px]">
                <span className="truncate font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? p.supplierNameAr : p.supplierNameEn}</span>
                {p.overdue ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] px-2 py-0.5 text-[10px] font-bold text-[var(--am-danger-600)]">
                    <AlarmClock className="size-3" aria-hidden />
                    {tgr(locale, "grh.pending.overdue")}
                  </span>
                ) : (
                  <span className="shrink-0 text-[10.5px] font-semibold text-[var(--am-text-muted)]">
                    {p.expectedDate ? tgr(locale, "grh.pending.expected", { date: formatIsoDate(p.expectedDate, locale) }) : tgr(locale, "grh.pending.noDate")}
                  </span>
                )}
              </div>
              <ReceiveProgress ordered={p.orderedQty} received={p.receivedQty} />
              <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold text-[var(--am-text-muted)]">
                <span className="tabular-nums">{tgr(locale, "grh.pending.progress", { received: formatCount(p.receivedQty, locale), ordered: formatCount(p.orderedQty, locale) })}</span>
                <span className="truncate">
                  {p.warehouseId ? `${whLabel(whById, p.warehouseId, locale)} · ` : ""}
                  <b className="tabular-nums text-[var(--am-blue-700)]">{tgr(locale, "grh.pending.outstanding", { n: formatCount(p.outstandingQty, locale) })}</b>
                </span>
              </div>
            </li>
          ))}
          {pending.length > shown.length ? (
            <li className="px-3.5 py-2 text-center text-[11px] font-bold text-[var(--am-text-muted)]">{tgr(locale, "grh.pending.more", { n: formatCount(pending.length - shown.length, locale) })}</li>
          ) : null}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Trend ─────────────────────────── */

function TrendCard({ hub }: { hub: GoodsReceiptsHubReport }) {
  const { locale } = useLocale();
  const data = hub.trend.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trendBucket, locale) }));
  const empty = data.every((p) => p.units === 0);
  return (
    <DashboardCard
      title={tgr(locale, "grh.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 52, 40, 66, 48, 74].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tgr(locale, "grh.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={20} reversed={locale === "ar"} />
              <YAxis tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }} axisLine={false} tickLine={false} width={40} allowDecimals={false} orientation={locale === "ar" ? "right" : "left"} />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, _name, item) => {
                  const n = (item?.payload as { receipts?: number } | undefined)?.receipts ?? 0;
                  return [`${formatCount(Number(value), locale)} · ${formatCount(n, locale)} ${tgr(locale, "grh.trend.receipts")}`, tgr(locale, "grh.trend.units")];
                }}
              />
              <Bar dataKey="units" fill="var(--am-chart-primary)" radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Receiving mix ─────────────────────────── */

function MixCard({ hub, whById, onSupplier, onWarehouse }: { hub: GoodsReceiptsHubReport; whById: WhMap; onSupplier: (id: string) => void; onWarehouse: (id: string) => void }) {
  const { locale } = useLocale();
  const [tab, setTab] = useState<"suppliers" | "warehouses">("suppliers");
  const rows =
    tab === "suppliers"
      ? hub.bySupplier.slice(0, 5).map((s) => ({ id: s.supplierId, label: locale === "ar" ? s.nameAr : s.nameEn, units: s.units, receipts: s.receipts }))
      : hub.byWarehouse.slice(0, 5).map((w) => ({ id: w.warehouseId, label: whLabel(whById, w.warehouseId, locale), units: w.units, receipts: w.receipts }));
  const max = Math.max(1, ...rows.map((r) => r.units));
  return (
    <DashboardCard
      title={tgr(locale, "grh.split.title")}
      icon={<PieChart className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          label={tgr(locale, "grh.split.title")}
          options={[
            { id: "suppliers", label: tgr(locale, "grh.split.suppliers") },
            { id: "warehouses", label: tgr(locale, "grh.split.warehouses") },
          ]}
        />
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={tab === "suppliers" ? Truck : Warehouse} label={tgr(locale, "grh.split.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col justify-center gap-1 overflow-y-auto">
          {rows.map((r, i) => (
            <li key={r.id}>
              <button
                type="button"
                className="am-focus-ring flex w-full flex-col gap-1 rounded-[8px] px-1.5 py-1.5 text-start hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,transparent)]"
                onClick={() => (tab === "suppliers" ? onSupplier(r.id) : onWarehouse(r.id))}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: WAREHOUSE_SERIES[i % WAREHOUSE_SERIES.length] }} aria-hidden />
                    <span className="truncate text-[12px] font-bold text-[var(--am-text-primary)]">{r.label}</span>
                  </span>
                  <span className="shrink-0 text-[12px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(r.units, locale)}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                    <span className="block h-full rounded-full" style={{ width: `${(r.units / max) * 100}%`, background: WAREHOUSE_SERIES[i % WAREHOUSE_SERIES.length] }} />
                  </span>
                  <span className="shrink-0 text-[10.5px] font-semibold text-[var(--am-text-muted)]">
                    {formatCount(r.receipts, locale)} {tgr(locale, "grh.split.receipts")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Register ─────────────────────────── */

function ItemsSummary({ doc }: { doc: ReceiptDocument }) {
  const { locale } = useLocale();
  const first = doc.lines[0];
  if (!first) return <>—</>;
  return (
    <span className="block min-w-0">
      <span className="block truncate font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? first.nameAr : first.nameEn}</span>
      <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
        <span dir="ltr">{first.itemCode}</span>
        {doc.lines.length > 1 ? ` · ${tgr(locale, "grh.table.more", { n: formatCount(doc.lines.length - 1, locale) })}` : ""}
      </span>
    </span>
  );
}

function UnitsCell({ doc }: { doc: ReceiptDocument }) {
  const { locale } = useLocale();
  return (
    <span className="block text-end">
      <span className={cn("block font-bold tabular-nums", doc.status === "reversed" ? "text-[var(--am-text-muted)] line-through" : "text-[var(--am-text-primary)]")}>{formatCount(doc.units, locale)}</span>
      {doc.damaged > 0 ? <span className="block text-[10.5px] font-bold text-[var(--am-danger-600)]">{tgr(locale, "grh.table.damaged", { n: formatCount(doc.damaged, locale) })}</span> : null}
    </span>
  );
}

function RegisterCard({
  all,
  visible,
  whById,
  warehouseOptions,
  supplierOptions,
  query,
  setQuery,
  warehouseFilter,
  setWarehouseFilter,
  supplierFilter,
  setSupplierFilter,
  status,
  setStatus,
  onNew,
  anchorRef,
}: {
  all: readonly ReceiptDocument[];
  visible: ReceiptDocument[];
  whById: WhMap;
  warehouseOptions: { id: string; label: string }[];
  supplierOptions: { id: string; label: string }[];
  query: string;
  setQuery: (v: string) => void;
  warehouseFilter: string;
  setWarehouseFilter: (v: string) => void;
  supplierFilter: string;
  setSupplierFilter: (v: string) => void;
  status: ReceiptStatusFilter;
  setStatus: (v: ReceiptStatusFilter) => void;
  onNew: () => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const live = visible.filter((d) => d.status === "posted");
  const sumUnits = live.reduce((s, d) => s + d.units, 0);
  const sumDamaged = live.reduce((s, d) => s + d.damaged, 0);
  const counts = {
    posted: all.filter((d) => d.status === "posted").length,
    damaged: all.filter((d) => d.status === "posted" && d.damaged > 0).length,
    reversed: all.filter((d) => d.status === "reversed").length,
  };
  const resetPage =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      setPage(1);
      fn(v);
    };

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 scroll-mt-20 flex-col">
      <DashboardCard
        title={tgr(locale, "grh.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <div className="relative min-w-0 basis-full sm:basis-auto">
              <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => resetPage(setQuery)(e.target.value)}
                placeholder={tgr(locale, "grh.table.search")}
                aria-label={tgr(locale, "grh.table.search")}
                className={cn(SEARCH_CLASS, "sm:w-[16rem]")}
              />
            </div>
            <select value={supplierFilter} onChange={(e) => resetPage(setSupplierFilter)(e.target.value)} aria-label={tgr(locale, "grh.table.supplier")} className={cn(SELECT_CLASS, "min-w-0 flex-1 sm:w-[10.5rem] sm:flex-none")}>
              <option value="">{tgr(locale, "grh.table.anySupplier")}</option>
              {supplierOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <select value={warehouseFilter} onChange={(e) => resetPage(setWarehouseFilter)(e.target.value)} aria-label={tgr(locale, "grh.table.warehouse")} className={cn(SELECT_CLASS, "min-w-0 flex-1 sm:w-[10.5rem] sm:flex-none")}>
              <option value="">{tgr(locale, "grh.table.anyWarehouse")}</option>
              {warehouseOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <div className="border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={status}
            onChange={resetPage(setStatus)}
            label={tgr(locale, "grh.table.status")}
            options={(["all", "posted", "damaged", "reversed"] as const).map((t) => ({
              id: t,
              label: tgr(locale, `grh.tab.${t}` as GoodsReceiptsHubKey),
              count: t === "all" ? undefined : counts[t],
            }))}
          />
        </div>
        {all.length === 0 ? (
          <EmptyState icon={PackageOpen} label={tgr(locale, "grh.table.empty")}>
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onNew}>
              <Plus className="size-3.5" aria-hidden />
              {tgr(locale, "grh.new")}
            </button>
          </EmptyState>
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tgr(locale, "grh.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[980px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tgr(locale, "grh.table.receipt")}</th>
                    <th className={TH}>{tgr(locale, "grh.table.source")}</th>
                    <th className={TH}>{tgr(locale, "grh.table.supplier")}</th>
                    <th className={TH}>{tgr(locale, "grh.table.warehouse")}</th>
                    <th className={TH}>{tgr(locale, "grh.table.items")}</th>
                    <th className={cn(TH, "text-end")}>{tgr(locale, "grh.table.units")}</th>
                    <th className={cn(TH, "text-end")}>{tgr(locale, "grh.table.value")}</th>
                    <th className={TH}>{tgr(locale, "grh.table.status")}</th>
                    <th className={TH}>{tgr(locale, "grh.table.date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => (
                    <RecordTableRow key={d.id}>
                      <td className="px-3 py-2.5">
                        <StretchedRecordLink href={goodsReceiptDetailsHref(d.id)} label={d.number}>
                          <span className="flex items-center gap-2.5">
                            <span
                              className={cn(
                                "inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]",
                                d.status === "reversed"
                                  ? "bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
                                  : "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]",
                              )}
                              aria-hidden
                            >
                              <PackageCheck className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block font-mono text-[12px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                                {d.number}
                              </span>
                              <span className="block text-[11px] text-[var(--am-text-muted)]">
                                {formatCount(d.lines.length, locale)} {tgr(locale, "grh.table.lines")}
                                {d.deliveryNoteRef ? (
                                  <>
                                    {" · "}
                                    <span dir="ltr">{d.deliveryNoteRef}</span>
                                  </>
                                ) : null}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="max-w-[11rem] px-3 py-2.5">
                        <SourceChip source={d.source} link />
                      </td>
                      <td className="max-w-[12rem] truncate px-3 py-2.5 font-semibold text-[var(--am-text-primary)]">{(locale === "ar" ? d.supplierNameAr : d.supplierNameEn) || "—"}</td>
                      <td className="max-w-[11rem] truncate px-3 py-2.5 text-[var(--am-text-secondary)]">{whLabel(whById, d.warehouseId, locale)}</td>
                      <td className="max-w-[13rem] px-3 py-2.5">
                        <ItemsSummary doc={d} />
                      </td>
                      <td className="px-3 py-2.5">
                        <UnitsCell doc={d} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {money(d.value, d.currency, locale)}
                      </td>
                      <td className="px-3 py-2.5">
                        <ReceiptStatusBadge status={d.status} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">{formatIsoDate(d.receiptDate, locale)}</td>
                    </RecordTableRow>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[12px] font-bold text-[var(--am-text-primary)]">
                    <td className="px-3 py-2.5">
                      {tgr(locale, "grh.table.total")} · {formatCount(visible.length, locale)}
                    </td>
                    <td colSpan={4} />
                    <td className="px-3 py-2.5 text-end tabular-nums">
                      {formatCount(sumUnits, locale)}
                      {sumDamaged > 0 ? <span className="block text-[10.5px] text-[var(--am-danger-600)]">{tgr(locale, "grh.table.damaged", { n: formatCount(sumDamaged, locale) })}</span> : null}
                    </td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {rows.map((d) => (
                <li key={d.id}>
                  <RecordCardLink href={goodsReceiptDetailsHref(d.id)} label={d.number} className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {d.number}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] font-semibold text-[var(--am-text-primary)]">{(locale === "ar" ? d.supplierNameAr : d.supplierNameEn) || "—"}</p>
                        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-[var(--am-text-muted)]">
                          <SourceChip source={d.source} />
                          <span className="truncate">· {whLabel(whById, d.warehouseId, locale)}</span>
                        </p>
                      </div>
                      <ReceiptStatusBadge status={d.status} />
                    </div>
                    <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 text-[11.5px]">
                      <ItemsSummary doc={d} />
                      <span className="text-end">
                        <span className="block text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(d.units, locale)}</span>
                        <span className="block text-[10.5px] text-[var(--am-text-muted)]">{formatIsoDate(d.receiptDate, locale)}</span>
                      </span>
                    </div>
                  </RecordCardLink>
                </li>
              ))}
            </ul>

            {pages > 1 ? (
              <div className="flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[12px]">
                <span className="font-semibold text-[var(--am-text-secondary)]">{tgr(locale, "grh.table.page", { page: formatCount(current, locale), pages: formatCount(pages, locale) })}</span>
                <div className="flex gap-1.5">
                  <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                    {tgr(locale, "grh.table.prev")}
                  </button>
                  <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={current >= pages} onClick={() => setPage(current + 1)}>
                    {tgr(locale, "grh.table.next")}
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </DashboardCard>
    </div>
  );
}

/* ─────────────────────────── Hub ─────────────────────────── */

function GoodsReceiptsHubInner() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const whHydrated = useWarehousesHydrated();
  const itemsHydrated = useItemsHydrated();
  const poHydrated = usePurchaseOrdersHydrated();
  const supHydrated = useSuppliersHydrated();
  const ready = mounted && whHydrated && itemsHydrated && poHydrated && supHydrated;
  const warehouses = useWarehouses();
  const items = useItems();
  const suppliers = useSuppliers();
  const orders = usePurchaseOrders();
  const invoices = usePurchaseInvoices();
  const receipts = useGoodsReceipts();

  const poParam = searchParams.get("po")?.trim() ?? "";
  const grParam = searchParams.get("gr")?.trim() ?? "";
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [importOpen, setImportOpen] = useState(false);
  const [formMode, setFormMode] = useState<GoodsReceiptFormMode | null>(() => (poParam || searchParams.get("new") === "1" ? { kind: "create", purchaseOrderId: poParam || undefined } : null));
  const [query, setQuery] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [status, setStatus] = useState<ReceiptStatusFilter>("all");
  const tableRef = useRef<HTMLDivElement>(null);

  // Same-page navigation to a new `?po=` re-opens the popup (state adjusted during render).
  const [seenPo, setSeenPo] = useState(poParam);
  if (poParam !== seenPo) {
    setSeenPo(poParam);
    if (poParam) setFormMode({ kind: "create", purchaseOrderId: poParam });
  }

  // Legacy `?gr=` highlight links → the receipt's record page.
  useEffect(() => {
    if (!ready || !grParam) return;
    const r = receipts.find((x) => x.id === grParam || x.number === grParam);
    if (r) router.replace(goodsReceiptDetailsHref(r.id));
  }, [ready, grParam, receipts, router]);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const today = todayIsoDate();
  const hub = useMemo(
    () => buildGoodsReceiptsHub({ receipts: ready ? receipts : [], orders: ready ? orders : [], invoices, suppliers, items, period: { from, to }, today }),
    [ready, receipts, orders, invoices, suppliers, items, from, to, today],
  );
  const whById: WhMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w] as const)), [warehouses]);
  const warehouseOptions = warehouses.map((w) => ({ id: w.id, label: `${warehouseName(w, locale)} · ${w.code}` }));
  const supplierOptions = [...new Map(hub.documents.filter((d) => d.supplierId).map((d) => [d.supplierId, locale === "ar" ? d.supplierNameAr : d.supplierNameEn] as const))]
    .map(([id, label]) => ({ id, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const visible = filterReceiptDocuments(hub.documents, { query, warehouseId: warehouseFilter, supplierId: supplierFilter, status });

  function closeForm() {
    setFormMode(null);
    if (poParam || searchParams.get("new")) router.replace("/goods-receipts", { scroll: false });
  }

  function focusTable() {
    setStatus("all");
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function exportCsv() {
    exportReceiptsCsv(visible, whById, locale, `azzam-marine-goods-receipts-${todayIsoDate()}.csv`);
    toast.push(tgr(locale, "grh.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tgr(locale, "grh.title")}
          subtitle={tgr(locale, "grh.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <PackageCheck className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tgr(locale, "grh.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tgr(locale, "grh.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={visible.length === 0} title={(visible.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tgr(locale, "grh.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tgr(locale, "grh.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setFormMode({ kind: "create" })}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tgr(locale, "grh.new")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow hub={hub} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <PendingCard pending={hub.pending} whById={whById} onReceive={(id) => setFormMode({ kind: "create", purchaseOrderId: id })} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TrendCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <MixCard
            hub={hub}
            whById={whById}
            onSupplier={(id) => {
              setSupplierFilter(id);
              setWarehouseFilter("");
              focusTable();
            }}
            onWarehouse={(id) => {
              setWarehouseFilter(id);
              setSupplierFilter("");
              focusTable();
            }}
          />
        </div>
      </div>

      <div className="relative z-[1]">
        <RegisterCard
          all={hub.documents}
          visible={visible}
          whById={whById}
          warehouseOptions={warehouseOptions}
          supplierOptions={supplierOptions}
          query={query}
          setQuery={setQuery}
          warehouseFilter={warehouseFilter}
          setWarehouseFilter={setWarehouseFilter}
          supplierFilter={supplierFilter}
          setSupplierFilter={setSupplierFilter}
          status={status}
          setStatus={setStatus}
          onNew={() => setFormMode({ kind: "create" })}
          anchorRef={tableRef}
        />
      </div>

      <p role="note" className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
        {tgr(locale, "grh.honesty")}
      </p>

      {ready && formMode ? (
        <GoodsReceiptFormDialog
          open
          mode={formMode}
          onClose={closeForm}
          onPosted={(id) => {
            setFormMode(null);
            router.push(`${goodsReceiptDetailsHref(id)}?posted=1`);
          }}
        />
      ) : null}

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tgr(locale, "grh.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tgr(locale, "grh.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tgr(locale, "grh.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}

/** `/goods-receipts` — dashboard-style hub (Annex 01 §2.2 / §5 استلام البضائع · Annex 02 TA2-CSM-03-06/07). */
export function GoodsReceiptsHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <Suspense fallback={null}>
          <GoodsReceiptsHubInner />
        </Suspense>
      </PageFrame>
    </ToastProvider>
  );
}
