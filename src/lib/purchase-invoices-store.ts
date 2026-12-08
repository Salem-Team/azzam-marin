"use client";

import { useSyncExternalStore } from "react";

import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { getItemById } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  createDirectInvoiceCommitmentOrder,
  getPurchaseOrderById,
  linkPurchaseOrderToInvoice,
  outstandingQty,
  PurchaseOrderError,
} from "@/lib/purchase-orders-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import {
  applySupplierPurchasePosting,
  getSupplierById,
  reverseSupplierPurchasePosting,
} from "@/lib/suppliers-store";
import type {
  DirectPurchaseInvoiceFormValues,
  PurchaseInvoiceFormValues,
  PurchaseInvoiceLine,
  PurchaseInvoiceOrigin,
  PurchaseInvoiceRecord,
  PurchaseInvoiceStatus,
} from "@/types/purchase-invoice";

export const PURCHASE_INVOICES_STORAGE_KEY =
  "azzam-marine:purchase-invoices:v1";
const STORAGE_KEY = PURCHASE_INVOICES_STORAGE_KEY;

type Listener = () => void;
const listeners = new Set<Listener>();

let invoices: readonly PurchaseInvoiceRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isInvoice(value: unknown): value is PurchaseInvoiceRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<PurchaseInvoiceRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.number === "string" &&
    typeof r.supplierId === "string" &&
    Array.isArray(r.lines)
  );
}

function normalizeLine(line: PurchaseInvoiceLine): PurchaseInvoiceLine {
  return {
    id: line.id || generatePrefixedId("pil", []),
    itemId: line.itemId,
    itemCode: line.itemCode ?? "",
    descriptionEn: line.descriptionEn ?? "",
    descriptionAr: line.descriptionAr ?? "",
    quantity: Math.max(0, Number(line.quantity) || 0),
    unitPrice: Math.max(0, Number(line.unitPrice) || 0),
    goodsReceiptId: line.goodsReceiptId?.trim() || null,
  };
}

function normalize(raw: PurchaseInvoiceRecord): PurchaseInvoiceRecord {
  const status: PurchaseInvoiceStatus =
    raw.status === "posted" || raw.status === "void" ? raw.status : "draft";
  const origin: PurchaseInvoiceOrigin =
    raw.origin === "direct" ? "direct" : "matched";
  return {
    ...raw,
    number: raw.number.trim(),
    supplierId: raw.supplierId.trim(),
    purchaseOrderId: raw.purchaseOrderId.trim(),
    goodsReceiptIds: [...(raw.goodsReceiptIds ?? [])],
    supplierInvoiceNumber: raw.supplierInvoiceNumber?.trim() ?? "",
    invoiceDate: raw.invoiceDate || todayIsoDate(),
    dueDate: raw.dueDate || todayIsoDate(),
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    status,
    warehouseId: raw.warehouseId?.trim() ?? "",
    origin,
    notes: raw.notes?.trim() ?? "",
    lines: (raw.lines ?? []).map(normalizeLine),
    outstandingAmount: Math.max(0, Number(raw.outstandingAmount) || 0),
    postedAt: raw.postedAt ?? null,
    voidedAt: raw.voidedAt ?? null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, invoices, normalize);
  announceEntityWrite(STORAGE_KEY);
}

/** Re-read after another tab wrote — browser-local only. */
export function reloadPurchaseInvoicesFromStorage(): void {
  if (!canUseBrowserStorage()) return;
  hydrated = true;
  hydrateScheduled = true;
  invoices = loadJsonRecords(STORAGE_KEY, isInvoice, normalize) ?? [];
  emit();
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isInvoice, normalize);
  invoices = stored ?? [];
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
  emit();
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

const EMPTY: readonly PurchaseInvoiceRecord[] = [];

export function usePurchaseInvoices(): readonly PurchaseInvoiceRecord[] {
  return useSyncExternalStore(subscribe, () => invoices, () => EMPTY);
}

export function listPurchaseInvoices(): readonly PurchaseInvoiceRecord[] {
  ensureHydrated();
  return invoices;
}

