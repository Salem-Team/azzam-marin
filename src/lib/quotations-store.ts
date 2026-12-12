"use client";

import { nextYearSequenceNumber } from "@/lib/document-sequence";
import { useSyncExternalStore } from "react";

import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
  retirePrefixedId,
} from "@/lib/browser-entity-store";
import { getCustomerById } from "@/lib/customers-store";
import { getItemById } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  createSalesInvoice,
  getSalesInvoiceById,
} from "@/lib/sales-invoices-store";
import { getWarehouseById } from "@/lib/warehouses-store";
import type {
  ConvertQuotationOptions,
  QuotationFormValues,
  QuotationLine,
  QuotationRecord,
  QuotationStatus,
} from "@/types/quotation";
import type {
  SalesInvoiceFormValues,
  SalesInvoiceRecord,
} from "@/types/sales";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:quotations:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let quotations: readonly QuotationRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isQuotation(value: unknown): value is QuotationRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<QuotationRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.number === "string" &&
    typeof r.customerId === "string" &&
    Array.isArray(r.lines)
  );
}

const TERMINAL: ReadonlySet<QuotationStatus> = new Set([
  "accepted",
  "rejected",
  "expired",
]);

function normalizeLine(line: QuotationLine): QuotationLine {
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

function normalizeStatus(raw: unknown): QuotationStatus {
  if (
    raw === "sent" ||
    raw === "accepted" ||
    raw === "rejected" ||
    raw === "expired"
  ) {
    return raw;
  }
  return "draft";
}

function normalize(raw: QuotationRecord): QuotationRecord {
  return {
    ...raw,
    number: raw.number.trim(),
    customerId: raw.customerId.trim(),
    quoteDate: raw.quoteDate || todayIsoDate(),
    validUntil: raw.validUntil || raw.quoteDate || todayIsoDate(),
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    status: normalizeStatus(raw.status),
    notes: raw.notes?.trim() ?? "",
    lines: (raw.lines ?? []).map(normalizeLine),
    convertToInvoiceId: raw.convertToInvoiceId?.trim() || undefined,
    salespersonId: raw.salespersonId?.trim() || null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, quotations, normalize);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isQuotation, normalize);
  quotations = stored ?? [];
  if (!stored) persist();
  applyQuotationExpiryRules();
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
  if (!hydrated && canUseBrowserStorage()) {
    applyStored();
    scheduleStoreEmit(emit);
  } else if (hydrated) {
    applyQuotationExpiryRules();
  }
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

const EMPTY: readonly QuotationRecord[] = [];

export function useQuotations(): readonly QuotationRecord[] {
  return useSyncExternalStore(subscribe, () => quotations, () => EMPTY);
}

export function listQuotations(): readonly QuotationRecord[] {
  ensureHydrated();
  return quotations;
}

export function getQuotationById(id: string): QuotationRecord | undefined {
  ensureHydrated();
  return quotations.find((q) => q.id === id || q.number === id);
}

export function quotationLineNet(line: QuotationLine): number {
  return Math.max(0, line.quantity * line.unitPrice - line.discount);
}

export function quotationTotal(quotation: QuotationRecord): number {
  return quotation.lines.reduce((sum, line) => sum + quotationLineNet(line), 0);
}

/** True when `validUntil` is before the reference calendar day (ISO date). */
export function quotationPastValidity(
  quotation: QuotationRecord,
  asOfDate: string = todayIsoDate(),
): boolean {
  return quotation.validUntil < asOfDate;
}

/**
 * Mark draft/sent quotations as expired when validity date has passed.
 * Idempotent for terminal statuses.
 */
export function applyQuotationExpiryRules(
  asOfDate: string = todayIsoDate(),
): void {
  let changed = false;
  const next = quotations.map((q) => {
    if (TERMINAL.has(q.status)) return q;
    if (q.status !== "draft" && q.status !== "sent") return q;
    if (!quotationPastValidity(q, asOfDate)) return q;
    changed = true;
    return normalize({
      ...q,
      status: "expired",
      updatedAt: nowIso(),
    });
  });
  if (!changed) return;
  quotations = next;
  persist();
  emit();
}

export function expireQuotationIfPast(
  id: string,
  asOfDate: string = todayIsoDate(),
): QuotationRecord {
  ensureHydrated();
  const existing = getQuotationById(id);
  if (!existing) throw new QuotationError("not-found");
  if (TERMINAL.has(existing.status)) return existing;
  if (!quotationPastValidity(existing, asOfDate)) return existing;
  const expired = normalize({
    ...existing,
    status: "expired",
    updatedAt: nowIso(),
  });
  quotations = quotations.map((q) => (q.id === existing.id ? expired : q));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "quotation",
      entityId: expired.id,
      action: "expire",
      summaryEn: `Quotation ${expired.number} expired`,
      summaryAr: `انتهت صلاحية عرض السعر ${expired.number}`,
    });
  } catch {
    /* activity must not abort CRUD */
  }
  return expired;
}

