/**
 * Import shipments hub + record metrics — Annex 01 §6.2, Annex 02 TA2-CSM-01/02/03/06.
 * Pure helpers over shipment, purchase-order and import-cost records (no store access).
 */

import { trendKeys } from "@/lib/import-costs-overview";
import {
  customsStatusOf,
  IMPORT_SHIPMENT_STAGES,
  isPreArrival,
  resolveShipmentStage,
  type CustomsStatus,
} from "@/lib/import-shipment-stages";
import { importCostChargeTotal, importCostStatus } from "@/lib/import-costs-store";
import type { ImportCostRecord, ImportCostStatus } from "@/types/import-cost";
import type {
  ImportShipmentRecord,
  ImportShipmentStage,
  ImportShipmentStatus,
  ImportShipmentStatusHistoryEntry,
} from "@/types/import-shipment";
import type { PurchaseOrderRecord } from "@/types/purchase-order";

const DAY = 86_400_000;

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / DAY);
}

export interface ShipmentLineProgress {
  itemId: string;
  expected: number;
  received: number;
  /** received − expected (negative = short). */
  variance: number;
}

export interface ShipmentRow {
  shipment: ImportShipmentRecord;
  stage: ImportShipmentStage;
  status: ImportShipmentStatus;
  customs: CustomsStatus;
  goodsValue: number;
  units: number;
  weightKg: number;
  lineCount: number;
  /** Period anchor (YYYY-MM-DD): actual → expected → ship → created. */
  date: string;
  /** Days until ETA (negative = past ETA). Null without ETA. */
  daysToEta: number | null;
  /** Pre-arrival and ETA already passed. */
  delayed: boolean;
  daysLate: number;
  /** Transit days (ship → actual/expected arrival). */
  transitDays: number | null;
  receivedUnits: number;
  /** Received ÷ expected × 100. */
  receiptPct: number;
  lines: ShipmentLineProgress[];
  cost: ImportCostRecord | undefined;
  costStatus: ImportCostStatus | null;
  charges: number;
}

export function shipmentStockPosted(s: ImportShipmentRecord): boolean {
  return Boolean(s.stockPostedAt);
}

/**
 * TA2-CSM-03-06 expected vs received. PO-linked shipments read the PO line
 * received quantity (goods receipts); direct shipments count as fully received
 * once their import receipt is posted.
 */
export function shipmentLineProgress(
  shipment: ImportShipmentRecord,
  po: PurchaseOrderRecord | undefined,
): ShipmentLineProgress[] {
  return shipment.lines.map((l) => {
    let received = 0;
    if (shipment.purchaseOrderId && po) {
      const poReceived = po.lines.filter((pl) => pl.itemId === l.itemId).reduce((s, pl) => s + pl.receivedQty, 0);
      received = Math.min(l.quantity, poReceived);
    } else if (shipment.stockPostedAt) {
      received = l.quantity;
    }
    return { itemId: l.itemId, expected: l.quantity, received, variance: received - l.quantity };
  });
}

export function buildShipmentRow(
  shipment: ImportShipmentRecord,
  ctx: {
    po?: PurchaseOrderRecord;
    cost?: ImportCostRecord;
    today: string;
  },
): ShipmentRow {
  const stage = resolveShipmentStage(shipment);
  const goodsValue = shipment.lines.reduce((s, l) => s + l.quantity * l.unitCost, 0);
  const units = shipment.lines.reduce((s, l) => s + l.quantity, 0);
  const weightKg = shipment.lines.reduce((s, l) => s + l.weightKg * l.quantity, 0);
  const lines = shipmentLineProgress(shipment, ctx.po);
  const receivedUnits = lines.reduce((s, l) => s + l.received, 0);
  const eta = shipment.expectedArrivalDate;
  const daysToEta = eta ? daysBetween(ctx.today, eta) : null;
  const active = shipment.status !== "cancelled";
  const delayed = active && isPreArrival(stage) && daysToEta != null && daysToEta < 0;
  const arrival = shipment.actualArrivalDate || eta;
  const transitDays = shipment.shipDate && arrival ? Math.max(0, daysBetween(shipment.shipDate, arrival)) : null;
  const date = (shipment.actualArrivalDate || eta || shipment.shipDate || shipment.createdAt).slice(0, 10);
  return {
    shipment,
    stage,
    status: shipment.status,
    customs: customsStatusOf(stage),
    goodsValue,
    units,
    weightKg,
    lineCount: shipment.lines.length,
    date,
    daysToEta,
    delayed,
    daysLate: delayed && daysToEta != null ? -daysToEta : 0,
    transitDays,
    receivedUnits,
    receiptPct: units > 0 ? (receivedUnits / units) * 100 : 0,
    lines,
    cost: ctx.cost,
    costStatus: ctx.cost ? importCostStatus(ctx.cost) : null,
    charges: ctx.cost ? importCostChargeTotal(ctx.cost) : 0,
  };
}

export interface ShipmentEvent {
  entry: ImportShipmentStatusHistoryEntry;
  row: ShipmentRow;
}

export interface SupplierShipmentsRow {
  supplierId: string;
  count: number;
  active: number;
  goodsValue: number;
  delayed: number;
}

export interface ImportShipmentsHubReport {
  rows: ShipmentRow[];
  /** All rows regardless of period (pipeline counts / watchlists). */
  allRows: ShipmentRow[];
  stageCounts: Record<ImportShipmentStage, number>;
  statusCounts: Record<ImportShipmentStatus, number>;
  active: number;
  inTransit: number;
  atPortCustoms: number;
  delayed: ShipmentRow[];
  upcoming: ShipmentRow[];
  received: number;
  goodsValue: number;
  units: number;
  avgTransitDays: number | null;
  onTimePct: number | null;
  trend: Array<{ key: string; expected: number; arrived: number; goods: number }>;
  trendBucket: "day" | "month";
  bySupplier: SupplierShipmentsRow[];
  events: ShipmentEvent[];
}