export function getPurchaseInvoiceById(
  id: string,
): PurchaseInvoiceRecord | undefined {
  ensureHydrated();
  return invoices.find((o) => o.id === id || o.number === id);
}

export function purchaseInvoiceLineTotal(line: PurchaseInvoiceLine): number {
  return Math.max(0, line.quantity * line.unitPrice);
}

export function purchaseInvoiceTotal(invoice: PurchaseInvoiceRecord): number {
  return invoice.lines.reduce((sum, line) => sum + purchaseInvoiceLineTotal(line), 0);
}

export class PurchaseInvoiceError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "PurchaseInvoiceError";
  }
}

function nextNumber(): string {
  const year = new Date().getFullYear();
  const seq =
    invoices.filter((i) => i.number.includes(String(year))).length + 1;
  return `PI-${year}-${String(seq).padStart(4, "0")}`;
}

function reservedQtyByItem(
  purchaseOrderId: string,
  excludeInvoiceId?: string,
): Map<string, number> {
  const map = new Map<string, number>();
  for (const inv of invoices) {
    if (inv.purchaseOrderId !== purchaseOrderId) continue;
    if (inv.status === "void") continue;
    if (excludeInvoiceId && inv.id === excludeInvoiceId) continue;
    for (const line of inv.lines) {
      map.set(line.itemId, (map.get(line.itemId) ?? 0) + line.quantity);
    }
  }
  return map;
}

function receivedQtyByItem(purchaseOrderId: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const gr of listGoodsReceipts()) {
    if (gr.purchaseOrderId !== purchaseOrderId) continue;
    for (const line of gr.lines) {
      map.set(line.itemId, (map.get(line.itemId) ?? 0) + line.quantity);
    }
  }
  return map;
}

function parseDirectLines(
  values: DirectPurchaseInvoiceFormValues,
): PurchaseInvoiceLine[] {
  const lines: PurchaseInvoiceLine[] = [];
  const seen = new Set<string>();
  for (const raw of values.lines) {
    const item = getItemById(raw.itemId);
    if (!item) throw new PurchaseInvoiceError("item-not-found");
    if (seen.has(item.id)) {
      throw new PurchaseInvoiceError("duplicate-line-item");
    }
    seen.add(item.id);
    const quantity = Number(raw.quantity);
    const unitPrice = Number(raw.unitPrice);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new PurchaseInvoiceError("invalid-qty");
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      throw new PurchaseInvoiceError("invalid-price");
    }
    lines.push({
      id: generatePrefixedId(
        "pil",
        lines.map((l) => l.id),
      ),
      itemId: item.id,
      itemCode: item.itemCode,
      descriptionEn: item.nameEn,
      descriptionAr: item.nameAr,
      quantity,
      unitPrice,
      goodsReceiptId: null,
    });
  }
  if (lines.length === 0) throw new PurchaseInvoiceError("no-lines");
  return lines;
}

function parseLines(
  values: PurchaseInvoiceFormValues,
  excludeInvoiceId?: string,
  options?: { requireReceived?: boolean },
): PurchaseInvoiceLine[] {
  const requireReceived = options?.requireReceived !== false;
  const po = getPurchaseOrderById(values.purchaseOrderId);
  if (!po) throw new PurchaseInvoiceError("unknown-po");
  const received = receivedQtyByItem(po.id);
  const reserved = reservedQtyByItem(po.id, excludeInvoiceId);
  const lines: PurchaseInvoiceLine[] = [];
  const seen = new Set<string>();
  const qtyOnThisInvoice = new Map<string, number>();
  for (const raw of values.lines) {
    const item = getItemById(raw.itemId);
    if (!item) throw new PurchaseInvoiceError("item-not-found");
    if (seen.has(item.id)) {
      throw new PurchaseInvoiceError("duplicate-line-item");
    }
    seen.add(item.id);
    const poLine = po.lines.find((l) => l.itemId === raw.itemId);
    if (!poLine) throw new PurchaseInvoiceError("item-not-on-po");
    const quantity = Number(raw.quantity);
    const unitPrice = Number(raw.unitPrice);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new PurchaseInvoiceError("invalid-qty");
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      throw new PurchaseInvoiceError("invalid-price");
    }
    if (requireReceived) {
      const receivedQty = received.get(raw.itemId) ?? 0;
      const already = reserved.get(raw.itemId) ?? 0;
      const onThis = qtyOnThisInvoice.get(raw.itemId) ?? 0;
      if (quantity + already + onThis > receivedQty + 1e-9) {
        throw new PurchaseInvoiceError("qty-exceeds-received");
      }
      qtyOnThisInvoice.set(raw.itemId, onThis + quantity);
    }
    lines.push({
      id: generatePrefixedId(
        "pil",
        lines.map((l) => l.id),
      ),
      itemId: item.id,
      itemCode: item.itemCode,
      descriptionEn: item.nameEn,
      descriptionAr: item.nameAr,
      quantity,
      unitPrice,
      goodsReceiptId: raw.goodsReceiptId?.trim() || null,
    });
  }
  if (lines.length === 0) throw new PurchaseInvoiceError("no-lines");
  return lines;
}

