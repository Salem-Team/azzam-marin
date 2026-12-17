/**
 * Import costs hub metrics — Annex 01 §6.3 / §33, TA2-CSM-06-04/05.
 * Pure helpers over worksheet + shipment records (no store access).
 */

import {
  computeImportCostAllocation,
  IMPORT_COST_CHARGE_KINDS,
  importCostChargeTotal,
  importCostStatus,
} from "@/lib/import-costs-store";
import type {
  ImportCostAllocationPreview,
  ImportCostChargeKind,
  ImportCostEvent,
  ImportCostRecord,
  ImportCostStatus,
} from "@/types/import-cost";
import type { ImportShipmentRecord } from "@/types/import-shipment";

export interface ImportCostRow {
  record: ImportCostRecord;
  shipment: ImportShipmentRecord | undefined;
  status: ImportCostStatus;
  /** Reference date for period filters (YYYY-MM-DD). */
  date: string;
  goodsValue: number;
  charges: number;
  landedTotal: number;
  /** Charges ÷ goods value × 100 (null when goods value is zero). */
  upliftPct: number | null;
  lineCount: number;
  mixedMethods: boolean;
}

export interface ImportCostsHubReport {
  rows: ImportCostRow[];
  counts: Record<ImportCostStatus, number>;
  catalogApplied: number;
  totalCharges: number;
  approvedCharges: number;
  goodsValue: number;
  landedTotal: number;
  upliftPct: number | null;
  byKind: Array<{ kind: ImportCostChargeKind; amount: number }>;
  trend: Array<{ key: string; goods: number; charges: number; upliftPct: number | null }>;
  trendBucket: "day" | "month";
  awaiting: ImportShipmentRecord[];
  byShipment: Array<{ row: ImportCostRow; byKind: Partial<Record<ImportCostChargeKind, number>> }>;
  events: Array<{ event: ImportCostEvent; row: ImportCostRow }>;
}

export function shipmentGoodsValue(shipment: ImportShipmentRecord | undefined): number {
  if (!shipment) return 0;
  return shipment.lines.reduce((s, l) => s + l.quantity * l.unitCost, 0);
}

export function shipmentReferenceDate(
  shipment: ImportShipmentRecord | undefined,
  fallback: string,
): string {
  const d =
    shipment?.actualArrivalDate ||
    shipment?.expectedArrivalDate ||
    shipment?.shipDate ||
    fallback;
  return d.slice(0, 10);
}

export function upliftPct(charges: number, goods: number): number | null {
  return goods > 0 ? (charges / goods) * 100 : null;
}

export function buildImportCostRow(
  record: ImportCostRecord,
  shipment: ImportShipmentRecord | undefined,
): ImportCostRow {
  const goodsValue = shipmentGoodsValue(shipment);
  const charges = importCostChargeTotal(record);
  return {
    record,
    shipment,
    status: importCostStatus(record),
    date: shipmentReferenceDate(shipment, record.createdAt),
    goodsValue,
    charges,
    landedTotal: goodsValue + charges,
    upliftPct: upliftPct(charges, goodsValue),
    lineCount: shipment?.lines.length ?? 0,
    mixedMethods: record.charges.some(
      (c) => c.allocationMethod && c.allocationMethod !== record.allocationMethod,
    ),
  };
}

export function chargesByKind(
  records: readonly ImportCostRecord[],
): Array<{ kind: ImportCostChargeKind; amount: number }> {
  const totals = new Map<ImportCostChargeKind, number>();
  for (const r of records) {
    for (const c of r.charges) totals.set(c.kind, (totals.get(c.kind) ?? 0) + c.amount);
  }
  return IMPORT_COST_CHARGE_KINDS.map((kind) => ({ kind, amount: totals.get(kind) ?? 0 })).filter(
    (k) => k.amount > 0,
  );
}

