/**
 * Inventory reports hub — balances, value, health and movement analytics.
 *
 * Annex 01 §5 تقارير المخزون (TA-05-12…19) and §11 تقارير المخزون (TA-11-04):
 *   quantity per item, current inventory value, low / slow / fast / best-selling
 *   items, stock movements, inter-warehouse transfers, warehouse balances.
 *   §5 عمليات المخزون: adjustments and periodic / surprise counts (stocktaking).
 * Annex 02:
 *   DEC-TA2-COST-01 / §2.6 — no WAC / FIFO engine exists. Value is an
 *     **estimate**: ledger quantity × current catalog cost (`costUsd` /
 *     `costEgp`), the same basis as the dashboard inventory KPI. Lines without
 *     a cost are counted as unpriced, never invented.
 *   TA2-CVP-01-01 — item cost / value is a protected class; the UI masks it.
 *   TA2-FY-AC-04 — reports are filterable by fiscal-year range (UI snap).
 *
 * Business rules:
 *   - Quantities come from the warehouse ledger only (balances + movements),
 *     never from catalog demo `qtyOnHand`.
 *   - Opening / closing balances replay the ledger backwards from the current
 *     balance, so `closing − opening = in − out` for any scope and period.
 *   - Adjustment direction comes from the movement (`diff=±n`, `*-up/-down`
 *     reference); otherwise it is inferred and flagged.
 *   - EGP value uses the catalog EGP cost when present, else the USD cost at
 *     the latest stored rate (counted as converted); USD is symmetric.
 *
 * Reads browser-local stores. Frontend projection — not a server ledger.
 */

