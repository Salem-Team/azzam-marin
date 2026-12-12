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
import { getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { getItemById, listItems } from "@/lib/items-store";
// Runtime-only use (inside functions) — safe despite the reverse import.
import { listPurchaseInvoices } from "@/lib/purchase-invoices-store";
import { currentActivityActor } from "@/lib/activity-actor";
import { logClientActivity } from "@/lib/log-client-activity";
import { allocateDocumentNumber } from "@/lib/settings/document-numbering-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import {
  linkSupplierPurchaseOrder,
  listSuppliers,
} from "@/lib/suppliers-store";
import type {
  PurchaseOrderFormValues,
  PurchaseOrderLine,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
} from "@/types/purchase-order";
import { registerStorageReloader } from "@/lib/storage-transaction";

export const PURCHASE_ORDERS_STORAGE_KEY = "azzam-marine:purchase-orders:v1";
const STORAGE_KEY = PURCHASE_ORDERS_STORAGE_KEY;

type Listener = () => void;
const listeners = new Set<Listener>();

let orders: readonly PurchaseOrderRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;
let lastPersistError: string | null = null;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isOrder(value: unknown): value is PurchaseOrderRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<PurchaseOrderRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.number === "string" &&
    typeof r.supplierId === "string" &&
    Array.isArray(r.lines)
  );
}

function normalizeLine(line: PurchaseOrderLine): PurchaseOrderLine {
  return {
    ...line,
    quantity: Math.max(0, Number(line.quantity) || 0),
    unitPrice: Math.max(0, Number(line.unitPrice) || 0),
    receivedQty: Math.max(0, Number(line.receivedQty) || 0),
    itemCode: line.itemCode ?? "",
    descriptionEn: line.descriptionEn ?? "",
    descriptionAr: line.descriptionAr ?? "",
  };
}

function snapshotFx(asOf: string): number | null {
  const rate = getLatestExchangeRate(asOf);
  return rate && rate.egpPerUsd > 0 ? rate.egpPerUsd : null;
}

function normalize(raw: PurchaseOrderRecord): PurchaseOrderRecord {
  return {
    ...raw,
    number: raw.number.trim(),
    supplierId: raw.supplierId.trim(),
    orderDate: raw.orderDate || todayIsoDate(),
    expectedDeliveryDate: raw.expectedDeliveryDate || "",
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    status: raw.status || "draft",
    notes: raw.notes?.trim() ?? "",
    warehouseId: raw.warehouseId?.trim() ?? "",
    cashboxId: raw.cashboxId?.trim() ?? "",
    brandIds: Array.isArray(raw.brandIds)
      ? raw.brandIds.map((id) => String(id).trim()).filter(Boolean)
      : [],
    referenceNumber: raw.referenceNumber?.trim() ?? "",
    origin: raw.origin === "direct_invoice" ? "direct_invoice" : "manual",
    linkedPurchaseInvoiceId: raw.linkedPurchaseInvoiceId?.trim() || null,
    exchangeRateEgpPerUsd:
      raw.exchangeRateEgpPerUsd == null ||
      !Number.isFinite(raw.exchangeRateEgpPerUsd) ||
      raw.exchangeRateEgpPerUsd <= 0
        ? null
        : raw.exchangeRateEgpPerUsd,
    lines: (raw.lines ?? []).map(normalizeLine),
    createdByUserId: raw.createdByUserId?.trim() ?? "",
    createdByNameEn: raw.createdByNameEn?.trim() ?? "",
    createdByNameAr: raw.createdByNameAr?.trim() ?? "",
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  lastPersistError = saveJsonRecords(STORAGE_KEY, orders, normalize).ok
    ? null
    : "persist-failed";
  if (!lastPersistError) announceEntityWrite(STORAGE_KEY);
}

/** Re-read after another tab wrote — browser-local only. */
export function reloadPurchaseOrdersFromStorage(): void {
  if (!canUseBrowserStorage()) return;
  hydrated = true;
  hydrateScheduled = true;
  orders = loadJsonRecords(STORAGE_KEY, isOrder, normalize) ?? [];
  emit();
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isOrder, normalize);
  orders = stored ?? [];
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

const EMPTY_ORDERS: readonly PurchaseOrderRecord[] = [];

export function usePurchaseOrders(): readonly PurchaseOrderRecord[] {
  return useSyncExternalStore(subscribe, () => orders, () => EMPTY_ORDERS);
}

export function usePurchaseOrdersHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => hydrated, () => false);
}

