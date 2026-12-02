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
import { getCustomerById } from "@/lib/customers-store";
import {
  captureInventoryStockState,
  issueStock,
  receiveStock,
  restoreInventoryStockState,
  StockError,
} from "@/lib/inventory-stock-store";
import { getItemById } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { getWarehouseById } from "@/lib/warehouses-store";
import type {
  SalesInvoiceFormValues,
  SalesInvoiceLine,
  SalesInvoiceRecord,
  SalesInvoiceStatus,
  SalesPaymentMethod,
} from "@/types/sales";

const STORAGE_KEY = "azzam-marine:sales-invoices:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let invoices: readonly SalesInvoiceRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isInvoice(value: unknown): value is SalesInvoiceRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<SalesInvoiceRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.number === "string" &&
    typeof r.customerId === "string" &&
    Array.isArray(r.lines)
  );
}

function normalizeLine(line: SalesInvoiceLine): SalesInvoiceLine {
  return {
    itemId: line.itemId,
    itemCode: line.itemCode ?? "",
    descriptionEn: line.descriptionEn ?? "",
    descriptionAr: line.descriptionAr ?? "",
    quantity: Math.max(0, Number(line.quantity) || 0),
    unitPrice: Math.max(0, Number(line.unitPrice) || 0),
    discount: Math.max(0, Number(line.discount) || 0),
  };
}

function normalize(raw: SalesInvoiceRecord): SalesInvoiceRecord {
  const payment: SalesPaymentMethod =
    raw.paymentMethod === "credit" || raw.paymentMethod === "bank_transfer"
      ? raw.paymentMethod
      : "cash";
  const status: SalesInvoiceStatus =
    raw.status === "posted" || raw.status === "cancelled"
      ? raw.status
      : "draft";
  return {
    ...raw,
    number: raw.number.trim(),
    customerId: raw.customerId.trim(),
    warehouseId: raw.warehouseId?.trim() ?? "",
    invoiceDate: raw.invoiceDate || todayIsoDate(),
    paymentMethod: payment,
    status,
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    notes: raw.notes?.trim() ?? "",
    lines: (raw.lines ?? []).map(normalizeLine),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, invoices, normalize);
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
  if (!hydrated && canUseBrowserStorage()) applyStored();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  scheduleHydrate();
  return () => {
    listeners.delete(listener);
  };
}

const EMPTY: readonly SalesInvoiceRecord[] = [];

export function useSalesInvoices(): readonly SalesInvoiceRecord[] {
  return useSyncExternalStore(subscribe, () => invoices, () => EMPTY);
}

export function listSalesInvoices(): readonly SalesInvoiceRecord[] {
  ensureHydrated();
  return invoices;
}

export function getSalesInvoiceById(
  id: string,
): SalesInvoiceRecord | undefined {
  ensureHydrated();
  return invoices.find((o) => o.id === id || o.number === id);
}

export function salesInvoiceLineNet(line: SalesInvoiceLine): number {
  return Math.max(0, line.quantity * line.unitPrice - line.discount);
}

export function salesInvoiceTotal(invoice: SalesInvoiceRecord): number {
  return invoice.lines.reduce((sum, line) => sum + salesInvoiceLineNet(line), 0);
}

export class SalesInvoiceError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "SalesInvoiceError";
  }
}

function nextNumber(): string {
  const year = new Date().getFullYear();
  const seq =
    invoices.filter((i) => i.number.includes(String(year))).length + 1;
  return `SI-${year}-${String(seq).padStart(4, "0")}`;
}

function parseLines(
  values: SalesInvoiceFormValues,
): SalesInvoiceLine[] {
  const lines: SalesInvoiceLine[] = [];
  for (const raw of values.lines) {
    const item = getItemById(raw.itemId);
    if (!item) throw new SalesInvoiceError("item-not-found");
    const quantity = Number(raw.quantity);
    const unitPrice = Number(raw.unitPrice);
    const discount = Number(raw.discount || 0);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new SalesInvoiceError("invalid-qty");
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new SalesInvoiceError("invalid-price");
    }
    if (!Number.isFinite(discount) || discount < 0) {
      throw new SalesInvoiceError("invalid-discount");
    }
    lines.push({
      itemId: item.id,
      itemCode: item.itemCode,
      descriptionEn: item.nameEn,
      descriptionAr: item.nameAr,
      quantity,
      unitPrice,
      discount,
    });
  }
  if (lines.length === 0) throw new SalesInvoiceError("no-lines");
  return lines;
}

function validateDraftInput(values: SalesInvoiceFormValues) {
  if (!getCustomerById(values.customerId)) {
    throw new SalesInvoiceError("customer-not-found");
  }
  const wh = getWarehouseById(values.warehouseId);
  if (!wh) throw new SalesInvoiceError("warehouse-not-found");
  if (wh.status !== "active") throw new SalesInvoiceError("warehouse-inactive");
  return parseLines(values);
}

export function createSalesInvoice(
  values: SalesInvoiceFormValues,
): SalesInvoiceRecord {
  ensureHydrated();
  const lines = validateDraftInput(values);
  const now = nowIso();
  const record: SalesInvoiceRecord = {
    id: generatePrefixedId("si", invoices.map((i) => i.id)),
    number: nextNumber(),
    customerId: values.customerId.trim(),
    warehouseId: values.warehouseId.trim(),
    invoiceDate: values.invoiceDate || todayIsoDate(),
    paymentMethod: values.paymentMethod,
    status: "draft",
    currency: values.currency === "EGP" ? "EGP" : "USD",
    notes: values.notes?.trim() ?? "",
    lines,
    createdAt: now,
    updatedAt: now,
  };
  invoices = [record, ...invoices];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "sales-invoice",
      entityId: record.id,
      action: "create",
      summaryEn: `Created sales invoice ${record.number} (draft)`,
      summaryAr: `إنشاء فاتورة بيع ${record.number} (مسودة)`,
    });
  } catch {
    /* activity must not abort CRUD */
  }
  return record;
}