import { isoDateString, type DateRangeValue } from "@/lib/date-range";
import { getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { adjustmentDirectionFromMovement } from "@/lib/inventory-operations";
import { stockBalanceStatus, type StockBalanceStatus } from "@/lib/inventory-overview";
import {
  buildBestSellingReport,
  buildFastMovingReport,
  buildLowStockReport,
  buildSlowMovingReport,
  buildTransferReport,
  type BestSellingRow,
  type FastMovingRow,
  type LowStockReportRow,
  type SlowMovingClass,
  type SlowMovingRow,
  type TransferReportRow,
} from "@/lib/inventory-reports";
import { listStockBalances, listStockMovements, movementDirection, type StockMovement, type StockMovementType } from "@/lib/inventory-stock-store";
import { listItems } from "@/lib/items-store";
import { buildPurchaseReceiptReport, type PurchaseReceiptReportRow } from "@/lib/purchasing-cross-module";
import {
  autoGranularity,
  parsePeriodKey,
  periodKeyFor,
  periodKeysBetween,
  type ReportCurrency,
  type SalesGranularity,
} from "@/lib/sales-reports-hub";
import { netSoldQuantityByItem } from "@/lib/sales-returns-store";
import {
  buildStocktakingItemHistoryReport,
  buildStocktakingVarianceReport,
  type StocktakingItemHistoryRow,
  type StocktakingVarianceReportRow,
} from "@/lib/stocktaking-reports";
import { listStocktakingSessions, summarizeStocktaking } from "@/lib/stocktaking-store";
import { listWarehouses } from "@/lib/warehouses-store";
import type { CatalogItem } from "@/types/catalog";
import type { StocktakingSession } from "@/types/stocktaking";
import type { WarehouseRecord, WarehouseStockBalance } from "@/types/warehouse";

export type { ReportCurrency };
export type InventoryGranularity = SalesGranularity;

export const INVENTORY_GRANULARITIES: readonly InventoryGranularity[] = ["day", "week", "month", "year"];
export const DEFAULT_INACTIVITY_DAYS = 30;

const EPS = 0.000_001;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

/* ─────────────────────────── Routes ─────────────────────────── */

/** Filters carried between the hub and its drill-downs (URL: from, to, wh, cur). */
export interface InventoryReportQuery {
  from?: string;
  to?: string;
  warehouseId?: string;
  currency?: ReportCurrency;
}

function search(q?: InventoryReportQuery, opts: { range?: boolean; warehouse?: boolean; extra?: Record<string, string> } = {}): string {
  const p = new URLSearchParams();
  if (q) {
    if (opts.range !== false && q.from) p.set("from", q.from);
    if (opts.range !== false && q.to) p.set("to", q.to);
    if (opts.warehouse !== false && q.warehouseId) p.set("wh", q.warehouseId);
    if (q.currency && q.currency !== "USD") p.set("cur", q.currency);
  }
  for (const [k, v] of Object.entries(opts.extra ?? {})) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Inventory reports hub (Annex 01 §11 تقارير المخزون, TA-11-04). */
export function inventoryReportsHref(q?: InventoryReportQuery, tab?: string): string {
  return `/reports/inventory${search(q, { extra: tab ? { tab } : undefined })}`;
}

/** Item inventory report — balances per warehouse, ledger, value, turnover. */
export function inventoryReportItemHref(itemId: string, q?: InventoryReportQuery): string {
  return `/reports/inventory/items/${encodeURIComponent(itemId)}${search(q)}`;
}

/** Warehouse inventory report — balances, value, movements, counts. */
export function inventoryReportWarehouseHref(warehouseId: string, q?: InventoryReportQuery): string {
  return `/reports/inventory/warehouses/${encodeURIComponent(warehouseId)}${search(q, { warehouse: false })}`;
}

/** Stock movement report for one period key (`YYYY-MM-DD` · `YYYY-Www` · `YYYY-MM` · `YYYY`). */
export function inventoryReportPeriodHref(periodKey: string, q?: InventoryReportQuery): string {
  return `/reports/inventory/periods/${encodeURIComponent(periodKey)}${search(q, { range: false })}`;
}

/* ─────────────────────────── Data ─────────────────────────── */

export interface InventoryData {
  balances: readonly WarehouseStockBalance[];
  movements: readonly StockMovement[];
  items: readonly CatalogItem[];
  warehouses: readonly WarehouseRecord[];
  sessions: readonly StocktakingSession[];
  /** Latest stored EGP per USD; `null` without a rate. */
  egpPerUsd: number | null;
  /** Reference day (YYYY-MM-DD) for idle-days and run-rate math. */
  today: string;
}

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Snapshot of every browser store the inventory reports read. */
export function readInventoryData(): InventoryData {
  const today = localToday();
  return {
    balances: listStockBalances(),
    movements: listStockMovements(),
    items: listItems(),
    warehouses: listWarehouses(),
    sessions: listStocktakingSessions(),
    egpPerUsd: getLatestExchangeRate(today)?.egpPerUsd ?? null,
    today,
  };
}

export interface InventoryReportFilters {
  /** Inclusive ISO date. */
  from: string;
  /** Inclusive ISO date. */
  to: string;
  currency: ReportCurrency;
  warehouseId?: string;
  /** Days without movement before a balance is "slow" (default 30). */
  inactivityDays?: number;
  /** Fast movers rank by issues (default) or all outbound incl. transfers. */
  fastMode?: "issue" | "all-outbound";
}

function rangeValue(from: string, to: string): DateRangeValue {
  return { preset: "custom", start: new Date(`${from}T00:00:00`), end: new Date(`${to}T23:59:59.999`) };
}

function dayDiff(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/* ─────────────────────────── Valuation ─────────────────────────── */

export interface UnitValue {
  unit: number;
  /** True when the unit cost was converted from the other currency. */
  converted: boolean;
}

function positive(n: number | null | undefined): number | null {
  return n != null && Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Catalog unit cost in the report currency (estimate — DEC-TA2-COST-01).
 * `null` when the item has no cost, or only the other currency and no rate.
 */
export function unitValueFor(
  item: Pick<CatalogItem, "costUsd" | "costEgp"> | undefined,
  currency: ReportCurrency,
  egpPerUsd: number | null,
): UnitValue | null {
  if (!item) return null;
  const usd = positive(item.costUsd);
  const egp = positive(item.costEgp);
  const rate = positive(egpPerUsd);
  if (currency === "USD") {
    if (usd != null) return { unit: usd, converted: false };
    if (egp != null && rate != null) return { unit: round4(egp / rate), converted: true };
    return null;
  }
  if (egp != null) return { unit: egp, converted: false };
  if (usd != null && rate != null) return { unit: round4(usd * rate), converted: true };
  return null;
}

/** Why a line has no value: no cost at all vs a missing FX rate. */
function unpricedReason(item: Pick<CatalogItem, "costUsd" | "costEgp"> | undefined): "cost" | "fx" {
  return item && (positive(item.costUsd) != null || positive(item.costEgp) != null) ? "fx" : "cost";
}

/* ─────────────────────────── Ledger ─────────────────────────── */

export type MovementFlow = "receipt" | "issue" | "transfer_in" | "transfer_out" | "adjust_up" | "adjust_down";

/** Signed quantity for one movement; adjustments read their own sign when recorded. */
export function signedMovementQty(
  m: Pick<StockMovement, "type" | "qty" | "reason" | "referenceType"> & Partial<Pick<StockMovement, "direction">>,
): {
  signed: number;
  inferred: boolean;
} {
  const definite = movementDirection(m);
  if (definite) return { signed: definite === "out" ? -m.qty : m.qty, inferred: false };
  const dir = adjustmentDirectionFromMovement(m);
  return { signed: dir === "decrease" ? -m.qty : m.qty, inferred: true };
}

function flowOf(type: StockMovementType, signed: number): MovementFlow {
  if (type === "adjustment") return signed < 0 ? "adjust_down" : "adjust_up";
  return type;
}

/** One ledger line with balances replayed from the current warehouse balance. */
export interface LedgerRow {
  movementId: string;
  createdAt: string;
  date: string;
  type: StockMovementType;
  flow: MovementFlow;
  itemId: string;
  warehouseId: string;
  /** Destination (transfer out) or source (transfer in) warehouse when known. */
  counterWarehouseId: string | null;
  qty: number;
  signed: number;
  balanceBefore: number;
  balanceAfter: number;
  /** Adjustment sign inferred from the reason text (not recorded explicitly). */
  inferred: boolean;
  referenceType: string;
  referenceId: string;
  reason: string;
  operationId: string;
}

function keyOf(warehouseId: string, itemId: string): string {
  return `${warehouseId}\u0000${itemId}`;
}

/**
 * Full ledger (newest first) for the scope, anchored on current balances:
 * balanceAfter of the latest movement equals the live balance.
 */
export function buildLedger(
  data: Pick<InventoryData, "balances" | "movements">,
  scope: { itemId?: string; warehouseId?: string } = {},
): LedgerRow[] {
  const current = new Map<string, number>();
  for (const b of data.balances) {
    if (scope.itemId && b.itemId !== scope.itemId) continue;
    if (scope.warehouseId && b.warehouseId !== scope.warehouseId) continue;
    current.set(keyOf(b.warehouseId, b.itemId), b.qty);
  }
  const transferPeer = new Map<string, string>();
  for (const m of data.movements) {
    if (m.type === "transfer_out" && m.operationId?.endsWith(":out")) transferPeer.set(`${m.operationId.slice(0, -4)}`, m.warehouseId);
  }
  const scoped = data.movements
    .filter((m) => (!scope.itemId || m.itemId === scope.itemId) && (!scope.warehouseId || m.warehouseId === scope.warehouseId))
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  const running = new Map(current);
  const rows: LedgerRow[] = [];
  for (const m of scoped) {
    const k = keyOf(m.warehouseId, m.itemId);
    const after = running.get(k) ?? 0;
    const { signed, inferred } = signedMovementQty(m);
    const before = after - signed;
    running.set(k, before);
    let counter: string | null = m.toWarehouseId ?? null;
    if (!counter && m.type === "transfer_in" && m.operationId?.endsWith(":in")) {
      counter = transferPeer.get(m.operationId.slice(0, -3)) ?? null;
    }
    rows.push({
      movementId: m.id,
      createdAt: m.createdAt,
      date: localDay(m.createdAt),
      type: m.type,
      flow: flowOf(m.type, signed),
      itemId: m.itemId,
      warehouseId: m.warehouseId,
      counterWarehouseId: counter,
      qty: m.qty,
      signed,
      balanceBefore: round4(before),
      balanceAfter: round4(after),
      inferred,
      referenceType: m.referenceType ?? "",
      referenceId: m.referenceId ?? "",
      reason: m.reason ?? "",
      operationId: m.operationId ?? "",
    });
  }
  return rows;
}

export interface FlowTotals {
  receipts: number;
  issues: number;
  transfersIn: number;
  transfersOut: number;
  adjustUp: number;
  adjustDown: number;
  /** receipts + transfersIn + adjustUp */
  inQty: number;
  /** issues + transfersOut + adjustDown */
  outQty: number;
  /** inQty − outQty */
  net: number;
  count: number;
  inferredCount: number;
}

export function emptyFlows(): FlowTotals {
  return { receipts: 0, issues: 0, transfersIn: 0, transfersOut: 0, adjustUp: 0, adjustDown: 0, inQty: 0, outQty: 0, net: 0, count: 0, inferredCount: 0 };
}

function addFlow(t: FlowTotals, r: LedgerRow): void {
  const q = Math.abs(r.signed);
  if (r.flow === "receipt") t.receipts += q;
  else if (r.flow === "issue") t.issues += q;
  else if (r.flow === "transfer_in") t.transfersIn += q;
  else if (r.flow === "transfer_out") t.transfersOut += q;
  else if (r.flow === "adjust_up") t.adjustUp += q;
  else t.adjustDown += q;
  if (r.signed >= 0) t.inQty += q;
  else t.outQty += q;
  t.net += r.signed;
  t.count += 1;
  if (r.inferred) t.inferredCount += 1;
}

export function flowsOf(rows: readonly LedgerRow[]): FlowTotals {
  const t = emptyFlows();
  for (const r of rows) addFlow(t, r);
  t.net = round4(t.net);
  return t;
}

/** Balance at the end of `asOf` (inclusive) from the live balance. */
/**
 * Calendar day of a stored ISO instant in the user's local time zone (D8).
 * `createdAt.slice(0, 10)` is the UTC day: a receipt at 01:00 Cairo time fell
 * on the previous day. Report ranges are local calendar days (DateRangeFilter).
 */
function localDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : isoDateString(d);
}

function balanceAt(current: number, rows: readonly LedgerRow[], asOf: string): number {
  let q = current;
  for (const r of rows) if (r.date > asOf) q -= r.signed;
  return round4(q);
}

function prevDay(iso: string): string {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) - 1, 12));
  return d.toISOString().slice(0, 10);
}