export function listPurchaseOrders(): readonly PurchaseOrderRecord[] {
  ensureHydrated();
  return orders;
}

export function getPurchaseOrderById(
  id: string,
): PurchaseOrderRecord | undefined {
  ensureHydrated();
  return orders.find((o) => o.id === id || o.number === id);
}

export function purchaseOrderLineTotal(line: PurchaseOrderLine): number {
  return line.quantity * line.unitPrice;
}

export function purchaseOrderTotal(order: PurchaseOrderRecord): number {
  return order.lines.reduce((sum, line) => sum + purchaseOrderLineTotal(line), 0);
}

export function outstandingQty(line: PurchaseOrderLine): number {
  return Math.max(0, line.quantity - line.receivedQty);
}

export class PurchaseOrderError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "PurchaseOrderError";
  }
}

function buildLines(
  forms: PurchaseOrderFormValues["lines"],
): PurchaseOrderLine[] {
  if (!forms.length) throw new PurchaseOrderError("lines-required");
  const lines: PurchaseOrderLine[] = [];
  const seen = new Set<string>();
  for (const [index, form] of forms.entries()) {
    const item = getItemById(form.itemId);
    if (!item) throw new PurchaseOrderError("unknown-item");
    if (seen.has(item.id)) throw new PurchaseOrderError("duplicate-line-item");
    seen.add(item.id);
    const quantity = Number(form.quantity);
    const unitPrice = Number(form.unitPrice);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new PurchaseOrderError("invalid-quantity");
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new PurchaseOrderError("invalid-price");
    }
    lines.push(
      normalizeLine({
        id: `pol-${index + 1}`,
        itemId: item.id,
        itemCode: item.itemCode,
        descriptionEn: item.nameEn,
        descriptionAr: item.nameAr,
        quantity,
        unitPrice,
        receivedQty: 0,
      }),
    );
  }
  return lines;
}

export function createPurchaseOrder(
  values: PurchaseOrderFormValues,
): PurchaseOrderRecord {
  ensureHydrated();
  const supplier = listSuppliers().find((s) => s.id === values.supplierId);
  if (!supplier) throw new PurchaseOrderError("unknown-supplier");
  if (supplier.status !== "active") {
    throw new PurchaseOrderError("inactive-supplier");
  }
  // Ensure items catalog hydrated for lookups
  listItems();
  const lines = buildLines(values.lines);
  const stamp = nowIso();
  const actor = currentActivityActor();
  const orderDate = values.orderDate || todayIsoDate();
  let number: string;
  try {
    number = allocateDocumentNumber("purchase_order");
  } catch {
    const fallback = generatePrefixedId(
      "PO",
      orders.map((o) => o.number),
      4,
    );
    number = `${fallback}-${new Date().getFullYear()}`;
  }
  const record = normalize({
    id: generatePrefixedId(
      "po",
      orders.map((o) => o.id),
    ),
    number,
    supplierId: supplier.id,
    orderDate,
    expectedDeliveryDate: values.expectedDeliveryDate,
    currency: values.currency,
    status: "draft",
    notes: values.notes,
    warehouseId: values.warehouseId?.trim() ?? "",
    cashboxId: values.cashboxId?.trim() ?? "",
    brandIds: (values.brandIds ?? [])
      .map((id) => id.trim())
      .filter(Boolean),
    referenceNumber: values.referenceNumber?.trim() ?? "",
    origin: "manual",
    linkedPurchaseInvoiceId: null,
    exchangeRateEgpPerUsd: snapshotFx(orderDate),
    lines,
    createdByUserId: actor.userId,
    createdByNameEn: actor.nameEn,
    createdByNameAr: actor.nameAr,
    createdAt: stamp,
    updatedAt: stamp,
  });
  const previous = orders;
  orders = [record, ...orders.map(normalize)];
  persist();
  if (lastPersistError) {
    orders = previous;
    emit();
    throw new PurchaseOrderError("persist-failed");
  }
  try {
    linkSupplierPurchaseOrder(supplier.id, record.id);
  } catch {
    /* supplier link is best-effort; PO remains source of truth */
  }
  emit();
  logClientActivity({
    entityType: "purchase_order",
    entityId: record.id,
    action: "create",
    summaryEn: `Created purchase order ${record.number}`,
    summaryAr: `تم إنشاء أمر شراء ${record.number}`,
  });
  return record;
}

