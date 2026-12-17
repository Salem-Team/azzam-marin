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
  getStockQty,
  issueStock,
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
  reverseReceiptOnPurchaseOrder,
} from "@/lib/purchase-orders-store";
import { currentActivityActor } from "@/lib/activity-actor";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { getItemById } from "@/lib/items-store";
import { allocateDocumentNumber } from "@/lib/settings/document-numbering-store";
import { getWarehouseById } from "@/lib/warehouses-store";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";

export const GOODS_RECEIPTS_STORAGE_KEY = "azzam-marine:goods-receipts:v1";
const STORAGE_KEY = GOODS_RECEIPTS_STORAGE_KEY;

export interface GoodsReceiptLine {
  itemId: string;
  /** Accepted quantity — posted to stock and counted against the PO line. */
  quantity: number;
  /** Unit cost snapshot from the PO line at receipt time (original PO currency). */
  unitCost: number;
  /**
   * Damaged / rejected quantity recorded at the dock (TA2-CSM-03-07).
   * Not posted to stock and not counted as received — stays outstanding on the PO.
   */
  damagedQty: number;
  /** Optional inspection note for this line. */
  note: string;
}

export type GoodsReceiptStatus = "posted" | "reversed";

export interface GoodsReceiptRecord {
  id: string;
  number: string;
  purchaseOrderId: string;
  warehouseId: string;
  receiptDate: string;
  /** Supplier delivery note / waybill reference. */
  deliveryNoteRef: string;
  notes: string;
  lines: GoodsReceiptLine[];
  status: GoodsReceiptStatus;
  /** Client idempotency key — duplicate submits return the same receipt. */
  clientRequestId: string;
  receivedByUserId: string;
  receivedByNameEn: string;
  receivedByNameAr: string;
  createdAt: string;
  updatedAt: string;
  reversedAt: string | null;
  reversalReason: string;
  reversedByNameEn: string;
  reversedByNameAr: string;
}

export interface GoodsReceiptFormLine {
  itemId: string;
  quantity: string;
  damagedQty?: string;
  note?: string;
}

export interface GoodsReceiptFormValues {
  purchaseOrderId: string;
  warehouseId: string;
  receiptDate: string;
  notes: string;
  deliveryNoteRef?: string;
  lines: GoodsReceiptFormLine[];
  /** Optional idempotency key for double-submit protection. */
  clientRequestId?: string;
}

