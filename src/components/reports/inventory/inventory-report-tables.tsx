"use client";

import { useState, type ReactNode } from "react";
import { Search, Table2 } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { FinTable, type FinColumn } from "@/components/reports/financial/fin-shared";
import { EmptyState, SegmentedControl } from "@/components/reports/sales/sales-report-shared";
import { tirh, type InventoryReportsHubKey } from "@/i18n/inventory-reports-hub";
import type { DocumentTableColumn, DocumentTableRow } from "@/lib/document-export-model";
import { formatCount, formatDateTime, formatIsoDate, formatShare } from "@/lib/format";
import type { BestSellingRow, FastMovingRow, LowStockReportRow, SlowMovingRow, TransferReportRow } from "@/lib/inventory-reports";
import {
  inventoryReportItemHref,
  inventoryReportWarehouseHref,
  type BalanceLine,
  type CountSessionRow,
  type InventoryHubReport,
  type InventoryReportQuery,
  type ItemStockRow,
  type LedgerRow,
  type MovementFlow,
  type ReportCurrency,
  type WarehouseStockRow,
} from "@/lib/inventory-reports-hub";
import type { PurchaseReceiptReportRow } from "@/lib/purchasing-cross-module";
import { stockMovementDetailsHref, stockTransferDetailsHref } from "@/lib/record-routes";
import type { StocktakingVarianceReportRow } from "@/lib/stocktaking-reports";
import { stocktakingApplyLabel, stocktakingApplyTone, stocktakingStatusLabel } from "@/lib/stocktaking-ui";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { WarehouseRecord } from "@/types/warehouse";

import { CountSessionsTable } from "./inventory-report-actions";
import {
  FlowBadge,
  SignedQty,
  SlowClassBadge,
  StockStatusBadge,
  flowLabel,
  itemLabel,
  money,
  qty,
  slowClassLabel,
  unitMoney,
  warehouseLabel,
} from "./inventory-report-shared";

/* ─────────────────────────── Views ─────────────────────────── */

export type DetailView =
  | "items"
  | "balances"
  | "warehouses"
  | "low"
  | "slow"
  | "fast"
  | "best"
  | "ledger"
  | "transfers"
  | "adjustments"
  | "receipts"
  | "open"
  | "sessions"
  | "variances";

export type DetailGroup = "stock" | "health" | "movements" | "counts";

export const DETAIL_GROUPS: Record<DetailGroup, readonly DetailView[]> = {
  stock: ["items", "balances", "warehouses"],
  health: ["low", "slow", "fast", "best"],
  movements: ["ledger", "transfers", "adjustments", "receipts"],
  counts: ["open", "sessions", "variances"],
};

export function groupOf(view: DetailView): DetailGroup {
  return (Object.keys(DETAIL_GROUPS) as DetailGroup[]).find((g) => DETAIL_GROUPS[g].includes(view)) ?? "stock";
}

/** Legacy `?tab=` / `?view=` links (dashboard cards, low-stock page, stocktaking card). */
export function viewFromParams(tab: string | null, view: string | null): DetailView {
  const legacy: Record<string, DetailView> = {
    "qty-per-item": "items",
    "inventory-value": "balances",
    "low-stock": "low",
    "slow-moving": "slow",
    "best-selling": "best",
    "fast-moving": "fast",
    "stock-movements": "ledger",
    transfers: "transfers",
    adjustments: "adjustments",
    "purchase-receipts": "receipts",
  };
  if (tab === "stocktaking") {
    if (view === "variance" || view === "item-history") return "variances";
    if (view === "adjustments") return "adjustments";
    return "sessions";
  }
  if (tab && legacy[tab]) return legacy[tab]!;
  const all = Object.values(DETAIL_GROUPS).flat();
  return tab && (all as string[]).includes(tab) ? (tab as DetailView) : "items";
}

export type VarianceFilter = "any" | "positive" | "negative";

export interface DetailState {
  view: DetailView;
  setView: (v: DetailView) => void;
  search: string;
  setSearch: (s: string) => void;
  flow: MovementFlow | "";
  setFlow: (f: MovementFlow | "") => void;
  variance: VarianceFilter;
  setVariance: (v: VarianceFilter) => void;
}

export function useDetailState(initial: DetailView, initialVariance: VarianceFilter = "any"): DetailState {
  const [view, setView] = useState<DetailView>(initial);
  const [search, setSearch] = useState("");
  const [flow, setFlow] = useState<MovementFlow | "">("");
  const [variance, setVariance] = useState<VarianceFilter>(initialVariance);
  return { view, setView, search, setSearch, flow, setFlow, variance, setVariance };
}

/** Swap a hidden view (e.g. Warehouses on a single-warehouse scope) for its group's first visible one. */
export function visibleState(state: DetailState, hideViews: readonly DetailView[]): DetailState {
  if (!hideViews.includes(state.view)) return state;
  const views = DETAIL_GROUPS[groupOf(state.view)].filter((v) => !hideViews.includes(v));
  return { ...state, view: views[0] ?? "items" };
}

/* ─────────────────────────── Specs ─────────────────────────── */

interface ExportCol<T> {
  key: string;
  label: string;
  align?: "start" | "end";
  value: (r: T) => string | number;
}

interface ViewSpec<T> {
  rows: readonly T[];
  columns: FinColumn<T>[];
  exportCols: ExportCol<T>[];
  rowKey: (r: T) => string;
  rowHref?: (r: T) => string | null;
  rowLabel: (r: T) => string;
  minWidth: number;
  footer?: { label: ReactNode; cells: Record<string, ReactNode> };
  /** Search haystack. */
  hay: (r: T) => string;
}

interface SpecContext {
  locale: Locale;
  currency: ReportCurrency;
  canSeeCost: boolean;
  query: InventoryReportQuery;
  whById: Map<string, WarehouseRecord>;
  /** Hide warehouse columns on single-warehouse pages. */
  singleWarehouse: boolean;
}

