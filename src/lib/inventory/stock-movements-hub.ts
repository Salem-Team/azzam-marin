/**
 * Stock movements hub + movement record projections (Annex 01 §5 —
 * "حركة الصنف" / "تقرير حركة المخزون").
 *
 * Read-only over the browser stock ledger:
 * - A movement belongs to exactly one warehouse (`warehouseId`). Transfers post
 *   a `transfer_out` leg at the source and a `transfer_in` leg at the
 *   destination; company-level inbound/outbound excludes both legs (internal).
 * - Balance before/after is anchored on the CURRENT ledger balance of the
 *   (warehouse, item) pair and walked backwards through newer movements, so it
 *   stays correct when opening stock was seeded without movements.
 * - Adjustment direction comes from `signedQtyFromMovement` (reason/reference
 *   heuristics) — the stored qty is absolute.
 * - Value = |qty| × current catalog cost: an estimate, not a costing method.
 */

import { signedQtyFromMovement } from "@/lib/inventory-overview";
import type { StockMovement, StockMovementType } from "@/lib/inventory-stock-store";
import {
  buildFlowTrend,
  movementGroup,
  type FlowPoint,
  type HubPeriod,
  type MovementKindGroup,
} from "@/lib/warehouses/warehouses-hub";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord, WarehouseStockBalance } from "@/types/warehouse";

export const MOVEMENT_TYPES: readonly StockMovementType[] = [
  "receipt",
  "issue",
  "transfer_out",
  "transfer_in",
  "adjustment",
];

export const MOVEMENT_GROUPS: readonly MovementKindGroup[] = ["receipt", "issue", "transfer", "adjustment"];

function inPeriod(iso: string, period: HubPeriod | null): boolean {
  if (!period) return true;
  const day = iso.slice(0, 10);
  return day >= period.from && day <= period.to;
}

function positiveCost(v: number | null | undefined): number | null {
  return v != null && Number.isFinite(v) && v > 0 ? v : null;
}

function byNewest(a: StockMovement, b: StockMovement): number {
  const t = b.createdAt.localeCompare(a.createdAt);
  return t !== 0 ? t : b.id.localeCompare(a.id);
}

const pairKey = (warehouseId: string, itemId: string) => `${warehouseId}\u0000${itemId}`;

/* ─────────────────────────── Balance trail ─────────────────────────── */

export interface BalancePoint {
  before: number;
  after: number;
}

/**
 * Balance before/after for every movement, anchored on current balances.
 * Movements whose (warehouse, item) has no balance row anchor at 0.
 */
export function buildBalanceTrail(
  movements: readonly StockMovement[],
  balances: readonly WarehouseStockBalance[],
): Map<string, BalancePoint> {
  const current = new Map<string, number>();
  for (const b of balances) current.set(pairKey(b.warehouseId, b.itemId), b.qty);
  const running = new Map<string, number>();
  const out = new Map<string, BalancePoint>();
  for (const m of [...movements].sort(byNewest)) {
    const key = pairKey(m.warehouseId, m.itemId);
    const after = running.has(key) ? running.get(key)! : (current.get(key) ?? 0);
    const before = after - signedQtyFromMovement(m);
    out.set(m.id, { before, after });
    running.set(key, before);
  }
  return out;
}

/* ─────────────────────────── Transfer pairing ─────────────────────────── */

/** Transfer document id used by `/stock-transfers/[id]`. */
export function transferDocumentId(m: StockMovement): string | null {
  if (m.type !== "transfer_out" && m.type !== "transfer_in") return null;
  if (m.referenceType === "transfer-batch" && m.referenceId) return m.referenceId;
  if (m.operationId) return m.operationId.replace(/:(out|in)$/, "");
  return m.id;
}

/** Find the opposite leg of a transfer movement. */
export function findTransferCounterpart(
  m: StockMovement,
  movements: readonly StockMovement[],
): StockMovement | null {
  if (m.type !== "transfer_out" && m.type !== "transfer_in") return null;
  const wanted: StockMovementType = m.type === "transfer_out" ? "transfer_in" : "transfer_out";
  if (m.operationId && /:(out|in)$/.test(m.operationId)) {
    const op = m.operationId.replace(/:(out|in)$/, wanted === "transfer_in" ? ":in" : ":out");
    const hit = movements.find((x) => x.operationId === op && x.type === wanted);
    if (hit) return hit;
  }
  const t = Date.parse(m.createdAt);
  return (
    movements.find((x) => {
      if (x.type !== wanted || x.itemId !== m.itemId || Math.abs(x.qty) !== Math.abs(m.qty)) return false;
      if ((x.referenceId ?? "") !== (m.referenceId ?? "")) return false;
      if (Math.abs(Date.parse(x.createdAt) - t) > 5_000) return false;
      // out.toWarehouseId points at the destination; the in-leg lives there.
      if (m.type === "transfer_out" && m.toWarehouseId && x.warehouseId !== m.toWarehouseId) return false;
      if (m.type === "transfer_in" && x.toWarehouseId && x.toWarehouseId !== m.warehouseId) return false;
      return true;
    }) ?? null
  );
}