/* ─────────────────────────── Series ─────────────────────────── */

export interface MovementSeriesPoint {
  key: string;
  from: string;
  to: string;
  inQty: number;
  outQty: number;
  receipts: number;
  issues: number;
  transfersIn: number;
  transfersOut: number;
  adjustUp: number;
  adjustDown: number;
  net: number;
  count: number;
  /** Scope quantity at the end of the bucket. */
  closing: number;
}

function seriesOf(rows: readonly LedgerRow[], currentQty: number, from: string, to: string, g: InventoryGranularity): MovementSeriesPoint[] {
  const map = new Map<string, MovementSeriesPoint & { flows: FlowTotals }>();
  for (const key of periodKeysBetween(from, to, g)) {
    const r = parsePeriodKey(key)!;
    map.set(key, { key, from: r.from, to: r.to, inQty: 0, outQty: 0, receipts: 0, issues: 0, transfersIn: 0, transfersOut: 0, adjustUp: 0, adjustDown: 0, net: 0, count: 0, closing: 0, flows: emptyFlows() });
  }
  for (const r of rows) {
    if (r.date < from || r.date > to) continue;
    const p = map.get(periodKeyFor(r.date, g));
    if (p) addFlow(p.flows, r);
  }
  return [...map.values()].map(({ flows, ...p }) => ({
    ...p,
    inQty: flows.inQty,
    outQty: flows.outQty,
    receipts: flows.receipts,
    issues: flows.issues,
    transfersIn: flows.transfersIn,
    transfersOut: flows.transfersOut,
    adjustUp: flows.adjustUp,
    adjustDown: flows.adjustDown,
    net: round4(flows.net),
    count: flows.count,
    closing: balanceAt(currentQty, rows, p.to < to ? p.to : to),
  }));
}