/**
 * Approved commitment PO created for a direct purchase invoice.
 * Keeps GR / receiveStock PO-anchored without forcing the employee through a
 * separate PO wizard (owner-authorized PI-first UX; Annex §6.1 preserved).
 */
export function createDirectInvoiceCommitmentOrder(
  values: PurchaseOrderFormValues & { linkedPurchaseInvoiceId?: string },
): PurchaseOrderRecord {
  ensureHydrated();
  const supplier = listSuppliers().find((s) => s.id === values.supplierId);
  if (!supplier) throw new PurchaseOrderError("unknown-supplier");
  if (supplier.status !== "active") {
    throw new PurchaseOrderError("inactive-supplier");
  }
  listItems();
  const lines = buildLines(values.lines);
  const stamp = nowIso();
  const actor = currentActivityActor();
  const orderDate = values.orderDate || todayIsoDate();
  let number: string;
  try {
    number = allocateDocumentNumber("purchase_order");
  } catch {
    const fallback = generatePrefixedId(
      "PO",
      orders.map((o) => o.number),
      4,
    );
    number = `${fallback}-${new Date().getFullYear()}`;
  }
  const record = normalize({
    id: generatePrefixedId(
      "po",
      orders.map((o) => o.id),
    ),
    number,
    supplierId: supplier.id,
    orderDate,
    expectedDeliveryDate: values.expectedDeliveryDate,
    currency: values.currency,
    status: "approved",
    notes: values.notes,
    warehouseId: values.warehouseId?.trim() ?? "",
    cashboxId: values.cashboxId?.trim() ?? "",
    brandIds: (values.brandIds ?? [])
      .map((id) => id.trim())
      .filter(Boolean),
    referenceNumber: values.referenceNumber?.trim() ?? "",
    origin: "direct_invoice",
    linkedPurchaseInvoiceId: values.linkedPurchaseInvoiceId?.trim() || null,
    exchangeRateEgpPerUsd: snapshotFx(orderDate),
    lines,
    createdByUserId: actor.userId,
    createdByNameEn: actor.nameEn,
    createdByNameAr: actor.nameAr,
    createdAt: stamp,
    updatedAt: stamp,
  });
  const previous = orders;
  orders = [record, ...orders.map(normalize)];
  persist();
  if (lastPersistError) {
    orders = previous;
    emit();
    throw new PurchaseOrderError("persist-failed");
  }
  try {
    linkSupplierPurchaseOrder(supplier.id, record.id);
  } catch {
    /* best-effort */
  }
  emit();
  logClientActivity({
    entityType: "purchase_order",
    entityId: record.id,
    action: "create",
    summaryEn: `Created direct-invoice commitment PO ${record.number}`,
    summaryAr: `تم إنشاء أمر شراء مرتبط بفاتورة مباشرة ${record.number}`,
  });
  return record;
}

export function linkPurchaseOrderToInvoice(
  orderId: string,
  purchaseInvoiceId: string,
): PurchaseOrderRecord {
  ensureHydrated();
  const existing = orders.find((o) => o.id === orderId);
  if (!existing) throw new PurchaseOrderError("not-found");
  const next = normalize({
    ...existing,
    linkedPurchaseInvoiceId: purchaseInvoiceId.trim(),
    updatedAt: nowIso(),
  });
  orders = orders.map((o) => (o.id === orderId ? next : normalize(o)));
  persist();
  emit();
  return next;
}

