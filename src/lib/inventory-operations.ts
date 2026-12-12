/**
 * Shared projections for inventory operations pages (movements / transfers / adjustments).
 * All figures derive from the stock movement ledger — frontend-local only.
 */

import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import {
  buildStockMovementReport,
  buildTransferReport,
  type MovementReportRow,
  type TransferReportRow,
} from "@/lib/inventory-reports";
import type {
  StockMovement,
  StockMovementType,
} from "@/lib/inventory-stock-store";
import { movementDirection } from "@/lib/inventory-stock-store";
import type { Locale } from "@/types/i18n";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord } from "@/types/warehouse";

function csvEscape(value: string | number | null | undefined): string {
  const s = value == null ? "" : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function csvTable(
  headers: readonly string[],
  rows: readonly (readonly (string | number | null | undefined)[])[],
): string {
  return [headers, ...rows]
    .map((row) => row.map(csvEscape).join(","))
    .join("\n");
}

export interface OperationsMovementKpis {
  totalMovements: number;
  qtyIn: number;
  qtyOut: number;
  transferQty: number;
  adjustmentQty: number;
}

export interface TransferOpsKpis {
  totalTransfers: number;
  completedTransfers: number;
  incompleteTransfers: number;
  totalQty: number;
}

export interface AdjustmentOpsKpis {
  totalAdjustments: number;
  positiveCount: number;
  negativeCount: number;
  positiveQty: number;
  negativeQty: number;
}

export interface AdjustmentReportRow {
  key: string;
  movementId: string;
  createdAt: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseNameEn: string;
  warehouseNameAr: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  qty: number;
  direction: "increase" | "decrease";
  reason: string;
  referenceType: string;
  referenceId: string;
  operationId: string;
  balanceAfter: number | null;
}

function inPeriod(iso: string, period?: DateRangeValue | null): boolean {
  if (!period) return true;
  return isoDateInRange(iso.slice(0, 10), period);
}

export function filterMovementsByPeriod(
  movements: readonly StockMovement[],
  period?: DateRangeValue | null,
): StockMovement[] {
  return movements.filter((m) => inPeriod(m.createdAt, period));
}

export function buildOperationsMovementKpis(
  movements: readonly StockMovement[],
  period?: DateRangeValue | null,
): OperationsMovementKpis {
  const rows = filterMovementsByPeriod(movements, period);
  let qtyIn = 0;
  let qtyOut = 0;
  let transferQty = 0;
  let adjustmentQty = 0;
  for (const m of rows) {
    if (m.type === "receipt" || m.type === "transfer_in") qtyIn += m.qty;
    if (m.type === "issue" || m.type === "transfer_out") qtyOut += m.qty;
    if (m.type === "transfer_out") transferQty += m.qty;
    if (m.type === "adjustment") adjustmentQty += m.qty;
  }
  return {
    totalMovements: rows.length,
    qtyIn,
    qtyOut,
    transferQty,
    adjustmentQty,
  };
}

export function buildTransferOpsKpis(
  transfers: readonly TransferReportRow[],
): TransferOpsKpis {
  return {
    totalTransfers: transfers.length,
    completedTransfers: transfers.filter((t) => t.status === "complete").length,
    incompleteTransfers: transfers.filter((t) => t.status === "incomplete")
      .length,
    totalQty: transfers.reduce((s, t) => s + t.qty, 0),
  };
}

export function adjustmentDirectionFromMovement(
  m: Pick<StockMovement, "referenceType" | "reason"> &
    Partial<Pick<StockMovement, "type" | "direction">>,
): "increase" | "decrease" {
  const definite = movementDirection({ type: m.type ?? "adjustment", ...m });
  if (definite) return definite === "out" ? "decrease" : "increase";
  // Legacy unsigned adjustments only (rows written before `direction` existed).
  const ref = (m.referenceType ?? "").toLowerCase();
  if (
    ref === "adjust-down" ||
    ref === "count-adjust-down" ||
    ref.endsWith("-down")
  ) {
    return "decrease";
  }
  if (
    ref === "adjust-up" ||
    ref === "count-adjust-up" ||
    ref.endsWith("-up")
  ) {
    return "increase";
  }
  const reason = (m.reason ?? "").toLowerCase();
  if (/diff=-\d|difference=-\d|−\d/.test(reason)) return "decrease";
  if (/diff=\+\d|difference=\+\d/.test(reason)) return "increase";
  if (/missing|damaged|shortage|فاقد|تالف|نقص/.test(reason)) {
    return "decrease";
  }
  if (/found|surplus|زيادة/.test(reason)) return "increase";
  // Stocktaking without signed diff defaults by remaining heuristics only.
  return "increase";
}

/** Manual receive/issue/adjust/opening from the stock-adjustments workspace. */
export function isStockAdjustmentsWorkspaceMovement(
  m: Pick<StockMovement, "type" | "referenceType" | "operationId">,
): boolean {
  if (m.type === "adjustment") return true;
  if (m.operationId?.startsWith("ui-")) return true;
  const ref = (m.referenceType ?? "").toLowerCase();
  return (
    ref === "manual-receive" ||
    ref === "manual-issue" ||
    ref === "opening" ||
    ref.startsWith("adjust-") ||
    ref.startsWith("count-adjust")
  );
}

export function buildAdjustmentReport(
  movements: readonly StockMovement[],
  warehouses: readonly WarehouseRecord[],
  items: readonly CatalogItem[],
  opts: {
    period?: DateRangeValue | null;
    warehouseId?: string;
    itemId?: string;
    query?: string;
    direction?: "" | "increase" | "decrease";
    /**
     * Default: adjustment-only (inventory reports).
     * Pass receive/issue/adjustment for the stock-adjustments workspace list.
     */
    types?: readonly StockMovementType[];
    /** When true, only UI manual ops — excludes GR / SI / transfer ledger noise. */
    workspaceOnly?: boolean;
  } = {},
): AdjustmentReportRow[] {
  const byId = new Map(movements.map((m) => [m.id, m]));
  const allowedTypes = new Set<StockMovementType>(
    opts.types ?? (["adjustment"] as const),
  );
  const report = buildStockMovementReport(movements, warehouses, items, {
    period: opts.period,
    warehouseId: opts.warehouseId,
    itemId: opts.itemId,
    // Empty type → all movement types; we filter via allowedTypes below.
    type: allowedTypes.size === 1 ? [...allowedTypes][0] : "",
    referenceQuery: opts.query,
  });

  const rows: AdjustmentReportRow[] = [];
  for (const r of report) {
    const src = byId.get(r.movementId);
    if (!src || !allowedTypes.has(src.type)) continue;
    if (opts.workspaceOnly && !isStockAdjustmentsWorkspaceMovement(src)) {
      continue;
    }
    const direction = adjustmentDirectionFromMovement(
      src ?? { referenceType: r.referenceType, reason: r.reason },
    );
    if (opts.direction && direction !== opts.direction) continue;
    rows.push({
      key: r.key,
      movementId: r.movementId,
      createdAt: r.createdAt,
      warehouseId: r.warehouseId,
      warehouseCode: r.warehouseCode,
      warehouseNameEn: r.warehouseNameEn,
      warehouseNameAr: r.warehouseNameAr,
      itemId: r.itemId,
      itemCode: r.itemCode,
      nameEn: r.nameEn,
      nameAr: r.nameAr,
      qty: r.qty,
      direction,
      reason: r.reason,
      referenceType: r.referenceType,
      referenceId: r.referenceId,
      operationId: r.operationId,
      balanceAfter: r.balanceAfter,
    });
  }
  return rows;
}

export function buildAdjustmentOpsKpis(
  rows: readonly AdjustmentReportRow[],
): AdjustmentOpsKpis {
  let positiveCount = 0;
  let negativeCount = 0;
  let positiveQty = 0;
  let negativeQty = 0;
  for (const r of rows) {
    if (r.direction === "increase") {
      positiveCount += 1;
      positiveQty += r.qty;
    } else {
      negativeCount += 1;
      negativeQty += r.qty;
    }
  }
  return {
    totalAdjustments: rows.length,
    positiveCount,
    negativeCount,
    positiveQty,
    negativeQty,
  };
}

export function withBalanceBefore(
  rows: readonly MovementReportRow[],
): Array<MovementReportRow & { balanceBefore: number | null }> {
  return rows.map((r) => {
    if (r.balanceAfter == null || r.type === "adjustment") {
      return { ...r, balanceBefore: null };
    }
    const delta = r.qtyIn > 0 ? r.qtyIn : r.qtyOut > 0 ? -r.qtyOut : 0;
    return { ...r, balanceBefore: r.balanceAfter - delta };
  });
}

export function listTransfersForOps(
  movements: readonly StockMovement[],
  warehouses: readonly WarehouseRecord[],
  items: readonly CatalogItem[],
  opts?: {
    period?: DateRangeValue | null;
    fromWarehouseId?: string;
    toWarehouseId?: string;
    itemId?: string;
    query?: string;
  },
): TransferReportRow[] {
  let rows = buildTransferReport(movements, warehouses, items, {
    period: opts?.period,
    itemId: opts?.itemId,
  });
  if (opts?.fromWarehouseId) {
    rows = rows.filter((r) => r.fromWarehouseId === opts.fromWarehouseId);
  }
  if (opts?.toWarehouseId) {
    rows = rows.filter((r) => r.toWarehouseId === opts.toWarehouseId);
  }
  const q = (opts?.query ?? "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((r) =>
      `${r.transferKey} ${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.fromWarehouseCode} ${r.toWarehouseCode} ${r.referenceId} ${r.reason}`
        .toLowerCase()
        .includes(q),
    );
  }
  return rows;
}

