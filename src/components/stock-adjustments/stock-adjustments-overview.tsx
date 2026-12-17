"use client";

"use no memo";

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
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Download,
  ListChecks,
  PieChart as PieIcon,
  Plus,
  Scale,
  Search,
  SlidersHorizontal,
  Table2,
  TrendingUp,
  Upload,
  Warehouse,
  type LucideIcon,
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
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  RecordCardLink,
  RecordTableRow,
  StretchedRecordLink,
} from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import {
  bucketLabel,
  EmptyState,
  ItemThumb,
  SEARCH_CLASS,
  SegmentedTabs,
  SELECT_CLASS,
  STOCK_OP_ICONS,
  TH,
  THEAD,
  TOOLTIP_STYLE,
  warehouseName,
} from "@/components/warehouses/warehouses-shared";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import {
  tsax,
  type StockAdjustmentsHubKey,
} from "@/i18n/stock-adjustments-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import {
  isoDateString,
  resolveDatePreset,
  type DateRangeValue,
} from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  ADJUST_REASONS,
  ADJUSTMENT_ROW_MODES,
  balanceAfterByMovement,
  buildAdjustmentsHub,
  displayReason,
  enrichAdjustmentRows,
  isAdjustmentsHubMovement,
  type AdjustmentHubRow,
  type AdjustmentRowMode,
  type AdjustmentsHubReport,
  type AdjustReasonId,
  type StockOpMode,
} from "@/lib/inventory/stock-adjustments-hub";
import {
  buildAdjustmentReport,
  exportAdjustmentReportCsv,
} from "@/lib/inventory-operations";
import {
  useStockMovements,
  useWarehouseStock,
  type StockMovement,
} from "@/lib/inventory-stock-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import {
  stockMovementDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import type { WarehouseRecord } from "@/types/warehouse";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const NO_WAREHOUSES: readonly WarehouseRecord[] = [];
const NO_MOVEMENTS: readonly StockMovement[] = [];
const NO_ITEMS: readonly CatalogItem[] = [];
const PAGE_SIZE = 15;

const TREND_COLORS = {
  increase: AM_CHART_PALETTE.positive,
  decrease: AM_CHART_PALETTE.negative,
  net: AM_CHART_PALETTE.primary,
} as const;

export const MODE_COLORS: Record<AdjustmentRowMode, string> = {
  receive: AM_CHART_PALETTE.positive,
  issue: AM_CHART_PALETTE.primary,
  adjust: AM_CHART_PALETTE.warning,
  opening: "var(--am-purple-600)",
  count: "var(--am-navy-800)",
};

const MODE_ICONS: Record<AdjustmentRowMode, LucideIcon> = {
  receive: STOCK_OP_ICONS.receive,
  issue: STOCK_OP_ICONS.issue,
  adjust: STOCK_OP_ICONS.adjust,
  opening: STOCK_OP_ICONS.opening,
  count: ClipboardCheck,
};

function modeLabel(locale: Locale, mode: AdjustmentRowMode): string {
  return tsax(locale, `sax.mode.${mode}` as StockAdjustmentsHubKey);
}

function reasonLabel(locale: Locale, id: AdjustReasonId): string {
  if (id === "count") return tsax(locale, "sax.reason.count");
  const r = ADJUST_REASONS.find((x) => x.id === id);
  return r ? (locale === "ar" ? r.ar : r.en) : id;
}

/** Keep "+12" / "−3" intact inside RTL text (LRI … PDI isolate). */
function ltr(text: string): string {
  return `\u2066${text}\u2069`;
}

function signedQty(qty: number, locale: Locale): string {
  if (qty === 0) return formatCount(0, locale);
  return `${qty > 0 ? "+" : "−"}${formatCount(Math.abs(qty), locale)}`;
}

export function ModeBadge({ mode }: { mode: AdjustmentRowMode }) {
  const { locale } = useLocale();
  const Icon = MODE_ICONS[mode];
  const color = MODE_COLORS[mode];
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold"
      style={{
        color,
        background: `color-mix(in srgb, ${color} 12%, var(--am-surface-raised))`,
      }}
    >
      <Icon className="size-3" aria-hidden />
      {modeLabel(locale, mode)}
    </span>
  );
}

/* ─────────────────────────── KPIs ─────────────────────────── */