export function buildImportShipmentsHub(
  shipments: readonly ImportShipmentRecord[],
  orders: readonly PurchaseOrderRecord[],
  costs: readonly ImportCostRecord[],
  period: { from: string; to: string },
  today: string,
): ImportShipmentsHubReport {
  const poById = new Map(orders.map((o) => [o.id, o] as const));
  const costByShipment = new Map(costs.map((c) => [c.shipmentId, c] as const));
  const allRows = shipments
    .map((s) =>
      buildShipmentRow(s, {
        po: s.purchaseOrderId ? poById.get(s.purchaseOrderId) : undefined,
        cost: costByShipment.get(s.id),
        today,
      }),
    )
    .sort((a, b) => b.shipment.createdAt.localeCompare(a.shipment.createdAt));
  // A shipment belongs to a period when its life (loading → arrival) overlaps it.
  // Anchoring on the arrival date alone hid a December shipment with a January
  // ETA from "This year" — including one just created from the board (FE-19).
  const rows = allRows.filter((r) => {
    const s = r.shipment;
    const start = (s.shipDate || s.createdAt).slice(0, 10);
    const end = r.date >= start ? r.date : start;
    return start <= period.to && end >= period.from;
  });

  const stageCounts = Object.fromEntries(IMPORT_SHIPMENT_STAGES.map((s) => [s, 0])) as Record<ImportShipmentStage, number>;
  const statusCounts: Record<ImportShipmentStatus, number> = {
    draft: 0,
    in_transit: 0,
    arrived: 0,
    cleared: 0,
    closed: 0,
    cancelled: 0,
  };
  let goodsValue = 0;
  let units = 0;
  let received = 0;
  let transitSum = 0;
  let transitN = 0;
  let onTime = 0;
  let arrivedN = 0;
  for (const r of rows) {
    statusCounts[r.status] += 1;
    if (r.status === "cancelled") continue;
    stageCounts[r.stage] += 1;
    goodsValue += r.goodsValue;
    units += r.units;
    if (r.shipment.stockPostedAt) received += 1;
    if (r.shipment.actualArrivalDate && r.transitDays != null) {
      transitSum += r.transitDays;
      transitN += 1;
    }
    if (r.shipment.actualArrivalDate && r.shipment.expectedArrivalDate) {
      arrivedN += 1;
      if (r.shipment.actualArrivalDate <= r.shipment.expectedArrivalDate) onTime += 1;
    }
  }
  const active = rows.filter((r) => r.status !== "cancelled" && r.status !== "closed").length;

  const { bucket, keys } = trendKeys(period.from, period.to);
  const trendMap = new Map(keys.map((k) => [k, { expected: 0, arrived: 0, goods: 0 }]));
  const keyOf = (d: string) => (bucket === "day" ? d.slice(0, 10) : d.slice(0, 7));
  for (const r of allRows) {
    if (r.status === "cancelled") continue;
    const eta = r.shipment.expectedArrivalDate;
    if (eta) {
      const slot = trendMap.get(keyOf(eta));
      if (slot) {
        slot.expected += 1;
        slot.goods += r.goodsValue;
      }
    }
    const act = r.shipment.actualArrivalDate;
    if (act) {
      const slot = trendMap.get(keyOf(act));
      if (slot) slot.arrived += 1;
    }
  }

  const live = allRows.filter((r) => r.status !== "cancelled");
  const delayed = live.filter((r) => r.delayed).sort((a, b) => b.daysLate - a.daysLate);
  const upcoming = live
    .filter((r) => isPreArrival(r.stage) && !r.delayed && r.shipment.expectedArrivalDate)
    .sort((a, b) => a.shipment.expectedArrivalDate.localeCompare(b.shipment.expectedArrivalDate));

  const supplierMap = new Map<string, SupplierShipmentsRow>();
  for (const r of rows) {
    if (r.status === "cancelled") continue;
    const id = r.shipment.supplierId;
    const row = supplierMap.get(id) ?? { supplierId: id, count: 0, active: 0, goodsValue: 0, delayed: 0 };
    row.count += 1;
    if (r.status !== "closed") row.active += 1;
    row.goodsValue += r.goodsValue;
    if (r.delayed) row.delayed += 1;
    supplierMap.set(id, row);
  }

  const events = allRows
    .flatMap((row) => (row.shipment.statusHistory ?? []).map((entry) => ({ entry, row })))
    .sort((a, b) => b.entry.at.localeCompare(a.entry.at))
    .slice(0, 8);

  return {
    rows,
    allRows,
    stageCounts,
    statusCounts,
    active,
    inTransit: rows.filter((r) => r.status !== "cancelled" && r.stage === "in_transit").length,
    atPortCustoms: rows.filter((r) => r.status !== "cancelled" && (r.stage === "at_port" || r.stage === "in_customs")).length,
    delayed,
    upcoming,
    received,
    goodsValue,
    units,
    avgTransitDays: transitN > 0 ? transitSum / transitN : null,
    onTimePct: arrivedN > 0 ? (onTime / arrivedN) * 100 : null,
    trend: keys.map((key) => ({ key, ...trendMap.get(key)! })),
    trendBucket: bucket,
    bySupplier: [...supplierMap.values()].sort((a, b) => b.goodsValue - a.goodsValue).slice(0, 6),
    events,
  };
}

/** ISO 6346 container number shape (4 letters + 7 digits) — soft check only. */
export function looksLikeContainerNumber(value: string): boolean {
  return /^[A-Z]{4}\d{7}$/.test(value.replace(/[\s-]/g, "").toUpperCase());
}