/* ─────────────────────────── Rows ─────────────────────────── */

export type IdleBucket = "d30" | "d90" | "d180" | "older" | "never";
export const IDLE_BUCKETS: readonly IdleBucket[] = ["d30", "d90", "d180", "older", "never"];

export function idleBucketOf(daysIdle: number | null): IdleBucket {
  if (daysIdle == null) return "never";
  if (daysIdle <= 30) return "d30";
  if (daysIdle <= 90) return "d90";
  if (daysIdle <= 180) return "d180";
  return "older";
}

/** One item × warehouse balance line in report currency. */
export interface BalanceLine {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  partNumber: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseNameEn: string;
  warehouseNameAr: string;
  qty: number;
  minStock: number;
  status: StockBalanceStatus;
  unitCost: number | null;
  value: number | null;
  converted: boolean;
  unpriced: "cost" | "fx" | null;
  lastMovementAt: string | null;
  daysIdle: number | null;
  idle: IdleBucket;
}

export interface ItemStockRow {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  partNumber: string;
  qty: number;
  warehouses: number;
  minStock: number;
  status: StockBalanceStatus;
  unitCost: number | null;
  value: number | null;
  converted: boolean;
  /** Share of priced scope value (%). */
  sharePct: number;
  opening: number;
  inQty: number;
  outQty: number;
  issues: number;
  lastMovementAt: string | null;
  daysIdle: number | null;
  /** Issues ÷ average stock in the period; `null` without stock. */
  turnover: number | null;
  /** Days the closing stock lasts at the period issue rate; `null` without issues. */
  daysCover: number | null;
}

export interface WarehouseStockRow {
  warehouseId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  active: boolean;
  skuCount: number;
  qty: number;
  value: number | null;
  sharePct: number;
  lowCount: number;
  outCount: number;
  inQty: number;
  outQty: number;
  movementCount: number;
  lastMovementAt: string | null;
  openCounts: number;
}

export interface ValueTotals {
  /** Priced value in report currency; `null` when nothing is priced. */
  value: number | null;
  pricedLines: number;
  unpricedLines: number;
  /** Lines with a cost only in the other currency and no FX rate. */
  fxMissingLines: number;
  convertedLines: number;
}

export interface InventoryTotals extends ValueTotals {
  skuCount: number;
  totalQty: number;
  warehouseCount: number;
  lowCount: number;
  outCount: number;
  slowCount: number;
  opening: number;
  closing: number;
  flows: FlowTotals;
  turnover: number | null;
  daysCover: number | null;
  /** Days in the period up to today (run-rate base). */
  elapsedDays: number;
  health: { available: number; low: number; out: number };
  idle: Record<IdleBucket, { lines: number; qty: number; value: number }>;
  openCounts: number;
}

/** A stocktaking session in scope with its count summary. */
export interface CountSessionRow {
  session: StocktakingSession;
  lines: number;
  counted: number;
  shortageLines: number;
  surplusLines: number;
  shortageQty: number;
  surplusQty: number;
  postedAdjustments: number;
  completionPct: number;
  open: boolean;
}

const CLOSED_COUNT_STATUSES = new Set(["applied", "cancelled"]);

export function isOpenCount(session: Pick<StocktakingSession, "status">): boolean {
  return !CLOSED_COUNT_STATUSES.has(session.status);
}

function countRow(session: StocktakingSession): CountSessionRow {
  const s = summarizeStocktaking(session);
  return {
    session,
    lines: s.total,
    counted: s.counted,
    shortageLines: s.shortageLines,
    surplusLines: s.surplusLines,
    shortageQty: s.shortageQty,
    surplusQty: s.surplusQty,
    postedAdjustments: s.postedAdjustments,
    completionPct: s.completionPct,
    open: isOpenCount(session),
  };
}

