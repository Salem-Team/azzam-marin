/**
 * Warehouses hub + record projections (Annex 01 §5 "إدارة المخازن والمخزون").
 *
 * Read-only over the browser stock ledger (`inventory-stock-store`):
 * - Quantities come only from ledger balances — never CatalogItem.qtyOnHand.
 * - Each StockMovement row belongs to exactly one warehouse (`warehouseId`).
 *   A transfer posts `transfer_out` at the source and `transfer_in` at the
 *   destination, so warehouse scoping uses `warehouseId` only (no double count).
 * - Value = ledger qty × current catalog cost (estimate, same basis as
 *   `buildInventoryValueReport`). Not FIFO / weighted average / landed cost.
 */

import {
  buildWarehouseLowStockRows,
  signedQtyFromMovement,
  stockBalanceStatus,
  type StockBalanceStatus,
  type WarehouseLowStockRow,
} from "@/lib/inventory-overview";
import type { StockMovement, StockMovementType } from "@/lib/inventory-stock-store";
import {
  classifyWarehouseStockBand,
  type WarehouseStockBand,
} from "@/lib/warehouses/warehouse-details";
import type { CatalogItem, ItemTypeId } from "@/types/catalog";
import type { WarehouseRecord, WarehouseStockBalance } from "@/types/warehouse";

export interface HubPeriod {
  /** Inclusive ISO date (YYYY-MM-DD). */
  from: string;
  /** Inclusive ISO date (YYYY-MM-DD). */
  to: string;
}

export type MovementKindGroup = "receipt" | "issue" | "transfer" | "adjustment";

export function movementGroup(type: StockMovementType): MovementKindGroup {
  if (type === "transfer_in" || type === "transfer_out") return "transfer";
  return type;
}

function inPeriod(iso: string, period: HubPeriod | null): boolean {
  if (!period) return true;
  const day = iso.slice(0, 10);
  return day >= period.from && day <= period.to;
}

function positiveCost(v: number | null | undefined): number | null {
  return v != null && Number.isFinite(v) && v > 0 ? v : null;
}

/* ─────────────────────────── Trend buckets ─────────────────────────── */