export function updatePurchaseOrder(
  id: string,
  values: PurchaseOrderFormValues,
): PurchaseOrderRecord {
  ensureHydrated();
  const existing = orders.find((o) => o.id === id);
  if (!existing) throw new PurchaseOrderError("not-found");
  if (existing.status !== "draft") {
    throw new PurchaseOrderError("not-editable");
  }
  const supplier = listSuppliers().find((s) => s.id === values.supplierId);
  if (!supplier) throw new PurchaseOrderError("unknown-supplier");
  listItems();
  const lines = buildLines(values.lines).map((line) => {
    const prev = existing.lines.find((l) => l.itemId === line.itemId);
    return normalizeLine({
      ...line,
      receivedQty: prev?.receivedQty ?? 0,
    });
  });
  const orderDate = values.orderDate || existing.orderDate;
  const next = normalize({
    ...existing,
    supplierId: supplier.id,
    orderDate,
    expectedDeliveryDate: values.expectedDeliveryDate,
    currency: values.currency,
    notes: values.notes,
    warehouseId: values.warehouseId?.trim() ?? existing.warehouseId,
    cashboxId: values.cashboxId?.trim() ?? existing.cashboxId,
    brandIds:
      values.brandIds !== undefined
        ? values.brandIds.map((id) => id.trim()).filter(Boolean)
        : existing.brandIds,
    referenceNumber:
      values.referenceNumber?.trim() ?? existing.referenceNumber,
    // Keep original FX snapshot — do not rewrite on draft edits of other fields.
    exchangeRateEgpPerUsd:
      existing.exchangeRateEgpPerUsd ?? snapshotFx(orderDate),
    lines,
    updatedAt: nowIso(),
  });
  const previous = orders;
  orders = orders.map((o) => (o.id === id ? next : normalize(o)));
  persist();
  if (lastPersistError) {
    orders = previous;
    emit();
    throw new PurchaseOrderError("persist-failed");
  }
  if (supplier.id !== existing.supplierId) {
    try {
      linkSupplierPurchaseOrder(supplier.id, next.id);
    } catch {
      /* ignore */
    }
  }
  emit();
  logClientActivity({
    entityType: "purchase_order",
    entityId: next.id,
    action: "update",
    summaryEn: `Updated draft purchase order ${next.number}`,
    summaryAr: `تم تحديث مسودة أمر شراء ${next.number}`,
  });
  return next;
}

export interface CommitmentOrderSyncValues {
  supplierId: string;
  orderDate: string;
  currency: "USD" | "EGP";
  warehouseId: string;
  referenceNumber: string;
  notes: string;
  lines: Array<{ itemId: string; quantity: string; unitPrice: string }>;
}

/**
 * Keep a direct-invoice commitment PO in step with its draft invoice.
 * Received quantities are preserved: a line cannot drop below what was
 * already received, a received item cannot be removed, and supplier /
 * currency are locked once any goods were received (stock cost snapshot).
 */