function normalize(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

const L = (locale: Locale, key: InventoryReportsHubKey) => tirh(locale, key);
const dash = "—";

function ItemCell({ code, name }: { code: string; name: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate font-bold text-[var(--am-text-primary)]">{name}</span>
      <span className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
        {code}
      </span>
    </span>
  );
}

function Num({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return (
    <span dir="ltr" className={strong ? "font-bold text-[var(--am-text-primary)]" : "tabular-nums"}>
      {children}
    </span>
  );
}

function whName(ctx: Pick<SpecContext, "locale" | "whById">, id: string | null | undefined): string {
  if (!id) return dash;
  return warehouseLabel(ctx.whById.get(id), ctx.locale, id);
}

function costCols<T extends { unitCost: number | null; value: number | null; converted?: boolean; sharePct?: number }>(
  ctx: SpecContext,
  opts: { unit?: boolean; share?: boolean } = {},
): { columns: FinColumn<T>[]; exportCols: ExportCol<T>[] } {
  if (!ctx.canSeeCost) return { columns: [], exportCols: [] };
  const { locale, currency } = ctx;
  const columns: FinColumn<T>[] = [];
  const exportCols: ExportCol<T>[] = [];
  if (opts.unit !== false) {
    columns.push({ id: "unit", header: L(locale, "irh.col.unitCost"), align: "end", render: (r) => <Num>{r.unitCost == null ? dash : unitMoney(r.unitCost, currency, locale)}</Num> });
    exportCols.push({ key: "unit", label: L(locale, "irh.col.unitCost"), align: "end", value: (r) => (r.unitCost == null ? dash : unitMoney(r.unitCost, currency, locale)) });
  }
  columns.push({
    id: "value",
    header: L(locale, "irh.col.value"),
    align: "end",
    mobile: "value",
    render: (r) => (
      <span className="inline-flex items-center justify-end gap-1">
        {r.converted ? <span className="text-[10px] font-semibold text-[var(--am-text-muted)]">{L(locale, "irh.converted")}</span> : null}
        <Num strong>{r.value == null ? dash : money(r.value, currency, locale)}</Num>
      </span>
    ),
  });
  exportCols.push({ key: "value", label: L(locale, "irh.col.value"), align: "end", value: (r) => (r.value == null ? dash : money(r.value, currency, locale)) });
  if (opts.share) {
    columns.push({ id: "share", header: L(locale, "irh.col.share"), align: "end", render: (r) => <Num>{formatShare(r.sharePct ?? 0, locale)}</Num> });
    exportCols.push({ key: "share", label: L(locale, "irh.col.share"), align: "end", value: (r) => formatShare(r.sharePct ?? 0, locale) });
  }
  return { columns, exportCols };
}

function itemsSpec(report: InventoryHubReport, ctx: SpecContext): ViewSpec<ItemStockRow> {
  const { locale } = ctx;
  const cost = costCols<ItemStockRow>(ctx, { share: true });
  const rows = report.items;
  return {
    rows,
    rowKey: (r) => r.itemId,
    rowHref: (r) => inventoryReportItemHref(r.itemId, ctx.query),
    rowLabel: (r) => itemLabel(r, locale),
    hay: (r) => `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.partNumber}`,
    minWidth: ctx.canSeeCost ? 1180 : 900,
    columns: [
      { id: "item", header: L(locale, "irh.col.item"), mobile: "title", render: (r) => <ItemCell code={r.itemCode} name={itemLabel(r, locale)} /> },
      { id: "qty", header: L(locale, "irh.col.qty"), align: "end", mobile: ctx.canSeeCost ? undefined : "value", render: (r) => <Num strong>{qty(r.qty, locale)}</Num> },
      ...(ctx.singleWarehouse ? [] : [{ id: "whs", header: L(locale, "irh.col.whs"), align: "end" as const, render: (r: ItemStockRow) => formatCount(r.warehouses, locale) }]),
      { id: "status", header: L(locale, "irh.col.status"), mobile: "subtitle", render: (r) => <StockStatusBadge status={r.status} /> },
      { id: "in", header: L(locale, "irh.col.in"), align: "end", render: (r) => <Num>{qty(r.inQty, locale)}</Num> },
      { id: "out", header: L(locale, "irh.col.out"), align: "end", render: (r) => <Num>{qty(r.outQty, locale)}</Num> },
      { id: "turn", header: L(locale, "irh.col.turnover"), align: "end", render: (r) => <Num>{r.turnover == null ? dash : `${r.turnover}×`}</Num> },
      { id: "idle", header: L(locale, "irh.col.idle"), align: "end", render: (r) => <Num>{r.daysIdle == null ? dash : formatCount(r.daysIdle, locale)}</Num> },
      ...cost.columns,
    ],
    exportCols: [
      { key: "code", label: "#", value: (r) => r.itemCode },
      { key: "item", label: L(locale, "irh.col.item"), value: (r) => itemLabel(r, locale) },
      { key: "qty", label: L(locale, "irh.col.qty"), align: "end", value: (r) => r.qty },
      { key: "min", label: L(locale, "irh.col.min"), align: "end", value: (r) => r.minStock },
      { key: "status", label: L(locale, "irh.col.status"), value: (r) => L(locale, `irh.status.${r.status}` as InventoryReportsHubKey) },
      { key: "in", label: L(locale, "irh.col.in"), align: "end", value: (r) => r.inQty },
      { key: "out", label: L(locale, "irh.col.out"), align: "end", value: (r) => r.outQty },
      { key: "turn", label: L(locale, "irh.col.turnover"), align: "end", value: (r) => (r.turnover == null ? dash : r.turnover) },
      { key: "idle", label: L(locale, "irh.col.idle"), align: "end", value: (r) => (r.daysIdle == null ? dash : r.daysIdle) },
      ...cost.exportCols,
    ],
    footer: {
      label: L(locale, "irh.total"),
      cells: {
        qty: <Num>{qty(rows.reduce((s, r) => s + r.qty, 0), locale)}</Num>,
        in: <Num>{qty(rows.reduce((s, r) => s + r.inQty, 0), locale)}</Num>,
        out: <Num>{qty(rows.reduce((s, r) => s + r.outQty, 0), locale)}</Num>,
        ...(ctx.canSeeCost ? { value: <Num>{report.totals.value == null ? dash : money(report.totals.value, ctx.currency, locale)}</Num> } : {}),
      },
    },
  };
}

function balancesSpec(report: InventoryHubReport, ctx: SpecContext): ViewSpec<BalanceLine> {
  const { locale } = ctx;
  const cost = costCols<BalanceLine>(ctx);
  const rows = report.balances;
  return {
    rows,
    rowKey: (r) => r.key,
    rowHref: (r) => inventoryReportItemHref(r.itemId, { ...ctx.query, warehouseId: r.warehouseId }),
    rowLabel: (r) => itemLabel(r, locale),
    hay: (r) => `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.partNumber} ${r.warehouseCode} ${r.warehouseNameEn} ${r.warehouseNameAr}`,
    minWidth: ctx.canSeeCost ? 1040 : 820,
    columns: [
      { id: "item", header: L(locale, "irh.col.item"), mobile: "title", render: (r) => <ItemCell code={r.itemCode} name={itemLabel(r, locale)} /> },
      ...(ctx.singleWarehouse ? [] : [{ id: "wh", header: L(locale, "irh.col.warehouse"), render: (r: BalanceLine) => warehouseLabel({ nameEn: r.warehouseNameEn, nameAr: r.warehouseNameAr }, locale) }]),
      { id: "qty", header: L(locale, "irh.col.qty"), align: "end", mobile: ctx.canSeeCost ? undefined : "value", render: (r) => <Num strong>{qty(r.qty, locale)}</Num> },
      { id: "min", header: L(locale, "irh.col.min"), align: "end", render: (r) => <Num>{qty(r.minStock, locale)}</Num> },
      { id: "status", header: L(locale, "irh.col.status"), mobile: "subtitle", render: (r) => <StockStatusBadge status={r.status} /> },
      { id: "last", header: L(locale, "irh.col.lastMove"), render: (r) => (r.lastMovementAt ? formatDateTime(r.lastMovementAt, locale) : dash) },
      ...cost.columns,
    ],
    exportCols: [
      { key: "code", label: "#", value: (r) => r.itemCode },
      { key: "item", label: L(locale, "irh.col.item"), value: (r) => itemLabel(r, locale) },
      { key: "wh", label: L(locale, "irh.col.warehouse"), value: (r) => r.warehouseCode },
      { key: "qty", label: L(locale, "irh.col.qty"), align: "end", value: (r) => r.qty },
      { key: "min", label: L(locale, "irh.col.min"), align: "end", value: (r) => r.minStock },
      { key: "status", label: L(locale, "irh.col.status"), value: (r) => L(locale, `irh.status.${r.status}` as InventoryReportsHubKey) },
      { key: "last", label: L(locale, "irh.col.lastMove"), value: (r) => (r.lastMovementAt ? formatDateTime(r.lastMovementAt, locale) : dash) },
      ...cost.exportCols,
    ],
    footer: {
      label: L(locale, "irh.total"),
      cells: {
        qty: <Num>{qty(rows.reduce((s, r) => s + r.qty, 0), locale)}</Num>,
        ...(ctx.canSeeCost ? { value: <Num>{report.totals.value == null ? dash : money(report.totals.value, ctx.currency, locale)}</Num> } : {}),
      },
    },
  };
}

function warehousesSpec(report: InventoryHubReport, ctx: SpecContext): ViewSpec<WarehouseStockRow> {
  const { locale, currency } = ctx;
  const rows = report.warehouses;
  return {
    rows,
    rowKey: (r) => r.warehouseId,
    rowHref: (r) => inventoryReportWarehouseHref(r.warehouseId, ctx.query),
    rowLabel: (r) => warehouseLabel(r, locale),
    hay: (r) => `${r.code} ${r.nameEn} ${r.nameAr}`,
    minWidth: 980,
    columns: [
      {
        id: "wh",
        header: L(locale, "irh.col.warehouse"),
        mobile: "title",
        render: (r) => (
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-bold text-[var(--am-text-primary)]">{warehouseLabel(r, locale)}</span>
            <span className="flex items-center gap-1.5 text-[11px] text-[var(--am-text-muted)]">
              <span className="font-mono" dir="ltr">
                {r.code}
              </span>
              {!r.active ? <StatusBadge label={L(locale, "irh.wh.inactive")} tone="inventory" /> : null}
            </span>
          </span>
        ),
      },
      { id: "skus", header: L(locale, "irh.col.skus"), align: "end", render: (r) => formatCount(r.skuCount, locale) },
      { id: "qty", header: L(locale, "irh.col.qty"), align: "end", mobile: ctx.canSeeCost ? undefined : "value", render: (r) => <Num strong>{qty(r.qty, locale)}</Num> },
      {
        id: "low",
        header: L(locale, "irh.col.lowOut"),
        align: "end",
        render: (r) => (
          <span className={r.lowCount + r.outCount > 0 ? "font-bold text-[var(--am-warning-600)]" : undefined} dir="ltr">
            {formatCount(r.lowCount, locale)} / {formatCount(r.outCount, locale)}
          </span>
        ),
      },
      { id: "in", header: L(locale, "irh.col.in"), align: "end", render: (r) => <Num>{qty(r.inQty, locale)}</Num> },
      { id: "out", header: L(locale, "irh.col.out"), align: "end", render: (r) => <Num>{qty(r.outQty, locale)}</Num> },
      { id: "open", header: L(locale, "irh.col.openCounts"), align: "end", render: (r) => formatCount(r.openCounts, locale) },
      ...(ctx.canSeeCost
        ? [
            { id: "value", header: L(locale, "irh.col.value"), align: "end" as const, mobile: "value" as const, render: (r: WarehouseStockRow) => <Num strong>{r.value == null ? dash : money(r.value, currency, locale)}</Num> },
            { id: "share", header: L(locale, "irh.col.share"), align: "end" as const, render: (r: WarehouseStockRow) => <Num>{formatShare(r.sharePct, locale)}</Num> },
          ]
        : []),
    ],
    exportCols: [
      { key: "code", label: "#", value: (r) => r.code },
      { key: "wh", label: L(locale, "irh.col.warehouse"), value: (r) => warehouseLabel(r, locale) },
      { key: "skus", label: L(locale, "irh.col.skus"), align: "end", value: (r) => r.skuCount },
      { key: "qty", label: L(locale, "irh.col.qty"), align: "end", value: (r) => r.qty },
      { key: "low", label: L(locale, "irh.col.lowOut"), align: "end", value: (r) => `${r.lowCount} / ${r.outCount}` },
      { key: "in", label: L(locale, "irh.col.in"), align: "end", value: (r) => r.inQty },
      { key: "out", label: L(locale, "irh.col.out"), align: "end", value: (r) => r.outQty },
      ...(ctx.canSeeCost
        ? [
            { key: "value", label: L(locale, "irh.col.value"), align: "end" as const, value: (r: WarehouseStockRow) => (r.value == null ? dash : money(r.value, currency, locale)) },
            { key: "share", label: L(locale, "irh.col.share"), align: "end" as const, value: (r: WarehouseStockRow) => formatShare(r.sharePct, locale) },
          ]
        : []),
    ],
    footer: {
      label: L(locale, "irh.total"),
      cells: {
        skus: formatCount(report.totals.skuCount, locale),
        qty: <Num>{qty(rows.reduce((s, r) => s + r.qty, 0), locale)}</Num>,
        in: <Num>{qty(rows.reduce((s, r) => s + r.inQty, 0), locale)}</Num>,
        out: <Num>{qty(rows.reduce((s, r) => s + r.outQty, 0), locale)}</Num>,
        ...(ctx.canSeeCost ? { value: <Num>{report.totals.value == null ? dash : money(report.totals.value, currency, locale)}</Num> } : {}),
      },
    },
  };
}

function lowSpec(report: InventoryHubReport, ctx: SpecContext): ViewSpec<LowStockReportRow> {
  const { locale } = ctx;
  return {
    rows: report.low,
    rowKey: (r) => r.key,
    rowHref: (r) => inventoryReportItemHref(r.itemId, r.warehouseId ? { ...ctx.query, warehouseId: r.warehouseId } : ctx.query),
    rowLabel: (r) => itemLabel(r, locale),
    hay: (r) => `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode}`,
    minWidth: 820,
    columns: [
      { id: "item", header: L(locale, "irh.col.item"), mobile: "title", render: (r) => <ItemCell code={r.itemCode} name={itemLabel(r, locale)} /> },
      ...(ctx.singleWarehouse
        ? []
        : [{ id: "wh", header: L(locale, "irh.col.warehouse"), render: (r: LowStockReportRow) => (r.warehouseId ? whName(ctx, r.warehouseId) : L(locale, "irh.noBalance")) }]),
      { id: "qty", header: L(locale, "irh.col.qty"), align: "end", render: (r) => <Num strong>{qty(r.qty, locale)}</Num> },
      { id: "min", header: L(locale, "irh.col.min"), align: "end", render: (r) => <Num>{qty(r.minStock, locale)}</Num> },
      { id: "def", header: L(locale, "irh.col.deficit"), align: "end", mobile: "value", render: (r) => <span dir="ltr" className="font-bold text-[var(--am-danger-600)]">{qty(r.deficit, locale)}</span> },
      { id: "short", header: L(locale, "irh.col.shortage"), align: "end", render: (r) => <Num>{formatShare(r.shortagePct, locale)}</Num> },
      { id: "status", header: L(locale, "irh.col.status"), mobile: "subtitle", render: (r) => <StockStatusBadge status={r.status} /> },
    ],
    exportCols: [
      { key: "code", label: "#", value: (r) => r.itemCode },
      { key: "item", label: L(locale, "irh.col.item"), value: (r) => itemLabel(r, locale) },
      { key: "wh", label: L(locale, "irh.col.warehouse"), value: (r) => r.warehouseCode },
      { key: "qty", label: L(locale, "irh.col.qty"), align: "end", value: (r) => r.qty },
      { key: "min", label: L(locale, "irh.col.min"), align: "end", value: (r) => r.minStock },
      { key: "def", label: L(locale, "irh.col.deficit"), align: "end", value: (r) => r.deficit },
      { key: "status", label: L(locale, "irh.col.status"), value: (r) => L(locale, `irh.status.${r.status}` as InventoryReportsHubKey) },
    ],
  };
}

function slowSpec(report: InventoryHubReport, ctx: SpecContext): ViewSpec<SlowMovingRow> {
  const { locale } = ctx;
  return {
    rows: report.slow,
    rowKey: (r) => r.key,
    rowHref: (r) => inventoryReportItemHref(r.itemId, { ...ctx.query, warehouseId: r.warehouseId }),
    rowLabel: (r) => itemLabel(r, locale),
    hay: (r) => `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode}`,
    minWidth: 900,
    columns: [
      { id: "item", header: L(locale, "irh.col.item"), mobile: "title", render: (r) => <ItemCell code={r.itemCode} name={itemLabel(r, locale)} /> },
      ...(ctx.singleWarehouse ? [] : [{ id: "wh", header: L(locale, "irh.col.warehouse"), render: (r: SlowMovingRow) => whName(ctx, r.warehouseId) }]),
      { id: "qty", header: L(locale, "irh.col.qty"), align: "end", render: (r) => <Num strong>{qty(r.currentQty, locale)}</Num> },
      { id: "last", header: L(locale, "irh.col.lastMove"), render: (r) => (r.lastMovementAt ? formatDateTime(r.lastMovementAt, locale) : dash) },
      { id: "idle", header: L(locale, "irh.col.idle"), align: "end", mobile: "value", render: (r) => <Num strong>{r.daysSinceLastMovement == null ? dash : formatCount(r.daysSinceLastMovement, locale)}</Num> },
      { id: "moved", header: L(locale, "irh.col.periodQty"), align: "end", render: (r) => <Num>{qty(r.qtyMovedInPeriod, locale)}</Num> },
      { id: "class", header: L(locale, "irh.col.class"), mobile: "subtitle", render: (r) => <SlowClassBadge value={r.classification} /> },
    ],
    exportCols: [
      { key: "code", label: "#", value: (r) => r.itemCode },
      { key: "item", label: L(locale, "irh.col.item"), value: (r) => itemLabel(r, locale) },
      { key: "wh", label: L(locale, "irh.col.warehouse"), value: (r) => r.warehouseCode },
      { key: "qty", label: L(locale, "irh.col.qty"), align: "end", value: (r) => r.currentQty },
      { key: "last", label: L(locale, "irh.col.lastMove"), value: (r) => (r.lastMovementAt ? formatDateTime(r.lastMovementAt, locale) : dash) },
      { key: "idle", label: L(locale, "irh.col.idle"), align: "end", value: (r) => r.daysSinceLastMovement ?? dash },
      { key: "moved", label: L(locale, "irh.col.periodQty"), align: "end", value: (r) => r.qtyMovedInPeriod },
      { key: "class", label: L(locale, "irh.col.class"), value: (r) => slowClassLabel(locale, r.classification) },
    ],
  };
}

function fastSpec(report: InventoryHubReport, ctx: SpecContext): ViewSpec<FastMovingRow> {
  const { locale } = ctx;
  return {
    rows: report.fast,
    rowKey: (r) => r.key,
    rowHref: (r) => inventoryReportItemHref(r.itemId, r.warehouseId ? { ...ctx.query, warehouseId: r.warehouseId } : ctx.query),
    rowLabel: (r) => itemLabel(r, locale),
    hay: (r) => `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode ?? ""}`,
    minWidth: 860,
    columns: [
      { id: "item", header: L(locale, "irh.col.item"), mobile: "title", render: (r) => <ItemCell code={r.itemCode} name={itemLabel(r, locale)} /> },
      ...(ctx.singleWarehouse ? [] : [{ id: "wh", header: L(locale, "irh.col.warehouse"), render: (r: FastMovingRow) => whName(ctx, r.warehouseId) }]),
      { id: "issue", header: L(locale, "irh.col.issues"), align: "end", mobile: "value", render: (r) => <Num strong>{qty(r.issueQty, locale)}</Num> },
      { id: "tout", header: L(locale, "irh.col.transferOut"), align: "end", render: (r) => <Num>{qty(r.transferOutQty, locale)}</Num> },
      { id: "out", header: L(locale, "irh.col.out"), align: "end", render: (r) => <Num>{qty(r.outboundQty, locale)}</Num> },
      { id: "avg", header: L(locale, "irh.col.avgDaily"), align: "end", render: (r) => <Num>{qty(Math.round(r.avgDailyOutbound * 100) / 100, locale)}</Num> },
      { id: "qty", header: L(locale, "irh.col.qty"), align: "end", render: (r) => <Num>{r.currentQty == null ? dash : qty(r.currentQty, locale)}</Num> },
    ],
    exportCols: [
      { key: "code", label: "#", value: (r) => r.itemCode },
      { key: "item", label: L(locale, "irh.col.item"), value: (r) => itemLabel(r, locale) },
      { key: "wh", label: L(locale, "irh.col.warehouse"), value: (r) => r.warehouseCode ?? dash },
      { key: "issue", label: L(locale, "irh.col.issues"), align: "end", value: (r) => r.issueQty },
      { key: "tout", label: L(locale, "irh.col.transferOut"), align: "end", value: (r) => r.transferOutQty },
      { key: "out", label: L(locale, "irh.col.out"), align: "end", value: (r) => r.outboundQty },
      { key: "avg", label: L(locale, "irh.col.avgDaily"), align: "end", value: (r) => Math.round(r.avgDailyOutbound * 100) / 100 },
    ],
  };
}

function bestSpec(report: InventoryHubReport, ctx: SpecContext): ViewSpec<BestSellingRow> {
  const { locale } = ctx;
  return {
    rows: report.best,
    rowKey: (r) => r.key,
    rowHref: (r) => inventoryReportItemHref(r.itemId, ctx.query),
    rowLabel: (r) => itemLabel(r, locale),
    hay: (r) => `${r.itemCode} ${r.nameEn} ${r.nameAr}`,
    minWidth: 520,
    columns: [
      { id: "rank", header: L(locale, "irh.col.rank"), render: (r) => <Num>{formatCount(r.rank, locale)}</Num> },
      { id: "item", header: L(locale, "irh.col.item"), mobile: "title", render: (r) => <ItemCell code={r.itemCode} name={itemLabel(r, locale)} /> },
      { id: "sold", header: L(locale, "irh.col.netSold"), align: "end", mobile: "value", render: (r) => <Num strong>{qty(r.netSoldQty, locale)}</Num> },
    ],
    exportCols: [
      { key: "rank", label: "#", value: (r) => r.rank },
      { key: "code", label: L(locale, "irh.col.item"), value: (r) => `${r.itemCode} · ${itemLabel(r, locale)}` },
      { key: "sold", label: L(locale, "irh.col.netSold"), align: "end", value: (r) => r.netSoldQty },
    ],
    footer: { label: L(locale, "irh.total"), cells: { sold: <Num>{qty(report.best.reduce((s, r) => s + r.netSoldQty, 0), locale)}</Num> } },
  };
}

/** Movement ledger columns (shared with the item report). */
export function ledgerColumns(ctx: Pick<SpecContext, "locale" | "whById" | "singleWarehouse">, opts: { showItem: boolean; itemName?: (id: string) => { code: string; name: string } }): FinColumn<LedgerRow>[] {
  const { locale } = ctx;
  return [
    { id: "date", header: L(locale, "irh.col.date"), mobile: "subtitle", render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.createdAt, locale)}</span> },
    { id: "type", header: L(locale, "irh.col.type"), mobile: "title", render: (r) => <FlowBadge flow={r.flow} inferred={r.inferred} /> },
    ...(opts.showItem && opts.itemName
      ? [
          {
            id: "item",
            header: L(locale, "irh.col.item"),
            render: (r: LedgerRow) => {
              const it = opts.itemName!(r.itemId);
              return <ItemCell code={it.code} name={it.name} />;
            },
          },
        ]
      : []),
    ...(ctx.singleWarehouse ? [] : [{ id: "wh", header: L(locale, "irh.col.warehouse"), render: (r: LedgerRow) => warehouseLabel(ctx.whById.get(r.warehouseId), locale, r.warehouseId) }]),
    { id: "counter", header: L(locale, "irh.col.counter"), render: (r) => (r.counterWarehouseId ? warehouseLabel(ctx.whById.get(r.counterWarehouseId), locale, r.counterWarehouseId) : dash) },
    { id: "qty", header: L(locale, "irh.col.qty"), align: "end", mobile: "value", render: (r) => <SignedQty value={r.signed} /> },
    { id: "bal", header: L(locale, "irh.col.balance"), align: "end", render: (r) => <Num>{qty(r.balanceAfter, locale)}</Num> },
    {
      id: "ref",
      header: L(locale, "irh.col.ref"),
      render: (r) => (
        <span className="block max-w-[12rem] truncate font-mono text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr" title={r.reason || r.referenceId}>
          {r.referenceId || r.reason || dash}
        </span>
      ),
    },
  ];
}