function dayDiff(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function trendKeys(from: string, to: string): { bucket: "day" | "month"; keys: string[] } {
  const span = dayDiff(from, to);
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

export function buildImportCostsHub(
  costs: readonly ImportCostRecord[],
  shipments: readonly ImportShipmentRecord[],
  period: { from: string; to: string },
): ImportCostsHubReport {
  const shipmentById = new Map(shipments.map((s) => [s.id, s] as const));
  const allRows = costs.map((c) => buildImportCostRow(c, shipmentById.get(c.shipmentId)));
  const rows = allRows
    .filter((r) => r.date >= period.from && r.date <= period.to)
    .sort((a, b) => b.record.updatedAt.localeCompare(a.record.updatedAt));

  const counts: Record<ImportCostStatus, number> = { draft: 0, pending_review: 0, approved: 0 };
  let catalogApplied = 0;
  let totalCharges = 0;
  let approvedCharges = 0;
  let goodsValue = 0;
  for (const r of rows) {
    counts[r.status] += 1;
    if (r.record.catalogCostAppliedAt) catalogApplied += 1;
    totalCharges += r.charges;
    goodsValue += r.goodsValue;
    if (r.status === "approved") approvedCharges += r.charges;
  }

  const { bucket, keys } = trendKeys(period.from, period.to);
  const trendMap = new Map<string, { goods: number; charges: number }>(keys.map((k) => [k, { goods: 0, charges: 0 }]));
  for (const r of rows) {
    const key = bucket === "day" ? r.date : r.date.slice(0, 7);
    const slot = trendMap.get(key);
    if (!slot) continue;
    slot.goods += r.goodsValue;
    slot.charges += r.charges;
  }

  const costed = new Set(costs.map((c) => c.shipmentId));
  const awaiting = shipments
    .filter((s) => s.status !== "cancelled" && !costed.has(s.id))
    .sort((a, b) =>
      (a.expectedArrivalDate || a.shipDate || a.createdAt).localeCompare(
        b.expectedArrivalDate || b.shipDate || b.createdAt,
      ),
    );

  const byShipment = rows
    .filter((r) => r.charges > 0)
    .sort((a, b) => b.charges - a.charges)
    .slice(0, 6)
    .map((row) => {
      const byKind: Partial<Record<ImportCostChargeKind, number>> = {};
      for (const c of row.record.charges) byKind[c.kind] = (byKind[c.kind] ?? 0) + c.amount;
      return { row, byKind };
    });

  const rowById = new Map(allRows.map((r) => [r.record.id, r] as const));
  const events = costs
    .flatMap((c) => (c.history ?? []).map((event) => ({ event, row: rowById.get(c.id)! })))
    .sort((a, b) => b.event.at.localeCompare(a.event.at))
    .slice(0, 8);

  return {
    rows,
    counts,
    catalogApplied,
    totalCharges,
    approvedCharges,
    goodsValue,
    landedTotal: goodsValue + totalCharges,
    upliftPct: upliftPct(totalCharges, goodsValue),
    byKind: chargesByKind(rows.map((r) => r.record)),
    trend: keys.map((key) => {
      const v = trendMap.get(key)!;
      return { key, goods: v.goods, charges: v.charges, upliftPct: upliftPct(v.charges, v.goods) };
    }),
    trendBucket: bucket,
    awaiting,
    byShipment,
    events,
  };
}

/** Safe allocation for display — returns the error code instead of throwing. */
export function tryAllocation(
  shipment: ImportShipmentRecord | undefined,
  input: Parameters<typeof computeImportCostAllocation>[1],
): { preview: ImportCostAllocationPreview | null; error: string | null } {
  if (!shipment) return { preview: null, error: "unknown-shipment" };
  try {
    return { preview: computeImportCostAllocation(shipment, input), error: null };
  } catch (e) {
    const code = e && typeof e === "object" && "code" in e ? String((e as { code: unknown }).code) : "generic";
    return { preview: null, error: code };
  }
}