export function syncDirectInvoiceCommitmentOrder(
  orderId: string,
  values: CommitmentOrderSyncValues,
): PurchaseOrderRecord {
  ensureHydrated();
  const existing = orders.find((o) => o.id === orderId);
  if (!existing) throw new PurchaseOrderError("not-found");
  if (existing.origin !== "direct_invoice") {
    throw new PurchaseOrderError("not-commitment");
  }
  if (existing.status === "cancelled") throw new PurchaseOrderError("not-editable");
  const supplier = listSuppliers().find((s) => s.id === values.supplierId);
  if (!supplier) throw new PurchaseOrderError("unknown-supplier");
  listItems();
  const anyReceivedBefore = existing.lines.some((l) => l.receivedQty > 0);
  if (anyReceivedBefore && supplier.id !== existing.supplierId) {
    throw new PurchaseOrderError("supplier-locked");
  }
  if (anyReceivedBefore && values.currency !== existing.currency) {
    throw new PurchaseOrderError("currency-locked");
  }
  const lines = buildLines(values.lines).map((line) => {
    const prev = existing.lines.find((l) => l.itemId === line.itemId);
    const receivedQty = prev?.receivedQty ?? 0;
    if (line.quantity + 1e-9 < receivedQty) {
      throw new PurchaseOrderError("qty-below-received");
    }
    return normalizeLine({ ...line, receivedQty });
  });
  for (const prev of existing.lines) {
    if (prev.receivedQty > 0 && !lines.some((l) => l.itemId === prev.itemId)) {
      throw new PurchaseOrderError("received-line-removed");
    }
  }
  const allReceived = lines.every((l) => l.receivedQty >= l.quantity - 1e-9);
  const anyReceived = lines.some((l) => l.receivedQty > 0);
  const status: PurchaseOrderStatus = allReceived
    ? "received"
    : anyReceived
      ? "partially_received"
      : "approved";
  const orderDate = values.orderDate || existing.orderDate;
  const next = normalize({
    ...existing,
    supplierId: supplier.id,
    orderDate,
    currency: values.currency,
    notes: values.notes,
    warehouseId: values.warehouseId.trim() || existing.warehouseId,
    referenceNumber: values.referenceNumber.trim() || existing.referenceNumber,
    exchangeRateEgpPerUsd: anyReceivedBefore
      ? existing.exchangeRateEgpPerUsd
      : snapshotFx(orderDate),
    lines,
    status,
    updatedAt: nowIso(),
  });
  const previous = orders;
  orders = orders.map((o) => (o.id === orderId ? next : normalize(o)));
  persist();
  if (lastPersistError) {
    orders = previous;
    emit();
    throw new PurchaseOrderError("persist-failed");
  }
  if (supplier.id !== existing.supplierId) {
    try {
      linkSupplierPurchaseOrder(supplier.id, next.id);
    } catch {
      /* best-effort */
    }
  }
  emit();
  logClientActivity({
    entityType: "purchase_order",
    entityId: next.id,
    action: "update",
    summaryEn: `Synced commitment PO ${next.number} with its draft purchase invoice`,
    summaryAr: `تحديث أمر الشراء المرتبط ${next.number} مع مسودة فاتورة الشراء`,
  });
  return next;
}

const TRANSITIONS: Record<PurchaseOrderStatus, PurchaseOrderStatus[]> = {
  draft: ["submitted", "cancelled"],
  submitted: ["approved", "cancelled", "draft"],
  approved: ["partially_received", "received", "cancelled"],
  partially_received: ["received", "cancelled"],
  received: [],
  cancelled: [],
};

/**
 * Why a PO cannot be cancelled: goods already received on it, or a purchase
 * invoice (draft or posted) still references it. Cancelling would orphan those
 * documents — reverse the receipts / void the invoices first.
 */
export function purchaseOrderCancelBlocker(
  order: Pick<PurchaseOrderRecord, "id" | "lines">,
): "has-receipts" | "has-invoices" | null {
  if (order.lines.some((l) => l.receivedQty > 0)) return "has-receipts";
  if (listPurchaseInvoices().some((pi) => pi.purchaseOrderId === order.id && pi.status !== "void")) {
    return "has-invoices";
  }
  return null;
}

export function setPurchaseOrderStatus(
  id: string,
  status: PurchaseOrderStatus,
): PurchaseOrderRecord {
  ensureHydrated();
  const existing = orders.find((o) => o.id === id);
  if (!existing) throw new PurchaseOrderError("not-found");
  if (existing.status === status) return normalize(existing);
  if (!TRANSITIONS[existing.status].includes(status)) {
    throw new PurchaseOrderError("invalid-transition");
  }
  if (status === "cancelled") {
    const blocker = purchaseOrderCancelBlocker(existing);
    if (blocker) throw new PurchaseOrderError(blocker);
  }
  const next = normalize({
    ...existing,
    status,
    updatedAt: nowIso(),
  });
  orders = orders.map((o) => (o.id === id ? next : normalize(o)));
  persist();
  emit();
  logClientActivity({
    entityType: "purchase_order",
    entityId: next.id,
    action: "status",
    summaryEn: `Purchase order ${next.number}: ${existing.status} → ${status}`,
    summaryAr: `أمر شراء ${next.number}: ${existing.status} → ${status}`,
  });
  return next;
}