export class QuotationError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "QuotationError";
  }
}

function nextNumber(): string {
  return nextYearSequenceNumber("QT", quotations.map((q) => q.number));
}

function parseLines(values: QuotationFormValues): QuotationLine[] {
  const lines: QuotationLine[] = [];
  for (const raw of values.lines) {
    const item = getItemById(raw.itemId);
    if (!item) throw new QuotationError("item-not-found");
    const quantity = Number(raw.quantity);
    const unitPrice = Number(raw.unitPrice);
    const discount = Number(raw.discount || 0);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new QuotationError("invalid-qty");
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      throw new QuotationError("invalid-price");
    }
    // A discount can't exceed its line amount (NEW-04): it was stored as
    // entered while totals capped it, so the record and reports disagreed.
    if (!Number.isFinite(discount) || discount < 0 || discount > quantity * unitPrice + 1e-9) {
      throw new QuotationError("invalid-discount");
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
  if (lines.length === 0) throw new QuotationError("no-lines");
  return lines;
}

function validateDraftInput(values: QuotationFormValues) {
  if (!getCustomerById(values.customerId)) {
    throw new QuotationError("customer-not-found");
  }
  return parseLines(values);
}

export function createQuotation(
  values: QuotationFormValues,
): QuotationRecord {
  ensureHydrated();
  const lines = validateDraftInput(values);
  const now = nowIso();
  const record: QuotationRecord = {
    id: generatePrefixedId("qt", quotations.map((q) => q.id)),
    number: nextNumber(),
    customerId: values.customerId.trim(),
    quoteDate: values.quoteDate || todayIsoDate(),
    validUntil: values.validUntil || values.quoteDate || todayIsoDate(),
    currency: values.currency === "EGP" ? "EGP" : "USD",
    status: "draft",
    notes: values.notes?.trim() ?? "",
    salespersonId: values.salespersonId?.trim() || null,
    lines,
    createdAt: now,
    updatedAt: now,
  };
  quotations = [record, ...quotations];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "quotation",
      entityId: record.id,
      action: "create",
      summaryEn: `Created quotation ${record.number} (draft)`,
      summaryAr: `إنشاء عرض سعر ${record.number} (مسودة)`,
    });
  } catch {
    /* activity must not abort CRUD */
  }
  return record;
}

export function quotationToForm(q: QuotationRecord): QuotationFormValues {
  return {
    customerId: q.customerId,
    salespersonId: q.salespersonId ?? "",
    quoteDate: q.quoteDate,
    validUntil: q.validUntil,
    currency: q.currency,
    notes: q.notes,
    lines: q.lines.map((l) => ({
      itemId: l.itemId,
      quantity: String(l.quantity),
      unitPrice: String(l.unitPrice),
      discount: String(l.discount),
    })),
  };
}

export function updateQuotation(
  id: string,
  values: QuotationFormValues,
): QuotationRecord {
  ensureHydrated();
  const existing = getQuotationById(id);
  if (!existing) throw new QuotationError("not-found");
  if (existing.status !== "draft") {
    throw new QuotationError("not-draft");
  }
  const lines = validateDraftInput(values);
  const updated: QuotationRecord = {
    ...existing,
    customerId: values.customerId.trim(),
    quoteDate: values.quoteDate || existing.quoteDate,
    validUntil: values.validUntil || existing.validUntil,
    currency: values.currency === "EGP" ? "EGP" : "USD",
    notes: values.notes?.trim() ?? "",
    salespersonId: values.salespersonId?.trim() || null,
    lines,
    updatedAt: nowIso(),
  };
  quotations = quotations.map((q) => (q.id === existing.id ? updated : q));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "quotation",
      entityId: updated.id,
      action: "update",
      summaryEn: `Updated quotation ${updated.number}`,
      summaryAr: `تحديث عرض السعر ${updated.number}`,
    });
  } catch {
    /* ignore */
  }
  return updated;
}

export function deleteQuotation(id: string): void {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getQuotationById(id);
    if (!existing) throw new QuotationError("not-found");
    if (existing.status !== "draft") {
      throw new QuotationError("not-draft");
    }
    quotations = quotations.filter((q) => q.id !== existing.id);
    retirePrefixedId(existing.id, existing.number); // AM-12
    persist();
    emit();
    try {
      logClientActivity({
        entityType: "quotation",
        entityId: existing.id,
        action: "delete",
        summaryEn: `Deleted draft quotation ${existing.number}`,
        summaryAr: `حذف مسودة عرض السعر ${existing.number}`,
      });
    } catch {
      /* ignore */
    }
  });
}

