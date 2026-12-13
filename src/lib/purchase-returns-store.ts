"use client";

/**
 * Purchase returns to supplier (Annex 03 Module 02 · TA3-PRT-01…07).
 *
 * Browser-local, not a GL. Defaults applied while the decisions stay open:
 *   DEC-TA3-PRT-PI — a return is always linked to a posted purchase invoice.
 *   DEC-TA3-PRT-AP — the credit first reduces that invoice's outstanding, the
 *     rest stays as a supplier credit (applied FIFO by AP aging). No cash refund.
 *   DEC-TA3-PRT-LC — valued at invoice line cost; landed cost is not reversed,
 *     lines whose item carries an import landed cost are flagged.
 * Posting issues stock once (`referenceType: "purchase-return"`, stable
 * operation ids); void reverses stock, invoice and supplier effect once.
 */

import { useSyncExternalStore } from "react";

import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  scheduleStoreEmit,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { nextYearSequenceNumber } from "@/lib/document-sequence";
import {
  getStockQty,
  issueStock,
  receiveStock,
  StockError,
} from "@/lib/inventory-stock-store";
import { getItemById } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  applyPaymentToPurchaseInvoice,
  getPurchaseInvoiceById,
  reversePaymentOnPurchaseInvoice,
} from "@/lib/purchase-invoices-store";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";
import {
  applySupplierPurchasePosting,
  reverseSupplierPurchasePosting,
} from "@/lib/suppliers-store";
import { getWarehouseById } from "@/lib/warehouses-store";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type {
  PurchaseReturnFormValues,
  PurchaseReturnLine,
  PurchaseReturnRecord,
  PurchaseReturnStatus,
} from "@/types/purchase-return";

export const PURCHASE_RETURNS_STORAGE_KEY = "azzam-marine:purchase-returns:v1";

export class PurchaseReturnError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "PurchaseReturnError";
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();
let returns: readonly PurchaseReturnRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

const EPS = 0.009;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isReturn(value: unknown): value is PurchaseReturnRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<PurchaseReturnRecord>;
  return typeof r.id === "string" && typeof r.number === "string" && typeof r.invoiceId === "string" && Array.isArray(r.lines);
}

function normalizeLine(l: PurchaseReturnLine): PurchaseReturnLine {
  return {
    id: l.id,
    invoiceLineId: l.invoiceLineId?.trim() ?? "",
    itemId: l.itemId?.trim() ?? "",
    itemCode: l.itemCode?.trim() ?? "",
    descriptionEn: l.descriptionEn ?? "",
    descriptionAr: l.descriptionAr ?? "",
    quantity: Math.max(0, Number(l.quantity) || 0),
    unitCost: Math.max(0, Number(l.unitCost) || 0),
    landedCostFlag: Boolean(l.landedCostFlag),
  };
}

