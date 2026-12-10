"use client";

import { useSyncExternalStore } from "react";

import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import {
  captureInventoryStockState,
  receiveStock,
  restoreInventoryStockState,
  StockError,
} from "@/lib/inventory-stock-store";
import { markImportShipmentsStockPostedForPo } from "@/lib/import-shipments-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  applyReceiptToPurchaseOrder,
  capturePurchaseOrdersState,
  getPurchaseOrderById,
  outstandingQty,
  restorePurchaseOrdersState,
} from "@/lib/purchase-orders-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { getItemById } from "@/lib/items-store";
import { allocateDocumentNumber } from "@/lib/settings/document-numbering-store";
import { getWarehouseById } from "@/lib/warehouses-store";

export const GOODS_RECEIPTS_STORAGE_KEY = "azzam-marine:goods-receipts:v1";
const STORAGE_KEY = GOODS_RECEIPTS_STORAGE_KEY;

export interface GoodsReceiptLine {
  itemId: string;
  quantity: number;
  /** Unit cost snapshot from the PO line at receipt time (original PO currency). */
  unitCost: number;
}

export interface GoodsReceiptRecord {
  id: string;
  number: string;
  purchaseOrderId: string;
  warehouseId: string;
  receiptDate: string;
  notes: string;
  lines: GoodsReceiptLine[];
  /** Client idempotency key — duplicate submits return the same receipt. */
  clientRequestId: string;
  createdAt: string;
}

export interface GoodsReceiptFormValues {
  purchaseOrderId: string;
  warehouseId: string;
  receiptDate: string;
  notes: string;
  lines: Array<{ itemId: string; quantity: string }>;
  /** Optional idempotency key for double-submit protection. */
  clientRequestId?: string;
}

type Listener = () => void;
const listeners = new Set<Listener>();

let receipts: readonly GoodsReceiptRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isReceipt(value: unknown): value is GoodsReceiptRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<GoodsReceiptRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.purchaseOrderId === "string" &&
    Array.isArray(r.lines)
  );
}

function normalize(raw: GoodsReceiptRecord): GoodsReceiptRecord {
  return {
    ...raw,
    notes: raw.notes?.trim() ?? "",
    receiptDate: raw.receiptDate || todayIsoDate(),
    clientRequestId: raw.clientRequestId?.trim() ?? "",
    lines: raw.lines.map((l) => ({
      itemId: l.itemId,
      quantity: Math.max(0, Number(l.quantity) || 0),
      unitCost: Math.max(0, Number(l.unitCost) || 0),
    })),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, receipts, normalize);
  announceEntityWrite(STORAGE_KEY);
}

/** Re-read after another tab wrote — browser-local only. */
export function reloadGoodsReceiptsFromStorage(): void {
  if (!canUseBrowserStorage()) return;
  hydrated = true;
  hydrateScheduled = true;
  receipts = loadJsonRecords(STORAGE_KEY, isReceipt, normalize) ?? [];
  emit();
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isReceipt, normalize);
  receipts = stored ?? [];
  if (!stored) persist();
}

function scheduleHydrate() {
  if (hydrated || hydrateScheduled || !canUseBrowserStorage()) return;
  hydrateScheduled = true;
  queueMicrotask(() => {
    applyStored();
    emit();
  });
}

