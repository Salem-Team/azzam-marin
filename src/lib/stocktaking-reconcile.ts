/**
 * Stocktaking snapshot ↔ live ledger reconciliation helpers.
 * Uses existing inventory movements only — no second ledger.
 */

import {
  listStockMovements,
  type StockMovement,
} from "@/lib/inventory-stock-store";

/**
 * Signed quantity contribution of a movement to a warehouse balance.
 * Returns `null` when direction cannot be determined reliably
 * (ambiguous adjustment without signed reason / referenceType).
 */
export function movementSignedQtyForWarehouse(
  m: StockMovement,
  warehouseId: string,
): number | null {
  if (m.warehouseId !== warehouseId) return 0;

  switch (m.type) {
    case "receipt":
    case "transfer_in":
      return m.qty;
    case "issue":
    case "transfer_out":
      return -m.qty;
    case "adjustment": {
      if (m.referenceType === "adjust-up") return m.qty;
      if (m.referenceType === "adjust-down") return -m.qty;
      if (m.referenceType === "stocktaking") {
        const fromReason = /diff=([+-]?\d+(?:\.\d+)?)/.exec(m.reason ?? "");
        if (fromReason) return Number(fromReason[1]);
      }
      const signed = /diff=([+-]\d+(?:\.\d+)?)/.exec(m.reason ?? "");
      if (signed) return Number(signed[1]);
      // Cannot safely sign an opaque adjustment
      return null;
    }
    default:
      return null;
  }
}

export interface SnapshotReconciliation {
  ok: boolean;
  /** Sum of signed post-snapshot movements (excluding ignored ops). */
  netMovementQty: number;
  /** snapshot + netMovement */
  expectedLiveQty: number;
  liveQty: number;
  reason?: string;
  movements: readonly StockMovement[];
}

/**
 * Verify live qty equals snapshot + signed post-snapshot movements.
 * Prefer `snapshotMovementIds` (IDs present at snapshot) over timestamps.
 * Ignores movements whose operationId is in `ignoreOperationIds`
 * (e.g. this session's own apply ops on retry).
 */
export function reconcileSnapshotToLive(input: {
  warehouseId: string;
  itemId: string;
  snapshotQty: number;
  /** @deprecated Prefer snapshotMovementIds — kept for older sessions. */
  snapshotAt?: string;
  snapshotMovementIds?: readonly string[];
  liveQty: number;
  ignoreOperationIds?: ReadonlySet<string>;
}): SnapshotReconciliation {
  const ignore = input.ignoreOperationIds ?? new Set<string>();
  const known = new Set(input.snapshotMovementIds ?? []);
  const useIds = known.size > 0 || (input.snapshotMovementIds?.length === 0);
  const after = listStockMovements().filter((m) => {
    if (m.itemId !== input.itemId) return false;
    if (m.warehouseId !== input.warehouseId) return false;
    if (m.operationId && ignore.has(m.operationId)) return false;
    if (useIds) {
      return !known.has(m.id);
    }
    // Legacy fallback: timestamp (exclusive lower bound)
    if (input.snapshotAt && m.createdAt <= input.snapshotAt) return false;
    return Boolean(input.snapshotAt);
  });

  let net = 0;
  for (const m of after) {
    const signed = movementSignedQtyForWarehouse(m, input.warehouseId);
    if (signed == null) {
      return {
        ok: false,
        netMovementQty: net,
        expectedLiveQty: input.snapshotQty + net,
        liveQty: input.liveQty,
        reason: "irreconcilable-movement",
        movements: after,
      };
    }
    net += signed;
  }

  const expected = input.snapshotQty + net;
  // Float-safe compare for integer-ish stock
  if (Math.abs(expected - input.liveQty) > 1e-9) {
    return {
      ok: false,
      netMovementQty: net,
      expectedLiveQty: expected,
      liveQty: input.liveQty,
      reason: "live-mismatch",
      movements: after,
    };
  }

  return {
    ok: true,
    netMovementQty: net,
    expectedLiveQty: expected,
    liveQty: input.liveQty,
    movements: after,
  };
}

/** Effective physical count: recount wins when present. */
export function effectivePhysicalQty(line: {
  physicalQty: number | null;
  recountQty: number | null;
}): number | null {
  if (line.recountQty != null) return line.recountQty;
  return line.physicalQty;
}

/**
 * Variance % vs snapshot. Returns null when system qty is 0 and physical ≠ 0
 * (undefined mathematically) or when either side is null.
 */
export function variancePercentage(
  physicalQty: number | null,
  systemQty: number | null,
): number | null {
  if (physicalQty == null || systemQty == null) return null;
  if (systemQty === 0) return physicalQty === 0 ? 0 : null;
  return ((physicalQty - systemQty) / Math.abs(systemQty)) * 100;
}

/**
 * Estimated financial variance = qty variance × catalog costUsd.
 * Null when cost missing/invalid. Never presented as accounting-confirmed.
 */
export function estimatedVarianceValueUsd(
  varianceQty: number | null,
  costUsd: number | null | undefined,
): number | null {
  if (varianceQty == null) return null;
  if (costUsd == null || !Number.isFinite(costUsd) || costUsd < 0) return null;
  return varianceQty * costUsd;
}