/** Warehouse on the other side of a transfer leg, when it can be determined. */
export function counterpartyWarehouseId(m: StockMovement, movements: readonly StockMovement[]): string | null {
  if (m.type === "transfer_out" && m.toWarehouseId) return m.toWarehouseId;
  if (m.type !== "transfer_out" && m.type !== "transfer_in") return null;
  return findTransferCounterpart(m, movements)?.warehouseId ?? null;
}

/* ─────────────────────────── Ledger rows ─────────────────────────── */

export interface LedgerRow {
  movement: StockMovement;
  group: MovementKindGroup;
  signedQty: number;
  before: number;
  after: number;
  counterpartyWarehouseId: string | null;
  valueUsd: number | null;
  valueEgp: number | null;
}

export interface LedgerFilters {
  period?: HubPeriod | null;
  group?: MovementKindGroup | "all";
  warehouseId?: string;
  itemId?: string;
  query?: string;
}

export function buildLedgerRows(input: {
  movements: readonly StockMovement[];
  balances: readonly WarehouseStockBalance[];
  items: readonly CatalogItem[];
  warehouses?: readonly WarehouseRecord[];
  filters?: LedgerFilters;
  trail?: Map<string, BalancePoint>;
}): LedgerRow[] {
  const { movements, items, filters = {} } = input;
  const trail = input.trail ?? buildBalanceTrail(movements, input.balances);
  const itemsById = new Map(items.map((i) => [i.id, i] as const));
  const whById = new Map((input.warehouses ?? []).map((w) => [w.id, w] as const));
  const q = (filters.query ?? "").trim().toLowerCase();
  const rows: LedgerRow[] = [];
  for (const m of [...movements].sort(byNewest)) {
    if (!inPeriod(m.createdAt, filters.period ?? null)) continue;
    const group = movementGroup(m.type);
    if (filters.group && filters.group !== "all" && group !== filters.group) continue;
    if (filters.warehouseId && m.warehouseId !== filters.warehouseId) continue;
    if (filters.itemId && m.itemId !== filters.itemId) continue;
    const item = itemsById.get(m.itemId);
    if (q) {
      const wh = whById.get(m.warehouseId);
      const hay = [
        m.id,
        m.itemId,
        m.referenceId,
        m.referenceType,
        m.reason,
        m.operationId,
        item?.itemCode,
        item?.nameEn,
        item?.nameAr,
        item?.partNumber,
        item?.oemNumber,
        item?.barcode,
        wh?.code,
        wh?.nameEn,
        wh?.nameAr,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) continue;
    }
    const signedQty = signedQtyFromMovement(m);
    const bp = trail.get(m.id) ?? { before: 0, after: signedQty };
    const usd = positiveCost(item?.costUsd);
    const egp = positiveCost(item?.costEgp);
    rows.push({
      movement: m,
      group,
      signedQty,
      before: bp.before,
      after: bp.after,
      counterpartyWarehouseId: counterpartyWarehouseId(m, movements),
      valueUsd: usd != null ? Math.abs(m.qty) * usd : null,
      valueEgp: egp != null ? Math.abs(m.qty) * egp : null,
    });
  }
  return rows;
}

/* ─────────────────────────── Hub ─────────────────────────── */

export interface MovementsHubWarehouseRow {
  warehouseId: string;
  movements: number;
  inbound: number;
  outbound: number;
  lastAt: string | null;
}

export interface MovementsHubItemRow {
  itemId: string;
  movements: number;
  inbound: number;
  outbound: number;
}

export interface MovementsHubReport {
  totals: {
    movements: number;
    /** Receipts + positive adjustments (transfers excluded). */
    inbound: number;
    /** Issues + negative adjustments (transfers excluded). */
    outbound: number;
    net: number;
    /** Transfer documents (counted once, by out-leg). */
    transfers: number;
    transferQty: number;
    adjustments: number;
    adjustUp: number;
    adjustDown: number;
    receipts: number;
    issues: number;
    items: number;
    warehouses: number;
  };
  byType: Record<StockMovementType, { count: number; qty: number }>;
  trend: FlowPoint[];
  trendBucket: "day" | "month";
  byWarehouse: MovementsHubWarehouseRow[];
  topItems: MovementsHubItemRow[];
}