export function ledgerExportCols(locale: Locale, whById: Map<string, WarehouseRecord>, itemName?: (id: string) => { code: string; name: string }): ExportCol<LedgerRow>[] {
  return [
    { key: "date", label: L(locale, "irh.col.date"), value: (r) => formatDateTime(r.createdAt, locale) },
    { key: "type", label: L(locale, "irh.col.type"), value: (r) => flowLabel(locale, r.flow) },
    ...(itemName ? [{ key: "item", label: L(locale, "irh.col.item"), value: (r: LedgerRow) => `${itemName(r.itemId).code} · ${itemName(r.itemId).name}` }] : []),
    { key: "wh", label: L(locale, "irh.col.warehouse"), value: (r) => whById.get(r.warehouseId)?.code ?? r.warehouseId },
    { key: "qty", label: L(locale, "irh.col.qty"), align: "end", value: (r) => r.signed },
    { key: "bal", label: L(locale, "irh.col.balance"), align: "end", value: (r) => r.balanceAfter },
    { key: "ref", label: L(locale, "irh.col.ref"), value: (r) => r.referenceId || r.reason || dash },
  ];
}

function ledgerSpec(report: InventoryHubReport, ctx: SpecContext, rows: readonly LedgerRow[], items: Map<string, { itemCode: string; nameEn: string; nameAr: string }>): ViewSpec<LedgerRow> {
  const { locale } = ctx;
  const itemName = (id: string) => {
    const it = items.get(id);
    return { code: it?.itemCode ?? id, name: it ? itemLabel(it, locale) : id };
  };
  return {
    rows,
    rowKey: (r) => r.movementId,
    rowHref: (r) => stockMovementDetailsHref(r.movementId),
    rowLabel: (r) => `${flowLabel(locale, r.flow)} ${itemName(r.itemId).code}`,
    hay: (r) => {
      const it = itemName(r.itemId);
      return `${it.code} ${it.name} ${r.referenceId} ${r.referenceType} ${r.reason} ${ctx.whById.get(r.warehouseId)?.code ?? ""}`;
    },
    minWidth: 1020,
    columns: ledgerColumns(ctx, { showItem: true, itemName }),
    exportCols: ledgerExportCols(locale, ctx.whById, itemName),
    footer: {
      label: L(locale, "irh.total"),
      cells: { qty: <SignedQty value={Math.round(rows.reduce((s, r) => s + r.signed, 0) * 1000) / 1000} /> },
    },
  };
}

