/**
 * Cross-module stocktaking selectors & navigation helpers.
 * Ledger remains SoT; this module only derives views from existing stores.
 */

import {
  getStockQty,
  listStockMovements,
  type StockMovement,
} from "@/lib/inventory-stock-store";
import {
  goodsReceiptsHref,
  importShipmentsHref,
  itemDetailsHref,
  purchaseOrderDetailsHref,
  stocktakingDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";
import {
  effectivePhysicalQty,
  movementSignedQtyForWarehouse,
  reconcileSnapshotToLive,
  type SnapshotReconciliation,
} from "@/lib/stocktaking-reconcile";
import {
  getStocktakingSession,
  listStocktakingSessions,
  summarizeStocktaking,
} from "@/lib/stocktaking-store";
import { getItemById } from "@/lib/items-store";
import type { StocktakingLine, StocktakingSession } from "@/types/stocktaking";

/** Parse line id from stocktaking operationId `stk:{sessionId}:line:{lineId}`. */
export function stocktakingLineIdFromOperationId(
  operationId: string | null | undefined,
): string | null {
  if (!operationId) return null;
  const m = /^stk:[^:]+:line:(.+)$/.exec(operationId);
  return m?.[1] ?? null;
}

export function stockMovementsHref(options?: {
  highlight?: string;
}): string {
  if (!options?.highlight) return "/stock-movements";
  return `/stock-movements?m=${encodeURIComponent(options.highlight)}`;
}

export function salesInvoicesHref(options?: {
  highlight?: string;
}): string {
  if (!options?.highlight) return "/sales-invoices";
  return `/sales-invoices?si=${encodeURIComponent(options.highlight)}`;
}

export function salesReturnsHref(options?: {
  highlight?: string;
}): string {
  if (!options?.highlight) return "/sales-returns";
  return `/sales-returns?sr=${encodeURIComponent(options.highlight)}`;
}

export function stockTransfersHref(options?: {
  highlight?: string;
}): string {
  if (!options?.highlight) return "/stock-transfers";
  return `/stock-transfers?xfer=${encodeURIComponent(options.highlight)}`;
}

export interface RelatedDocumentLink {
  kind:
    | "stocktaking"
    | "goods-receipt"
    | "purchase-order"
    | "import-shipment"
    | "sales-invoice"
    | "sales-return"
    | "transfer"
    | "adjustment"
    | "opening"
    | "unknown";
  id: string;
  href: string | null;
  labelEn: string;
  labelAr: string;
}

/** Resolve a navigation target for a ledger movement (real IDs only). */
export function resolveMovementDocumentLink(
  m: Pick<StockMovement, "referenceType" | "referenceId" | "type" | "reason">,
): RelatedDocumentLink | null {
  const id = m.referenceId?.trim();
  if (!id) return null;
  const type = (m.referenceType ?? "").trim();

  if (type === "stocktaking") {
    return {
      kind: "stocktaking",
      id,
      href: stocktakingDetailsHref(id),
      labelEn: "Stocktaking session",
      labelAr: "جلسة جرد",
    };
  }
  if (type === "goods-receipt") {
    return {
      kind: "goods-receipt",
      id,
      href: goodsReceiptsHref({ highlight: id }),
      labelEn: "Goods receipt",
      labelAr: "إذن استلام",
    };
  }
  if (type === "purchase-order" || type === "po") {
    return {
      kind: "purchase-order",
      id,
      href: purchaseOrderDetailsHref(id),
      labelEn: "Purchase order",
      labelAr: "أمر شراء",
    };
  }
  if (type === "import-shipment" || type === "shipment") {
    return {
      kind: "import-shipment",
      id,
      href: importShipmentsHref({ shipment: id }),
      labelEn: "Import shipment",
      labelAr: "شحنة استيراد",
    };
  }
  if (type === "sales-invoice" || type === "sales-invoice-cancel") {
    return {
      kind: "sales-invoice",
      id,
      href: salesInvoicesHref({ highlight: id }),
      labelEn: "Sales invoice",
      labelAr: "فاتورة بيع",
    };
  }
  if (type === "sales-return") {
    return {
      kind: "sales-return",
      id,
      href: salesReturnsHref({ highlight: id }),
      labelEn: "Sales return",
      labelAr: "مرتجع بيع",
    };
  }
  if (type === "transfer" || m.type === "transfer_in" || m.type === "transfer_out") {
    return {
      kind: "transfer",
      id,
      href: stockTransfersHref({ highlight: id }),
      labelEn: "Warehouse transfer",
      labelAr: "تحويل مخزني",
    };
  }
  if (type === "adjust-up" || type === "adjust-down") {
    return {
      kind: "adjustment",
      id,
      href: "/stock-adjustments",
      labelEn: "Stock adjustment",
      labelAr: "تسوية مخزون",
    };
  }
  if (m.reason?.includes("opening-balance")) {
    return {
      kind: "opening",
      id,
      href: "/stock-adjustments",
      labelEn: "Opening balance",
      labelAr: "رصيد افتتاحي",
    };
  }
  return {
    kind: "unknown",
    id,
    href: null,
    labelEn: type || "Reference",
    labelAr: type || "مرجع",
  };
}

export function listStocktakingSessionsForWarehouse(
  warehouseId: string,
): readonly StocktakingSession[] {
  return listStocktakingSessions().filter((s) => s.warehouseId === warehouseId);
}

export function listStocktakingSessionsForItem(
  itemId: string,
): readonly StocktakingSession[] {
  return listStocktakingSessions().filter((s) =>
    s.lines.some((l) => l.itemId === itemId),
  );
}

export interface ItemStocktakingSummary {
  sessionCount: number;
  lastSession: StocktakingSession | null;
  lastSessionHref: string | null;
  lastCountedAt: string | null;
  lastPhysicalQty: number | null;
  lastVariance: number | null;
  lastAdjustmentMovement: StockMovement | null;
  lastAdjustmentHref: string | null;
  history: readonly {
    sessionId: string;
    number: string;
    status: string;
    warehouseId: string;
    physicalQty: number | null;
    variance: number | null;
    countedAt: string | null;
    href: string;
  }[];
}

export function buildItemStocktakingSummary(
  itemId: string,
): ItemStocktakingSummary {
  const sessions = listStocktakingSessionsForItem(itemId);
  const history = sessions
    .map((s) => {
      const line = s.lines.find((l) => l.itemId === itemId);
      if (!line) return null;
      return {
        sessionId: s.id,
        number: s.number,
        status: s.status,
        warehouseId: s.warehouseId,
        physicalQty: effectivePhysicalQty(line),
        variance: line.variance,
        countedAt: line.countedAt ?? s.appliedAt ?? s.submittedAt ?? s.createdAt,
        href: stocktakingDetailsHref(s.id),
      };
    })
    .filter((row): row is NonNullable<typeof row> => row != null)
    .sort((a, b) => (b.countedAt ?? "").localeCompare(a.countedAt ?? ""));

  const lastSession = sessions
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;

  const lastLine = lastSession?.lines.find((l) => l.itemId === itemId) ?? null;

  const adjustments = listStockMovements().filter(
    (m) =>
      m.itemId === itemId &&
      m.referenceType === "stocktaking" &&
      m.type === "adjustment",
  );
  const lastAdj =
    adjustments.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ??
    null;

  return {
    sessionCount: sessions.length,
    lastSession,
    lastSessionHref: lastSession
      ? stocktakingDetailsHref(lastSession.id)
      : null,
    lastCountedAt: lastLine?.countedAt ?? null,
    lastPhysicalQty: lastLine ? effectivePhysicalQty(lastLine) : null,
    lastVariance: lastLine?.variance ?? null,
    lastAdjustmentMovement: lastAdj,
    lastAdjustmentHref: lastAdj
      ? stockMovementsHref({ highlight: lastAdj.id })
      : null,
    history,
  };
}

export interface WarehouseStocktakingSummary {
  sessionCount: number;
  openSessions: number;
  underReview: number;
  unresolvedVarianceLines: number;
  postedAdjustments: number;
  lastStocktakingAt: string | null;
  sessions: readonly StocktakingSession[];
}

export function buildWarehouseStocktakingSummary(
  warehouseId: string,
): WarehouseStocktakingSummary {
  const sessions = listStocktakingSessionsForWarehouse(warehouseId);
  let openSessions = 0;
  let underReview = 0;
  let unresolvedVarianceLines = 0;
  let postedAdjustments = 0;
  let lastAt: string | null = null;

  for (const s of sessions) {
    if (
      s.status === "draft" ||
      s.status === "in_progress" ||
      s.status === "counting_completed"
    ) {
      openSessions += 1;
    }
    if (s.status === "submitted") underReview += 1;
    const sum = summarizeStocktaking(s);
    if (
      s.status !== "applied" &&
      s.status !== "cancelled" &&
      sum.shortageLines + sum.surplusLines > 0
    ) {
      unresolvedVarianceLines += sum.shortageLines + sum.surplusLines;
    }
    postedAdjustments += sum.postedAdjustments;
    const stamp = s.appliedAt ?? s.submittedAt ?? s.createdAt;
    if (!lastAt || stamp > lastAt) lastAt = stamp;
  }

  return {
    sessionCount: sessions.length,
    openSessions,
    underReview,
    unresolvedVarianceLines,
    postedAdjustments,
    lastStocktakingAt: lastAt,
    sessions,
  };
}

export interface StocktakingOpsKpis {
  activeSessions: number;
  completedSessions: number;
  underReview: number;
  unresolvedVarianceLines: number;
  postedAdjustments: number;
  lastStocktakingAt: string | null;
}

export function buildStocktakingOpsKpis(
  sessions: readonly StocktakingSession[] = listStocktakingSessions(),
): StocktakingOpsKpis {
  let activeSessions = 0;
  let completedSessions = 0;
  let underReview = 0;
  let unresolvedVarianceLines = 0;
  let postedAdjustments = 0;
  let lastAt: string | null = null;

  for (const s of sessions) {
    if (
      s.status === "draft" ||
      s.status === "in_progress" ||
      s.status === "counting_completed" ||
      s.status === "approved" ||
      s.status === "applying" ||
      s.status === "failed"
    ) {
      activeSessions += 1;
    }
    if (s.status === "applied") completedSessions += 1;
    if (s.status === "submitted") underReview += 1;
    const sum = summarizeStocktaking(s);
    if (s.status !== "applied" && s.status !== "cancelled") {
      unresolvedVarianceLines += sum.shortageLines + sum.surplusLines;
    }
    postedAdjustments += sum.postedAdjustments;
    const stamp = s.appliedAt ?? s.createdAt;
    if (!lastAt || stamp > lastAt) lastAt = stamp;
  }

  return {
    activeSessions,
    completedSessions,
    underReview,
    unresolvedVarianceLines,
    postedAdjustments,
    lastStocktakingAt: lastAt,
  };
}

export interface LineReconciliationBreakdown {
  line: StocktakingLine;
  snapshotQty: number | null;
  physicalQty: number | null;
  liveQty: number;
  expectedLiveQty: number | null;
  finalAdjustmentQty: number | null;
  recon: SnapshotReconciliation | null;
  movementRows: readonly {
    movement: StockMovement;
    signedQty: number | null;
    document: RelatedDocumentLink | null;
  }[];
}

export function buildLineReconciliationBreakdown(
  session: StocktakingSession,
  line: StocktakingLine,
): LineReconciliationBreakdown {
  const physical = effectivePhysicalQty(line);
  const liveQty = getStockQty(session.warehouseId, line.itemId);
  if (line.baselineSource !== "ledger" || line.systemQty == null) {
    return {
      line,
      snapshotQty: line.systemQty,
      physicalQty: physical,
      liveQty,
      expectedLiveQty: null,
      finalAdjustmentQty: null,
      recon: null,
      movementRows: [],
    };
  }

  const ignoreOps = new Set(
    session.lines
      .map((l) => l.applyOperationId)
      .filter((id): id is string => Boolean(id)),
  );

  const recon = reconcileSnapshotToLive({
    warehouseId: session.warehouseId,
    itemId: line.itemId,
    snapshotQty: line.systemQty,
    snapshotAt: session.startedAt ?? session.createdAt,
    snapshotMovementIds: session.snapshotMovementIds,
    liveQty,
    ignoreOperationIds: ignoreOps,
  });

  const movementRows = recon.movements.map((m) => ({
    movement: m,
    signedQty: movementSignedQtyForWarehouse(m, session.warehouseId),
    document: resolveMovementDocumentLink(m),
  }));

  return {
    line,
    snapshotQty: line.systemQty,
    physicalQty: physical,
    liveQty,
    expectedLiveQty: recon.expectedLiveQty,
    finalAdjustmentQty:
      physical == null || !recon.ok ? null : physical - liveQty,
    recon,
    movementRows,
  };
}

export function listPostedStocktakingMovements(
  sessionId?: string,
): readonly StockMovement[] {
  return listStockMovements().filter((m) => {
    if (m.referenceType !== "stocktaking") return false;
    if (sessionId && m.referenceId !== sessionId) return false;
    return true;
  });
}

export function getStocktakingSessionForMovement(
  m: Pick<StockMovement, "referenceType" | "referenceId">,
): StocktakingSession | undefined {
  if (m.referenceType !== "stocktaking" || !m.referenceId) return undefined;
  return getStocktakingSession(m.referenceId);
}

/** Item catalog href for a stocktaking line (real itemCode). */
export function stocktakingLineItemHref(line: StocktakingLine): string | null {
  const item = getItemById(line.itemId);
  if (!item) return null;
  return itemDetailsHref(item.itemCode);
}

export function stocktakingSessionWarehouseHref(
  session: StocktakingSession,
): string {
  return warehouseDetailsHref(session.warehouseId, { tab: "stocktaking" });
}
