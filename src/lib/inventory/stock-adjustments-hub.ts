/**
 * Stock adjustments hub — pure projections over the browser-local stock ledger.
 * Annex 01 §5 عمليات المخزون: add stock (receive), issue, adjustment, opening balance,
 * plus stocktaking variances posted as adjustments (read-only here).
 *
 * Frontend-only analytics: no server ledger, no FIFO valuation.
 */

import type { AdjustmentReportRow } from "@/lib/inventory-operations";
import { adjustmentDirectionFromMovement, isStockAdjustmentsWorkspaceMovement } from "@/lib/inventory-operations";
import type { StockMovement } from "@/lib/inventory-stock-store";
import { trendKeys } from "@/lib/warehouses/warehouses-hub";

/** Modes the popup can post. */
export type StockOpMode = "receive" | "issue" | "adjust" | "opening";
/** Register classification — adds stocktaking-posted variances. */
export type AdjustmentRowMode = StockOpMode | "count";

export const STOCK_OP_MODES: readonly StockOpMode[] = ["receive", "issue", "adjust", "opening"];
export const ADJUSTMENT_ROW_MODES: readonly AdjustmentRowMode[] = ["receive", "issue", "adjust", "opening", "count"];

export const ADJUST_REASONS = [
  { id: "physical", en: "Physical inventory correction", ar: "تصحيح جرد فعلي" },
  { id: "damaged", en: "Damaged stock", ar: "تالف" },
  { id: "missing", en: "Missing stock", ar: "فاقد" },
  { id: "found", en: "Found stock", ar: "زيادة مكتشفة" },
  { id: "data", en: "Data correction", ar: "تصحيح بيانات" },
  { id: "other", en: "Other", ar: "أخرى" },
] as const;

export type AdjustReasonId = (typeof ADJUST_REASONS)[number]["id"] | "count";

export function parseStockOpMode(raw: string | null | undefined): StockOpMode | null {
  if (raw === "receive" || raw === "issue" || raw === "adjust" || raw === "opening") return raw;
  if (raw === "in") return "receive";
  if (raw === "out") return "issue";
  return null;
}

const OPENING_REF = "opening-balance";

/** Workspace scope: manual receive/issue/adjust/opening + stocktaking adjustments. */
export function isAdjustmentsHubMovement(
  m: Pick<StockMovement, "type" | "referenceType" | "operationId">,
): boolean {
  if (m.type === "transfer_in" || m.type === "transfer_out") return false;
  if ((m.referenceType ?? "") === OPENING_REF) return true;
  return isStockAdjustmentsWorkspaceMovement(m);
}

export function classifyAdjustmentMode(
  m: Pick<AdjustmentReportRow, "referenceType" | "operationId"> & { type?: StockMovement["type"] },
  direction: "increase" | "decrease",
): AdjustmentRowMode {
  const ref = (m.referenceType ?? "").toLowerCase();
  if (ref === OPENING_REF || (m.operationId ?? "").startsWith("opening:")) return "opening";
  if (ref === "stocktaking" || ref.startsWith("count-adjust")) return "count";
  if (m.type === "adjustment" || ref.startsWith("adjust-") || (m.operationId ?? "").startsWith("ui-adjust-")) return "adjust";
  if (m.type === "receipt" || ref === "manual-receive") return "receive";
  if (m.type === "issue" || ref === "manual-issue") return "issue";
  return direction === "increase" ? "receive" : "issue";
}

/** Map a posted adjustment reason back to its preset (bilingual); free text → "other". */
export function adjustReasonId(reason: string, mode: AdjustmentRowMode): AdjustReasonId {
  if (mode === "count") return "count";
  const text = reason.replace(/\s*diff=[+-]?\d+(\.\d+)?\s*$/i, "").trim().toLowerCase();
  for (const r of ADJUST_REASONS) {
    if (text === r.en.toLowerCase() || text === r.ar) return r.id;
  }
  return "other";
}

/** Strip machine metadata (diff=, unitCost=, opening-balance prefix) for display. */
export function displayReason(reason: string): string {
  return reason
    .replace(/^opening-balance(\s+unitCost=[\d.]+)?(\s+asOf=\S+)?(\s+—\s+)?/i, "")
    .replace(/\s*diff=[+-]?\d+(\.\d+)?\s*$/i, "")
    .trim();
}

/**
 * Balance after each movement, anchored on the current ledger balance and walked
 * backwards — stays correct when opening stock was seeded without movements.
 */