export function buildMovementsHub(input: {
  movements: readonly StockMovement[];
  period: HubPeriod;
}): MovementsHubReport {
  const { movements, period } = input;
  const byType = Object.fromEntries(MOVEMENT_TYPES.map((t) => [t, { count: 0, qty: 0 }])) as MovementsHubReport["byType"];
  const totals: MovementsHubReport["totals"] = {
    movements: 0,
    inbound: 0,
    outbound: 0,
    net: 0,
    transfers: 0,
    transferQty: 0,
    adjustments: 0,
    adjustUp: 0,
    adjustDown: 0,
    receipts: 0,
    issues: 0,
    items: 0,
    warehouses: 0,
  };
  const whRows = new Map<string, MovementsHubWarehouseRow>();
  const itemRows = new Map<string, MovementsHubItemRow>();
  for (const m of movements) {
    if (!inPeriod(m.createdAt, period)) continue;
    const s = signedQtyFromMovement(m);
    const abs = Math.abs(s);
    totals.movements += 1;
    byType[m.type].count += 1;
    byType[m.type].qty += abs;
    if (m.type === "receipt") totals.receipts += 1;
    if (m.type === "issue") totals.issues += 1;
    if (m.type === "transfer_out") {
      totals.transfers += 1;
      totals.transferQty += abs;
    }
    if (m.type === "adjustment") {
      totals.adjustments += 1;
      if (s >= 0) totals.adjustUp += abs;
      else totals.adjustDown += abs;
    }
    if (movementGroup(m.type) !== "transfer") {
      if (s >= 0) totals.inbound += abs;
      else totals.outbound += abs;
    }
    const w = whRows.get(m.warehouseId) ?? { warehouseId: m.warehouseId, movements: 0, inbound: 0, outbound: 0, lastAt: null };
    w.movements += 1;
    if (s >= 0) w.inbound += abs;
    else w.outbound += abs;
    if (!w.lastAt || m.createdAt > w.lastAt) w.lastAt = m.createdAt;
    whRows.set(m.warehouseId, w);
    const it = itemRows.get(m.itemId) ?? { itemId: m.itemId, movements: 0, inbound: 0, outbound: 0 };
    it.movements += 1;
    if (s >= 0) it.inbound += abs;
    else it.outbound += abs;
    itemRows.set(m.itemId, it);
  }
  totals.net = totals.inbound - totals.outbound;
  totals.items = itemRows.size;
  totals.warehouses = whRows.size;
  const flow = buildFlowTrend(movements, period, { includeTransfers: false });
  return {
    totals,
    byType,
    trend: flow.points,
    trendBucket: flow.bucket,
    byWarehouse: [...whRows.values()].sort((a, b) => b.movements - a.movements || b.inbound + b.outbound - (a.inbound + a.outbound)),
    topItems: [...itemRows.values()]
      .sort((a, b) => b.movements - a.movements || b.inbound + b.outbound - (a.inbound + a.outbound))
      .slice(0, 6),
  };
}

/** Period spanning all movements (falls back to the last 12 months). */
export function allTimePeriod(movements: readonly StockMovement[], today: string): HubPeriod {
  let from = today;
  for (const m of movements) {
    const d = m.createdAt.slice(0, 10);
    if (d < from) from = d;
  }
  if (from === today) {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 11, 1);
    from = d.toISOString().slice(0, 10);
  }
  return { from, to: today };
}

/* ─────────────────────────── Movement record ─────────────────────────── */

export interface MovementRecord {
  row: LedgerRow;
  counterpart: StockMovement | null;
  transferDocumentId: string | null;
  /** Other movements of the same item in the same warehouse (newest first). */
  history: LedgerRow[];
  /** Same item in other warehouses — current ledger qty. */
  itemBalances: { warehouseId: string; qty: number }[];
  currentQty: number;
  itemMovementCount: number;
}

export function buildMovementRecord(input: {
  movementId: string;
  movements: readonly StockMovement[];
  balances: readonly WarehouseStockBalance[];
  items: readonly CatalogItem[];
  historyLimit?: number;
}): MovementRecord | null {
  const { movementId, movements, balances, items } = input;
  const m = movements.find((x) => x.id === movementId);
  if (!m) return null;
  const trail = buildBalanceTrail(movements, balances);
  const sameItem = movements.filter((x) => x.itemId === m.itemId);
  const rows = buildLedgerRows({
    movements: sameItem,
    balances,
    items,
    trail,
    filters: { warehouseId: m.warehouseId },
  });
  // Counterparty lookup must see every movement, not just this item's slice.
  const row = rows.find((r) => r.movement.id === m.id)!;
  row.counterpartyWarehouseId = counterpartyWarehouseId(m, movements);
  const limit = input.historyLimit ?? 25;
  return {
    row,
    counterpart: findTransferCounterpart(m, movements),
    transferDocumentId: transferDocumentId(m),
    history: rows.filter((r) => r.movement.id !== m.id).slice(0, limit),
    itemBalances: balances
      .filter((b) => b.itemId === m.itemId)
      .map((b) => ({ warehouseId: b.warehouseId, qty: b.qty }))
      .sort((a, b) => b.qty - a.qty),
    currentQty: balances.find((b) => b.itemId === m.itemId && b.warehouseId === m.warehouseId)?.qty ?? 0,
    itemMovementCount: rows.length,
  };
}