function normalize(raw: PurchaseReturnRecord): PurchaseReturnRecord {
  const status: PurchaseReturnStatus = raw.status === "posted" || raw.status === "void" ? raw.status : "draft";
  return {
    ...raw,
    number: raw.number.trim(),
    invoiceId: raw.invoiceId.trim(),
    supplierId: raw.supplierId?.trim() ?? "",
    currency: raw.currency === "USD" ? "USD" : "EGP",
    warehouseId: raw.warehouseId?.trim() ?? "",
    returnDate: raw.returnDate || todayIsoDate(),
    reason: raw.reason?.trim() ?? "",
    notes: raw.notes?.trim() ?? "",
    status,
    lines: (raw.lines ?? []).map(normalizeLine),
    creditAmount: Math.max(0, Number(raw.creditAmount) || 0),
    appliedToInvoice: Math.max(0, Number(raw.appliedToInvoice) || 0),
    postedAt: raw.postedAt ?? null,
    voidedAt: raw.voidedAt ?? null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  const result = saveJsonRecords(PURCHASE_RETURNS_STORAGE_KEY, returns, normalize);
  if (result.ok) announceEntityWrite(PURCHASE_RETURNS_STORAGE_KEY);
  if (!result.ok) throw new PurchaseReturnError("persist-failed");
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  returns = loadJsonRecords(PURCHASE_RETURNS_STORAGE_KEY, isReturn, normalize) ?? [];
}

/** Re-read after another tab wrote — browser-local only. */
export function reloadPurchaseReturnsFromStorage(): void {
  if (!canUseBrowserStorage()) return;
  hydrated = true;
  hydrateScheduled = true;
  returns = loadJsonRecords(PURCHASE_RETURNS_STORAGE_KEY, isReturn, normalize) ?? [];
  emit();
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

const EMPTY: readonly PurchaseReturnRecord[] = [];

export function usePurchaseReturns(): readonly PurchaseReturnRecord[] {
  return useSyncExternalStore(subscribe, () => returns, () => EMPTY);
}

export function listPurchaseReturns(): readonly PurchaseReturnRecord[] {
  ensureHydrated();
  return returns;
}

export function getPurchaseReturnById(id: string): PurchaseReturnRecord | undefined {
  ensureHydrated();
  return returns.find((r) => r.id === id || r.number === id);
}

/** Posted returns linked to an invoice (void guard, invoice detail). */
export function postedPurchaseReturnsForInvoice(invoiceId: string): PurchaseReturnRecord[] {
  ensureHydrated();
  return returns.filter((r) => r.invoiceId === invoiceId && r.status === "posted");
}

export function purchaseReturnTotal(r: Pick<PurchaseReturnRecord, "lines">): number {
  return round2(r.lines.reduce((s, l) => s + l.quantity * l.unitCost, 0));
}

/** Qty of an invoice line already returned on posted returns. */
export function returnedQtyForInvoiceLine(invoiceId: string, invoiceLineId: string, excludeReturnId?: string): number {
  ensureHydrated();
  let total = 0;
  for (const r of returns) {
    if (r.invoiceId !== invoiceId || r.status !== "posted") continue;
    if (excludeReturnId && r.id === excludeReturnId) continue;
    for (const l of r.lines) if (l.invoiceLineId === invoiceLineId) total += l.quantity;
  }
  return total;
}

/** TA3-PRT-02 — invoiced qty − qty returned on posted returns. */
export function returnableQty(invoice: PurchaseInvoiceRecord, invoiceLineId: string, excludeReturnId?: string): number {
  if (invoice.status !== "posted") return 0;
  const line = invoice.lines.find((l) => l.id === invoiceLineId);
  if (!line) return 0;
  return Math.max(0, line.quantity - returnedQtyForInvoiceLine(invoice.id, invoiceLineId, excludeReturnId));
}

function hasLandedCost(itemId: string): boolean {
  const item = getItemById(itemId);
  return item?.lastLandedCostUsd != null && item.lastLandedCostUsd > 0;
}

function resolveInvoice(invoiceId: string): PurchaseInvoiceRecord {
  const invoice = getPurchaseInvoiceById(invoiceId.trim());
  if (!invoice) throw new PurchaseReturnError("invoice-not-found");
  if (invoice.status !== "posted") throw new PurchaseReturnError("invoice-not-posted");
  return invoice;
}

function validateWarehouse(warehouseId: string) {
  if (!warehouseId.trim()) throw new PurchaseReturnError("warehouse-required");
  const wh = getWarehouseById(warehouseId.trim());
  if (!wh) throw new PurchaseReturnError("warehouse-not-found");
  if (wh.status !== "active") throw new PurchaseReturnError("warehouse-inactive");
}

function parseLines(
  invoice: PurchaseInvoiceRecord,
  values: PurchaseReturnFormValues,
  existingLines: readonly PurchaseReturnLine[],
  excludeReturnId?: string,
): PurchaseReturnLine[] {
  const lines: PurchaseReturnLine[] = [];
  const seen = new Set<string>();
  for (const raw of values.lines) {
    const text = String(raw.quantity ?? "").trim();
    if (text === "" || Number(text) === 0) continue;
    const quantity = Number(text);
    if (!Number.isFinite(quantity) || quantity < 0) throw new PurchaseReturnError("invalid-qty");
    if (seen.has(raw.invoiceLineId)) throw new PurchaseReturnError("duplicate-line");
    seen.add(raw.invoiceLineId);
    const src = invoice.lines.find((l) => l.id === raw.invoiceLineId);
    if (!src) throw new PurchaseReturnError("line-not-on-invoice");
    if (quantity > returnableQty(invoice, src.id, excludeReturnId) + 1e-9) {
      throw new PurchaseReturnError("exceeds-returnable");
    }
    const prev = existingLines.find((l) => l.invoiceLineId === src.id);
    lines.push({
      id: prev?.id ?? `${src.id}-r`,
      invoiceLineId: src.id,
      itemId: src.itemId,
      itemCode: src.itemCode,
      descriptionEn: src.descriptionEn,
      descriptionAr: src.descriptionAr,
      quantity,
      unitCost: src.unitPrice,
      landedCostFlag: hasLandedCost(src.itemId),
    });
  }
  if (lines.length === 0) throw new PurchaseReturnError("no-lines");
  return lines;
}

function log(record: PurchaseReturnRecord, action: string, en: string, ar: string, detailAfter?: unknown) {
  try {
    logClientActivity({
      entityType: "purchase-return",
      entityId: record.id,
      action,
      summaryEn: en,
      summaryAr: ar,
      detailAfter: detailAfter === undefined ? undefined : JSON.stringify(detailAfter),
    });
  } catch {
    /* activity is best-effort */
  }
}

export function createPurchaseReturn(values: PurchaseReturnFormValues): PurchaseReturnRecord {
  ensureHydrated();
  const invoice = resolveInvoice(values.invoiceId);
  validateWarehouse(values.warehouseId);
  const lines = parseLines(invoice, values, []);
  const now = nowIso();
  const record = normalize({
    id: generatePrefixedId("prt", returns.map((r) => r.id)),
    number: nextYearSequenceNumber("PRT", returns.map((r) => r.number)),
    invoiceId: invoice.id,
    supplierId: invoice.supplierId,
    currency: invoice.currency,
    warehouseId: values.warehouseId.trim(),
    returnDate: values.returnDate || todayIsoDate(),
    reason: values.reason,
    notes: values.notes,
    status: "draft",
    lines,
    creditAmount: 0,
    appliedToInvoice: 0,
    postedAt: null,
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  const prev = returns;
  returns = [record, ...returns];
  try {
    persist();
  } catch (e) {
    returns = prev;
    throw e;
  }
  emit();
  log(record, "create", `Created purchase return ${record.number} (draft)`, `إنشاء مرتجع مشتريات ${record.number} (مسودة)`);
  return record;
}

export function updatePurchaseReturnDraft(id: string, values: PurchaseReturnFormValues): PurchaseReturnRecord {
  ensureHydrated();
  const existing = getPurchaseReturnById(id);
  if (!existing) throw new PurchaseReturnError("not-found");
  if (existing.status !== "draft") throw new PurchaseReturnError("not-draft");
  const invoice = resolveInvoice(values.invoiceId);
  validateWarehouse(values.warehouseId);
  const lines = parseLines(invoice, values, existing.lines, existing.id);
  const updated = normalize({
    ...existing,
    invoiceId: invoice.id,
    supplierId: invoice.supplierId,
    currency: invoice.currency,
    warehouseId: values.warehouseId.trim(),
    returnDate: values.returnDate || existing.returnDate,
    reason: values.reason,
    notes: values.notes,
    lines,
    updatedAt: nowIso(),
  });
  const prev = returns;
  returns = returns.map((r) => (r.id === existing.id ? updated : r));
  try {
    persist();
  } catch (e) {
    returns = prev;
    throw e;
  }
  emit();
  log(updated, "update", `Edited purchase return ${updated.number} (draft)`, `تعديل مرتجع مشتريات ${updated.number} (مسودة)`);
  return updated;
}

export function deletePurchaseReturnDraft(id: string): void {
  ensureHydrated();
  const existing = getPurchaseReturnById(id);
  if (!existing) throw new PurchaseReturnError("not-found");
  if (existing.status !== "draft") throw new PurchaseReturnError("not-draft");
  const prev = returns;
  returns = returns.filter((r) => r.id !== existing.id);
  try {
    persist();
  } catch (e) {
    returns = prev;
    throw e;
  }
  emit();
  log(existing, "delete", `Deleted draft purchase return ${existing.number}`, `حذف مسودة مرتجع مشتريات ${existing.number}`);
}

/** Lines whose qty exceeds what is on hand in the chosen warehouse. */
export function purchaseReturnStockShortfalls(r: Pick<PurchaseReturnRecord, "warehouseId" | "lines">): string[] {
  const need = new Map<string, number>();
  for (const l of r.lines) need.set(l.itemId, (need.get(l.itemId) ?? 0) + l.quantity);
  const short: string[] = [];
  for (const [itemId, qty] of need) {
    if (getStockQty(r.warehouseId, itemId) + 1e-9 < qty) short.push(itemId);
  }
  return short;
}

/** TA3-PRT-03/04 — issue stock, credit the invoice then supplier, once. */
export function postPurchaseReturn(id: string): PurchaseReturnRecord {
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getPurchaseReturnById(id);
    if (!existing) throw new PurchaseReturnError("not-found");
    if (existing.status === "posted") return existing;
    if (existing.status !== "draft") throw new PurchaseReturnError("not-draft");
    const invoice = resolveInvoice(existing.invoiceId);
    validateWarehouse(existing.warehouseId);
    for (const l of existing.lines) {
      if (l.quantity > returnableQty(invoice, l.invoiceLineId, existing.id) + 1e-9) {
        throw new PurchaseReturnError("exceeds-returnable");
      }
    }
    if (purchaseReturnStockShortfalls(existing).length > 0) throw new PurchaseReturnError("insufficient-stock");

    try {
      for (const l of existing.lines) {
        issueStock({
          warehouseId: existing.warehouseId,
          itemId: l.itemId,
          qty: l.quantity,
          reason: `Purchase return ${existing.number}`,
          referenceType: "purchase-return",
          referenceId: existing.id,
          referenceLineId: l.id,
          operationId: `purchase-return:${existing.id}:issue:${l.id}`,
          skipActivity: true,
        });
      }
    } catch (err) {
      if (err instanceof StockError) throw new PurchaseReturnError(err.code);
      throw err;
    }

    const credit = purchaseReturnTotal(existing);
    const applied = round2(Math.min(credit, Math.max(0, invoice.outstandingAmount)));
    if (applied > EPS) applyPaymentToPurchaseInvoice(invoice.id, applied);
    if (credit > EPS) reverseSupplierPurchasePosting(invoice.supplierId, credit);

    const now = nowIso();
    const posted = normalize({
      ...existing,
      status: "posted",
      creditAmount: credit,
      appliedToInvoice: applied > EPS ? applied : 0,
      postedAt: now,
      updatedAt: now,
    });
    returns = returns.map((r) => (r.id === existing.id ? posted : r));
    persist();
    emit();
    log(
      posted,
      "post",
      `Posted purchase return ${posted.number} — stock issued; supplier credit ${credit} ${posted.currency}`,
      `ترحيل مرتجع مشتريات ${posted.number} — صرف المخزون؛ رصيد دائن للمورد ${credit} ${posted.currency}`,
      { creditAmount: credit, appliedToInvoice: posted.appliedToInvoice, invoiceId: posted.invoiceId },
    );
    return posted;
  });
}

/** TA3-PRT-05 — restock and restore invoice / supplier effect, once. */
export function voidPurchaseReturn(id: string): PurchaseReturnRecord {
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getPurchaseReturnById(id);
    if (!existing) throw new PurchaseReturnError("not-found");
    if (existing.status === "void") return existing;
    if (existing.status !== "posted") throw new PurchaseReturnError("not-posted");
    validateWarehouse(existing.warehouseId);

    try {
      for (const l of existing.lines) {
        receiveStock({
          warehouseId: existing.warehouseId,
          itemId: l.itemId,
          qty: l.quantity,
          reason: `Void purchase return ${existing.number}`,
          referenceType: "purchase-return-void",
          referenceId: existing.id,
          referenceLineId: l.id,
          operationId: `purchase-return:${existing.id}:void:${l.id}`,
          skipActivity: true,
        });
      }
    } catch (err) {
      if (err instanceof StockError) throw new PurchaseReturnError(err.code);
      throw err;
    }

    const invoice = getPurchaseInvoiceById(existing.invoiceId);
    if (existing.appliedToInvoice > EPS && invoice?.status === "posted") {
      reversePaymentOnPurchaseInvoice(invoice.id, existing.appliedToInvoice);
    }
    if (existing.creditAmount > EPS) applySupplierPurchasePosting(existing.supplierId, existing.creditAmount);

    const now = nowIso();
    const voided = normalize({ ...existing, status: "void", voidedAt: now, updatedAt: now });
    returns = returns.map((r) => (r.id === existing.id ? voided : r));
    persist();
    emit();
    log(
      voided,
      "void",
      `Voided purchase return ${voided.number} — stock restored; supplier credit reversed`,
      `إبطال مرتجع مشتريات ${voided.number} — إعادة المخزون؛ عكس الرصيد الدائن للمورد`,
    );
    return voided;
  });
}