function dayDiff(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function trendKeys(from: string, to: string): { bucket: "day" | "month"; keys: string[] } {
  const span = Math.max(0, dayDiff(from, to));
  if (span <= 45) {
    const keys: string[] = [];
    const start = Date.parse(`${from}T00:00:00Z`);
    for (let i = 0; i <= span; i += 1) {
      keys.push(new Date(start + i * 86_400_000).toISOString().slice(0, 10));
    }
    return { bucket: "day", keys };
  }
  const keys: string[] = [];
  let [y, m] = from.split("-").map(Number) as [number, number];
  const [ty, tm] = to.split("-").map(Number) as [number, number];
  while (y < ty || (y === ty && m <= tm)) {
    keys.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return { bucket: "month", keys };
}

export interface FlowPoint {
  key: string;
  inbound: number;
  outbound: number;
  net: number;
}

/**
 * Inbound / outbound quantity per bucket.
 * `includeTransfers: false` → company view (transfers are internal and net to zero).
 */
export function buildFlowTrend(
  movements: readonly StockMovement[],
  period: HubPeriod,
  opts: { includeTransfers: boolean; warehouseId?: string },
): { bucket: "day" | "month"; points: FlowPoint[] } {
  const { bucket, keys } = trendKeys(period.from, period.to);
  const map = new Map<string, FlowPoint>(keys.map((k) => [k, { key: k, inbound: 0, outbound: 0, net: 0 }]));
  for (const m of movements) {
    if (opts.warehouseId && m.warehouseId !== opts.warehouseId) continue;
    if (!opts.includeTransfers && movementGroup(m.type) === "transfer") continue;
    if (!inPeriod(m.createdAt, period)) continue;
    const key = bucket === "day" ? m.createdAt.slice(0, 10) : m.createdAt.slice(0, 7);
    const slot = map.get(key);
    if (!slot) continue;
    const signed = signedQtyFromMovement(m);
    if (signed >= 0) slot.inbound += signed;
    else slot.outbound += -signed;
  }
  const points = keys.map((k) => {
    const p = map.get(k)!;
    return { ...p, net: p.inbound - p.outbound };
  });
  return { bucket, points };
}

/* ─────────────────────────── Hub ─────────────────────────── */

export interface WarehouseHealth {
  healthy: number;
  low: number;
  out: number;
}

export interface WarehouseHubRow {
  warehouse: WarehouseRecord;
  /** Ledger lines with a known catalog item. */
  distinctItems: number;
  totalQty: number;
  valueUsd: number | null;
  valueEgp: number | null;
  health: WarehouseHealth;
  /** Share of company on-hand qty (0–1). */
  qtyShare: number;
  lastMovementAt: string | null;
  periodIn: number;
  periodOut: number;
  periodMovements: number;
}

export interface TransferPair {
  id: string;
  at: string;
  itemId: string;
  qty: number;
  fromWarehouseId: string;
  toWarehouseId: string;
  referenceId: string | null;
  /** Transfer document id for `/stock-transfers/[id]` (see `transferDocumentId`). */
  documentId: string;
}

export interface WarehousesHubReport {
  rows: WarehouseHubRow[];
  totals: {
    warehouses: number;
    active: number;
    inactive: number;
    /** Distinct catalog items with any ledger line (qty may be 0). */
    stockedItems: number;
    lines: number;
    totalQty: number;
    valueUsd: number | null;
    valueEgp: number | null;
    low: number;
    out: number;
    negativeLines: number;
    periodIn: number;
    periodOut: number;
    periodMovements: number;
    periodTransfers: number;
  };
  byGroup: Record<MovementKindGroup, number>;
  trend: FlowPoint[];
  trendBucket: "day" | "month";
  attention: WarehouseLowStockRow[];
  recentMovements: StockMovement[];
  transfers: TransferPair[];
}

/**
 * Transfer document id: batch `referenceId` for `transfer-batch` lines, else the pair key
 * (`operationId` without the `:out` / `:in` suffix), else the movement id.
 */
export function transferDocumentId(m: StockMovement): string {
  if (m.referenceType === "transfer-batch" && m.referenceId) return m.referenceId;
  if (m.operationId) return m.operationId.replace(/:(out|in)$/, "");
  return m.id;
}

export function buildWarehousesHub(input: {
  warehouses: readonly WarehouseRecord[];
  balances: readonly WarehouseStockBalance[];
  movements: readonly StockMovement[];
  items: readonly CatalogItem[];
  period: HubPeriod;
}): WarehousesHubReport {
  const { warehouses, balances, movements, items, period } = input;
  const itemsById = new Map(items.map((i) => [i.id, i] as const));
  const whIds = new Set(warehouses.map((w) => w.id));

  const perWh = new Map<string, Omit<WarehouseHubRow, "warehouse" | "qtyShare">>();
  for (const w of warehouses) {
    perWh.set(w.id, {
      distinctItems: 0,
      totalQty: 0,
      valueUsd: null,
      valueEgp: null,
      health: { healthy: 0, low: 0, out: 0 },
      lastMovementAt: null,
      periodIn: 0,
      periodOut: 0,
      periodMovements: 0,
    });
  }

  const stockedItems = new Set<string>();
  let lines = 0;
  let negativeLines = 0;
  for (const b of balances) {
    const acc = perWh.get(b.warehouseId);
    const item = itemsById.get(b.itemId);
    if (!acc || !item) continue;
    lines += 1;
    stockedItems.add(b.itemId);
    if (b.qty < 0) negativeLines += 1;
    acc.distinctItems += 1;
    acc.totalQty += b.qty;
    const status = stockBalanceStatus(b.qty, item.minStock);
    if (status === "available") acc.health.healthy += 1;
    else acc.health[status] += 1;
    const usd = positiveCost(item.costUsd);
    const egp = positiveCost(item.costEgp);
    if (usd != null) acc.valueUsd = (acc.valueUsd ?? 0) + b.qty * usd;
    if (egp != null) acc.valueEgp = (acc.valueEgp ?? 0) + b.qty * egp;
  }

  const byGroup: Record<MovementKindGroup, number> = { receipt: 0, issue: 0, transfer: 0, adjustment: 0 };
  const recent: StockMovement[] = [];
  const transfers: TransferPair[] = [];
  let periodIn = 0;
  let periodOut = 0;
  let periodMovements = 0;

  for (const m of movements) {
    const acc = perWh.get(m.warehouseId);
    if (acc && (!acc.lastMovementAt || m.createdAt > acc.lastMovementAt)) acc.lastMovementAt = m.createdAt;
    if (!inPeriod(m.createdAt, period)) continue;
    const signed = signedQtyFromMovement(m);
    if (acc) {
      acc.periodMovements += 1;
      if (signed >= 0) acc.periodIn += signed;
      else acc.periodOut += -signed;
    }
    const group = movementGroup(m.type);
    // Transfers post two rows; count the business event once (the outbound leg).
    if (group === "transfer") {
      if (m.type === "transfer_out") {
        byGroup.transfer += 1;
        periodMovements += 1;
        transfers.push({
          id: m.id,
          at: m.createdAt,
          itemId: m.itemId,
          qty: Math.abs(m.qty),
          fromWarehouseId: m.warehouseId,
          toWarehouseId: m.toWarehouseId ?? "",
          referenceId: m.referenceId ?? null,
          documentId: transferDocumentId(m),
        });
      }
    } else {
      byGroup[group] += 1;
      periodMovements += 1;
      if (signed >= 0) periodIn += signed;
      else periodOut += -signed;
    }
    if (whIds.has(m.warehouseId)) recent.push(m);
  }

  const totalQty = [...perWh.values()].reduce((s, r) => s + r.totalQty, 0);
  const rows: WarehouseHubRow[] = warehouses.map((w) => {
    const acc = perWh.get(w.id)!;
    return { warehouse: w, ...acc, qtyShare: totalQty > 0 ? Math.max(0, acc.totalQty) / totalQty : 0 };
  });

  let valueUsd: number | null = null;
  let valueEgp: number | null = null;
  for (const r of rows) {
    if (r.valueUsd != null) valueUsd = (valueUsd ?? 0) + r.valueUsd;
    if (r.valueEgp != null) valueEgp = (valueEgp ?? 0) + r.valueEgp;
  }

  const attention = buildWarehouseLowStockRows(balances, warehouses, items).sort(
    (a, b) => (a.status === b.status ? b.shortagePct - a.shortagePct : a.status === "out" ? -1 : 1),
  );

  const { bucket, points } = buildFlowTrend(movements, period, { includeTransfers: false });

  return {
    rows,
    totals: {
      warehouses: warehouses.length,
      active: warehouses.filter((w) => w.status === "active").length,
      inactive: warehouses.filter((w) => w.status !== "active").length,
      stockedItems: stockedItems.size,
      lines,
      totalQty,
      valueUsd,
      valueEgp,
      low: rows.reduce((s, r) => s + r.health.low, 0),
      out: rows.reduce((s, r) => s + r.health.out, 0),
      negativeLines,
      periodIn,
      periodOut,
      periodMovements,
      periodTransfers: byGroup.transfer,
    },
    byGroup,
    trend: points,
    trendBucket: bucket,
    attention,
    recentMovements: recent.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8),
    transfers: transfers.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6),
  };
}