function turnoverOf(issues: number, opening: number, closing: number): number | null {
  const avg = (Math.max(0, opening) + Math.max(0, closing)) / 2;
  return avg > EPS ? round2(issues / avg) : null;
}

function coverOf(closing: number, issues: number, days: number): number | null {
  if (issues <= EPS || days <= 0) return null;
  return Math.round(Math.max(0, closing) / (issues / days));
}

/* ─────────────────────────── Hub report ─────────────────────────── */

export interface InventoryHubReport {
  filters: InventoryReportFilters;
  granularity: InventoryGranularity;
  totals: InventoryTotals;
  series: MovementSeriesPoint[];
  balances: BalanceLine[];
  items: ItemStockRow[];
  warehouses: WarehouseStockRow[];
  /** Ledger lines dated in the period (newest first). */
  movements: LedgerRow[];
  low: LowStockReportRow[];
  slow: SlowMovingRow[];
  fast: FastMovingRow[];
  best: BestSellingRow[];
  transfers: TransferReportRow[];
  receipts: PurchaseReceiptReportRow[];
  variances: StocktakingVarianceReportRow[];
  counts: CountSessionRow[];
  /** Open counts (draft → approved / failed) — editable from the report. */
  openCounts: CountSessionRow[];
  /** Full scope ledger (all dates) — internal re-bucketing. */
  ledger: LedgerRow[];
  currentQty: number;
}