export function createPurchaseInvoice(
  values: PurchaseInvoiceFormValues,
): PurchaseInvoiceRecord {
  ensureHydrated();
  const supplier = getSupplierById(values.supplierId);
  if (!supplier) throw new PurchaseInvoiceError("unknown-supplier");
  const po = getPurchaseOrderById(values.purchaseOrderId);
  if (!po) throw new PurchaseInvoiceError("unknown-po");
  if (po.supplierId !== values.supplierId) {
    throw new PurchaseInvoiceError("supplier-po-mismatch");
  }
  for (const grId of values.goodsReceiptIds) {
    const gr = listGoodsReceipts().find((g) => g.id === grId);
    if (!gr || gr.purchaseOrderId !== po.id) {
      throw new PurchaseInvoiceError("invalid-gr");
    }
  }
  const lines = parseLines(values);
  const now = nowIso();
  const record = normalize({
    id: generatePrefixedId(
      "pi",
      invoices.map((i) => i.id),
    ),
    number: nextNumber(),
    supplierId: values.supplierId.trim(),
    purchaseOrderId: values.purchaseOrderId.trim(),
    goodsReceiptIds: [...values.goodsReceiptIds],
    supplierInvoiceNumber: values.supplierInvoiceNumber,
    invoiceDate: values.invoiceDate || todayIsoDate(),
    dueDate: values.dueDate || todayIsoDate(),
    currency: values.currency === "EGP" ? "EGP" : "USD",
    status: "draft",
    warehouseId: po.warehouseId ?? "",
    origin: "matched",
    notes: values.notes,
    lines,
    outstandingAmount: 0,
    postedAt: null,
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  invoices = [record, ...invoices];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "purchase-invoice",
      entityId: record.id,
      action: "create",
      summaryEn: `Created purchase invoice ${record.number} (draft)`,
      summaryAr: `إنشاء فاتورة مشتريات ${record.number} (مسودة)`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

/**
 * Primary employee path: create a purchase invoice without a prior PO.
 * Creates an approved commitment PO under the hood for GR / inventory.
 * Does **not** call receiveStock — stock remains GR-owned.
 */
export function createDirectPurchaseInvoice(
  values: DirectPurchaseInvoiceFormValues,
): PurchaseInvoiceRecord {
  ensureHydrated();
  const supplier = getSupplierById(values.supplierId);
  if (!supplier) throw new PurchaseInvoiceError("unknown-supplier");
  if (supplier.status !== "active") {
    throw new PurchaseInvoiceError("inactive-supplier");
  }
  if (!values.warehouseId?.trim()) {
    throw new PurchaseInvoiceError("warehouse-required");
  }
  const lines = parseDirectLines(values);
  const now = nowIso();
  const invoiceId = generatePrefixedId(
    "pi",
    invoices.map((i) => i.id),
  );
  const invoiceNumber = nextNumber();

  let commitment;
  try {
    commitment = createDirectInvoiceCommitmentOrder({
      supplierId: values.supplierId.trim(),
      orderDate: values.invoiceDate || todayIsoDate(),
      expectedDeliveryDate: "",
      currency: values.currency === "EGP" ? "EGP" : "USD",
      notes: values.notes?.trim()
        ? values.notes
        : `Direct PI ${invoiceNumber}`,
      warehouseId: values.warehouseId.trim(),
      referenceNumber: values.supplierInvoiceNumber?.trim() || invoiceNumber,
      linkedPurchaseInvoiceId: invoiceId,
      lines: lines.map((l) => ({
        itemId: l.itemId,
        quantity: String(l.quantity),
        unitPrice: String(l.unitPrice),
      })),
    });
  } catch (e) {
    if (e instanceof PurchaseOrderError) {
      throw new PurchaseInvoiceError(e.code);
    }
    throw e;
  }

  const record = normalize({
    id: invoiceId,
    number: invoiceNumber,
    supplierId: values.supplierId.trim(),
    purchaseOrderId: commitment.id,
    goodsReceiptIds: [],
    supplierInvoiceNumber: values.supplierInvoiceNumber,
    invoiceDate: values.invoiceDate || todayIsoDate(),
    dueDate: values.dueDate || todayIsoDate(),
    currency: values.currency === "EGP" ? "EGP" : "USD",
    status: "draft",
    warehouseId: values.warehouseId.trim(),
    origin: "direct",
    notes: values.notes,
    lines,
    outstandingAmount: 0,
    postedAt: null,
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  invoices = [record, ...invoices];
  persist();
  try {
    linkPurchaseOrderToInvoice(commitment.id, record.id);
  } catch {
    /* link is best-effort; invoice remains source for AP */
  }
  emit();
  try {
    logClientActivity({
      entityType: "purchase-invoice",
      entityId: record.id,
      action: "create",
      summaryEn: `Created direct purchase invoice ${record.number} (draft)`,
      summaryAr: `إنشاء فاتورة شراء مباشرة ${record.number} (مسودة)`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

/** Remaining receivable qty on the linked commitment PO (sum of outstanding lines). */
export function purchaseInvoiceOutstandingReceiveQty(
  invoice: PurchaseInvoiceRecord,
): number {
  const po = getPurchaseOrderById(invoice.purchaseOrderId);
  if (!po) return 0;
  return po.lines.reduce((sum, line) => sum + outstandingQty(line), 0);
}

export function purchaseInvoiceCanReceiveGoods(
  invoice: PurchaseInvoiceRecord,
): boolean {
  if (invoice.status === "void") return false;
  const po = getPurchaseOrderById(invoice.purchaseOrderId);
  if (!po) return false;
  if (
    po.status !== "approved" &&
    po.status !== "partially_received" &&
    po.status !== "received"
  ) {
    return false;
  }
  return purchaseInvoiceOutstandingReceiveQty(invoice) > 1e-9;
}

export function updatePurchaseInvoiceDraft(
  id: string,
  values: PurchaseInvoiceFormValues,
): PurchaseInvoiceRecord {
  ensureHydrated();
  const existing = getPurchaseInvoiceById(id);
  if (!existing) throw new PurchaseInvoiceError("not-found");
  if (existing.status !== "draft") {
    throw new PurchaseInvoiceError("not-draft");
  }
  const supplier = getSupplierById(values.supplierId);
  if (!supplier) throw new PurchaseInvoiceError("unknown-supplier");
  const po = getPurchaseOrderById(values.purchaseOrderId);
  if (!po) throw new PurchaseInvoiceError("unknown-po");
  if (po.supplierId !== values.supplierId) {
    throw new PurchaseInvoiceError("supplier-po-mismatch");
  }
  const lines = parseLines(values, existing.id, {
    requireReceived: existing.origin !== "direct",
  });
  const next = normalize({
    ...existing,
    supplierId: values.supplierId.trim(),
    purchaseOrderId: values.purchaseOrderId.trim(),
    goodsReceiptIds: [...values.goodsReceiptIds],
    supplierInvoiceNumber: values.supplierInvoiceNumber,
    invoiceDate: values.invoiceDate || existing.invoiceDate,
    dueDate: values.dueDate || existing.dueDate,
    currency: values.currency === "EGP" ? "EGP" : "USD",
    origin: existing.origin,
    warehouseId: existing.warehouseId,
    notes: values.notes,
    lines,
    updatedAt: nowIso(),
  });
  invoices = invoices.map((i) => (i.id === existing.id ? next : i));
  persist();
  emit();
  return next;
}

/**
 * Post draft invoice → supplier purchase posting + outstanding.
 * Does not create stock movements. Idempotent when already posted.
 */
export function postPurchaseInvoice(id: string): PurchaseInvoiceRecord {
  ensureHydrated();
  const existing = getPurchaseInvoiceById(id);
  if (!existing) throw new PurchaseInvoiceError("not-found");
  if (existing.status === "posted") return existing;
  if (existing.status === "void") throw new PurchaseInvoiceError("voided");

  const total = purchaseInvoiceTotal(existing);
  applySupplierPurchasePosting(existing.supplierId, total, existing.id);

  const now = nowIso();
  const posted = normalize({
    ...existing,
    status: "posted",
    outstandingAmount: total,
    postedAt: now,
    updatedAt: now,
  });
  invoices = invoices.map((i) => (i.id === existing.id ? posted : i));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "purchase-invoice",
      entityId: posted.id,
      action: "post",
      summaryEn: `Posted purchase invoice ${posted.number}`,
      summaryAr: `ترحيل فاتورة مشتريات ${posted.number}`,
    });
  } catch {
    /* ignore */
  }
  return posted;
}

export function voidPurchaseInvoice(id: string): PurchaseInvoiceRecord {
  ensureHydrated();
  const existing = getPurchaseInvoiceById(id);
  if (!existing) throw new PurchaseInvoiceError("not-found");
  if (existing.status === "void") return existing;
  if (existing.status === "posted") {
    if (existing.outstandingAmount + 1e-9 < purchaseInvoiceTotal(existing)) {
      throw new PurchaseInvoiceError("has-payments");
    }
    reverseSupplierPurchasePosting(
      existing.supplierId,
      purchaseInvoiceTotal(existing),
    );
  }
  const now = nowIso();
  const voided = normalize({
    ...existing,
    status: "void",
    outstandingAmount: 0,
    voidedAt: now,
    updatedAt: now,
  });
  invoices = invoices.map((i) => (i.id === existing.id ? voided : i));
  persist();
  emit();
  return voided;
}

/**
 * Apply a posted supplier payment against a posted invoice.
 * Prevents overpayment unless remaining is zero after clamp refusal.
 */
export function applyPaymentToPurchaseInvoice(
  invoiceId: string,
  amount: number,
): PurchaseInvoiceRecord {
  ensureHydrated();
  const existing = getPurchaseInvoiceById(invoiceId);
  if (!existing) throw new PurchaseInvoiceError("not-found");
  if (existing.status !== "posted") {
    throw new PurchaseInvoiceError("not-posted");
  }
  const pay = Math.max(0, Number(amount) || 0);
  if (pay <= 0) throw new PurchaseInvoiceError("invalid-amount");
  if (pay > existing.outstandingAmount + 0.009) {
    throw new PurchaseInvoiceError("overpayment");
  }
  const next = normalize({
    ...existing,
    outstandingAmount: Math.max(0, existing.outstandingAmount - pay),
    updatedAt: nowIso(),
  });
  invoices = invoices.map((i) => (i.id === existing.id ? next : i));
  persist();
  emit();
  return next;
}

export function reversePaymentOnPurchaseInvoice(
  invoiceId: string,
  amount: number,
): PurchaseInvoiceRecord {
  ensureHydrated();
  const existing = getPurchaseInvoiceById(invoiceId);
  if (!existing) throw new PurchaseInvoiceError("not-found");
  if (existing.status !== "posted") {
    throw new PurchaseInvoiceError("not-posted");
  }
  const pay = Math.max(0, Number(amount) || 0);
  const total = purchaseInvoiceTotal(existing);
  const next = normalize({
    ...existing,
    outstandingAmount: Math.min(total, existing.outstandingAmount + pay),
    updatedAt: nowIso(),
  });
  invoices = invoices.map((i) => (i.id === existing.id ? next : i));
  persist();
  emit();
  return next;
}

export function __resetPurchaseInvoicesStoreForTests(
  seed: readonly PurchaseInvoiceRecord[] = [],
): void {
  invoices = seed.map(normalize);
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