/** Header fields that may change after posting (never quantities / warehouse). */
export interface GoodsReceiptHeaderPatch {
  receiptDate: string;
  deliveryNoteRef: string;
  notes: string;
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
  const r = raw as Partial<GoodsReceiptRecord> & GoodsReceiptRecord;
  return {
    ...r,
    notes: r.notes?.trim() ?? "",
    deliveryNoteRef: r.deliveryNoteRef?.trim() ?? "",
    receiptDate: r.receiptDate || todayIsoDate(),
    clientRequestId: r.clientRequestId?.trim() ?? "",
    status: r.status === "reversed" ? "reversed" : "posted",
    receivedByUserId: r.receivedByUserId ?? "",
    receivedByNameEn: r.receivedByNameEn ?? "",
    receivedByNameAr: r.receivedByNameAr ?? "",
    createdAt: r.createdAt || nowIso(),
    updatedAt: r.updatedAt || r.createdAt || nowIso(),
    reversedAt: r.reversedAt ?? null,
    reversalReason: r.reversalReason?.trim() ?? "",
    reversedByNameEn: r.reversedByNameEn ?? "",
    reversedByNameAr: r.reversedByNameAr ?? "",
    lines: r.lines.map((l) => ({
      itemId: l.itemId,
      quantity: Math.max(0, Number(l.quantity) || 0),
      unitCost: Math.max(0, Number(l.unitCost) || 0),
      damagedQty: Math.max(0, Number((l as Partial<GoodsReceiptLine>).damagedQty) || 0),
      note: ((l as Partial<GoodsReceiptLine>).note ?? "").trim(),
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

export function getGoodsReceiptById(
  idOrNumber: string,
): GoodsReceiptRecord | undefined {
  ensureHydrated();
  return receipts.find((r) => r.id === idOrNumber || r.number === idOrNumber);
}

export function goodsReceiptValue(receipt: Pick<GoodsReceiptRecord, "lines">): number {
  return receipt.lines.reduce((s, l) => s + l.quantity * l.unitCost, 0);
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
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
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
      const rawQty = form.quantity?.toString().trim() ?? "";
      const rawDamaged = form.damagedQty?.toString().trim() ?? "";
      const qty = rawQty ? Number(rawQty) : 0;
      const damaged = rawDamaged ? Number(rawDamaged) : 0;
      if (!Number.isFinite(qty) || qty < 0) throw new GoodsReceiptError("invalid-quantity");
      if (!Number.isFinite(damaged) || damaged < 0) {
        throw new GoodsReceiptError("invalid-damaged");
      }
      if (!form.itemId || (qty <= 0 && damaged <= 0)) continue;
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
      if (qty + damaged > outstandingQty(poLine) + 1e-9) {
        throw new GoodsReceiptError("over-delivery");
      }
      qtyOnThisReceipt.set(form.itemId, alreadyOnReceipt + qty);
      lines.push({
        itemId: form.itemId,
        quantity: qty,
        unitCost: poLine.unitPrice,
        damagedQty: damaged,
        note: form.note?.trim() ?? "",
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
        if (line.quantity <= 0) continue;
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
        lines.filter((l) => l.quantity > 0).map((l) => ({ itemId: l.itemId, qty: l.quantity })),
      );
  
      const actor = currentActivityActor();
      const at = nowIso();
      const record = normalize({
        id: recordId,
        number: recordNumber,
        purchaseOrderId: po.id,
        warehouseId: values.warehouseId,
        receiptDate: values.receiptDate || todayIsoDate(),
        deliveryNoteRef: values.deliveryNoteRef ?? "",
        notes: values.notes,
        lines,
        status: "posted",
        clientRequestId,
        receivedByUserId: actor.userId,
        receivedByNameEn: actor.nameEn,
        receivedByNameAr: actor.nameAr,
        createdAt: at,
        updatedAt: at,
        reversedAt: null,
        reversalReason: "",
        reversedByNameEn: "",
        reversedByNameAr: "",
      });
  
      receipts = [record, ...receipts.map(normalize)];
      persist();
      emit();
      try {
        if (lines.some((l) => l.quantity > 0)) markImportShipmentsStockPostedForPo(po.id, values.warehouseId);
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
  });
}

/**
 * Edit the posted receipt's header (date, delivery note, notes).
 * Quantities, items and warehouse are ledger-bound — correct them by reversal + new receipt.
 */
export function updateGoodsReceiptHeader(
  id: string,
  patch: GoodsReceiptHeaderPatch,
): GoodsReceiptRecord {
  ensureHydrated();
  const existing = receipts.find((r) => r.id === id);
  if (!existing) throw new GoodsReceiptError("not-found");
  if (existing.status === "reversed") throw new GoodsReceiptError("reversed");
  if (!patch.receiptDate || !/^\d{4}-\d{2}-\d{2}$/.test(patch.receiptDate)) {
    throw new GoodsReceiptError("invalid-date");
  }
  const next = normalize({
    ...existing,
    receiptDate: patch.receiptDate,
    deliveryNoteRef: patch.deliveryNoteRef,
    notes: patch.notes,
    updatedAt: nowIso(),
  });
  const changes: string[] = [];
  if (next.receiptDate !== existing.receiptDate) changes.push(`date ${existing.receiptDate} → ${next.receiptDate}`);
  if (next.deliveryNoteRef !== existing.deliveryNoteRef) changes.push("delivery note");
  if (next.notes !== existing.notes) changes.push("notes");
  if (!changes.length) return existing;
  receipts = receipts.map((r) => (r.id === id ? next : r));
  persist();
  emit();
  logClientActivity({
    entityType: "goods-receipt",
    entityId: next.id,
    action: "update",
    summaryEn: `Goods receipt ${next.number} updated: ${changes.join(", ")}`,
    summaryAr: `تعديل بيانات استلام البضاعة ${next.number}`,
    detailBefore: JSON.stringify({ receiptDate: existing.receiptDate, deliveryNoteRef: existing.deliveryNoteRef, notes: existing.notes }),
    detailAfter: JSON.stringify({ receiptDate: next.receiptDate, deliveryNoteRef: next.deliveryNoteRef, notes: next.notes }),
  });
  return next;
}

/** Why a receipt cannot be reversed right now (null = reversible). */
export function goodsReceiptReversalBlocker(
  receipt: GoodsReceiptRecord,
): "reversed" | "insufficient-stock" | "inactive-warehouse" | null {
  if (receipt.status === "reversed") return "reversed";
  const wh = getWarehouseById(receipt.warehouseId);
  if (!wh || wh.status !== "active") return "inactive-warehouse";
  for (const line of receipt.lines) {
    if (line.quantity <= 0) continue;
    if (getStockQty(receipt.warehouseId, line.itemId) + 1e-9 < line.quantity) {
      return "insufficient-stock";
    }
  }
  return null;
}

/**
 * Reverse a posted receipt: issues every accepted line back out of the warehouse
 * and reduces PO received quantities — all lines or nothing (browser-local rollback).
 */
export function reverseGoodsReceipt(
  id: string,
  reason: string,
): GoodsReceiptRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = receipts.find((r) => r.id === id);
    if (!existing) throw new GoodsReceiptError("not-found");
    const why = reason.trim();
    if (!why) throw new GoodsReceiptError("reason-required");
    const blocker = goodsReceiptReversalBlocker(existing);
    if (blocker) throw new GoodsReceiptError(blocker);
  
    const stockSnapshot = captureInventoryStockState();
    const poSnapshot = capturePurchaseOrdersState();
    const previousReceipts = receipts;
    try {
      for (const line of existing.lines) {
        if (line.quantity <= 0) continue;
        issueStock({
          warehouseId: existing.warehouseId,
          itemId: line.itemId,
          qty: line.quantity,
          reason: `Reversal of goods receipt ${existing.number}: ${why}`,
          referenceType: "goods-receipt-reversal",
          referenceId: existing.id,
          operationId: `${existing.id}:reverse:${line.itemId}`,
          type: "adjustment",
          skipActivity: true,
        });
      }
      if (getPurchaseOrderById(existing.purchaseOrderId)) {
        reverseReceiptOnPurchaseOrder(
          existing.purchaseOrderId,
          existing.lines.filter((l) => l.quantity > 0).map((l) => ({ itemId: l.itemId, qty: l.quantity })),
        );
      }
      const actor = currentActivityActor();
      const at = nowIso();
      const next = normalize({
        ...existing,
        status: "reversed",
        reversedAt: at,
        reversalReason: why,
        reversedByNameEn: actor.nameEn,
        reversedByNameAr: actor.nameAr,
        updatedAt: at,
      });
      receipts = receipts.map((r) => (r.id === id ? next : r));
      persist();
      emit();
      logClientActivity({
        entityType: "goods-receipt",
        entityId: next.id,
        action: "reverse",
        summaryEn: `Goods receipt ${next.number} reversed: ${why}`,
        summaryAr: `عكس استلام البضاعة ${next.number}: ${why}`,
      });
      return next;
    } catch (err) {
      restoreInventoryStockState(stockSnapshot);
      restorePurchaseOrdersState(poSnapshot);
      receipts = previousReceipts;
      persist();
      emit();
      if (err instanceof GoodsReceiptError) throw err;
      if (err instanceof StockError) throw new GoodsReceiptError(err.code);
      throw new GoodsReceiptError("reversal-failed");
    }
  });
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

registerStorageReloader(GOODS_RECEIPTS_STORAGE_KEY, reloadGoodsReceiptsFromStorage); // AM-52