export function buildInventoryHubReport(
  filters: InventoryReportFilters,
  granularity?: InventoryGranularity,
  data: InventoryData = readInventoryData(),
): InventoryHubReport {
  const { from, to, currency } = filters;
  const wh = filters.warehouseId || undefined;
  const period = rangeValue(from, to);
  const today = data.today;
  const elapsedDays = Math.max(0, dayDiff(from, to < today ? to : today) + 1);
  const itemById = new Map(data.items.map((i) => [i.id, i]));
  const whById = new Map(data.warehouses.map((w) => [w.id, w]));

  const ledger = buildLedger(data, { warehouseId: wh });
  const inPeriod = ledger.filter((r) => r.date >= from && r.date <= to);

  // Latest movement per item × warehouse (all dates) for idle age.
  const lastByKey = new Map<string, string>();
  for (const r of ledger) {
    const k = keyOf(r.warehouseId, r.itemId);
    if (!lastByKey.has(k)) lastByKey.set(k, r.createdAt);
  }

  /* Balance lines */
  const balances: BalanceLine[] = [];
  const idle: InventoryTotals["idle"] = {
    d30: { lines: 0, qty: 0, value: 0 },
    d90: { lines: 0, qty: 0, value: 0 },
    d180: { lines: 0, qty: 0, value: 0 },
    older: { lines: 0, qty: 0, value: 0 },
    never: { lines: 0, qty: 0, value: 0 },
  };
  const valueTotals: ValueTotals = { value: null, pricedLines: 0, unpricedLines: 0, fxMissingLines: 0, convertedLines: 0 };
  let valueSum = 0;
  for (const b of data.balances) {
    if (wh && b.warehouseId !== wh) continue;
    const item = itemById.get(b.itemId);
    const w = whById.get(b.warehouseId);
    if (!item || !w) continue;
    const uv = unitValueFor(item, currency, data.egpPerUsd);
    const value = uv ? round2(b.qty * uv.unit) : null;
    const last = lastByKey.get(keyOf(b.warehouseId, b.itemId)) ?? null;
    const daysIdle = last ? Math.max(0, dayDiff(localDay(last), today)) : null;
    const bucket = idleBucketOf(daysIdle);
    if (uv) {
      valueSum += value ?? 0;
      valueTotals.pricedLines += 1;
      if (uv.converted) valueTotals.convertedLines += 1;
    } else {
      valueTotals.unpricedLines += 1;
      if (unpricedReason(item) === "fx") valueTotals.fxMissingLines += 1;
    }
    if (b.qty > 0) {
      idle[bucket].lines += 1;
      idle[bucket].qty += b.qty;
      idle[bucket].value = round2(idle[bucket].value + (value ?? 0));
    }
    balances.push({
      key: `${b.warehouseId}:${b.itemId}`,
      itemId: item.id,
      itemCode: item.itemCode,
      nameEn: item.nameEn || item.nameAr,
      nameAr: item.nameAr || item.nameEn,
      partNumber: (item.partNumber ?? "").trim(),
      warehouseId: w.id,
      warehouseCode: w.code,
      warehouseNameEn: w.nameEn || w.nameAr,
      warehouseNameAr: w.nameAr || w.nameEn,
      qty: b.qty,
      minStock: item.minStock,
      status: stockBalanceStatus(b.qty, item.minStock),
      unitCost: uv?.unit ?? null,
      value,
      converted: uv?.converted ?? false,
      unpriced: uv ? null : unpricedReason(item),
      lastMovementAt: last,
      daysIdle,
      idle: bucket,
    });
  }
  balances.sort((a, b) => a.itemCode.localeCompare(b.itemCode) || a.warehouseCode.localeCompare(b.warehouseCode));
  valueTotals.value = valueTotals.pricedLines > 0 ? round2(valueSum) : null;
  const totalValue = valueTotals.value ?? 0;
  const currentQty = round4(balances.reduce((s, b) => s + b.qty, 0));

  /* Items (consolidated across scope warehouses) */
  const ledgerByItem = new Map<string, LedgerRow[]>();
  for (const r of ledger) {
    const list = ledgerByItem.get(r.itemId) ?? [];
    list.push(r);
    ledgerByItem.set(r.itemId, list);
  }
  const itemIds = new Set<string>([...balances.map((b) => b.itemId), ...inPeriod.map((r) => r.itemId)]);
  const items: ItemStockRow[] = [];
  for (const itemId of itemIds) {
    const item = itemById.get(itemId);
    if (!item) continue;
    const lines = balances.filter((b) => b.itemId === itemId);
    const qty = round4(lines.reduce((s, b) => s + b.qty, 0));
    const rows = ledgerByItem.get(itemId) ?? [];
    const periodRows = rows.filter((r) => r.date >= from && r.date <= to);
    const fl = flowsOf(periodRows);
    const closing = balanceAt(qty, rows, to);
    const opening = balanceAt(qty, rows, prevDay(from));
    const uv = unitValueFor(item, currency, data.egpPerUsd);
    const value = uv ? round2(qty * uv.unit) : null;
    const last = rows[0]?.createdAt ?? null;
    items.push({
      itemId,
      itemCode: item.itemCode,
      nameEn: item.nameEn || item.nameAr,
      nameAr: item.nameAr || item.nameEn,
      partNumber: (item.partNumber ?? "").trim(),
      qty,
      warehouses: lines.filter((b) => b.qty !== 0).length,
      minStock: item.minStock,
      status: stockBalanceStatus(qty, item.minStock),
      unitCost: uv?.unit ?? null,
      value,
      converted: uv?.converted ?? false,
      sharePct: value != null && totalValue > EPS ? round2((value / totalValue) * 100) : 0,
      opening,
      inQty: fl.inQty,
      outQty: fl.outQty,
      issues: fl.issues,
      lastMovementAt: last,
      daysIdle: last ? Math.max(0, dayDiff(localDay(last), today)) : null,
      turnover: turnoverOf(fl.issues, opening, closing),
      daysCover: coverOf(closing, fl.issues, elapsedDays),
    });
  }
  items.sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || b.qty - a.qty || a.itemCode.localeCompare(b.itemCode));

  /* Stocktaking */
  const sessions = data.sessions.filter((s) => (!wh || s.warehouseId === wh) && localDay(s.createdAt) >= from && localDay(s.createdAt) <= to);
  const counts = sessions.map(countRow).sort((a, b) => b.session.createdAt.localeCompare(a.session.createdAt));
  // Open counts are actionable regardless of when they were created.
  const openCounts = data.sessions
    .filter((s) => (!wh || s.warehouseId === wh) && isOpenCount(s))
    .map(countRow)
    .sort((a, b) => b.session.createdAt.localeCompare(a.session.createdAt));

  /* Health / low / slow */
  const low = buildLowStockReport(data.balances, data.warehouses, data.items, { warehouseId: wh });
  const slow = buildSlowMovingReport(data.balances, data.movements, data.warehouses, data.items, {
    period,
    inactivityDays: filters.inactivityDays ?? DEFAULT_INACTIVITY_DAYS,
    warehouseId: wh,
    now: new Date(`${today}T12:00:00`),
  });
  const health = { available: 0, low: 0, out: 0 };
  for (const r of items) {
    if (!balances.some((b) => b.itemId === r.itemId)) continue;
    health[r.status] += 1;
  }
  if (!wh) {
    // EQ-22: company view counts never-stocked items with a minimum as out of stock
    // (zero on hand), the same rule as listLowStockRows, the low-stock table's
    // company rows and the dashboard shortages KPI.
    const stocked = new Set(balances.map((b) => b.itemId));
    for (const item of data.items) {
      if (item.status !== "active" || item.minStock <= 0 || stocked.has(item.id)) continue;
      health.out += 1;
    }
  }

  /* Warehouses */
  const warehouseIds = wh ? [wh] : data.warehouses.map((w) => w.id);
  const warehouses: WarehouseStockRow[] = [];
  for (const id of warehouseIds) {
    const w = whById.get(id);
    if (!w) continue;
    const lines = balances.filter((b) => b.warehouseId === id);
    const rows = inPeriod.filter((r) => r.warehouseId === id);
    const fl = flowsOf(rows);
    const priced = lines.filter((b) => b.value != null);
    const value = priced.length > 0 ? round2(priced.reduce((s, b) => s + (b.value ?? 0), 0)) : null;
    const last = ledger.find((r) => r.warehouseId === id)?.createdAt ?? null;
    warehouses.push({
      warehouseId: id,
      code: w.code,
      nameEn: w.nameEn || w.nameAr,
      nameAr: w.nameAr || w.nameEn,
      active: w.status === "active",
      skuCount: lines.filter((b) => b.qty !== 0).length,
      qty: round4(lines.reduce((s, b) => s + b.qty, 0)),
      value,
      sharePct: value != null && totalValue > EPS ? round2((value / totalValue) * 100) : 0,
      lowCount: low.filter((r) => r.warehouseId === id && r.status === "low").length,
      outCount: low.filter((r) => r.warehouseId === id && r.status === "out").length,
      inQty: fl.inQty,
      outQty: fl.outQty,
      movementCount: fl.count,
      lastMovementAt: last,
      openCounts: openCounts.filter((c) => c.session.warehouseId === id).length,
    });
  }
  warehouses.sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || b.qty - a.qty || a.code.localeCompare(b.code));

  /* Totals */
  const flows = flowsOf(inPeriod);
  const closing = balanceAt(currentQty, ledger, to);
  const opening = balanceAt(currentQty, ledger, prevDay(from));
  const g = granularity ?? autoGranularity(from, to);
  const totals: InventoryTotals = {
    ...valueTotals,
    skuCount: new Set(balances.filter((b) => b.qty !== 0).map((b) => b.itemId)).size,
    totalQty: currentQty,
    warehouseCount: new Set(balances.filter((b) => b.qty !== 0).map((b) => b.warehouseId)).size,
    // Item-level, so the KPI agrees with the stock-health donut (warehouse lines stay in `low`).
    lowCount: health.low + health.out,
    outCount: health.out,
    slowCount: slow.filter((r) => r.classification === "slow").length,
    opening,
    closing,
    flows,
    turnover: turnoverOf(flows.issues, opening, closing),
    daysCover: coverOf(closing, flows.issues, elapsedDays),
    elapsedDays,
    health,
    idle,
    openCounts: openCounts.length,
  };

  return {
    filters,
    granularity: g,
    totals,
    series: seriesOf(ledger, currentQty, from, to, g),
    balances,
    items,
    warehouses,
    movements: inPeriod,
    low,
    slow,
    fast: buildFastMovingReport(data.movements, data.balances, data.warehouses, data.items, {
      period,
      warehouseId: wh,
      mode: filters.fastMode ?? "issue",
    }),
    best: buildBestSellingReport(data.items, { netSoldByItem: netSoldQuantityByItem({ warehouseId: wh, fromIso: from, toIso: to }) }),
    transfers: buildTransferReport(data.movements, data.warehouses, data.items, { period, warehouseId: wh }),
    receipts: buildPurchaseReceiptReport({ period, warehouseId: wh }),
    variances: buildStocktakingVarianceReport(data.sessions, { period, warehouseId: wh, varianceType: "any" }),
    counts,
    openCounts,
    ledger,
    currentQty,
  };
}