/* ─────────────────────────── Record page ─────────────────────────── */

export interface WarehouseStockRow {
  key: string;
  item: CatalogItem;
  qty: number;
  minStock: number;
  status: StockBalanceStatus;
  band: WarehouseStockBand;
  /** qty ÷ minStock (null when no minimum is set). */
  coverage: number | null;
  valueUsd: number | null;
  valueEgp: number | null;
  lastMovedAt: string | null;
  updatedAt: string;
}

export interface WarehouseMovementRow {
  movement: StockMovement;
  group: MovementKindGroup;
  signedQty: number;
  /** Other side of a transfer, when known. */
  counterpartyWarehouseId: string | null;
}

export interface WarehouseProfile {
  stock: WarehouseStockRow[];
  movements: WarehouseMovementRow[];
  totals: {
    totalQty: number;
    distinctItems: number;
    valueUsd: number | null;
    valueEgp: number | null;
    pricedLines: number;
    unpricedLines: number;
    low: number;
    out: number;
    near: number;
    stagnant: number;
    healthy: number;
  };
  window: {
    days: number;
    inbound: number;
    outbound: number;
    movements: number;
  };
  byGroup: Record<MovementKindGroup, number>;
  byType: Array<{ id: ItemTypeId | "unknown"; lines: number; qty: number }>;
  lastMovementAt: string | null;
  trend: FlowPoint[];
  trendBucket: "day" | "month";
}

function isoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Pair transfer legs: `transfer_in` rows don't store the source, so match the
 * outbound leg by operation id (`…:out` ↔ `…:in`) or reference + item + qty.
 */
function transferCounterparty(m: StockMovement, all: readonly StockMovement[]): string | null {
  if (m.type === "transfer_out") return m.toWarehouseId ?? null;
  if (m.type !== "transfer_in") return null;
  if (m.operationId?.endsWith(":in")) {
    const outOp = `${m.operationId.slice(0, -3)}:out`;
    const hit = all.find((x) => x.operationId === outOp);
    if (hit) return hit.warehouseId;
  }
  const hit = all.find(
    (x) =>
      x.type === "transfer_out" &&
      x.toWarehouseId === m.warehouseId &&
      x.itemId === m.itemId &&
      x.qty === m.qty &&
      (x.referenceId ?? "") === (m.referenceId ?? "") &&
      Math.abs(Date.parse(x.createdAt) - Date.parse(m.createdAt)) < 60_000,
  );
  return hit?.warehouseId ?? null;
}