function KpiRow({ hub }: { hub: AdjustmentsHubReport }) {
  const { locale } = useLocale();
  const t = hub.totals;
  const tiles = [
    {
      id: "ops",
      icon: Activity,
      tone: "blue" as const,
      label: tsax(locale, "sax.kpi.ops"),
      value: formatCount(t.operations, locale),
      footer: tsax(locale, "sax.kpi.opsFoot"),
    },
    {
      id: "up",
      icon: ArrowUpRight,
      tone: "green" as const,
      label: tsax(locale, "sax.kpi.up"),
      value: ltr(signedQty(t.increaseQty, locale)),
      footer: `${formatCount(t.increaseCount, locale)} ${tsax(locale, "sax.kpi.lines")}`,
    },
    {
      id: "down",
      icon: ArrowDownRight,
      tone: t.decreaseQty > 0 ? ("red" as const) : ("green" as const),
      label: tsax(locale, "sax.kpi.down"),
      value: ltr(signedQty(-t.decreaseQty, locale)),
      footer: `${formatCount(t.decreaseCount, locale)} ${tsax(locale, "sax.kpi.lines")}`,
    },
    {
      id: "net",
      icon: Scale,
      tone: "orange" as const,
      label: tsax(locale, "sax.kpi.net"),
      value: ltr(signedQty(t.net, locale)),
      footer: tsax(locale, "sax.kpi.netFoot"),
    },
    {
      id: "opening",
      icon: STOCK_OP_ICONS.opening,
      tone: "purple" as const,
      label: tsax(locale, "sax.kpi.opening"),
      value: formatCount(t.openings, locale),
      footer: tsax(locale, "sax.kpi.openingFoot"),
    },
    {
      id: "items",
      icon: Boxes,
      tone: "purple" as const,
      label: tsax(locale, "sax.kpi.items"),
      value: formatCount(t.itemsAffected, locale),
      footer: `${tsax(locale, "sax.kpi.itemsFoot")}: ${formatCount(t.warehousesAffected, locale)}`,
    },
  ];
  return (
    <div
      className="am-kpi-grid"
      data-count="6"
      data-compact="true"
      role="list"
      aria-label="KPIs"
    >
      {tiles.map(({ id, ...tile }) => (
        <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
          <KpiTile
            {...tile}
            valueTone={tile.tone === "purple" ? "neutral" : tile.tone}
          />
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────── Trend ─────────────────────────── */

function TrendCard({ hub }: { hub: AdjustmentsHubReport }) {
  const { locale } = useLocale();
  const names: Record<string, string> = {
    increase: tsax(locale, "sax.trend.up"),
    decrease: tsax(locale, "sax.trend.down"),
    net: tsax(locale, "sax.trend.net"),
  };
  const data = hub.trend.map((p) => ({
    ...p,
    label: bucketLabel(p.key, hub.trendBucket, locale),
  }));
  const empty = data.every((p) => p.increase + p.decrease === 0);
  return (
    <DashboardCard
      title={tsax(locale, "sax.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        <ul className="hidden items-center gap-3 xl:flex">
          {(["increase", "decrease", "net"] as const).map((k) => (
            <li
              key={k}
              className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]"
            >
              <span
                className="size-2 rounded-full"
                style={{ background: TREND_COLORS[k] }}
                aria-hidden
              />
              {names[k]}
            </li>
          ))}
        </ul>
      }
    >
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div
            className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30"
            aria-hidden
          >
            {[30, 52, 40, 66, 48, 74].map((h, i) => (
              <span
                key={i}
                className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]"
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">
            {tsax(locale, "sax.trend.empty")}
          </p>
        </div>
      ) : (
        <ChartFrame
          useTokenHeight={false}
          className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0"
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                stroke={AM_CHART_PALETTE.grid}
                strokeDasharray="3 3"
                vertical={false}
              />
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
                tickFormatter={(v: number) =>
                  Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                }
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name) => [
                  formatCount(Number(value), locale),
                  names[String(name)] ?? String(name),
                ]}
              />
              <Bar
                dataKey="increase"
                fill={TREND_COLORS.increase}
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
              />
              <Bar
                dataKey="decrease"
                fill={TREND_COLORS.decrease}
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
              />
              <Line
                type="monotone"
                dataKey="net"
                stroke={TREND_COLORS.net}
                strokeWidth={2.25}
                dot={{
                  r: 2.5,
                  strokeWidth: 2,
                  stroke: "var(--am-surface-raised)",
                  fill: TREND_COLORS.net,
                }}
                activeDot={{ r: 4.5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Mix by mode ─────────────────────────── */

function MixCard({ hub }: { hub: AdjustmentsHubReport }) {
  const { locale } = useLocale();
  const slices = ADJUSTMENT_ROW_MODES.map((m) => ({
    id: m,
    name: modeLabel(locale, m),
    value: hub.byMode[m].count,
    color: MODE_COLORS[m],
  })).filter((s) => s.value > 0);
  return (
    <DashboardCard
      title={tsax(locale, "sax.mix.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <svg
            viewBox="0 0 128 128"
            className="size-[104px] -rotate-90"
            aria-hidden
          >
            <circle
              cx="64"
              cy="64"
              r="42"
              fill="none"
              stroke="color-mix(in srgb, var(--am-blue-700) 14%, var(--am-surface-page))"
              strokeWidth="14"
            />
          </svg>
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">
            {tsax(locale, "sax.mix.empty")}
          </p>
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
                {formatCount(s.value, locale)}
              </span>
            ),
          }))}
          centerPrimary={formatCount(hub.totals.operations, locale)}
          centerSecondary={tsax(locale, "sax.mix.center")}
          tooltipFormatter={(v) => formatCount(v, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Reasons ─────────────────────────── */

function ReasonsCard({ hub }: { hub: AdjustmentsHubReport }) {
  const { locale } = useLocale();
  const max = Math.max(1, ...hub.byReason.map((r) => r.qty));
  return (
    <DashboardCard
      title={tsax(locale, "sax.reason.title")}
      icon={<ListChecks className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      {hub.byReason.length === 0 ? (
        <EmptyState
          icon={SlidersHorizontal}
          label={tsax(locale, "sax.reason.empty")}
        />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
          {hub.byReason.map((r) => (
            <li key={r.id} className="min-w-0">
              <div className="flex items-baseline justify-between gap-2 text-[12px]">
                <span className="truncate font-semibold text-[var(--am-text-primary)]">
                  {reasonLabel(locale, r.id)}
                </span>
                <span
                  className="shrink-0 tabular-nums text-[var(--am-text-secondary)]"
                  dir="ltr"
                >
                  <span className="font-bold text-[var(--am-text-primary)]">
                    {formatCount(r.qty, locale)}
                  </span>
                  <span className="text-[11px]">
                    {" "}
                    · {formatCount(r.count, locale)}{" "}
                    {tsax(locale, "sax.reason.lines")}
                  </span>
                </span>
              </div>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                <span
                  className="block h-full rounded-full"
                  style={{
                    width: `${Math.max(4, (r.qty / max) * 100)}%`,
                    background:
                      r.id === "count" ? MODE_COLORS.count : MODE_COLORS.adjust,
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── By warehouse ─────────────────────────── */

function WarehousesCard({
  hub,
  whById,
}: {
  hub: AdjustmentsHubReport;
  whById: Map<string, WarehouseRecord>;
}) {
  const { locale } = useLocale();
  const max = Math.max(
    1,
    ...hub.byWarehouse.map((w) => w.increase + w.decrease),
  );
  return (
    <DashboardCard
      title={tsax(locale, "sax.wh.title")}
      icon={<Warehouse className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.byWarehouse.length === 0 ? (
        <EmptyState icon={Warehouse} label={tsax(locale, "sax.wh.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.byWarehouse.map((w) => {
            const rec = whById.get(w.warehouseId);
            const name = rec ? warehouseName(rec, locale) : w.warehouseId;
            const total = w.increase + w.decrease;
            return (
              <li key={w.warehouseId} className="relative">
                <RecordCardLink
                  href={warehouseDetailsHref(w.warehouseId)}
                  label={name}
                  className="block px-3.5 py-2.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                        {name}
                      </span>
                      <span className="block text-[11px] text-[var(--am-text-muted)]">
                        <span dir="ltr">{rec?.code}</span> ·{" "}
                        {formatCount(w.count, locale)}{" "}
                        {tsax(locale, "sax.wh.ops")}
                      </span>
                    </span>
                    <span
                      className="shrink-0 text-[11.5px] font-bold tabular-nums"
                      dir="ltr"
                    >
                      <span className="text-[var(--am-success-600)]">
                        {signedQty(w.increase, locale)}
                      </span>
                      <span className="mx-1 text-[var(--am-text-muted)]">
                        /
                      </span>
                      <span className="text-[var(--am-danger-600)]">
                        {signedQty(-w.decrease, locale)}
                      </span>
                    </span>
                  </div>
                  <span
                    className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]"
                    style={{ width: `${Math.max(6, (total / max) * 100)}%` }}
                  >
                    <span
                      style={{
                        flexGrow: w.increase,
                        background: TREND_COLORS.increase,
                      }}
                    />
                    <span
                      style={{
                        flexGrow: w.decrease,
                        background: TREND_COLORS.decrease,
                      }}
                    />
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

/* ─────────────────────────── Register ─────────────────────────── */

export interface RegisterFilters {
  query: string;
  mode: "all" | AdjustmentRowMode;
  warehouseId: string;
}

function RegisterCard({
  hub,
  visible,
  filters,
  onFilters,
  warehouses,
  itemsById,
  whById,
  onNew,
}: {
  hub: AdjustmentsHubReport;
  visible: AdjustmentHubRow[];
  filters: RegisterFilters;
  onFilters: (f: RegisterFilters) => void;
  warehouses: readonly WarehouseRecord[];
  itemsById: Map<string, CatalogItem>;
  whById: Map<string, WarehouseRecord>;
  onNew: () => void;
}) {
  const { locale } = useLocale();
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const slice = visible.slice(
    current * PAGE_SIZE,
    current * PAGE_SIZE + PAGE_SIZE,
  );
  const set = (patch: Partial<RegisterFilters>) => {
    setPage(0);
    onFilters({ ...filters, ...patch });
  };

  const counts = Object.fromEntries(
    ADJUSTMENT_ROW_MODES.map((m) => [m, hub.byMode[m].count]),
  ) as Record<AdjustmentRowMode, number>;

  return (
    <DashboardCard
      title={tsax(locale, "sax.table.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
        <div className="min-w-0 max-w-full">
          <SegmentedTabs
            value={filters.mode}
            onChange={(mode) => set({ mode })}
            label={tsax(locale, "sax.table.type")}
            options={[
              { id: "all" as const, label: tsax(locale, "sax.table.all") },
              ...ADJUSTMENT_ROW_MODES.map((m) => ({
                id: m,
                label: modeLabel(locale, m),
                count: counts[m],
              })),
            ]}
          />
        </div>
        <div className="ms-auto flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:w-auto">
          <div className="relative min-w-0 basis-full sm:basis-auto">
            <Search
              className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
              aria-hidden
            />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => set({ query: e.target.value })}
              placeholder={tsax(locale, "sax.table.search")}
              aria-label={tsax(locale, "sax.table.search")}
              className={cn(SEARCH_CLASS, "sm:w-[15rem]")}
            />
          </div>
          <select
            value={filters.warehouseId}
            onChange={(e) => set({ warehouseId: e.target.value })}
            aria-label={tsax(locale, "sax.table.warehouse")}
            className={cn(
              SELECT_CLASS,
              "min-w-0 flex-1 sm:w-[11rem] sm:flex-none",
            )}
          >
            <option value="">{tsax(locale, "sax.table.allWarehouses")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {warehouseName(w, locale)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {hub.rows.length === 0 ? (
        <EmptyState
          icon={SlidersHorizontal}
          label={tsax(locale, "sax.table.empty")}
        >
          <button
            type="button"
            className="am-btn am-btn--primary am-btn--sm am-focus-ring"
            onClick={onNew}
          >
            <Plus className="size-3.5" aria-hidden />
            {tsax(locale, "sax.newOp")}
          </button>
        </EmptyState>
      ) : visible.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">
          {tsax(locale, "sax.table.noMatch")}
        </p>
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[880px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tsax(locale, "sax.table.item")}</th>
                  <th className={TH}>{tsax(locale, "sax.table.type")}</th>
                  <th className={TH}>{tsax(locale, "sax.table.warehouse")}</th>
                  <th className={cn(TH, "text-end")}>
                    {tsax(locale, "sax.table.qty")}
                  </th>
                  <th className={cn(TH, "text-end")}>
                    {tsax(locale, "sax.table.after")}
                  </th>
                  <th className={TH}>{tsax(locale, "sax.table.reason")}</th>
                  <th className={TH}>{tsax(locale, "sax.table.date")}</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((r) => {
                  const item = itemsById.get(r.itemId);
                  const name = locale === "ar" ? r.nameAr : r.nameEn;
                  const wh = whById.get(r.warehouseId);
                  const reason = displayReason(r.reason);
                  return (
                    <RecordTableRow key={r.key}>
                      <td className="px-3 py-2.5">
                        <StretchedRecordLink
                          href={stockMovementDetailsHref(r.movementId)}
                          label={`${tsax(locale, "sax.table.open")} — ${name}`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <ItemThumb
                              src={item?.imageSrc ?? null}
                              code={r.itemCode}
                            />
                            <span className="min-w-0">
                              <span className="block max-w-[16rem] truncate font-bold text-[var(--am-text-primary)]">
                                {name}
                              </span>
                              <span
                                className="block font-mono text-[11px] text-[var(--am-text-muted)]"
                                dir="ltr"
                              >
                                {r.itemCode}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2.5">
                        <ModeBadge mode={r.mode} />
                      </td>
                      <td className="px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">
                        <span className="block max-w-[11rem] truncate font-semibold text-[var(--am-text-primary)]">
                          {wh
                            ? warehouseName(wh, locale)
                            : locale === "ar"
                              ? r.warehouseNameAr
                              : r.warehouseNameEn}
                        </span>
                        <span className="block text-[11px]" dir="ltr">
                          {r.warehouseCode}
                        </span>
                      </td>
                      <td
                        className={cn(
                          "whitespace-nowrap px-3 py-2.5 text-end font-extrabold tabular-nums",
                          r.signedQty > 0
                            ? "text-[var(--am-success-600)]"
                            : "text-[var(--am-danger-600)]",
                        )}
                        dir="ltr"
                      >
                        {signedQty(r.signedQty, locale)}
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)]"
                        dir="ltr"
                      >
                        {r.balanceAfter != null
                          ? formatCount(r.balanceAfter, locale)
                          : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">
                        <span
                          className="block max-w-[14rem] truncate"
                          title={reason}
                        >
                          {r.mode === "adjust" || r.mode === "count"
                            ? reasonLabel(locale, r.reasonId)
                            : reason || "—"}
                        </span>
                        {r.referenceId && r.mode !== "opening" ? (
                          <span
                            className="block max-w-[14rem] truncate font-mono text-[11px] text-[var(--am-text-muted)]"
                            dir="ltr"
                          >
                            {r.referenceId}
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">
                        {formatDateTime(r.createdAt, locale)}
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {slice.map((r) => {
              const item = itemsById.get(r.itemId);
              const name = locale === "ar" ? r.nameAr : r.nameEn;
              const wh = whById.get(r.warehouseId);
              return (
                <li key={r.key} className="relative">
                  <RecordCardLink
                    href={stockMovementDetailsHref(r.movementId)}
                    label={name}
                    className="block px-3.5 py-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <ItemThumb
                        src={item?.imageSrc ?? null}
                        code={r.itemCode}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]">
                          {name}
                        </p>
                        <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                          <span dir="ltr" className="font-mono">
                            {r.itemCode}
                          </span>{" "}
                          · {wh ? warehouseName(wh, locale) : r.warehouseCode}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 text-[14px] font-extrabold tabular-nums",
                          r.signedQty > 0
                            ? "text-[var(--am-success-600)]"
                            : "text-[var(--am-danger-600)]",
                        )}
                        dir="ltr"
                      >
                        {signedQty(r.signedQty, locale)}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <ModeBadge mode={r.mode} />
                      <span className="text-[11px] text-[var(--am-text-muted)]">
                        {formatDateTime(r.createdAt, locale)}
                      </span>
                    </div>
                  </RecordCardLink>
                </li>
              );
            })}
          </ul>

          {pages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[11.5px] text-[var(--am-text-secondary)]">
              <span className="tabular-nums">
                {tsax(locale, "sax.table.showing")
                  .replace(
                    "{from}",
                    formatCount(current * PAGE_SIZE + 1, locale),
                  )
                  .replace(
                    "{to}",
                    formatCount(
                      Math.min(visible.length, (current + 1) * PAGE_SIZE),
                      locale,
                    ),
                  )
                  .replace("{total}", formatCount(visible.length, locale))}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                  disabled={current === 0}
                  onClick={() => setPage(current - 1)}
                  aria-label={tsax(locale, "sax.table.prev")}
                >
                  <ChevronLeft
                    className="size-3.5 rtl:rotate-180"
                    aria-hidden
                  />
                </button>
                <button
                  type="button"
                  className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                  disabled={current >= pages - 1}
                  onClick={() => setPage(current + 1)}
                  aria-label={tsax(locale, "sax.table.next")}
                >
                  <ChevronRight
                    className="size-3.5 rtl:rotate-180"
                    aria-hidden
                  />
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function StockAdjustmentsOverview({
  onNew,
}: {
  onNew: (mode?: StockOpMode) => void;
}) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const whHydrated = useWarehousesHydrated();
  const itemsHydrated = useItemsHydrated();
  const allWarehouses = useWarehouses();
  const allMovements = useStockMovements();
  const allBalances = useWarehouseStock();
  const allItems = useItems();
  const ready = mounted && whHydrated && itemsHydrated;
  const warehouses = ready ? allWarehouses : NO_WAREHOUSES;
  const movements = ready ? allMovements : NO_MOVEMENTS;
  const items = ready ? allItems : NO_ITEMS;

  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("thisYear"),
  );
  const [filters, setFilters] = useState<RegisterFilters>({
    query: "",
    mode: "all",
    warehouseId: "",
  });
  const [importOpen, setImportOpen] = useState(false);
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  const whById = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w] as const)),
    [warehouses],
  );
  const itemsById = useMemo(
    () => new Map(items.map((i) => [i.id, i] as const)),
    [items],
  );

  const hub = useMemo(() => {
    const byId = new Map(movements.map((m) => [m.id, m] as const));
    const report = buildAdjustmentReport(movements, warehouses, items, {
      period,
      types: ["receipt", "issue", "adjustment"],
    }).filter((r) => {
      const m = byId.get(r.movementId);
      return m ? isAdjustmentsHubMovement(m) : false;
    });
    const after = balanceAfterByMovement(movements, ready ? allBalances : []);
    return buildAdjustmentsHub(enrichAdjustmentRows(report, byId, after), {
      from,
      to,
    });
  }, [movements, warehouses, items, period, from, to, allBalances, ready]);

  const q = filters.query.trim().toLowerCase();
  const visible = hub.rows.filter((r) => {
    if (filters.mode !== "all" && r.mode !== filters.mode) return false;
    if (filters.warehouseId && r.warehouseId !== filters.warehouseId)
      return false;
    if (!q) return true;
    return `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode} ${r.warehouseNameEn} ${r.warehouseNameAr} ${r.referenceId} ${r.reason} ${r.movementId}`
      .toLowerCase()
      .includes(q);
  });

  function exportCsv() {
    downloadCsvFile(
      `﻿${exportAdjustmentReportCsv(visible, locale)}`,
      `azzam-marine-stock-adjustments-${todayIsoDate()}.csv`,
    );
    toast.push(tsax(locale, "sax.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tsax(locale, "sax.title")}
          subtitle={tsax(locale, "sax.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <SlidersHorizontal className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter
                value={period}
                onChange={setPeriod}
                tone="onNavy"
              />
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={() => setImportOpen(true)}
                aria-label={tsax(locale, "sax.import")}
              >
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">
                  {tsax(locale, "sax.import")}
                </span>
              </button>
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={exportCsv}
                disabled={visible.length === 0} title={(visible.length === 0) ? nothingToExportTitle(locale) : undefined}
                aria-label={tsax(locale, "sax.export")}
              >
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">
                  {tsax(locale, "sax.export")}
                </span>
              </button>
              <button
                type="button"
                className={BANNER_BUTTON_CLASS}
                onClick={() => onNew()}
              >
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">
                  {tsax(locale, "sax.newOp")}
                </span>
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
          <TrendCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <MixCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ReasonsCard hub={hub} />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="flex min-h-0 min-w-0 flex-col">
          <RegisterCard
            hub={hub}
            visible={visible}
            filters={filters}
            onFilters={setFilters}
            warehouses={warehouses}
            itemsById={itemsById}
            whById={whById}
            onNew={() => onNew()}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <WarehousesCard hub={hub} whById={whById} />
          <Link
            href="/stocktaking"
            className="am-btn am-btn--secondary am-focus-ring justify-center"
          >
            <ClipboardCheck className="size-4" aria-hidden />
            {modeLabel(locale, "count")}
          </Link>
        </div>
      </div>

      <p
        role="note"
        className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]"
      >
        {tsax(locale, "sax.honesty")}
      </p>

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tsax(locale, "sax.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="am-btn am-btn--primary am-focus-ring"
              onClick={() => setImportOpen(false)}
            >
              {tsax(locale, "sax.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList
            className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]"
            aria-hidden
          />
          {tsax(locale, "sax.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}