/** Re-bucket an existing report without re-reading stores. */
export function inventorySeriesFor(report: InventoryHubReport, g: InventoryGranularity): MovementSeriesPoint[] {
  if (g === report.granularity) return report.series;
  return seriesOf(report.ledger, report.currentQty, report.filters.from, report.filters.to, g);
}

/** Adjustment movements in the period (manual + stocktaking), with direction. */
export function adjustmentRows(report: InventoryHubReport): LedgerRow[] {
  return report.movements.filter((r) => r.type === "adjustment");
}


/* ─────────────────────────── Item report ─────────────────────────── */

export interface ItemWarehouseRow {
  warehouseId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  qty: number;
  sharePct: number;
  status: StockBalanceStatus;
  value: number | null;
  opening: number;
  closing: number;
  inQty: number;
  outQty: number;
  lastMovementAt: string | null;
}

export interface InventoryItemReport {
  itemId: string;
  item: CatalogItem | undefined;
  filters: InventoryReportFilters;
  granularity: InventoryGranularity;
  unitCost: number | null;
  converted: boolean;
  unpriced: "cost" | "fx" | null;
  qty: number;
  value: number | null;
  minStock: number;
  status: StockBalanceStatus;
  opening: number;
  closing: number;
  flows: FlowTotals;
  turnover: number | null;
  daysCover: number | null;
  avgDailyIssue: number;
  elapsedDays: number;
  lastMovementAt: string | null;
  lastInboundAt: string | null;
  lastIssueAt: string | null;
  daysIdle: number | null;
  slowClass: SlowMovingClass | null;
  warehouses: ItemWarehouseRow[];
  series: MovementSeriesPoint[];
  /** Ledger lines in the period, newest first. */
  ledger: LedgerRow[];
  fullLedger: LedgerRow[];
  transfers: TransferReportRow[];
  counts: StocktakingItemHistoryRow[];
  /** Posted sales − posted returns in the period (units). */
  netSold: number;
  hasHistory: boolean;
}

