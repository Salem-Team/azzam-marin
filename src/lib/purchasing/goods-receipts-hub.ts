/**
 * Goods Receipts hub — pure projections over browser-local GR / PO / PI / supplier records.
 * Annex 01 §2.2 + §5 (استلام البضائع) · Annex 02 TA2-CSM-03-06/07 (expected vs received, damaged).
 * Frontend projection only — not a server receiving ledger.
 */

import type { GoodsReceiptRecord, GoodsReceiptStatus } from "@/lib/goods-receipts-store";
import { trendKeys, type HubPeriod } from "@/lib/warehouses/warehouses-hub";
import type { CatalogItem } from "@/types/catalog";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { PurchaseOrderRecord } from "@/types/purchase-order";
import type { SupplierRecord } from "@/types/supplier";

export type ReceiptCurrency = "USD" | "EGP";

/** The business document the receipt was posted against (what the employee sees). */
export interface ReceiptSource {
  kind: "invoice" | "order";
  /** Purchase invoice id (kind = invoice) or PO id (kind = order). */
  id: string;
  number: string;
  /** Commitment / legacy PO id — always the receiving anchor. */
  purchaseOrderId: string;
  purchaseOrderNumber: string;
  invoiceStatus: PurchaseInvoiceRecord["status"] | null;
}

export interface ReceiptDocLine {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  unit: string;
  imageSrc: string | null;
  quantity: number;
  damagedQty: number;
  unitCost: number;
  value: number;
  note: string;
  /** PO line context (current, not at receipt time). */
  orderedQty: number;
  receivedToDateQty: number;
  outstandingQty: number;
}

export interface ReceiptDocument {
  id: string;
  number: string;
  status: GoodsReceiptStatus;
  receiptDate: string;
  createdAt: string;
  updatedAt: string;
  warehouseId: string;
  supplierId: string;
  supplierNameEn: string;
  supplierNameAr: string;
  supplierCode: string;
  currency: ReceiptCurrency;
  source: ReceiptSource;
  deliveryNoteRef: string;
  notes: string;
  receivedByNameEn: string;
  receivedByNameAr: string;
  reversedAt: string | null;
  reversalReason: string;
  reversedByNameEn: string;
  reversedByNameAr: string;
  lines: ReceiptDocLine[];
  units: number;
  damaged: number;
  value: number;
}

/** A purchase document that still has quantity waiting to be received. */
export interface PendingReceiptSource {
  source: ReceiptSource;
  supplierId: string;
  supplierNameEn: string;
  supplierNameAr: string;
  currency: ReceiptCurrency;
  warehouseId: string;
  expectedDate: string;
  orderedQty: number;
  receivedQty: number;
  outstandingQty: number;
  outstandingValue: number;
  lineCount: number;
  overdue: boolean;
  receiptCount: number;
}

export interface ReceiptTrendPoint {
  key: string;
  units: number;
  receipts: number;
}

export interface GoodsReceiptsHubReport {
  documents: ReceiptDocument[];
  totals: {
    receipts: number;
    reversed: number;
    units: number;
    damaged: number;
    lines: number;
    valueUsd: number;
    valueEgp: number;
    suppliers: number;
    pendingSources: number;
    pendingUnits: number;
    overdueSources: number;
    /** received / (received + damaged) across posted receipts, 0–1 (null = no data). */
    acceptanceRate: number | null;
  };
  trend: ReceiptTrendPoint[];
  trendBucket: "day" | "month";
  bySupplier: Array<{ supplierId: string; nameEn: string; nameAr: string; units: number; receipts: number }>;
  byWarehouse: Array<{ warehouseId: string; units: number; receipts: number }>;
  pending: PendingReceiptSource[];
}

const EPS = 1e-9;

function outstanding(line: { quantity: number; receivedQty: number }): number {
  return Math.max(0, line.quantity - line.receivedQty);
}

function invoiceForOrder(
  order: PurchaseOrderRecord,
  invoiceById: ReadonlyMap<string, PurchaseInvoiceRecord>,
  invoiceByOrder: ReadonlyMap<string, PurchaseInvoiceRecord>,
): PurchaseInvoiceRecord | undefined {
  if (order.linkedPurchaseInvoiceId) {
    const linked = invoiceById.get(order.linkedPurchaseInvoiceId);
    if (linked) return linked;
  }
  return invoiceByOrder.get(order.id);
}