export function exportAdjustmentReportCsv(
  rows: readonly AdjustmentReportRow[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "الحركة",
          "التاريخ",
          "المخزن",
          "الصنف",
          "الفرق",
          "الاتجاه",
          "السبب",
          "المرجع",
        ]
      : [
          "Movement",
          "Date",
          "Warehouse",
          "Item",
          "Qty",
          "Direction",
          "Reason",
          "Reference",
        ];
  return csvTable(
    headers,
    rows.map((r) => [
      r.movementId,
      r.createdAt,
      r.warehouseCode,
      r.itemCode,
      r.direction === "increase" ? r.qty : -r.qty,
      r.direction,
      r.reason,
      r.referenceId,
    ]),
  );
}

/** Ledger-based inventory status bands for main dashboard donut. */
export function buildInventoryStatusSlices(
  balances: readonly { qty: number; itemId: string }[],
  items: readonly CatalogItem[],
): {
  available: number;
  low: number;
  out: number;
  totalRows: number;
} {
  const minByItem = new Map(items.map((i) => [i.id, i.minStock ?? 0]));
  let available = 0;
  let low = 0;
  let out = 0;
  for (const b of balances) {
    const min = minByItem.get(b.itemId) ?? 0;
    if (b.qty <= 0) out += 1;
    else if (min > 0 && b.qty < min) low += 1;
    else available += 1;
  }
  return { available, low, out, totalRows: balances.length };
}