/** Apply receipt quantities to PO lines (called from goods-receipts store). */
export function applyReceiptToPurchaseOrder(
  orderId: string,
  receipts: ReadonlyArray<{ itemId: string; qty: number }>,
): PurchaseOrderRecord {
  ensureHydrated();
  const existing = orders.find((o) => o.id === orderId);
  if (!existing) throw new PurchaseOrderError("not-found");
  if (
    existing.status === "cancelled" ||
    existing.status === "draft" ||
    existing.status === "submitted"
  ) {
    throw new PurchaseOrderError("not-receivable");
  }
  const lines = existing.lines.map((line) => {
    const add = receipts
      .filter((r) => r.itemId === line.itemId)
      .reduce((s, r) => s + r.qty, 0);
    if (!add) return line;
    const nextReceived = line.receivedQty + add;
    if (nextReceived > line.quantity + 1e-9) {
      throw new PurchaseOrderError("over-receipt");
    }
    return normalizeLine({ ...line, receivedQty: nextReceived });
  });
  const allReceived = lines.every((l) => l.receivedQty >= l.quantity);
  const anyReceived = lines.some((l) => l.receivedQty > 0);
  const status: PurchaseOrderStatus = allReceived
    ? "received"
    : anyReceived
      ? "partially_received"
      : existing.status;
  const next = normalize({
    ...existing,
    lines,
    status,
    updatedAt: nowIso(),
  });
  orders = orders.map((o) => (o.id === orderId ? next : normalize(o)));
  persist();
  emit();
  return next;
}

/**
 * Undo receipt quantities on PO lines (goods-receipt reversal).
 * Status steps back: received → partially_received → approved.
 */
export function reverseReceiptOnPurchaseOrder(
  orderId: string,
  receipts: ReadonlyArray<{ itemId: string; qty: number }>,
): PurchaseOrderRecord {
  ensureHydrated();
  const existing = orders.find((o) => o.id === orderId);
  if (!existing) throw new PurchaseOrderError("not-found");
  const lines = existing.lines.map((line) => {
    const remove = receipts
      .filter((r) => r.itemId === line.itemId)
      .reduce((s, r) => s + r.qty, 0);
    if (!remove) return line;
    const nextReceived = line.receivedQty - remove;
    if (nextReceived < -1e-9) {
      throw new PurchaseOrderError("over-reversal");
    }
    return normalizeLine({ ...line, receivedQty: Math.max(0, nextReceived) });
  });
  const allReceived = lines.every((l) => l.receivedQty >= l.quantity);
  const anyReceived = lines.some((l) => l.receivedQty > 0);
  const status: PurchaseOrderStatus =
    existing.status === "cancelled"
      ? existing.status
      : allReceived
        ? "received"
        : anyReceived
          ? "partially_received"
          : "approved";
  const next = normalize({
    ...existing,
    lines,
    status,
    updatedAt: nowIso(),
  });
  orders = orders.map((o) => (o.id === orderId ? next : normalize(o)));
  persist();
  emit();
  return next;
}

/** Deep-ish clone for GR posting rollback (frontend-local, not ACID). */
export function capturePurchaseOrdersState(): readonly PurchaseOrderRecord[] {
  ensureHydrated();
  return orders.map((o) =>
    normalize({
      ...o,
      lines: o.lines.map((l) => ({ ...l })),
    }),
  );
}

export function restorePurchaseOrdersState(
  snapshot: readonly PurchaseOrderRecord[],
): void {
  ensureHydrated();
  orders = snapshot.map((o) =>
    normalize({
      ...o,
      lines: o.lines.map((l) => ({ ...l })),
    }),
  );
  persist();
  emit();
}

export function __resetPurchaseOrdersStoreForTests(
  seed: readonly PurchaseOrderRecord[] = [],
): void {
  orders = seed.map(normalize);
  hydrated = true;
  hydrateScheduled = true;
  lastPersistError = null;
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

registerStorageReloader(PURCHASE_ORDERS_STORAGE_KEY, reloadPurchaseOrdersFromStorage); // AM-52