function ensureHydrated() {
  if (hydrated || !canUseBrowserStorage()) return;
  applyStored();
  scheduleStoreEmit(emit);
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  scheduleHydrate();
  if (hydrated) {
    queueMicrotask(() => {
      if (listeners.has(listener)) listener();
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

const EMPTY_RECEIPTS: readonly GoodsReceiptRecord[] = [];

export function useGoodsReceipts(): readonly GoodsReceiptRecord[] {
  return useSyncExternalStore(subscribe, () => receipts, () => EMPTY_RECEIPTS);
}

export function listGoodsReceipts(): readonly GoodsReceiptRecord[] {
  ensureHydrated();
  return receipts;
}

export class GoodsReceiptError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "GoodsReceiptError";
  }
}

/**
 * Creates a goods receipt and posts stock in one browser-local attempt.
 * Stock is snapshotted and restored if posting fails mid-way.
 * Remaining limitation: not multi-tab ACID; concurrent tabs can race.
 */
export function createGoodsReceipt(
  values: GoodsReceiptFormValues,
): GoodsReceiptRecord {
  ensureHydrated();
  const clientRequestId = values.clientRequestId?.trim() ?? "";
  if (clientRequestId) {
    const existing = receipts.find((r) => r.clientRequestId === clientRequestId);
    if (existing) return normalize(existing);
  }
  const po = getPurchaseOrderById(values.purchaseOrderId);
  if (!po) throw new GoodsReceiptError("unknown-po");
  if (
    po.status !== "approved" &&
    po.status !== "partially_received" &&
    po.status !== "received"
  ) {
    throw new GoodsReceiptError("po-not-receivable");
  }
  const warehouse = getWarehouseById(values.warehouseId);
  if (!warehouse) throw new GoodsReceiptError("unknown-warehouse");
  if (warehouse.status !== "active") {
    throw new GoodsReceiptError("inactive-warehouse");
  }

  const lines: GoodsReceiptLine[] = [];
  const seen = new Set<string>();
  const qtyOnThisReceipt = new Map<string, number>();
  for (const form of values.lines) {
    const qty = Number(form.quantity);
    if (!form.itemId || !Number.isFinite(qty) || qty <= 0) continue;
    if (seen.has(form.itemId)) {
      throw new GoodsReceiptError("duplicate-line-item");
    }
    seen.add(form.itemId);
    const item = getItemById(form.itemId);
    if (!item) throw new GoodsReceiptError("unknown-item");
    if (item.status !== "active") {
      throw new GoodsReceiptError("inactive-item");
    }
    const poLine = po.lines.find((l) => l.itemId === form.itemId);
    if (!poLine) throw new GoodsReceiptError("item-not-on-po");
    const alreadyOnReceipt = qtyOnThisReceipt.get(form.itemId) ?? 0;
    if (qty + alreadyOnReceipt > outstandingQty(poLine) + 1e-9) {
      throw new GoodsReceiptError("over-receipt");
    }
    qtyOnThisReceipt.set(form.itemId, alreadyOnReceipt + qty);
    lines.push({
      itemId: form.itemId,
      quantity: qty,
      unitCost: poLine.unitPrice,
    });
  }
  if (!lines.length) throw new GoodsReceiptError("lines-required");

  const recordId = generatePrefixedId(
    "gr",
    receipts.map((r) => r.id),
  );
  let recordNumber: string;
  try {
    recordNumber = allocateDocumentNumber("goods_receipt");
  } catch {
    recordNumber = generatePrefixedId(
      "GR",
      receipts.map((r) => r.number),
      4,
    );
  }

  const stockSnapshot = captureInventoryStockState();
  const poSnapshot = capturePurchaseOrdersState();
  const previousReceipts = receipts;

  try {
    // skipActivity: avoid orphan activity rows if a later line fails and stock is restored.
    for (const line of lines) {
      const poLine = po.lines.find((l) => l.itemId === line.itemId);
      receiveStock({
        warehouseId: values.warehouseId,
        itemId: line.itemId,
        qty: line.quantity,
        reason: `Goods receipt ${recordNumber} for ${po.number}`,
        referenceType: "goods-receipt",
        referenceId: recordId,
        referenceLineId: poLine?.id,
        operationId: `${recordId}:${line.itemId}`,
        type: "receipt",
        skipActivity: true,
      });
    }
    applyReceiptToPurchaseOrder(
      po.id,
      lines.map((l) => ({ itemId: l.itemId, qty: l.quantity })),
    );

    const record = normalize({
      id: recordId,
      number: recordNumber,
      purchaseOrderId: po.id,
      warehouseId: values.warehouseId,
      receiptDate: values.receiptDate || todayIsoDate(),
      notes: values.notes,
      lines,
      clientRequestId,
      createdAt: nowIso(),
    });

    receipts = [record, ...receipts.map(normalize)];
    persist();
    emit();
    try {
      markImportShipmentsStockPostedForPo(po.id, values.warehouseId);
    } catch {
      /* non-fatal: GR + ledger already committed */
    }
    logClientActivity({
      entityType: "goods-receipt",
      entityId: record.id,
      action: "receive",
      summaryEn: `Goods receipt ${record.number}: ${lines.length} line(s) into warehouse ${values.warehouseId}`,
      summaryAr: `استلام بضاعة ${record.number}: ${lines.length} بند/بنود إلى المخزن ${values.warehouseId}`,
    });
    return record;
  } catch (err) {
    restoreInventoryStockState(stockSnapshot);
    restorePurchaseOrdersState(poSnapshot);
    receipts = previousReceipts;
    persist();
    emit();
    if (err instanceof GoodsReceiptError || err instanceof StockError) {
      throw err;
    }
    throw new GoodsReceiptError("posting-failed");
  }
}

export function __resetGoodsReceiptsStoreForTests(): void {
  receipts = [];
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) {
    try {
      getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    persist();
  }
  emit();
}