export function updateSalesInvoice(
  id: string,
  values: SalesInvoiceFormValues,
): SalesInvoiceRecord {
  ensureHydrated();
  const existing = getSalesInvoiceById(id);
  if (!existing) throw new SalesInvoiceError("not-found");
  if (existing.status !== "draft") {
    throw new SalesInvoiceError("not-draft");
  }
  const lines = validateDraftInput(values);
  const updated: SalesInvoiceRecord = {
    ...existing,
    customerId: values.customerId.trim(),
    warehouseId: values.warehouseId.trim(),
    invoiceDate: values.invoiceDate || existing.invoiceDate,
    paymentMethod: values.paymentMethod,
    currency: values.currency === "EGP" ? "EGP" : "USD",
    notes: values.notes?.trim() ?? "",
    lines,
    updatedAt: nowIso(),
  };
  invoices = invoices.map((i) => (i.id === existing.id ? updated : i));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "sales-invoice",
      entityId: updated.id,
      action: "update",
      summaryEn: `Updated sales invoice ${updated.number}`,
      summaryAr: `تحديث فاتورة بيع ${updated.number}`,
    });
  } catch {
    /* ignore */
  }
  return updated;
}

/**
 * Post draft → issue ledger stock once per line (operationId keyed).
 * Snapshot+restore on failure. Duplicate post is a no-op success.
 */
export function postSalesInvoice(id: string): SalesInvoiceRecord {
  ensureHydrated();
  const existing = getSalesInvoiceById(id);
  if (!existing) throw new SalesInvoiceError("not-found");
  if (existing.status === "posted") return existing;
  if (existing.status === "cancelled") {
    throw new SalesInvoiceError("cancelled");
  }
  if (existing.lines.length === 0) throw new SalesInvoiceError("no-lines");

  const wh = getWarehouseById(existing.warehouseId);
  if (!wh || wh.status !== "active") {
    throw new SalesInvoiceError("warehouse-inactive");
  }

  const snap = captureInventoryStockState();
  try {
    for (const line of existing.lines) {
      issueStock({
        warehouseId: existing.warehouseId,
        itemId: line.itemId,
        qty: line.quantity,
        reason: `Sales invoice ${existing.number}`,
        referenceType: "sales-invoice",
        referenceId: existing.id,
        operationId: `sales-invoice:${existing.id}:issue:${line.itemId}`,
        skipActivity: true,
      });
    }
  } catch (err) {
    restoreInventoryStockState(snap);
    if (err instanceof StockError) {
      throw new SalesInvoiceError(err.code);
    }
    throw err;
  }

  const now = nowIso();
  const posted: SalesInvoiceRecord = {
    ...existing,
    status: "posted",
    stockPostedAt: now,
    updatedAt: now,
  };
  invoices = invoices.map((i) => (i.id === existing.id ? posted : i));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "sales-invoice",
      entityId: posted.id,
      action: "post",
      summaryEn: `Posted sales invoice ${posted.number} — stock issued`,
      summaryAr: `ترحيل فاتورة بيع ${posted.number} — صرف مخزون`,
    });
  } catch {
    /* ignore */
  }
  return posted;
}

/**
 * Cancel posted invoice → reverse stock once via receive (idempotent).
 * Draft cancel has no stock effect.
 */
export function cancelSalesInvoice(id: string): SalesInvoiceRecord {
  ensureHydrated();
  const existing = getSalesInvoiceById(id);
  if (!existing) throw new SalesInvoiceError("not-found");
  if (existing.status === "cancelled") return existing;

  if (existing.status === "draft") {
    const cancelled: SalesInvoiceRecord = {
      ...existing,
      status: "cancelled",
      updatedAt: nowIso(),
    };
    invoices = invoices.map((i) => (i.id === existing.id ? cancelled : i));
    persist();
    emit();
    return cancelled;
  }

  // posted → reverse
  const snap = captureInventoryStockState();
  try {
    for (const line of existing.lines) {
      receiveStock({
        warehouseId: existing.warehouseId,
        itemId: line.itemId,
        qty: line.quantity,
        reason: `Cancel sales invoice ${existing.number}`,
        referenceType: "sales-invoice-cancel",
        referenceId: existing.id,
        operationId: `sales-invoice:${existing.id}:cancel:${line.itemId}`,
        skipActivity: true,
      });
    }
  } catch (err) {
    restoreInventoryStockState(snap);
    if (err instanceof StockError) {
      throw new SalesInvoiceError(err.code);
    }
    throw err;
  }

  const now = nowIso();
  const cancelled: SalesInvoiceRecord = {
    ...existing,
    status: "cancelled",
    stockReversedAt: now,
    updatedAt: now,
  };
  invoices = invoices.map((i) => (i.id === existing.id ? cancelled : i));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "sales-invoice",
      entityId: cancelled.id,
      action: "cancel",
      summaryEn: `Cancelled sales invoice ${cancelled.number} — stock reversed`,
      summaryAr: `إلغاء فاتورة بيع ${cancelled.number} — عكس المخزون`,
    });
  } catch {
    /* ignore */
  }
  return cancelled;
}

export function __resetSalesInvoicesStoreForTests(
  seed: readonly SalesInvoiceRecord[] = [],
) {
  invoices = seed.map(normalize);
  hydrated = true;
  hydrateScheduled = false;
  if (canUseBrowserStorage()) persist();
  emit();
}