export function buildInventoryItemReport(
  itemId: string,
  filters: InventoryReportFilters,
  granularity?: InventoryGranularity,
  data: InventoryData = readInventoryData(),
): InventoryItemReport {
  const { from, to, currency } = filters;
  const wh = filters.warehouseId || undefined;
  const today = data.today;
  const item = data.items.find((i) => i.id === itemId);
  const elapsedDays = Math.max(0, dayDiff(from, to < today ? to : today) + 1);
  const full = buildLedger(data, { itemId, warehouseId: wh });
  const inPeriod = full.filter((r) => r.date >= from && r.date <= to);
  const scopeBalances = data.balances.filter((b) => b.itemId === itemId && (!wh || b.warehouseId === wh));
  const qty = round4(scopeBalances.reduce((s, b) => s + b.qty, 0));
  const uv = unitValueFor(item, currency, data.egpPerUsd);
  const flows = flowsOf(inPeriod);
  const opening = balanceAt(qty, full, prevDay(from));
  const closing = balanceAt(qty, full, to);
  const minStock = item?.minStock ?? 0;

  const whIds = new Set<string>([...scopeBalances.map((b) => b.warehouseId), ...full.map((r) => r.warehouseId)]);
  const warehouses: ItemWarehouseRow[] = [];
  for (const id of whIds) {
    const w = data.warehouses.find((x) => x.id === id);
    const bq = scopeBalances.find((b) => b.warehouseId === id)?.qty ?? 0;
    const rows = full.filter((r) => r.warehouseId === id);
    const fl = flowsOf(rows.filter((r) => r.date >= from && r.date <= to));
    warehouses.push({
      warehouseId: id,
      code: w?.code ?? id,
      nameEn: w?.nameEn || w?.nameAr || id,
      nameAr: w?.nameAr || w?.nameEn || id,
      qty: bq,
      sharePct: qty > EPS ? round2((bq / qty) * 100) : 0,
      status: stockBalanceStatus(bq, minStock),
      value: uv ? round2(bq * uv.unit) : null,
      opening: balanceAt(bq, rows, prevDay(from)),
      closing: balanceAt(bq, rows, to),
      inQty: fl.inQty,
      outQty: fl.outQty,
      lastMovementAt: rows[0]?.createdAt ?? null,
    });
  }
  warehouses.sort((a, b) => b.qty - a.qty || a.code.localeCompare(b.code));

  const last = full[0]?.createdAt ?? null;
  const lastInbound = full.find((r) => r.signed > 0)?.createdAt ?? null;
  const lastIssue = full.find((r) => r.flow === "issue")?.createdAt ?? null;
  const daysIdle = last ? Math.max(0, dayDiff(localDay(last), today)) : null;
  const inactivity = filters.inactivityDays ?? DEFAULT_INACTIVITY_DAYS;
  const slowClass: SlowMovingClass | null =
    scopeBalances.length === 0 ? null : last == null ? "no_history" : daysIdle != null && daysIdle >= inactivity ? "slow" : inPeriod.length === 0 ? "no_movement_in_period" : "active";
  const g = granularity ?? autoGranularity(from, to);
  const sessions = data.sessions.filter((s) => !wh || s.warehouseId === wh);

  return {
    itemId,
    item,
    filters,
    granularity: g,
    unitCost: uv?.unit ?? null,
    converted: uv?.converted ?? false,
    unpriced: uv ? null : unpricedReason(item),
    qty,
    value: uv ? round2(qty * uv.unit) : null,
    minStock,
    status: stockBalanceStatus(qty, minStock),
    opening,
    closing,
    flows,
    turnover: turnoverOf(flows.issues, opening, closing),
    daysCover: coverOf(closing, flows.issues, elapsedDays),
    avgDailyIssue: elapsedDays > 0 ? round2(flows.issues / elapsedDays) : 0,
    elapsedDays,
    lastMovementAt: last,
    lastInboundAt: lastInbound,
    lastIssueAt: lastIssue,
    daysIdle,
    slowClass,
    warehouses,
    series: seriesOf(full, qty, from, to, g),
    ledger: inPeriod,
    fullLedger: full,
    transfers: buildTransferReport(data.movements, data.warehouses, data.items, { period: rangeValue(from, to), warehouseId: wh, itemId }),
    counts: buildStocktakingItemHistoryReport(sessions, { itemId }),
    netSold: netSoldQuantityByItem({ warehouseId: wh, fromIso: from, toIso: to }).get(itemId) ?? 0,
    hasHistory: full.length > 0 || scopeBalances.length > 0,
  };
}

/** Re-bucket an item report's series. */
export function itemSeriesFor(report: InventoryItemReport, g: InventoryGranularity): MovementSeriesPoint[] {
  if (g === report.granularity) return report.series;
  return seriesOf(report.fullLedger, report.qty, report.filters.from, report.filters.to, g);
}

/** Period-over-period change in %, `null` when the base is zero. */
export function changePct(current: number, previous: number): number | null {
  if (Math.abs(previous) < EPS) return null;
  return round2(((current - previous) / Math.abs(previous)) * 100);
}