export function buildWarehouseProfile(input: {
  warehouseId: string;
  balances: readonly WarehouseStockBalance[];
  movements: readonly StockMovement[];
  items: readonly CatalogItem[];
  nowMs?: number;
  /** Activity window for the KPI strip (record pages carry no date filter). */
  windowDays?: number;
  /** Months shown in the record flow chart. */
  trendMonths?: number;
}): WarehouseProfile {
  const { warehouseId, balances, movements, items } = input;
  const nowMs = input.nowMs ?? Date.now();
  const windowDays = input.windowDays ?? 30;
  const trendMonths = input.trendMonths ?? 6;
  const itemsById = new Map(items.map((i) => [i.id, i] as const));

  const scoped = movements
    .filter((m) => m.warehouseId === warehouseId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const lastMoved = new Map<string, string>();
  for (const m of scoped) {
    if (!lastMoved.has(m.itemId)) lastMoved.set(m.itemId, m.createdAt);
  }

  const totals: WarehouseProfile["totals"] = {
    totalQty: 0,
    distinctItems: 0,
    valueUsd: null,
    valueEgp: null,
    pricedLines: 0,
    unpricedLines: 0,
    low: 0,
    out: 0,
    near: 0,
    stagnant: 0,
    healthy: 0,
  };
  const typeMap = new Map<ItemTypeId | "unknown", { id: ItemTypeId | "unknown"; lines: number; qty: number }>();
  const stock: WarehouseStockRow[] = [];

  for (const b of balances) {
    if (b.warehouseId !== warehouseId) continue;
    const item = itemsById.get(b.itemId);
    if (!item) continue;
    const last = lastMoved.get(b.itemId) ?? null;
    const status = stockBalanceStatus(b.qty, item.minStock);
    const band = classifyWarehouseStockBand(b.qty, item.minStock, last, nowMs);
    const usd = positiveCost(item.costUsd);
    const egp = positiveCost(item.costEgp);
    const valueUsd = usd != null ? b.qty * usd : null;
    const valueEgp = egp != null ? b.qty * egp : null;
    stock.push({
      key: `${b.warehouseId}:${b.itemId}`,
      item,
      qty: b.qty,
      minStock: item.minStock,
      status,
      band,
      coverage: item.minStock > 0 ? b.qty / item.minStock : null,
      valueUsd,
      valueEgp,
      lastMovedAt: last,
      updatedAt: b.updatedAt,
    });
    totals.totalQty += b.qty;
    totals.distinctItems += 1;
    totals[band] += 1;
    if (valueUsd != null) totals.valueUsd = (totals.valueUsd ?? 0) + valueUsd;
    if (valueEgp != null) totals.valueEgp = (totals.valueEgp ?? 0) + valueEgp;
    if (valueUsd != null || valueEgp != null) totals.pricedLines += 1;
    else totals.unpricedLines += 1;
    const t = typeMap.get(item.itemType) ?? { id: item.itemType, lines: 0, qty: 0 };
    t.lines += 1;
    t.qty += b.qty;
    typeMap.set(item.itemType, t);
  }

  const windowFrom = isoDay(nowMs - (windowDays - 1) * 86_400_000);
  const today = isoDay(nowMs);
  const windowPeriod = { from: windowFrom, to: today };
  const byGroup: Record<MovementKindGroup, number> = { receipt: 0, issue: 0, transfer: 0, adjustment: 0 };
  const window = { days: windowDays, inbound: 0, outbound: 0, movements: 0 };

  const rows: WarehouseMovementRow[] = scoped.map((m) => {
    const signedQty = signedQtyFromMovement(m);
    const group = movementGroup(m.type);
    byGroup[group] += 1;
    if (inPeriod(m.createdAt, windowPeriod)) {
      window.movements += 1;
      if (signedQty >= 0) window.inbound += signedQty;
      else window.outbound += -signedQty;
    }
    return { movement: m, group, signedQty, counterpartyWarehouseId: transferCounterparty(m, movements) };
  });

  const now = new Date(nowMs);
  const startMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (trendMonths - 1), 1));
  const { bucket, points } = buildFlowTrend(
    scoped,
    { from: startMonth.toISOString().slice(0, 10), to: today },
    { includeTransfers: true, warehouseId },
  );

  return {
    stock: stock.sort((a, b) => a.item.itemCode.localeCompare(b.item.itemCode)),
    movements: rows,
    totals,
    window,
    byGroup,
    byType: [...typeMap.values()].sort((a, b) => b.lines - a.lines),
    lastMovementAt: scoped[0]?.createdAt ?? null,
    trend: points,
    trendBucket: bucket,
  };
}