export function resolveReceiptSource(
  orderId: string,
  orderById: ReadonlyMap<string, PurchaseOrderRecord>,
  invoiceById: ReadonlyMap<string, PurchaseInvoiceRecord>,
  invoiceByOrder: ReadonlyMap<string, PurchaseInvoiceRecord>,
): ReceiptSource {
  const order = orderById.get(orderId);
  if (!order) {
    return { kind: "order", id: orderId, number: orderId, purchaseOrderId: orderId, purchaseOrderNumber: orderId, invoiceStatus: null };
  }
  const inv = invoiceForOrder(order, invoiceById, invoiceByOrder);
  if (inv) {
    return {
      kind: "invoice",
      id: inv.id,
      number: inv.number,
      purchaseOrderId: order.id,
      purchaseOrderNumber: order.number,
      invoiceStatus: inv.status,
    };
  }
  return { kind: "order", id: order.id, number: order.number, purchaseOrderId: order.id, purchaseOrderNumber: order.number, invoiceStatus: null };
}

export interface HubLookups {
  orderById: Map<string, PurchaseOrderRecord>;
  invoiceById: Map<string, PurchaseInvoiceRecord>;
  invoiceByOrder: Map<string, PurchaseInvoiceRecord>;
  supplierById: Map<string, SupplierRecord>;
  itemById: Map<string, CatalogItem>;
}

export function buildHubLookups(input: {
  orders: readonly PurchaseOrderRecord[];
  invoices: readonly PurchaseInvoiceRecord[];
  suppliers: readonly SupplierRecord[];
  items: readonly CatalogItem[];
}): HubLookups {
  const invoiceByOrder = new Map<string, PurchaseInvoiceRecord>();
  // Prefer a non-void invoice when several reference the same PO.
  for (const inv of input.invoices) {
    if (!inv.purchaseOrderId) continue;
    const cur = invoiceByOrder.get(inv.purchaseOrderId);
    if (!cur || (cur.status === "void" && inv.status !== "void")) invoiceByOrder.set(inv.purchaseOrderId, inv);
  }
  return {
    orderById: new Map(input.orders.map((o) => [o.id, o] as const)),
    invoiceById: new Map(input.invoices.map((i) => [i.id, i] as const)),
    invoiceByOrder,
    supplierById: new Map(input.suppliers.map((s) => [s.id, s] as const)),
    itemById: new Map(input.items.map((i) => [i.id, i] as const)),
  };
}

export function buildReceiptDocument(receipt: GoodsReceiptRecord, lk: HubLookups): ReceiptDocument {
  const order = lk.orderById.get(receipt.purchaseOrderId);
  const supplier = order ? lk.supplierById.get(order.supplierId) : undefined;
  const source = resolveReceiptSource(receipt.purchaseOrderId, lk.orderById, lk.invoiceById, lk.invoiceByOrder);
  const lines: ReceiptDocLine[] = receipt.lines.map((l, i) => {
    const item = lk.itemById.get(l.itemId);
    const poLine = order?.lines.find((pl) => pl.itemId === l.itemId);
    return {
      key: `${receipt.id}:${i}`,
      itemId: l.itemId,
      itemCode: item?.itemCode ?? poLine?.itemCode ?? l.itemId,
      nameEn: item?.nameEn || poLine?.descriptionEn || l.itemId,
      nameAr: item?.nameAr || poLine?.descriptionAr || item?.nameEn || l.itemId,
      unit: item?.unitOfMeasure ?? "",
      imageSrc: item?.imageSrc ?? null,
      quantity: l.quantity,
      damagedQty: l.damagedQty,
      unitCost: l.unitCost,
      value: l.quantity * l.unitCost,
      note: l.note,
      orderedQty: poLine?.quantity ?? 0,
      receivedToDateQty: poLine?.receivedQty ?? 0,
      outstandingQty: poLine ? outstanding(poLine) : 0,
    };
  });
  return {
    id: receipt.id,
    number: receipt.number,
    status: receipt.status,
    receiptDate: receipt.receiptDate,
    createdAt: receipt.createdAt,
    updatedAt: receipt.updatedAt,
    warehouseId: receipt.warehouseId,
    supplierId: order?.supplierId ?? "",
    supplierNameEn: supplier?.nameEn ?? order?.supplierId ?? "",
    supplierNameAr: supplier?.nameAr || supplier?.nameEn || order?.supplierId || "",
    supplierCode: supplier?.code ?? "",
    currency: order?.currency ?? "USD",
    source,
    deliveryNoteRef: receipt.deliveryNoteRef,
    notes: receipt.notes,
    receivedByNameEn: receipt.receivedByNameEn,
    receivedByNameAr: receipt.receivedByNameAr,
    reversedAt: receipt.reversedAt,
    reversalReason: receipt.reversalReason,
    reversedByNameEn: receipt.reversedByNameEn,
    reversedByNameAr: receipt.reversedByNameAr,
    lines,
    units: lines.reduce((s, l) => s + l.quantity, 0),
    damaged: lines.reduce((s, l) => s + l.damagedQty, 0),
    value: lines.reduce((s, l) => s + l.value, 0),
  };
}

