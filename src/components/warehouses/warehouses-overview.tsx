"use client";

"use no memo";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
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
  ArrowLeftRight,
  ArrowRight,
  Boxes,
  ClipboardList,
  Coins,
  Download,
  History,
  Layers,
  PieChart as PieIcon,
  Plus,
  Search,
  ShieldCheck,
  Table2,
  TrendingUp,
  TriangleAlert,
  Upload,
  Warehouse,
  Zap,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import { WarehouseActionsMenu } from "@/components/warehouses/warehouse-actions-menu";
import {
  bucketLabel,
  egp,
  EmptyState,
  FLOW_COLORS,
  HealthBar,
  HonestyNote,
  itemName,
  ItemThumb,
  KindChip,
  kindLabel,
  MovementBadge,
  SEARCH_CLASS,
  SegmentedTabs,
  SELECT_CLASS,
  signed,
  STOCK_OP_ICONS,
  stockOpHref,
  StockStatusBadge,
  TH,
  THEAD,
  TOOLTIP_STYLE,
  usd,
  WAREHOUSE_SERIES,
  warehouseName,
  WarehouseStatusBadge,
  type StockOpId,
} from "@/components/warehouses/warehouses-shared";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { twx, type WarehousesHubKey } from "@/i18n/warehouses-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import {
  buildInventoryBalanceRows,
  exportInventoryBalancesCsv,
  filterBalanceRows,
  signedQtyFromMovement,
  sortBalanceRows,
  type StockBalanceStatus,
} from "@/lib/inventory-overview";
import { useStockMovements, useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { itemDetailsHref, stockMovementDetailsHref, stockTransferDetailsHref, warehouseDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import { WAREHOUSE_KIND_ICON } from "@/lib/warehouses/warehouse-ui";
import { buildWarehousesHub, type WarehouseHubRow, type WarehousesHubReport } from "@/lib/warehouses/warehouses-hub";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord, WarehouseStockBalance } from "@/types/warehouse";
import type { StockMovement } from "@/lib/inventory-stock-store";
import { nothingToExportTitle } from "@/i18n/ui-reasons";
import { numberFormat } from "@/lib/intl-cache";

const NO_WAREHOUSES: readonly WarehouseRecord[] = [];
const NO_BALANCES: readonly WarehouseStockBalance[] = [];
const NO_MOVEMENTS: readonly StockMovement[] = [];
const NO_ITEMS: readonly CatalogItem[] = [];

type WhMap = Map<string, WarehouseRecord>;

export interface WarehouseRowHandlers {
  onEdit: (w: WarehouseRecord) => void;
  onToggleStatus: (w: WarehouseRecord) => void;
  onDelete: (w: WarehouseRecord) => void;
}

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ hub, canSeeValue }: { hub: WarehousesHubReport; canSeeValue: boolean }) {
  const { locale } = useLocale();
  const t = hub.totals;
  const tiles = [
    {
      id: "warehouses",
      icon: Warehouse,
      tone: "blue" as const,
      label: twx(locale, "whx.kpi.warehouses"),
      value: `${formatCount(t.active, locale)} / ${formatCount(t.warehouses, locale)}`,
      footer: `${twx(locale, "whx.kpi.warehousesFoot")}: ${formatCount(t.inactive, locale)}`,
    },
    {
      id: "items",
      icon: Boxes,
      tone: "purple" as const,
      label: twx(locale, "whx.kpi.items"),
      value: formatCount(t.stockedItems, locale),
      footer: `${twx(locale, "whx.kpi.itemsFoot")}: ${formatCount(t.lines, locale)}`,
    },
    {
      id: "qty",
      icon: Layers,
      tone: "green" as const,
      label: twx(locale, "whx.kpi.qty"),
      value: formatCount(t.totalQty, locale),
      footer: twx(locale, "whx.kpi.qtyFoot"),
    },
    {
      id: "value",
      icon: Coins,
      tone: "purple" as const,
      label: twx(locale, "whx.kpi.value"),
      value: canSeeValue ? usd(t.valueUsd, locale) : twx(locale, "whx.valueHidden"),
      footer: canSeeValue ? egp(t.valueEgp, locale) : twx(locale, "whx.valueHiddenFoot"),
    },
    {
      id: "low",
      icon: TriangleAlert,
      tone: t.low + t.out > 0 ? ("red" as const) : ("green" as const),
      label: twx(locale, "whx.kpi.low"),
      value: formatCount(t.low, locale),
      footer: `${twx(locale, "whx.kpi.lowFoot")}: ${formatCount(t.out, locale)}`,
      href: "/low-stock",
    },
    {
      id: "flow",
      icon: Activity,
      tone: "orange" as const,
      label: twx(locale, "whx.kpi.flow"),
      value: formatCount(t.periodMovements, locale),
      footer: (
        <span dir="ltr" className="tabular-nums">
          {twx(locale, "whx.kpi.flowIn")} {signed(t.periodIn, locale)} · {twx(locale, "whx.kpi.flowOut")}{" "}
          {signed(-t.periodOut, locale)}
        </span>
      ),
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

/* ─────────────────────────── Stock share donut ─────────────────────────── */

function StockShareCard({ hub, canSeeValue }: { hub: WarehousesHubReport; canSeeValue: boolean }) {
  const { locale } = useLocale();
  const [basis, setBasis] = useState<"value" | "qty">(canSeeValue ? "value" : "qty");
  const mode = canSeeValue ? basis : "qty";
  const slices = hub.rows
    .map((r, i) => ({
      id: r.warehouse.id,
      name: warehouseName(r.warehouse, locale),
      value: mode === "value" ? Math.max(0, r.valueUsd ?? 0) : Math.max(0, r.totalQty),
      color: WAREHOUSE_SERIES[i % WAREHOUSE_SERIES.length]!,
    }))
    .filter((s) => s.value > 0);
  const total = slices.reduce((s, x) => s + x.value, 0);
  const fmt = (v: number) => (mode === "value" ? usd(v, locale) : formatCount(v, locale));

  return (
    <DashboardCard
      title={twx(locale, "whx.share.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-hidden p-3"
      action={
        canSeeValue ? (
          <SegmentedTabs
            value={basis}
            onChange={setBasis}
            label={twx(locale, "whx.share.title")}
            options={[
              { id: "value", label: twx(locale, "whx.share.value") },
              { id: "qty", label: twx(locale, "whx.share.qty") },
            ]}
          />
        ) : null
      }
    >
      {slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <svg viewBox="0 0 128 128" className="size-[104px] -rotate-90" aria-hidden>
            <circle cx="64" cy="64" r="42" fill="none" stroke="color-mix(in srgb, var(--am-blue-700) 14%, var(--am-surface-page))" strokeWidth="14" />
          </svg>
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{twx(locale, "whx.share.empty")}</p>
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: (
              <span dir="ltr" className="tabular-nums">
                {numberFormat(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 1, numberingSystem: "latn" }).format(
                  (s.value / total) * 100,
                )}
                %
              </span>
            ),
          }))}
          centerPrimary={mode === "value" ? usd(total, locale) : formatCount(total, locale)}
          centerSecondary={twx(locale, mode === "value" ? "whx.share.centerValue" : "whx.share.centerQty")}
          tooltipFormatter={(v) => fmt(v)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Flow trend ─────────────────────────── */

export function FlowChart({
  points,
  bucket,
  emptyLabel,
}: {
  points: WarehousesHubReport["trend"];
  bucket: "day" | "month";
  emptyLabel: string;
}) {
  const { locale } = useLocale();
  const data = points.map((p) => ({ ...p, outboundNeg: p.outbound, label: bucketLabel(p.key, bucket, locale) }));
  const empty = data.every((p) => p.inbound + p.outbound === 0);
  const names: Record<string, string> = {
    inbound: twx(locale, "whx.flow.in"),
    outbound: twx(locale, "whx.flow.out"),
    net: twx(locale, "whx.flow.net"),
  };
  if (empty) {
    return (
      <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
        <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
          {[30, 52, 40, 66, 48, 74].map((h, i) => (
            <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
          ))}
        </div>
        <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{emptyLabel}</p>
      </div>
    );
  }
  return (
    <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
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
            tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
            axisLine={false}
            tickLine={false}
            width={40}
            allowDecimals={false}
            tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
            orientation={locale === "ar" ? "right" : "left"}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(value, name) => [formatCount(Number(value), locale), names[String(name)] ?? String(name)]}
          />
          <Bar dataKey="inbound" fill={FLOW_COLORS.inbound} radius={[4, 4, 0, 0]} maxBarSize={18} />
          <Bar dataKey="outbound" fill={FLOW_COLORS.outbound} radius={[4, 4, 0, 0]} maxBarSize={18} />
          <Line
            type="monotone"
            dataKey="net"
            stroke={FLOW_COLORS.net}
            strokeWidth={2.25}
            dot={{ r: 2.5, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: FLOW_COLORS.net }}
            activeDot={{ r: 4.5 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function FlowLegend() {
  const { locale } = useLocale();
  const legend = [
    { key: "in", color: FLOW_COLORS.inbound, label: twx(locale, "whx.flow.in") },
    { key: "out", color: FLOW_COLORS.outbound, label: twx(locale, "whx.flow.out") },
    { key: "net", color: FLOW_COLORS.net, label: twx(locale, "whx.flow.net") },
  ];
  return (
    <ul className="hidden items-center gap-3 xl:flex">
      {legend.map((l) => (
        <li key={l.key} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <span className="size-2 rounded-full" style={{ background: l.color }} aria-hidden />
          {l.label}
        </li>
      ))}
    </ul>
  );
}

function FlowCard({ hub }: { hub: WarehousesHubReport }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={twx(locale, "whx.flow.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={<FlowLegend />}
    >
      <FlowChart points={hub.trend} bucket={hub.trendBucket} emptyLabel={twx(locale, "whx.flow.empty")} />
      <p className="text-end text-[10.5px] font-medium text-[var(--am-text-muted)]">{twx(locale, "whx.flow.basisHub")}</p>
    </DashboardCard>
  );
}

/* ─────────────────────────── Operations ─────────────────────────── */

const OP_TILE = cn(
  "group flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
  "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
  "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
  "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
);

/** Annex 01 §5 عمليات المخزون — receipt, add, issue, transfer, adjustment, count. */
export function OperationsCard({ warehouseId, disabled }: { warehouseId?: string; disabled?: boolean }) {
  const { locale } = useLocale();
  const ops: StockOpId[] = ["receiveGoods", "receive", "issue", "transfer", "adjust", "stocktaking"];
  return (
    <DashboardCard
      title={twx(locale, "whx.ops.title")}
      icon={<Zap className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-2 sm:gap-2.5">
        {ops.map((op) => {
          const Icon = STOCK_OP_ICONS[op];
          const content = (
            <>
              <Icon className="size-7 shrink-0 text-[var(--am-blue-700)] am-transition-transform group-hover:scale-[1.06] xl:size-8" aria-hidden />
              <span className="line-clamp-2 max-w-full px-0.5 text-[11px] font-bold leading-tight text-[var(--am-text-primary)] sm:text-[12px]">
                {twx(locale, `whx.ops.${op}` as WarehousesHubKey)}
              </span>
            </>
          );
          return disabled && op !== "stocktaking" ? (
            <span key={op} className={cn(OP_TILE, "pointer-events-none opacity-45")} aria-disabled>
              {content}
            </span>
          ) : (
            <Link key={op} href={stockOpHref(op, warehouseId)} className={OP_TILE}>
              {content}
            </Link>
          );
        })}
      </div>
      {disabled ? <p className="text-[11px] font-semibold text-[var(--am-danger-600)]">{twx(locale, "whx.ops.inactive")}</p> : null}
    </DashboardCard>
  );
}

/* ─────────────────────────── Warehouse register ─────────────────────────── */

type RegisterTab = "all" | "active" | "inactive" | "attention";

function needsAttention(r: WarehouseHubRow) {
  return r.health.low + r.health.out > 0;
}

function ShareBar({ share }: { share: number }) {
  const { locale } = useLocale();
  return (
    <span className="mt-1 flex items-center justify-end gap-1.5 text-[10.5px] font-semibold text-[var(--am-text-muted)]">
      <span className="h-1 w-10 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        <span className="block h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${Math.min(100, share * 100)}%` }} />
      </span>
      <span dir="ltr" className="tabular-nums">
        {numberFormat(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 0, numberingSystem: "latn" }).format(share * 100)}%
      </span>
    </span>
  );
}

function RegisterCard({
  hub,
  canSeeValue,
  handlers,
  getExportModel,
  onAdd,
  anchorRef,
}: {
  hub: WarehousesHubReport;
  canSeeValue: boolean;
  handlers: WarehouseRowHandlers;
  getExportModel: (rows: WarehouseHubRow[]) => DocumentExportModel | null;
  onAdd: () => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const router = useRouter();
  const [tab, setTab] = useState<RegisterTab>("all");
  const [query, setQuery] = useState("");
  const counts: Record<RegisterTab, number> = {
    all: hub.rows.length,
    active: hub.rows.filter((r) => r.warehouse.status === "active").length,
    inactive: hub.rows.filter((r) => r.warehouse.status !== "active").length,
    attention: hub.rows.filter(needsAttention).length,
  };
  const q = query.trim().toLowerCase();
  const visible = hub.rows
    .filter((r) =>
      tab === "all" ? true : tab === "active" ? r.warehouse.status === "active" : tab === "inactive" ? r.warehouse.status !== "active" : needsAttention(r),
    )
    .filter((r) => {
      if (!q) return true;
      const w = r.warehouse;
      return `${w.code} ${w.nameEn} ${w.nameAr} ${w.addressEn} ${w.addressAr}`.toLowerCase().includes(q);
    });

  const sum = visible.reduce(
    (acc, r) => {
      acc.items += r.distinctItems;
      acc.qty += r.totalQty;
      if (r.valueUsd != null) acc.value = (acc.value ?? 0) + r.valueUsd;
      acc.in += r.periodIn;
      acc.out += r.periodOut;
      return acc;
    },
    { items: 0, qty: 0, value: null as number | null, in: 0, out: 0 },
  );

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={twx(locale, "whx.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={<DocumentExportMenu getModel={() => getExportModel(visible)} disabled={visible.length === 0} compact align="end" />}
      >
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
          <div className="relative min-w-[12rem] flex-1 sm:max-w-[15rem]">
              <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={twx(locale, "whx.table.search")}
                aria-label={twx(locale, "whx.table.search")}
                className={cn(SEARCH_CLASS, "w-full")}
              />
            </div>
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            label={twx(locale, "whx.table.status")}
            options={(["all", "active", "inactive", "attention"] as const).map((t) => ({
              id: t,
              label: twx(locale, `whx.tab.${t}` as WarehousesHubKey),
              count: t === "all" ? undefined : counts[t],
            }))}
          />
        </div>
        {hub.rows.length === 0 ? (
          <EmptyState icon={Warehouse} label={twx(locale, "whx.table.empty")}>
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onAdd}>
              <Plus className="size-3.5" aria-hidden />
              {twx(locale, "whx.add")}
            </button>
          </EmptyState>
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{twx(locale, "whx.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[900px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{twx(locale, "whx.table.warehouse")}</th>
                    <th className={cn(TH, "text-end")}>{twx(locale, "whx.table.items")}</th>
                    <th className={cn(TH, "text-end")}>{twx(locale, "whx.table.qty")}</th>
                    {canSeeValue ? <th className={cn(TH, "text-end")}>{twx(locale, "whx.table.value")}</th> : null}
                    <th className={TH}>{twx(locale, "whx.table.health")}</th>
                    <th className={cn(TH, "text-end")}>{twx(locale, "whx.table.flow")}</th>
                    <th className={TH}>{twx(locale, "whx.table.last")}</th>
                    <th className={TH}>{twx(locale, "whx.table.status")}</th>
                    <th className={cn(TH, "w-12 text-center")}>
                      <span className="sr-only">{twx(locale, "whx.table.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => {
                    const w = r.warehouse;
                    const name = warehouseName(w, locale);
                    return (
                      <RecordTableRow key={w.id}>
                        <td className="px-3 py-2.5">
                          <StretchedRecordLink href={warehouseDetailsHref(w.id)} label={name}>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <KindChip kind={w.kind} icon={WAREHOUSE_KIND_ICON[w.kind] ?? Warehouse} />
                              <span className="min-w-0">
                                <span className="block truncate font-bold text-[var(--am-text-primary)]">{name}</span>
                                <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                                  <span dir="ltr" className="font-semibold">
                                    {w.code}
                                  </span>{" "}
                                  · {kindLabel(locale, w.kind)}
                                </span>
                              </span>
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)]">
                          {formatCount(r.distinctItems, locale)}
                        </td>
                        <td className="px-3 py-2.5 text-end">
                          <span className="block font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {formatCount(r.totalQty, locale)}
                          </span>
                          <ShareBar share={r.qtyShare} />
                        </td>
                        {canSeeValue ? (
                          <td className="whitespace-nowrap px-3 py-2.5 text-end">
                            <span className="block font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                              {usd(r.valueUsd, locale)}
                            </span>
                            <span className="block text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                              {egp(r.valueEgp, locale)}
                            </span>
                          </td>
                        ) : null}
                        <td className="px-3 py-2.5">
                          <HealthBar {...r.health} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end text-[12px] font-semibold tabular-nums" dir="ltr">
                          <span className="text-[var(--am-success-600)]">{signed(r.periodIn, locale)}</span>
                          <span className="mx-1 text-[var(--am-text-muted)]">/</span>
                          <span className="text-[var(--am-blue-700)]">{signed(-r.periodOut, locale)}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">
                          {r.lastMovementAt ? formatIsoDate(r.lastMovementAt.slice(0, 10), locale) : "—"}
                        </td>
                        <td className="px-3 py-2.5">
                          <WarehouseStatusBadge active={w.status === "active"} />
                        </td>
                        <td className="relative z-[2] px-1.5 py-2.5 text-center" data-row-ignore>
                          <WarehouseActionsMenu
                            locale={locale}
                            status={w.status}
                            onView={() => router.push(warehouseDetailsHref(w.id))}
                            onEdit={() => handlers.onEdit(w)}
                            onToggleStatus={() => handlers.onToggleStatus(w)}
                            onDelete={() => handlers.onDelete(w)}
                          />
                        </td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[12px] font-bold text-[var(--am-text-primary)]">
                    <td className="px-3 py-2.5">
                      {twx(locale, "whx.table.total")} · {formatCount(visible.length, locale)}
                    </td>
                    <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(sum.items, locale)}</td>
                    <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                      {formatCount(sum.qty, locale)}
                    </td>
                    {canSeeValue ? (
                      <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                        {usd(sum.value, locale)}
                      </td>
                    ) : null}
                    <td />
                    <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                      {signed(sum.in, locale)} / {signed(-sum.out, locale)}
                    </td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {visible.map((r) => {
                const w = r.warehouse;
                const name = warehouseName(w, locale);
                return (
                  <li key={w.id} className="relative">
                    <RecordCardLink href={warehouseDetailsHref(w.id)} label={name} className="px-3.5 py-3 pe-12">
                      <div className="flex items-start gap-2.5">
                        <KindChip kind={w.kind} icon={WAREHOUSE_KIND_ICON[w.kind] ?? Warehouse} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{name}</p>
                          <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                            <span dir="ltr">{w.code}</span> · {kindLabel(locale, w.kind)}
                          </p>
                        </div>
                        <WarehouseStatusBadge active={w.status === "active"} />
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{twx(locale, "whx.table.items")}</p>
                          <p className="font-semibold tabular-nums text-[var(--am-text-primary)]">{formatCount(r.distinctItems, locale)}</p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{twx(locale, "whx.table.qty")}</p>
                          <p className="font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {formatCount(r.totalQty, locale)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{twx(locale, canSeeValue ? "whx.table.value" : "whx.table.last")}</p>
                          <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {canSeeValue ? usd(r.valueUsd, locale) : r.lastMovementAt ? formatIsoDate(r.lastMovementAt.slice(0, 10), locale) : "—"}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2">
                        <HealthBar {...r.health} />
                      </div>
                    </RecordCardLink>
                    <div className="absolute end-2 top-2.5 z-[2]">
                      <WarehouseActionsMenu
                        locale={locale}
                        status={w.status}
                        onView={() => router.push(warehouseDetailsHref(w.id))}
                        onEdit={() => handlers.onEdit(w)}
                        onToggleStatus={() => handlers.onToggleStatus(w)}
                        onDelete={() => handlers.onDelete(w)}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </DashboardCard>
    </div>
  );
}

/* ─────────────────────────── Needs attention ─────────────────────────── */

function AttentionCard({ hub }: { hub: WarehousesHubReport }) {
  const { locale } = useLocale();
  const list = hub.attention.slice(0, 6);
  return (
    <DashboardCard
      title={twx(locale, "whx.attention.title")}
      icon={<TriangleAlert className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        hub.attention.length > 0 ? (
          <span className="rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-danger-600)]">
            {formatCount(hub.attention.length, locale)}
          </span>
        ) : null
      }
    >
      {list.length === 0 ? (
        <EmptyState icon={ShieldCheck} label={twx(locale, "whx.attention.empty")} />
      ) : (
        <>
          <ul className="divide-y divide-[var(--am-border-default)]">
            {list.map((r) => {
              const pct = r.minStock > 0 ? Math.max(0, Math.min(100, (r.qty / r.minStock) * 100)) : 0;
              return (
                <li key={r.key}>
                  <RecordCardLink href={itemDetailsHref(r.itemCode)} label={itemName(r, locale)} className="flex items-center gap-2.5 px-3.5 py-2.5">
                    <span
                      className={cn(
                        "inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]",
                        r.status === "out"
                          ? "bg-[color-mix(in_srgb,var(--am-navy-800)_14%,var(--am-surface-raised))] text-[var(--am-navy-800)]"
                          : "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
                      )}
                      aria-hidden
                    >
                      <TriangleAlert className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{itemName(r, locale)}</span>
                        <span className="shrink-0 text-[12px] font-bold tabular-nums text-[var(--am-danger-600)]" dir="ltr">
                          {formatCount(r.qty, locale)} / {formatCount(r.minStock, locale)}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--am-text-muted)]">
                        <span className="truncate">
                          <span dir="ltr">{r.itemCode}</span> · {locale === "ar" ? r.warehouseNameAr || r.warehouseNameEn : r.warehouseNameEn}
                        </span>
                        <span className="shrink-0 font-semibold">
                          {twx(locale, "whx.attention.short")} <span dir="ltr">{formatCount(Math.max(0, r.minStock - r.qty), locale)}</span>
                        </span>
                      </span>
                      <span className="mt-1 block h-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                        <span className="block h-full rounded-full bg-[var(--am-danger-600)]" style={{ width: `${pct}%` }} />
                      </span>
                    </span>
                  </RecordCardLink>
                </li>
              );
            })}
          </ul>
          <Link
            href="/low-stock"
            className="am-focus-ring mt-auto flex items-center justify-center gap-1 border-t border-[var(--am-border-default)] px-3 py-2.5 text-[12px] font-bold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
          >
            {twx(locale, "whx.attention.all")}
            <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
          </Link>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Recent movements / transfers ─────────────────────────── */

function RecentMovementsCard({ hub, whById, itemsById }: { hub: WarehousesHubReport; whById: WhMap; itemsById: Map<string, CatalogItem> }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={twx(locale, "whx.recent.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <Link href="/stock-movements" className="am-focus-ring rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
          {twx(locale, "whx.recent.all")}
        </Link>
      }
    >
      {hub.recentMovements.length === 0 ? (
        <EmptyState icon={History} label={twx(locale, "whx.recent.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.recentMovements.map((m) => {
            const item = itemsById.get(m.itemId);
            const qty = signedQtyFromMovement(m);
            return (
              <li key={m.id}>
                <RecordCardLink
                  href={stockMovementDetailsHref(m.id)}
                  label={item ? itemName(item, locale) : m.itemId}
                  className="flex items-center gap-3 px-3.5 py-2.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{item ? itemName(item, locale) : m.itemId}</span>
                      <span
                        className={cn("shrink-0 text-[12.5px] font-extrabold tabular-nums", qty < 0 ? "text-[var(--am-blue-700)]" : "text-[var(--am-success-600)]")}
                        dir="ltr"
                      >
                        {signed(qty, locale)}
                      </span>
                    </span>
                    <span className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[var(--am-text-muted)]">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <MovementBadge type={m.type} />
                        <span className="truncate">{warehouseName(whById.get(m.warehouseId), locale)}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">{formatDateTime(m.createdAt, locale)}</span>
                    </span>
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

function TransfersCard({ hub, whById, itemsById }: { hub: WarehousesHubReport; whById: WhMap; itemsById: Map<string, CatalogItem> }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={twx(locale, "whx.transfers.title")}
      icon={<ArrowLeftRight className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <Link href="/stock-transfers" className="am-focus-ring rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
          {twx(locale, "whx.transfers.all")}
        </Link>
      }
    >
      {hub.transfers.length === 0 ? (
        <EmptyState icon={ArrowLeftRight} label={twx(locale, "whx.transfers.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.transfers.map((t) => {
            const item = itemsById.get(t.itemId);
            return (
              <li key={t.id}>
                <RecordCardLink href={stockTransferDetailsHref(t.documentId)} label={item ? itemName(item, locale) : t.itemId} className="px-3.5 py-2.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{item ? itemName(item, locale) : t.itemId}</span>
                    <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums text-[var(--am-purple-600)]" dir="ltr">
                      {formatCount(t.qty, locale)}
                    </span>
                  </span>
                  <span className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[var(--am-text-muted)]">
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[var(--am-text-secondary)]">
                      <span className="truncate">{warehouseName(whById.get(t.fromWarehouseId), locale)}</span>
                      <ArrowRight className="size-3 shrink-0 rtl:rotate-180" aria-hidden />
                      <span className="truncate">{warehouseName(whById.get(t.toWarehouseId), locale)}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{formatDateTime(t.at, locale)}</span>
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

/* ─────────────────────────── Balances by warehouse ─────────────────────────── */

const PAGE_SIZE = 10;

function BalancesCard({
  warehouses,
  balances,
  items,
  canSeeValue,
  onExport,
}: {
  warehouses: readonly WarehouseRecord[];
  balances: readonly WarehouseStockBalance[];
  items: readonly CatalogItem[];
  canSeeValue: boolean;
  onExport: (csv: string) => void;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [status, setStatus] = useState<"" | StockBalanceStatus>("");
  const [page, setPage] = useState(1);
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i] as const)), [items]);

  const allRows = useMemo(() => buildInventoryBalanceRows(balances, warehouses, items), [balances, warehouses, items]);
  const scoped = filterBalanceRows(allRows, { query, warehouseId, status: "", locale });
  const counts = {
    available: scoped.filter((r) => r.status === "available").length,
    low: scoped.filter((r) => r.status === "low").length,
    out: scoped.filter((r) => r.status === "out").length,
  };
  const filtered = sortBalanceRows(
    status ? scoped.filter((r) => r.status === status) : scoped,
    "itemCode",
    locale,
    "asc",
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <DashboardCard
      title={twx(locale, "whx.balances.title")}
      icon={<ClipboardList className="size-[18px]" aria-hidden />}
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
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={twx(locale, "whx.balances.search")}
              aria-label={twx(locale, "whx.balances.search")}
              className={cn(SEARCH_CLASS, "sm:w-[17rem]")}
            />
          </div>
          <select
            className={cn(SELECT_CLASS, "min-w-0 flex-1 sm:flex-none")}
            value={warehouseId}
            aria-label={twx(locale, "whx.col.warehouse")}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{twx(locale, "whx.balances.allWarehouses")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {warehouseName(w, locale)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
            disabled={filtered.length === 0}
            onClick={() => onExport(exportInventoryBalancesCsv(filtered, locale))}
          >
            <Download className="size-3.5" aria-hidden />
            {twx(locale, "whx.export")}
          </button>
        </div>
      }
    >
      <div className="border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedTabs
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          label={twx(locale, "whx.col.status")}
          options={[
            { id: "" as const, label: twx(locale, "whx.tab.all") },
            { id: "available" as const, label: twx(locale, "whx.status.available"), count: counts.available },
            { id: "low" as const, label: twx(locale, "whx.status.low"), count: counts.low },
            { id: "out" as const, label: twx(locale, "whx.status.out"), count: counts.out },
          ]}
        />
      </div>
      {allRows.length === 0 ? (
        <EmptyState icon={Boxes} label={twx(locale, "whx.balances.empty")}>
          <div className="flex flex-wrap justify-center gap-2">
            <Link href={stockOpHref("receiveGoods")} className="am-btn am-btn--primary am-btn--sm am-focus-ring">
              {twx(locale, "whx.ops.receiveGoods")}
            </Link>
            <Link href={stockOpHref("opening")} className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
              {twx(locale, "whx.ops.opening")}
            </Link>
          </div>
        </EmptyState>
      ) : filtered.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{twx(locale, "whx.balances.noMatch")}</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="am-table w-full min-w-[860px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{twx(locale, "whx.col.item")}</th>
                  <th className={TH}>{twx(locale, "whx.col.part")}</th>
                  <th className={TH}>{twx(locale, "whx.col.warehouse")}</th>
                  <th className={cn(TH, "text-end")}>{twx(locale, "whx.col.qty")}</th>
                  <th className={cn(TH, "text-end")}>{twx(locale, "whx.col.min")}</th>
                  {canSeeValue ? <th className={cn(TH, "text-end")}>{twx(locale, "whx.col.value")}</th> : null}
                  <th className={TH}>{twx(locale, "whx.col.status")}</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => {
                  const item = itemsById.get(r.itemId);
                  const cost = item && Number.isFinite(item.costUsd) && item.costUsd > 0 ? item.costUsd : null;
                  return (
                    <RecordTableRow key={r.key}>
                      <td className="px-3 py-2">
                        <StretchedRecordLink href={itemDetailsHref(r.itemCode)} label={itemName(r, locale)}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <ItemThumb src={r.imageSrc} code={r.itemCode} />
                            <span className="min-w-0">
                              <span className="block max-w-[260px] truncate font-bold text-[var(--am-text-primary)]">{itemName(r, locale)}</span>
                              <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                {r.itemCode}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2 text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                        <span className="block font-semibold text-[var(--am-text-primary)]">{r.partNumber || "—"}</span>
                        <span className="block">{r.oemNumber || "—"}</span>
                      </td>
                      <td className="px-3 py-2 text-[12px] font-semibold text-[var(--am-text-primary)]">
                        <span className="block truncate">{locale === "ar" ? r.warehouseNameAr || r.warehouseNameEn : r.warehouseNameEn}</span>
                        <span className="block text-[11px] font-normal text-[var(--am-text-muted)]" dir="ltr">
                          {r.warehouseCode}
                        </span>
                      </td>
                      <td
                        className={cn(
                          "px-3 py-2 text-end font-extrabold tabular-nums",
                          r.status === "out" ? "text-[var(--am-danger-600)]" : r.status === "low" ? "text-[var(--am-warning-600)]" : "text-[var(--am-text-primary)]",
                        )}
                        dir="ltr"
                      >
                        {formatCount(r.qty, locale)}
                      </td>
                      <td className="px-3 py-2 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        {r.minStock > 0 ? formatCount(r.minStock, locale) : "—"}
                      </td>
                      {canSeeValue ? (
                        <td className="whitespace-nowrap px-3 py-2 text-end font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {cost != null ? usd(r.qty * cost, locale) : "—"}
                        </td>
                      ) : null}
                      <td className="px-3 py-2">
                        <StockStatusBadge status={r.status} />
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[11.5px] text-[var(--am-text-secondary)]">
            <span className="tabular-nums">
              {twx(locale, "whx.balances.showing")} {formatCount((safePage - 1) * PAGE_SIZE + 1, locale)}–
              {formatCount(Math.min(safePage * PAGE_SIZE, filtered.length), locale)} {twx(locale, "whx.balances.of")}{" "}
              {formatCount(filtered.length, locale)}
            </span>
            <span className="flex items-center gap-1.5">
              <button
                type="button"
                className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}
              >
                {twx(locale, "whx.balances.prev")}
              </button>
              <span className="tabular-nums font-bold text-[var(--am-text-primary)]" dir="ltr">
                {safePage} / {pageCount}
              </span>
              <button
                type="button"
                className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                disabled={safePage >= pageCount}
                onClick={() => setPage(safePage + 1)}
              >
                {twx(locale, "whx.balances.next")}
              </button>
            </span>
          </div>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function WarehousesOverview({ handlers, onAdd }: { handlers: WarehouseRowHandlers; onAdd: () => void }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const whHydrated = useWarehousesHydrated();
  const itemsHydrated = useItemsHydrated();
  const persona = useDemoPersona();
  const allWarehouses = useWarehouses();
  const allBalances = useWarehouseStock();
  const allMovements = useStockMovements();
  const allItems = useItems();
  const ready = mounted && whHydrated && itemsHydrated;
  const warehouses = ready ? allWarehouses : NO_WAREHOUSES;
  const balances = ready ? allBalances : NO_BALANCES;
  const movements = ready ? allMovements : NO_MOVEMENTS;
  const items = ready ? allItems : NO_ITEMS;
  const canSeeValue = mounted ? canViewCostClass("item_cost", persona) : false;

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [importOpen, setImportOpen] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  const hub = useMemo(
    () => buildWarehousesHub({ warehouses, balances, movements, items, period: { from, to } }),
    [warehouses, balances, movements, items, from, to],
  );
  const whById = useMemo(() => new Map(warehouses.map((w) => [w.id, w] as const)), [warehouses]);
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i] as const)), [items]);

  function exportRow(r: WarehouseHubRow) {
    return {
      code: r.warehouse.code,
      name: warehouseName(r.warehouse, locale),
      kind: kindLabel(locale, r.warehouse.kind),
      status: twx(locale, r.warehouse.status === "active" ? "whx.status.active" : "whx.status.inactive"),
      items: String(r.distinctItems),
      qty: String(r.totalQty),
      valueUsd: canSeeValue && r.valueUsd != null ? r.valueUsd.toFixed(2) : "",
      low: String(r.health.low),
      out: String(r.health.out),
      in: String(r.periodIn),
      outQty: String(r.periodOut),
      last: r.lastMovementAt ? formatDateTime(r.lastMovementAt, locale) : "",
    };
  }

  const columns = [
    { key: "code", label: twx(locale, "whx.d.profile.code") },
    { key: "name", label: twx(locale, "whx.table.warehouse") },
    { key: "kind", label: twx(locale, "whx.table.kind") },
    { key: "status", label: twx(locale, "whx.table.status") },
    { key: "items", label: twx(locale, "whx.table.items") },
    { key: "qty", label: twx(locale, "whx.table.qty") },
    ...(canSeeValue ? [{ key: "valueUsd", label: `${twx(locale, "whx.table.value")} (USD)` }] : []),
    { key: "low", label: twx(locale, "whx.health.low") },
    { key: "out", label: twx(locale, "whx.health.out") },
    { key: "in", label: twx(locale, "whx.flow.in") },
    { key: "outQty", label: twx(locale, "whx.flow.out") },
    { key: "last", label: twx(locale, "whx.table.last") },
  ] as { key: keyof ReturnType<typeof exportRow>; label: string }[];

  function getExportModel(rows: WarehouseHubRow[]): DocumentExportModel | null {
    return {
      documentId: `WAREHOUSES-${to}`,
      title: twx(locale, "whx.table.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: twx(locale, "whx.title"),
      locale,
      meta: [
        { label: twx(locale, "whx.kpi.warehouses"), value: formatCount(hub.totals.warehouses, locale) },
        { label: twx(locale, "whx.kpi.qty"), value: formatCount(hub.totals.totalQty, locale) },
        ...(canSeeValue ? [{ label: twx(locale, "whx.kpi.value"), value: usd(hub.totals.valueUsd, locale) }] : []),
        { label: twx(locale, "whx.kpi.low"), value: formatCount(hub.totals.low, locale) },
      ],
      columns: columns.map((c) => ({ key: c.key, label: c.label })),
      rows: rows.map((r) => ({ cells: exportRow(r) })),
      notes: twx(locale, "whx.honesty"),
      fileStem: `warehouses-${to}`,
    };
  }

  function exportCsv() {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [columns.map((c) => cell(c.label)).join(",")];
    for (const r of hub.rows) {
      const row = exportRow(r);
      lines.push(columns.map((c) => cell(row[c.key])).join(","));
    }
    downloadCsvFile(`﻿${lines.join("\n")}`, `azzam-marine-warehouses-${todayIsoDate()}.csv`);
    toast.push(twx(locale, "whx.toast.exported"));
  }

  function exportBalances(csv: string) {
    downloadCsvFile(csv, `azzam-marine-stock-balances-${todayIsoDate()}.csv`);
    toast.push(twx(locale, "whx.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={twx(locale, "whx.title")}
          subtitle={twx(locale, "whx.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Warehouse className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={twx(locale, "whx.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{twx(locale, "whx.import")}</span>
              </button>
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={exportCsv}
                disabled={hub.rows.length === 0} title={(hub.rows.length === 0) ? nothingToExportTitle(locale) : undefined}
                aria-label={twx(locale, "whx.export")}
              >
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{twx(locale, "whx.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={onAdd}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{twx(locale, "whx.add")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow hub={hub} canSeeValue={canSeeValue} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <StockShareCard hub={hub} canSeeValue={canSeeValue} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <FlowCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <OperationsCard />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <RegisterCard hub={hub} canSeeValue={canSeeValue} handlers={handlers} getExportModel={getExportModel} onAdd={onAdd} anchorRef={tableRef} />
        </div>
        <div className="min-h-0 min-w-0">
          <AttentionCard hub={hub} />
        </div>
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <RecentMovementsCard hub={hub} whById={whById} itemsById={itemsById} />
        </div>
        <div className="min-h-0 min-w-0">
          <TransfersCard hub={hub} whById={whById} itemsById={itemsById} />
        </div>
      </div>

      <div className="relative z-[1]">
        <BalancesCard warehouses={warehouses} balances={balances} items={items} canSeeValue={canSeeValue} onExport={exportBalances} />
      </div>

      <HonestyNote className="relative z-[1]" />

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={twx(locale, "whx.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {twx(locale, "whx.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {twx(locale, "whx.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}

