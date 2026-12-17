/**
 * Stock transfers hub — pure projections over the browser-local stock ledger.
 *
 * A transfer *document* groups the transfer pairs (out at source, in at destination) posted together:
 * a multi-line batch shares its `referenceId`; a single transfer is keyed by its pair key.
 * Annex 01 §5 — transfer between warehouses + transfers report. Frontend-local only.
 */

import type { StockMovement } from "@/lib/inventory-stock-store";
import { transferDocumentId, trendKeys, type HubPeriod } from "@/lib/warehouses/warehouses-hub";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord } from "@/types/warehouse";

export interface TransferDocLine {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  imageSrc: string | null;
  unit: string;
  qty: number;
  paired: boolean;
  outMovementId: string;
  inMovementId: string | null;
  /** Pair key (operationId without `:out`) — legacy `?xfer=` links use it. */
  transferKey: string;
}

export interface TransferDocument {
  id: string;
  createdAt: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  reason: string;
  referenceType: string;
  referenceId: string;
  lines: TransferDocLine[];
  units: number;
  unpairedLines: number;
}

function pairInbound(out: StockMovement, ins: readonly StockMovement[], used: Set<string>): StockMovement | undefined {
  if (out.operationId?.endsWith(":out")) {
    const base = out.operationId.slice(0, -4);
    const hit = ins.find((i) => i.operationId === `${base}:in` && !used.has(i.id));
    if (hit) return hit;
  }
  if (out.referenceId) {
    const hit = ins.find(
      (i) => i.referenceId === out.referenceId && i.itemId === out.itemId && i.qty === out.qty && !used.has(i.id),
    );
    if (hit) return hit;
  }
  if (out.toWarehouseId) {
    return ins.find(
      (i) =>
        i.warehouseId === out.toWarehouseId &&
        i.itemId === out.itemId &&
        i.qty === out.qty &&
        Math.abs(Date.parse(i.createdAt) - Date.parse(out.createdAt)) < 5000 &&
        !used.has(i.id),
    );
  }
  return undefined;
}