export function transferColumns(ctx: Pick<SpecContext, "locale" | "whById">, showItem = true): FinColumn<TransferReportRow>[] {
  const { locale } = ctx;
  return [
    { id: "date", header: L(locale, "irh.col.date"), mobile: "subtitle", render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.createdAt, locale)}</span> },
    ...(showItem ? [{ id: "item", header: L(locale, "irh.col.item"), mobile: "title" as const, render: (r: TransferReportRow) => <ItemCell code={r.itemCode} name={itemLabel(r, locale)} /> }] : []),
    { id: "from", header: L(locale, "irh.col.from"), mobile: showItem ? undefined : "title", render: (r) => whName(ctx, r.fromWarehouseId) },
    { id: "to", header: L(locale, "irh.col.to"), render: (r) => whName(ctx, r.toWarehouseId) },
    { id: "qty", header: L(locale, "irh.col.qty"), align: "end", mobile: "value", render: (r) => <Num strong>{qty(r.qty, locale)}</Num> },
    {
      id: "status",
      header: L(locale, "irh.col.transferStatus"),
      render: (r) => <StatusBadge label={L(locale, r.status === "complete" ? "irh.xfer.complete" : "irh.xfer.incomplete")} tone={r.status === "complete" ? "delivered" : "low"} />,
    },
  ];
}