/** PO-anchored documents that can still receive (excludes void invoices / cancelled POs). */
export function isReceivableOrder(order: PurchaseOrderRecord, lk: HubLookups): boolean {
  if (order.status !== "approved" && order.status !== "partially_received" && order.status !== "received") return false;
  if (!order.lines.some((l) => outstanding(l) > EPS)) return false;
  const inv = invoiceForOrder(order, lk.invoiceById, lk.invoiceByOrder);
  if (inv && inv.status === "void") return false;
  return true;
}

export function buildPendingSources(
  orders: readonly PurchaseOrderRecord[],
  receipts: readonly GoodsReceiptRecord[],
  lk: HubLookups,
  today: string,
): PendingReceiptSource[] {
  const receiptCount = new Map<string, number>();
  for (const r of receipts) {
    if (r.status === "posted") receiptCount.set(r.purchaseOrderId, (receiptCount.get(r.purchaseOrderId) ?? 0) + 1);
  }
  return orders
    .filter((o) => isReceivableOrder(o, lk))
    .map((o) => {
      const supplier = lk.supplierById.get(o.supplierId);
      const inv = invoiceForOrder(o, lk.invoiceById, lk.invoiceByOrder);
      const ordered = o.lines.reduce((s, l) => s + l.quantity, 0);
      const received = o.lines.reduce((s, l) => s + Math.min(l.receivedQty, l.quantity), 0);
      const out = o.lines.reduce((s, l) => s + outstanding(l), 0);
      const expected = o.expectedDeliveryDate || "";
      return {
        source: resolveReceiptSource(o.id, lk.orderById, lk.invoiceById, lk.invoiceByOrder),
        supplierId: o.supplierId,
        supplierNameEn: supplier?.nameEn ?? o.supplierId,
        supplierNameAr: supplier?.nameAr || supplier?.nameEn || o.supplierId,
        currency: o.currency,
        warehouseId: o.warehouseId || inv?.warehouseId || "",
        expectedDate: expected,
        orderedQty: ordered,
        receivedQty: received,
        outstandingQty: out,
        outstandingValue: o.lines.reduce((s, l) => s + outstanding(l) * l.unitPrice, 0),
        lineCount: o.lines.filter((l) => outstanding(l) > EPS).length,
        overdue: Boolean(expected) && expected < today,
        receiptCount: receiptCount.get(o.id) ?? 0,
      };
    })
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || (a.expectedDate || "9999").localeCompare(b.expectedDate || "9999") || b.outstandingQty - a.outstandingQty);
}

function inPeriod(day: string, period: HubPeriod | null): boolean {
  if (!period) return true;
  const d = day.slice(0, 10);
  return d >= period.from && d <= period.to;
}