/** All transfer documents, newest first. Lines whose item no longer exists keep a code fallback. */
export function buildTransferDocuments(
  movements: readonly StockMovement[],
  items: readonly CatalogItem[],
): TransferDocument[] {
  const itemById = new Map(items.map((i) => [i.id, i] as const));
  const outs = movements.filter((m) => m.type === "transfer_out").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const ins = movements.filter((m) => m.type === "transfer_in");
  const used = new Set<string>();
  const docs = new Map<string, TransferDocument>();

  for (const out of outs) {
    const inbound = pairInbound(out, ins, used);
    if (inbound) used.add(inbound.id);
    const toWarehouseId = out.toWarehouseId ?? inbound?.warehouseId ?? "";
    const baseId = transferDocumentId(out);
    // A batch id is shared by one source/destination; guard against reuse across routes.
    let id = baseId;
    const existing = docs.get(id);
    if (existing && (existing.fromWarehouseId !== out.warehouseId || existing.toWarehouseId !== toWarehouseId)) {
      id = `${baseId}~${out.id}`;
    }
    const item = itemById.get(out.itemId);
    const line: TransferDocLine = {
      key: out.id,
      itemId: out.itemId,
      itemCode: item?.itemCode ?? out.itemId,
      nameEn: item?.nameEn ?? out.itemId,
      nameAr: item?.nameAr ?? out.itemId,
      imageSrc: item?.imageSrc ?? null,
      unit: item?.unitOfMeasure ?? "",
      qty: out.qty,
      paired: Boolean(inbound),
      outMovementId: out.id,
      inMovementId: inbound?.id ?? null,
      transferKey: out.operationId?.replace(/:out$/, "") ?? out.id,
    };
    const doc = docs.get(id);
    if (doc) {
      doc.lines.push(line);
      doc.units += out.qty;
      if (!line.paired) doc.unpairedLines += 1;
      if (out.createdAt > doc.createdAt) doc.createdAt = out.createdAt;
      if (!doc.reason && out.reason) doc.reason = out.reason;
    } else {
      docs.set(id, {
        id,
        createdAt: out.createdAt,
        fromWarehouseId: out.warehouseId,
        toWarehouseId,
        reason: out.reason ?? "",
        referenceType: out.referenceType ?? "",
        referenceId: out.referenceId ?? "",
        lines: [line],
        units: out.qty,
        unpairedLines: line.paired ? 0 : 1,
      });
    }
  }

  // Inbound legs with no outbound partner (e.g. half-written data) — surface them as unpaired.
  for (const inbound of ins) {
    if (used.has(inbound.id)) continue;
    const id = `${transferDocumentId(inbound)}~in`;
    const item = itemById.get(inbound.itemId);
    const line: TransferDocLine = {
      key: inbound.id,
      itemId: inbound.itemId,
      itemCode: item?.itemCode ?? inbound.itemId,
      nameEn: item?.nameEn ?? inbound.itemId,
      nameAr: item?.nameAr ?? inbound.itemId,
      imageSrc: item?.imageSrc ?? null,
      unit: item?.unitOfMeasure ?? "",
      qty: inbound.qty,
      paired: false,
      outMovementId: "",
      inMovementId: inbound.id,
      transferKey: inbound.operationId?.replace(/:in$/, "") ?? inbound.id,
    };
    const doc = docs.get(id);
    if (doc) {
      doc.lines.push(line);
      doc.units += inbound.qty;
      doc.unpairedLines += 1;
    } else {
      docs.set(id, {
        id,
        createdAt: inbound.createdAt,
        fromWarehouseId: "",
        toWarehouseId: inbound.warehouseId,
        reason: inbound.reason ?? "",
        referenceType: inbound.referenceType ?? "",
        referenceId: inbound.referenceId ?? "",
        lines: [line],
        units: inbound.qty,
        unpairedLines: 1,
      });
    }
  }

  return [...docs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
}

/**
 * Resolve a document from a record id or a legacy `?xfer=` value
 * (document id, pair key, out/in movement id or batch reference).
 */
export function findTransferDocument(docs: readonly TransferDocument[], raw: string): TransferDocument | undefined {
  const id = raw.trim();
  if (!id) return undefined;
  return (
    docs.find((d) => d.id === id) ??
    docs.find((d) => d.referenceId === id) ??
    docs.find((d) => d.lines.some((l) => l.transferKey === id || l.outMovementId === id || l.inMovementId === id))
  );
}

export interface TransferRoute {
  fromWarehouseId: string;
  toWarehouseId: string;
  documents: number;
  units: number;
}

export interface TransferTrendPoint {
  key: string;
  units: number;
  documents: number;
}

export interface TransfersHubReport {
  documents: TransferDocument[];
  totals: {
    documents: number;
    lines: number;
    units: number;
    routes: number;
    unpairedLines: number;
    warehousesInvolved: number;
    distinctItems: number;
  };
  routes: TransferRoute[];
  trend: TransferTrendPoint[];
  trendBucket: "day" | "month";
  /** Per-warehouse sent/received units in the period. */
  byWarehouse: { warehouseId: string; sent: number; received: number }[];
}

function inPeriod(iso: string, period: HubPeriod | null): boolean {
  if (!period) return true;
  const day = iso.slice(0, 10);
  return day >= period.from && day <= period.to;
}

export function buildTransfersHub(input: {
  documents: readonly TransferDocument[];
  warehouses: readonly WarehouseRecord[];
  period: HubPeriod;
}): TransfersHubReport {
  const docs = input.documents.filter((d) => inPeriod(d.createdAt, input.period));
  const routes = new Map<string, TransferRoute>();
  const byWh = new Map<string, { warehouseId: string; sent: number; received: number }>();
  const items = new Set<string>();
  let lines = 0;
  let units = 0;
  let unpaired = 0;

  const { bucket, keys } = trendKeys(input.period.from, input.period.to);
  const trend = new Map<string, TransferTrendPoint>(keys.map((k) => [k, { key: k, units: 0, documents: 0 }]));

  for (const d of docs) {
    lines += d.lines.length;
    units += d.units;
    unpaired += d.unpairedLines;
    for (const l of d.lines) items.add(l.itemId);
    if (d.fromWarehouseId && d.toWarehouseId) {
      const rk = `${d.fromWarehouseId}>${d.toWarehouseId}`;
      const r = routes.get(rk) ?? { fromWarehouseId: d.fromWarehouseId, toWarehouseId: d.toWarehouseId, documents: 0, units: 0 };
      r.documents += 1;
      r.units += d.units;
      routes.set(rk, r);
    }
    if (d.fromWarehouseId) {
      const s = byWh.get(d.fromWarehouseId) ?? { warehouseId: d.fromWarehouseId, sent: 0, received: 0 };
      s.sent += d.lines.filter((l) => l.outMovementId).reduce((a, l) => a + l.qty, 0);
      byWh.set(d.fromWarehouseId, s);
    }
    if (d.toWarehouseId) {
      const r = byWh.get(d.toWarehouseId) ?? { warehouseId: d.toWarehouseId, sent: 0, received: 0 };
      r.received += d.lines.filter((l) => l.inMovementId).reduce((a, l) => a + l.qty, 0);
      byWh.set(d.toWarehouseId, r);
    }
    const key = bucket === "day" ? d.createdAt.slice(0, 10) : d.createdAt.slice(0, 7);
    const p = trend.get(key);
    if (p) {
      p.units += d.units;
      p.documents += 1;
    }
  }

  const order = new Map(input.warehouses.map((w, i) => [w.id, i] as const));
  return {
    documents: docs,
    totals: {
      documents: docs.length,
      lines,
      units,
      routes: routes.size,
      unpairedLines: unpaired,
      warehousesInvolved: byWh.size,
      distinctItems: items.size,
    },
    routes: [...routes.values()].sort((a, b) => b.units - a.units || b.documents - a.documents),
    trend: [...trend.values()],
    trendBucket: bucket,
    byWarehouse: [...byWh.values()].sort((a, b) => (order.get(a.warehouseId) ?? 99) - (order.get(b.warehouseId) ?? 99)),
  };
}

/** Free-text + route filter over documents (register). */
export function filterTransferDocuments(
  docs: readonly TransferDocument[],
  opts: { query?: string; fromWarehouseId?: string; toWarehouseId?: string; status?: "all" | "paired" | "unpaired" },
  warehouseLabel: (id: string) => string,
): TransferDocument[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  return docs.filter((d) => {
    if (opts.fromWarehouseId && d.fromWarehouseId !== opts.fromWarehouseId) return false;
    if (opts.toWarehouseId && d.toWarehouseId !== opts.toWarehouseId) return false;
    if (opts.status === "paired" && d.unpairedLines > 0) return false;
    if (opts.status === "unpaired" && d.unpairedLines === 0) return false;
    if (!q) return true;
    const hay = [
      d.id,
      d.reason,
      d.referenceId,
      warehouseLabel(d.fromWarehouseId),
      warehouseLabel(d.toWarehouseId),
      ...d.lines.flatMap((l) => [l.itemCode, l.nameEn, l.nameAr]),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

/** Short display form of long generated ids (`ui-batch-<uuid>` → `TR-1A2B3C4D`). */
export function shortTransferId(id: string): string {
  const m = /([0-9a-f]{8})-[0-9a-f]{4}-/i.exec(id);
  if (m) return `TR-${m[1]!.toUpperCase()}`;
  return id.length > 22 ? `${id.slice(0, 20)}…` : id;
}