function transfersSpec(report: InventoryHubReport, ctx: SpecContext): ViewSpec<TransferReportRow> {
  const { locale } = ctx;
  return {
    rows: report.transfers,
    rowKey: (r) => r.key,
    rowHref: (r) => stockTransferDetailsHref(r.transferKey),
    rowLabel: (r) => `${r.itemCode} ${r.fromWarehouseCode} → ${r.toWarehouseCode}`,
    hay: (r) => `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.fromWarehouseCode} ${r.toWarehouseCode} ${r.referenceId} ${r.reason}`,
    minWidth: 860,
    columns: transferColumns(ctx),
    exportCols: [
      { key: "date", label: L(locale, "irh.col.date"), value: (r) => formatDateTime(r.createdAt, locale) },
      { key: "item", label: L(locale, "irh.col.item"), value: (r) => `${r.itemCode} · ${itemLabel(r, locale)}` },
      { key: "from", label: L(locale, "irh.col.from"), value: (r) => r.fromWarehouseCode },
      { key: "to", label: L(locale, "irh.col.to"), value: (r) => r.toWarehouseCode },
      { key: "qty", label: L(locale, "irh.col.qty"), align: "end", value: (r) => r.qty },
      { key: "status", label: L(locale, "irh.col.transferStatus"), value: (r) => L(locale, r.status === "complete" ? "irh.xfer.complete" : "irh.xfer.incomplete") },
    ],
    footer: { label: L(locale, "irh.total"), cells: { qty: <Num>{qty(report.transfers.reduce((s, r) => s + r.qty, 0), locale)}</Num> } },
  };
}