export function buildGoodsReceiptsHub(input: {
  receipts: readonly GoodsReceiptRecord[];
  orders: readonly PurchaseOrderRecord[];
  invoices: readonly PurchaseInvoiceRecord[];
  suppliers: readonly SupplierRecord[];
  items: readonly CatalogItem[];
  period: HubPeriod;
  today: string;
}): GoodsReceiptsHubReport {
  const lk = buildHubLookups(input);
  const documents = input.receipts
    .filter((r) => inPeriod(r.receiptDate, input.period))
    .map((r) => buildReceiptDocument(r, lk))
    .sort((a, b) => b.receiptDate.localeCompare(a.receiptDate) || b.createdAt.localeCompare(a.createdAt));

  const posted = documents.filter((d) => d.status === "posted");
  const { bucket, keys } = trendKeys(input.period.from, input.period.to);
  const trend = new Map<string, ReceiptTrendPoint>(keys.map((k) => [k, { key: k, units: 0, receipts: 0 }]));
  const bySupplier = new Map<string, { supplierId: string; nameEn: string; nameAr: string; units: number; receipts: number }>();
  const byWarehouse = new Map<string, { warehouseId: string; units: number; receipts: number }>();
  let units = 0;
  let damaged = 0;
  let lines = 0;
  let valueUsd = 0;
  let valueEgp = 0;

  for (const d of posted) {
    units += d.units;
    damaged += d.damaged;
    lines += d.lines.length;
    if (d.currency === "EGP") valueEgp += d.value;
    else valueUsd += d.value;
    const key = bucket === "day" ? d.receiptDate.slice(0, 10) : d.receiptDate.slice(0, 7);
    const p = trend.get(key);
    if (p) {
      p.units += d.units;
      p.receipts += 1;
    }
    if (d.supplierId) {
      const s = bySupplier.get(d.supplierId) ?? { supplierId: d.supplierId, nameEn: d.supplierNameEn, nameAr: d.supplierNameAr, units: 0, receipts: 0 };
      s.units += d.units;
      s.receipts += 1;
      bySupplier.set(d.supplierId, s);
    }
    const w = byWarehouse.get(d.warehouseId) ?? { warehouseId: d.warehouseId, units: 0, receipts: 0 };
    w.units += d.units;
    w.receipts += 1;
    byWarehouse.set(d.warehouseId, w);
  }

  const pending = buildPendingSources(input.orders, input.receipts, lk, input.today);
  return {
    documents,
    totals: {
      receipts: posted.length,
      reversed: documents.length - posted.length,
      units,
      damaged,
      lines,
      valueUsd,
      valueEgp,
      suppliers: bySupplier.size,
      pendingSources: pending.length,
      pendingUnits: pending.reduce((s, p) => s + p.outstandingQty, 0),
      overdueSources: pending.filter((p) => p.overdue).length,
      acceptanceRate: units + damaged > 0 ? units / (units + damaged) : null,
    },
    trend: [...trend.values()],
    trendBucket: bucket,
    bySupplier: [...bySupplier.values()].sort((a, b) => b.units - a.units),
    byWarehouse: [...byWarehouse.values()].sort((a, b) => b.units - a.units),
    pending,
  };
}

export type ReceiptStatusFilter = "all" | "posted" | "damaged" | "reversed";

export function filterReceiptDocuments(
  docs: readonly ReceiptDocument[],
  opts: { query?: string; warehouseId?: string; supplierId?: string; status?: ReceiptStatusFilter },
): ReceiptDocument[] {
  const q = opts.query?.trim().toLowerCase() ?? "";
  return docs.filter((d) => {
    if (opts.warehouseId && d.warehouseId !== opts.warehouseId) return false;
    if (opts.supplierId && d.supplierId !== opts.supplierId) return false;
    if (opts.status === "posted" && d.status !== "posted") return false;
    if (opts.status === "reversed" && d.status !== "reversed") return false;
    if (opts.status === "damaged" && !(d.status === "posted" && d.damaged > 0)) return false;
    if (!q) return true;
    const hay = [
      d.number,
      d.source.number,
      d.source.purchaseOrderNumber,
      d.supplierNameEn,
      d.supplierNameAr,
      d.supplierCode,
      d.deliveryNoteRef,
      d.notes,
      ...d.lines.flatMap((l) => [l.itemCode, l.nameEn, l.nameAr]),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}