export function balanceAfterByMovement(
  movements: readonly StockMovement[],
  balances: readonly { warehouseId: string; itemId: string; qty: number }[],
): Map<string, number> {
  const current = new Map<string, number>(balances.map((b) => [`${b.warehouseId}|${b.itemId}`, b.qty]));
  const groups = new Map<string, StockMovement[]>();
  for (const m of movements) {
    const key = `${m.warehouseId}|${m.itemId}`;
    const list = groups.get(key);
    if (list) list.push(m);
    else groups.set(key, [m]);
  }
  const out = new Map<string, number>();
  for (const [key, list] of groups) {
    list.sort((a, b) => (b.createdAt === a.createdAt ? b.id.localeCompare(a.id) : b.createdAt.localeCompare(a.createdAt)));
    let after = current.get(key) ?? 0;
    for (const m of list) {
      out.set(m.id, after);
      after -= adjustmentDirectionFromMovement(m) === "increase" ? m.qty : -m.qty;
    }
  }
  return out;
}

export interface AdjustmentHubRow extends AdjustmentReportRow {
  mode: AdjustmentRowMode;
  reasonId: AdjustReasonId;
  signedQty: number;
}

export interface AdjustmentsHubPoint {
  key: string;
  increase: number;
  decrease: number;
  net: number;
}

export interface AdjustmentsHubReport {
  rows: AdjustmentHubRow[];
  totals: {
    operations: number;
    increaseQty: number;
    decreaseQty: number;
    increaseCount: number;
    decreaseCount: number;
    net: number;
    openings: number;
    itemsAffected: number;
    warehousesAffected: number;
  };
  byMode: Record<AdjustmentRowMode, { count: number; qty: number }>;
  byReason: { id: AdjustReasonId; count: number; qty: number }[];
  byWarehouse: { warehouseId: string; increase: number; decrease: number; count: number }[];
  trend: AdjustmentsHubPoint[];
  trendBucket: "day" | "month";
}

export function enrichAdjustmentRows(
  rows: readonly AdjustmentReportRow[],
  movementsById: ReadonlyMap<string, Pick<StockMovement, "type">>,
  balanceAfter?: ReadonlyMap<string, number>,
): AdjustmentHubRow[] {
  return rows.map((r) => {
    const mode = classifyAdjustmentMode({ ...r, type: movementsById.get(r.movementId)?.type }, r.direction);
    return {
      ...r,
      balanceAfter: balanceAfter?.get(r.movementId) ?? r.balanceAfter,
      mode,
      reasonId: adjustReasonId(r.reason, mode),
      signedQty: r.direction === "increase" ? r.qty : -r.qty,
    };
  });
}

export function buildAdjustmentsHub(
  rows: readonly AdjustmentHubRow[],
  period: { from: string; to: string },
): AdjustmentsHubReport {
  const byMode = Object.fromEntries(ADJUSTMENT_ROW_MODES.map((m) => [m, { count: 0, qty: 0 }])) as AdjustmentsHubReport["byMode"];
  const reasons = new Map<AdjustReasonId, { count: number; qty: number }>();
  const warehouses = new Map<string, { increase: number; decrease: number; count: number }>();
  const items = new Set<string>();
  const { bucket, keys } = trendKeys(period.from, period.to);
  const trendMap = new Map(keys.map((k) => [k, { key: k, increase: 0, decrease: 0, net: 0 }]));

  let increaseQty = 0;
  let decreaseQty = 0;
  let increaseCount = 0;
  let decreaseCount = 0;

  for (const r of rows) {
    if (r.direction === "increase") {
      increaseQty += r.qty;
      increaseCount += 1;
    } else {
      decreaseQty += r.qty;
      decreaseCount += 1;
    }
    byMode[r.mode].count += 1;
    byMode[r.mode].qty += r.qty;
    if (r.mode === "adjust" || r.mode === "count") {
      const cur = reasons.get(r.reasonId) ?? { count: 0, qty: 0 };
      cur.count += 1;
      cur.qty += r.qty;
      reasons.set(r.reasonId, cur);
    }
    const wh = warehouses.get(r.warehouseId) ?? { increase: 0, decrease: 0, count: 0 };
    if (r.direction === "increase") wh.increase += r.qty;
    else wh.decrease += r.qty;
    wh.count += 1;
    warehouses.set(r.warehouseId, wh);
    items.add(r.itemId);

    const day = r.createdAt.slice(0, 10);
    const point = trendMap.get(bucket === "day" ? day : day.slice(0, 7));
    if (point) {
      if (r.direction === "increase") point.increase += r.qty;
      else point.decrease += r.qty;
      point.net = point.increase - point.decrease;
    }
  }

  return {
    rows: [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    totals: {
      operations: rows.length,
      increaseQty,
      decreaseQty,
      increaseCount,
      decreaseCount,
      net: increaseQty - decreaseQty,
      openings: byMode.opening.count,
      itemsAffected: items.size,
      warehousesAffected: warehouses.size,
    },
    byMode,
    byReason: [...reasons.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.qty - a.qty),
    byWarehouse: [...warehouses.entries()]
      .map(([warehouseId, v]) => ({ warehouseId, ...v }))
      .sort((a, b) => b.increase + b.decrease - (a.increase + a.decrease)),
    trend: [...trendMap.values()],
    trendBucket: bucket,
  };
}