function receiptsSpec(report: InventoryHubReport, ctx: SpecContext): ViewSpec<PurchaseReceiptReportRow> {
  const { locale } = ctx;
  return {
    rows: report.receipts,
    rowKey: (r) => r.key,
    rowHref: (r) => r.href,
    rowLabel: (r) => r.receiptNumber,
    hay: (r) => `${r.receiptNumber} ${r.purchaseOrderNumber} ${r.supplierNameEn} ${r.supplierNameAr} ${r.warehouseCode}`,
    minWidth: 860,
    columns: [
      { id: "no", header: L(locale, "irh.col.receipt"), mobile: "title", render: (r) => <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">{r.receiptNumber}</span> },
      { id: "date", header: L(locale, "irh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.receiptDate, locale) },
      { id: "po", header: L(locale, "irh.col.po"), render: (r) => <span className="font-mono" dir="ltr">{r.purchaseOrderNumber}</span> },
      { id: "sup", header: L(locale, "irh.col.supplier"), render: (r) => (locale === "ar" ? r.supplierNameAr || r.supplierNameEn : r.supplierNameEn || r.supplierNameAr) },
      ...(ctx.singleWarehouse ? [] : [{ id: "wh", header: L(locale, "irh.col.warehouse"), render: (r: PurchaseReceiptReportRow) => whName(ctx, r.warehouseId) }]),
      { id: "lines", header: L(locale, "irh.col.lines"), align: "end", render: (r) => formatCount(r.lineCount, locale) },
      { id: "qty", header: L(locale, "irh.col.qty"), align: "end", mobile: "value", render: (r) => <Num strong>{qty(r.totalQty, locale)}</Num> },
    ],
    exportCols: [
      { key: "no", label: L(locale, "irh.col.receipt"), value: (r) => r.receiptNumber },
      { key: "date", label: L(locale, "irh.col.date"), value: (r) => formatIsoDate(r.receiptDate, locale) },
      { key: "po", label: L(locale, "irh.col.po"), value: (r) => r.purchaseOrderNumber },
      { key: "sup", label: L(locale, "irh.col.supplier"), value: (r) => (locale === "ar" ? r.supplierNameAr : r.supplierNameEn) },
      { key: "wh", label: L(locale, "irh.col.warehouse"), value: (r) => r.warehouseCode },
      { key: "lines", label: L(locale, "irh.col.lines"), align: "end", value: (r) => r.lineCount },
      { key: "qty", label: L(locale, "irh.col.qty"), align: "end", value: (r) => r.totalQty },
    ],
    footer: { label: L(locale, "irh.total"), cells: { qty: <Num>{qty(report.receipts.reduce((s, r) => s + r.totalQty, 0), locale)}</Num> } },
  };
}

function variancesSpec(rows: readonly StocktakingVarianceReportRow[], ctx: SpecContext): ViewSpec<StocktakingVarianceReportRow> {
  const { locale } = ctx;
  const diff = (r: StocktakingVarianceReportRow) => (r.physicalQty != null && r.snapshotQty != null ? r.physicalQty - r.snapshotQty : null);
  return {
    rows,
    rowKey: (r) => r.key,
    rowHref: (r) => r.sessionHref,
    rowLabel: (r) => `${r.sessionNumber} ${r.itemCode}`,
    hay: (r) => `${r.sessionNumber} ${r.itemCode} ${r.nameEn} ${r.nameAr}`,
    minWidth: 960,
    columns: [
      { id: "item", header: L(locale, "irh.col.item"), mobile: "title", render: (r) => <ItemCell code={r.itemCode} name={itemLabel(r, locale)} /> },
      { id: "session", header: L(locale, "irh.col.session"), mobile: "subtitle", render: (r) => <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">{r.sessionNumber}</span> },
      ...(ctx.singleWarehouse ? [] : [{ id: "wh", header: L(locale, "irh.col.warehouse"), render: (r: StocktakingVarianceReportRow) => whName(ctx, r.warehouseId) }]),
      { id: "sys", header: L(locale, "irh.col.system"), align: "end", render: (r) => <Num>{r.snapshotQty == null ? dash : qty(r.snapshotQty, locale)}</Num> },
      { id: "phy", header: L(locale, "irh.col.physical"), align: "end", render: (r) => <Num>{r.physicalQty == null ? dash : qty(r.physicalQty, locale)}</Num> },
      { id: "var", header: L(locale, "irh.col.variance"), align: "end", mobile: "value", render: (r) => (diff(r) == null ? dash : <SignedQty value={diff(r)!} />) },
      { id: "adj", header: L(locale, "irh.kpi.adjustments"), align: "end", render: (r) => (r.finalAdjustmentQty == null ? dash : <SignedQty value={r.finalAdjustmentQty} />) },
      { id: "post", header: L(locale, "irh.col.posting"), render: (r) => <StatusBadge label={stocktakingApplyLabel(locale, r.postingStatus)} tone={stocktakingApplyTone(r.postingStatus)} /> },
    ],
    exportCols: [
      { key: "session", label: L(locale, "irh.col.session"), value: (r) => r.sessionNumber },
      { key: "item", label: L(locale, "irh.col.item"), value: (r) => `${r.itemCode} · ${itemLabel(r, locale)}` },
      { key: "sys", label: L(locale, "irh.col.system"), align: "end", value: (r) => r.snapshotQty ?? dash },
      { key: "phy", label: L(locale, "irh.col.physical"), align: "end", value: (r) => r.physicalQty ?? dash },
      { key: "var", label: L(locale, "irh.col.variance"), align: "end", value: (r) => diff(r) ?? dash },
      { key: "post", label: L(locale, "irh.col.posting"), value: (r) => stocktakingApplyLabel(locale, r.postingStatus) },
    ],
  };
}

function countsSpec(rows: readonly CountSessionRow[], ctx: SpecContext): ViewSpec<CountSessionRow> {
  const { locale } = ctx;
  return {
    rows,
    rowKey: (r) => r.session.id,
    rowLabel: (r) => r.session.number,
    hay: (r) => `${r.session.number} ${r.session.notes} ${ctx.whById.get(r.session.warehouseId)?.code ?? ""}`,
    minWidth: 820,
    columns: [],
    exportCols: [
      { key: "session", label: L(locale, "irh.col.session"), value: (r) => r.session.number },
      { key: "date", label: L(locale, "irh.col.created"), value: (r) => formatIsoDate(r.session.createdAt.slice(0, 10), locale) },
      { key: "wh", label: L(locale, "irh.col.warehouse"), value: (r) => ctx.whById.get(r.session.warehouseId)?.code ?? r.session.warehouseId },
      { key: "status", label: L(locale, "irh.col.status"), value: (r) => stocktakingStatusLabel(locale, r.session.status) },
      { key: "progress", label: L(locale, "irh.col.progress"), align: "end", value: (r) => `${r.counted} / ${r.lines}` },
      { key: "var", label: L(locale, "irh.col.variances"), align: "end", value: (r) => r.shortageLines + r.surplusLines },
    ],
  };
}

/* ─────────────────────────── Resolution ─────────────────────────── */

export interface DetailContext {
  report: InventoryHubReport;
  state: DetailState;
  locale: Locale;
  canSeeCost: boolean;
  query: InventoryReportQuery;
  warehouses: readonly WarehouseRecord[];
  items: readonly { id: string; itemCode: string; nameEn: string; nameAr: string }[];
  singleWarehouse?: boolean;
}

type AnySpec = ViewSpec<unknown>;

function resolveSpec(c: DetailContext): AnySpec {
  const ctx: SpecContext = {
    locale: c.locale,
    currency: c.report.filters.currency,
    canSeeCost: c.canSeeCost,
    query: c.query,
    whById: new Map(c.warehouses.map((w) => [w.id, w])),
    singleWarehouse: Boolean(c.singleWarehouse),
  };
  const r = c.report;
  const itemMap = new Map(c.items.map((i) => [i.id, i]));
  const v = c.state.view;
  const cast = <T,>(s: ViewSpec<T>) => s as unknown as AnySpec;
  if (v === "items") return cast(itemsSpec(r, ctx));
  if (v === "balances") return cast(balancesSpec(r, ctx));
  if (v === "warehouses") return cast(warehousesSpec(r, ctx));
  if (v === "low") return cast(lowSpec(r, ctx));
  if (v === "slow") return cast(slowSpec(r, ctx));
  if (v === "fast") return cast(fastSpec(r, ctx));
  if (v === "best") return cast(bestSpec(r, ctx));
  if (v === "ledger") return cast(ledgerSpec(r, ctx, c.state.flow ? r.movements.filter((m) => m.flow === c.state.flow) : r.movements, itemMap));
  if (v === "adjustments") return cast(ledgerSpec(r, ctx, r.movements.filter((m) => m.type === "adjustment"), itemMap));
  if (v === "transfers") return cast(transfersSpec(r, ctx));
  if (v === "receipts") return cast(receiptsSpec(r, ctx));
  if (v === "variances") {
    const rows = r.variances.filter((x) => {
      const d = x.physicalQty != null && x.snapshotQty != null ? x.physicalQty - x.snapshotQty : null;
      if (c.state.variance === "positive") return d != null && d > 0;
      if (c.state.variance === "negative") return d != null && d < 0;
      return true;
    });
    return cast(variancesSpec(rows, ctx));
  }
  return cast(countsSpec(v === "open" ? r.openCounts : r.counts, ctx));
}

function filtered(spec: AnySpec, search: string): unknown[] {
  const tokens = normalize(search).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [...spec.rows];
  return spec.rows.filter((row) => {
    const hay = normalize(spec.hay(row));
    return tokens.every((t) => hay.includes(t));
  });
}

export function viewLabel(locale: Locale, view: DetailView): string {
  return tirh(locale, `irh.view.${view}` as InventoryReportsHubKey);
}

export function viewCount(report: InventoryHubReport, view: DetailView): number {
  switch (view) {
    case "items":
      return report.items.length;
    case "balances":
      return report.balances.length;
    case "warehouses":
      return report.warehouses.length;
    case "low":
      return report.low.length;
    case "slow":
      return report.slow.length;
    case "fast":
      return report.fast.length;
    case "best":
      return report.best.length;
    case "ledger":
      return report.movements.length;
    case "adjustments":
      return report.movements.filter((m) => m.type === "adjustment").length;
    case "transfers":
      return report.transfers.length;
    case "receipts":
      return report.receipts.length;
    case "variances":
      return report.variances.length;
    case "open":
      return report.openCounts.length;
    case "sessions":
      return report.counts.length;
  }
}

/** Export columns + rows of the current view (cost columns already omitted when masked). */
export function detailExport(c: DetailContext): { columns: DocumentTableColumn[]; rows: DocumentTableRow[] } {
  const spec = resolveSpec(c);
  const rows = filtered(spec, c.state.search);
  return {
    columns: spec.exportCols.map(({ key, label, align }) => ({ key, label, align })),
    rows: rows.map((row) => ({ cells: Object.fromEntries(spec.exportCols.map((col) => [col.key, col.value(row)])) })),
  };
}

export function detailRowCount(c: DetailContext): number {
  return filtered(resolveSpec(c), c.state.search).length;
}

const FLOW_OPTIONS: readonly (MovementFlow | "")[] = ["", "receipt", "issue", "transfer_in", "transfer_out", "adjust_up", "adjust_down"];

/**
 * Report details: four groups (stock / health / movements / stocktaking), a
 * sub-view per group, free-text search. Rows open their record by stable id.
 */
export function InventoryDetailCard({
  ctx,
  groups = ["stock", "health", "movements", "counts"],
  hideViews = [],
  toolbar,
}: {
  ctx: DetailContext;
  groups?: readonly DetailGroup[];
  hideViews?: readonly DetailView[];
  /** Extra controls for the active view (inactivity days, fast mode…). */
  toolbar?: ReactNode;
}) {
  const { locale } = useLocale();
  const { state, report } = ctx;
  const group = groupOf(state.view);
  const views = DETAIL_GROUPS[group].filter((v) => !hideViews.includes(v));
  const spec = resolveSpec(ctx);
  const rows = filtered(spec, state.search);
  const empty = <EmptyState icon={Table2} message={tirh(locale, "irh.empty")} />;

  const subBar: ReactNode[] = [];
  if (state.view === "ledger") {
    subBar.push(
      <label key="flow" className="relative inline-flex">
        <span className="sr-only">{tirh(locale, "irh.col.type")}</span>
        <select
          value={state.flow}
          onChange={(e) => state.setFlow(e.target.value as MovementFlow | "")}
          className="am-focus-ring h-8 rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[12px] font-semibold"
        >
          {FLOW_OPTIONS.map((f) => (
            <option key={f || "all"} value={f}>
              {f ? flowLabel(locale, f) : tirh(locale, "irh.flow.all")}
            </option>
          ))}
        </select>
      </label>,
    );
  }
  if (state.view === "variances") {
    subBar.push(
      <SegmentedControl<VarianceFilter>
        key="var"
        value={state.variance}
        onChange={state.setVariance}
        label={tirh(locale, "irh.col.variance")}
        options={[
          { id: "any", label: tirh(locale, "irh.var.any") },
          { id: "positive", label: tirh(locale, "irh.var.positive") },
          { id: "negative", label: tirh(locale, "irh.var.negative") },
        ]}
      />,
    );
  }

  return (
    <DashboardCard
      title={tirh(locale, "irh.table.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="relative z-[1] h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          <label className="relative min-w-0 basis-full sm:basis-auto">
            <span className="sr-only">{tirh(locale, "irh.search")}</span>
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
            <input
              type="search"
              value={state.search}
              onChange={(e) => state.setSearch(e.target.value)}
              placeholder={tirh(locale, "irh.search")}
              className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[13rem]"
            />
          </label>
          {groups.length > 1 ? (
            <SegmentedControl<DetailGroup>
              value={group}
              onChange={(g) => state.setView(DETAIL_GROUPS[g].find((v) => !hideViews.includes(v)) ?? DETAIL_GROUPS[g][0]!)}
              label={tirh(locale, "irh.table.title")}
              options={groups.map((g) => ({ id: g, label: tirh(locale, `irh.group.${g}` as InventoryReportsHubKey) }))}
            />
          ) : null}
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedControl<DetailView>
          value={state.view}
          onChange={state.setView}
          label={tirh(locale, `irh.group.${group}` as InventoryReportsHubKey)}
          options={views.map((v) => ({ id: v, label: `${viewLabel(locale, v)} (${formatCount(viewCount(report, v), locale)})` }))}
        />
        {subBar}
        {toolbar}
      </div>
      {state.view === "open" || state.view === "sessions" ? (
        <CountSessionsTable rows={rows as CountSessionRow[]} actions={state.view === "open"} showWarehouse={!ctx.singleWarehouse} />
      ) : (
        <FinTable<unknown>
          key={state.view}
          rows={rows}
          columns={spec.columns}
          rowKey={spec.rowKey}
          rowHref={spec.rowHref}
          rowLabel={spec.rowLabel}
          empty={empty}
          minWidth={spec.minWidth}
          footer={rows.length === spec.rows.length ? spec.footer : undefined}
        />
      )}
    </DashboardCard>
  );
}