function transitionStatus(
  id: string,
  from: QuotationStatus | QuotationStatus[],
  to: QuotationStatus,
  activity: { action: string; summaryEn: string; summaryAr: string },
): QuotationRecord {
  ensureHydrated();
  const existing = getQuotationById(id);
  if (!existing) throw new QuotationError("not-found");
  const allowed = Array.isArray(from) ? from : [from];
  if (existing.status === to) return existing;
  if (!allowed.includes(existing.status)) {
    throw new QuotationError("invalid-transition");
  }
  const next: QuotationRecord = {
    ...existing,
    status: to,
    updatedAt: nowIso(),
  };
  quotations = quotations.map((q) => (q.id === existing.id ? next : q));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "quotation",
      entityId: next.id,
      action: activity.action,
      summaryEn: activity.summaryEn,
      summaryAr: activity.summaryAr,
    });
  } catch {
    /* ignore */
  }
  return next;
}

export function markQuotationSent(id: string): QuotationRecord {
  return transitionStatus(id, "draft", "sent", {
    action: "send",
    summaryEn: `Quotation marked sent`,
    summaryAr: `تم تعليم عرض السعر كمُرسَل`,
  });
}

export function markQuotationAccepted(id: string): QuotationRecord {
  return transitionStatus(id, "sent", "accepted", {
    action: "accept",
    summaryEn: `Quotation accepted`,
    summaryAr: `تم قبول عرض السعر`,
  });
}

export function markQuotationRejected(id: string): QuotationRecord {
  return transitionStatus(id, ["draft", "sent"], "rejected", {
    action: "reject",
    summaryEn: `Quotation rejected`,
    summaryAr: `تم رفض عرض السعر`,
  });
}

function validateConvertOptions(options: ConvertQuotationOptions) {
  const wh = getWarehouseById(options.warehouseId);
  if (!wh) throw new QuotationError("warehouse-not-found");
  if (wh.status !== "active") throw new QuotationError("warehouse-inactive");
}

function quotationToInvoiceForm(
  quotation: QuotationRecord,
  options: ConvertQuotationOptions,
): SalesInvoiceFormValues {
  validateConvertOptions(options);
  return {
    customerId: quotation.customerId,
    salespersonId: quotation.salespersonId ?? "",
    warehouseId: options.warehouseId.trim(),
    invoiceDate: todayIsoDate(),
    paymentMethod: options.paymentMethod ?? "cash",
    currency: quotation.currency,
    notes: quotation.notes
      ? `From quotation ${quotation.number}. ${quotation.notes}`
      : `From quotation ${quotation.number}`,
    lines: quotation.lines.map((line) => ({
      itemId: line.itemId,
      quantity: String(line.quantity),
      unitPrice: String(line.unitPrice),
      discount: String(line.discount),
    })),
  };
}

/**
 * Create a sales invoice draft from an accepted quotation exactly once.
 * Duplicate calls return the existing invoice when `convertToInvoiceId` is set.
 */
export function convertAcceptedQuotationToInvoice(
  id: string,
  options: ConvertQuotationOptions,
): { quotation: QuotationRecord; invoice: SalesInvoiceRecord } {
  ensureHydrated();
  const existing = getQuotationById(id);
  if (!existing) throw new QuotationError("not-found");
  if (existing.status !== "accepted") {
    throw new QuotationError("not-accepted");
  }
  if (existing.convertToInvoiceId) {
    const invoice = getSalesInvoiceById(existing.convertToInvoiceId);
    if (invoice) {
      return { quotation: existing, invoice };
    }
    throw new QuotationError("already-converted");
  }

  const invoice = createSalesInvoice(quotationToInvoiceForm(existing, options));
  const linked: QuotationRecord = {
    ...existing,
    convertToInvoiceId: invoice.id,
    updatedAt: nowIso(),
  };
  quotations = quotations.map((q) => (q.id === existing.id ? linked : q));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "quotation",
      entityId: linked.id,
      action: "convert",
      summaryEn: `Converted quotation ${linked.number} to invoice ${invoice.number}`,
      summaryAr: `تحويل عرض السعر ${linked.number} إلى فاتورة ${invoice.number}`,
    });
  } catch {
    /* ignore */
  }
  return { quotation: linked, invoice };
}

export function __resetQuotationsStoreForTests(
  seed: readonly QuotationRecord[] = [],
) {
  quotations = seed.map(normalize);
  hydrated = true;
  hydrateScheduled = false;
  if (canUseBrowserStorage()) persist();
  emit();
}

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(STORAGE_KEY, reloadFromStorageForTransaction);