/** Posted return credits for AP (TA3-PRT-04), optionally by supplier / date. */
export function postedPurchaseReturnCredits(opts?: { supplierId?: string; asOf?: string }): PurchaseReturnRecord[] {
  ensureHydrated();
  return returns.filter(
    (r) =>
      r.status === "posted" &&
      (!opts?.supplierId || r.supplierId === opts.supplierId) &&
      (!opts?.asOf || r.returnDate <= opts.asOf),
  );
}

export function exportPurchaseReturnsCsv(
  rows: readonly PurchaseReturnRecord[],
  resolve: { supplier: (id: string) => string; invoice: (id: string) => string },
): string {
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ["number", "date", "supplier", "invoice", "warehouse", "lines", "total", "currency", "status", "reason"];
  const body = rows.map((r) =>
    [
      r.number,
      r.returnDate,
      resolve.supplier(r.supplierId),
      resolve.invoice(r.invoiceId),
      r.warehouseId,
      r.lines.length,
      purchaseReturnTotal(r).toFixed(2),
      r.currency,
      r.status,
      r.reason,
    ]
      .map(cell)
      .join(","),
  );
  return [head.join(","), ...body].join("\n");
}

export function __resetPurchaseReturnsStoreForTests(seed: readonly PurchaseReturnRecord[] = []): void {
  returns = seed.map(normalize);
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) persist();
  emit();
}

registerStorageReloader(PURCHASE_RETURNS_STORAGE_KEY, reloadPurchaseReturnsFromStorage); // AM-52
