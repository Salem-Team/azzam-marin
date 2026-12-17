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
} from "@/lib/browser-entity-store";
import {
  captureInventoryStockState,
  receiveStock,
  restoreInventoryStockState,
  StockError,
} from "@/lib/inventory-stock-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  getSalesInvoiceById,
  listSalesInvoices,
  salesInvoiceLineNet,
} from "@/lib/sales-invoices-store";
import { getWarehouseById } from "@/lib/warehouses-store";
import type {
  SalesReturnCondition,
  SalesReturnFormValues,
  SalesReturnLine,
  SalesReturnRecord,
  SalesReturnStatus,
} from "@/types/sales";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:sales-returns:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let returns: readonly SalesReturnRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isReturn(value: unknown): value is SalesReturnRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<SalesReturnRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.number === "string" &&
    typeof r.invoiceId === "string" &&
    Array.isArray(r.lines)
  );
}

function normalizeLine(line: SalesReturnLine): SalesReturnLine {
  const condition: SalesReturnCondition =
    line.condition === "damaged" || line.condition === "quarantine"
      ? line.condition
      : "sellable";
  return {
    itemId: line.itemId,
    quantity: Math.max(0, Number(line.quantity) || 0),
    condition,
  };
}

function normalize(raw: SalesReturnRecord): SalesReturnRecord {
  const status: SalesReturnStatus =
    raw.status === "posted" ||
    raw.status === "rejected" ||
    raw.status === "cancelled"
      ? raw.status
      : "draft";
  return {
    ...raw,
    number: raw.number.trim(),
    invoiceId: raw.invoiceId.trim(),
    warehouseId: raw.warehouseId?.trim() ?? "",
    returnDate: raw.returnDate || todayIsoDate(),
    reason: raw.reason?.trim() ?? "",
    status,
    notes: raw.notes?.trim() ?? "",
    lines: (raw.lines ?? []).map(normalizeLine),
    financialCreditAmount:
      raw.financialCreditAmount == null
        ? null
        : Math.max(0, Number(raw.financialCreditAmount) || 0),
    financialCurrency:
      raw.financialCurrency === "EGP" || raw.financialCurrency === "USD"
        ? raw.financialCurrency
        : null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

/** AR credit amount for one return from invoice line nets × returned qty. */
export function salesReturnFinancialCredit(
  record: SalesReturnRecord,
): { amount: number; currency: "USD" | "EGP" } | null {
  const invoice = getSalesInvoiceById(record.invoiceId);
  if (!invoice || invoice.status === "cancelled") return null;
  let amount = 0;
  for (const line of record.lines) {
    const invLine = invoice.lines.find((l) => l.itemId === line.itemId);
    if (!invLine) continue;
    const unitNet =
      invLine.quantity > 0
        ? salesInvoiceLineNet(invLine) / invLine.quantity
        : 0;
    amount += unitNet * line.quantity;
  }
  return {
    amount: Math.round(amount * 100) / 100,
    currency: invoice.currency,
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, returns, normalize);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isReturn, normalize);
  returns = stored ?? [];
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

const EMPTY: readonly SalesReturnRecord[] = [];

export function useSalesReturns(): readonly SalesReturnRecord[] {
  return useSyncExternalStore(subscribe, () => returns, () => EMPTY);
}

export function listSalesReturns(): readonly SalesReturnRecord[] {
  ensureHydrated();
  return returns;
}

export function getSalesReturnById(
  id: string,
): SalesReturnRecord | undefined {
  ensureHydrated();
  return returns.find((r) => r.id === id || r.number === id);
}

export class SalesReturnError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "SalesReturnError";
  }
}

/** Net qty already returned (posted only) for an invoice line item. */
export function postedReturnedQtyForInvoiceItem(
  invoiceId: string,
  itemId: string,
  excludeReturnId?: string,
): number {
  ensureHydrated();
  let total = 0;
  for (const ret of returns) {
    if (ret.invoiceId !== invoiceId) continue;
    if (ret.status !== "posted") continue;
    if (excludeReturnId && ret.id === excludeReturnId) continue;
    for (const line of ret.lines) {
      if (line.itemId === itemId) total += line.quantity;
    }
  }
  return total;
}

export function eligibleReturnQty(
  invoiceId: string,
  itemId: string,
  excludeReturnId?: string,
): number {
  const invoice = getSalesInvoiceById(invoiceId);
  if (!invoice || invoice.status !== "posted") return 0;
  const sold = invoice.lines
    .filter((l) => l.itemId === itemId)
    .reduce((sum, l) => sum + l.quantity, 0);
  const returned = postedReturnedQtyForInvoiceItem(
    invoiceId,
    itemId,
    excludeReturnId,
  );
  return Math.max(0, sold - returned);
}

function nextNumber(): string {
  return nextYearSequenceNumber("SR", returns.map((r) => r.number));
}

function parseLines(
  values: SalesReturnFormValues,
  excludeReturnId?: string,
): SalesReturnLine[] {
  const invoice = getSalesInvoiceById(values.invoiceId);
  if (!invoice) throw new SalesReturnError("invoice-not-found");
  if (invoice.status !== "posted") {
    throw new SalesReturnError("invoice-not-posted");
  }

  const lines: SalesReturnLine[] = [];
  const seen = new Set<string>();
  const qtyOnThisReturn = new Map<string, number>();
  for (const raw of values.lines) {
    const quantity = Number(raw.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new SalesReturnError("invalid-qty");
    }
    if (seen.has(raw.itemId)) {
      throw new SalesReturnError("duplicate-line-item");
    }
    seen.add(raw.itemId);
    const alreadyOnReturn = qtyOnThisReturn.get(raw.itemId) ?? 0;
    const eligible = eligibleReturnQty(
      values.invoiceId,
      raw.itemId,
      excludeReturnId,
    );
    if (quantity + alreadyOnReturn > eligible) {
      throw new SalesReturnError("exceeds-eligible");
    }
    const onInvoice = invoice.lines.some((l) => l.itemId === raw.itemId);
    if (!onInvoice) throw new SalesReturnError("item-not-on-invoice");
    qtyOnThisReturn.set(raw.itemId, alreadyOnReturn + quantity);
    lines.push({
      itemId: raw.itemId,
      quantity,
      condition:
        raw.condition === "damaged" || raw.condition === "quarantine"
          ? raw.condition
          : "sellable",
    });
  }
  if (lines.length === 0) throw new SalesReturnError("no-lines");
  return lines;
}

function validateWarehouse(warehouseId: string) {
  const wh = getWarehouseById(warehouseId);
  if (!wh) throw new SalesReturnError("warehouse-not-found");
  if (wh.status !== "active") throw new SalesReturnError("warehouse-inactive");
}

export function createSalesReturn(
  values: SalesReturnFormValues,
): SalesReturnRecord {
  ensureHydrated();
  validateWarehouse(values.warehouseId);
  const lines = parseLines(values);
  const now = nowIso();
  const record: SalesReturnRecord = {
    id: generatePrefixedId("sr", returns.map((r) => r.id)),
    number: nextNumber(),
    invoiceId: values.invoiceId.trim(),
    warehouseId: values.warehouseId.trim(),
    returnDate: values.returnDate || todayIsoDate(),
    reason: values.reason?.trim() ?? "",
    status: "draft",
    notes: values.notes?.trim() ?? "",
    lines,
    createdAt: now,
    updatedAt: now,
  };
  returns = [record, ...returns];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "sales-return",
      entityId: record.id,
      action: "create",
      summaryEn: `Created sales return ${record.number} (draft)`,
      summaryAr: `إنشاء مرتجع بيع ${record.number} (مسودة)`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

export function updateSalesReturn(
  id: string,
  values: SalesReturnFormValues,
): SalesReturnRecord {
  ensureHydrated();
  const existing = getSalesReturnById(id);
  if (!existing) throw new SalesReturnError("not-found");
  if (existing.status !== "draft") throw new SalesReturnError("not-draft");
  validateWarehouse(values.warehouseId);
  const lines = parseLines(values, existing.id);
  const updated: SalesReturnRecord = {
    ...existing,
    invoiceId: values.invoiceId.trim(),
    warehouseId: values.warehouseId.trim(),
    returnDate: values.returnDate || existing.returnDate,
    reason: values.reason?.trim() ?? "",
    notes: values.notes?.trim() ?? "",
    lines,
    updatedAt: nowIso(),
  };
  returns = returns.map((r) => (r.id === existing.id ? updated : r));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "sales-return",
      entityId: updated.id,
      action: "update",
      summaryEn: `Edited sales return ${updated.number} (draft)`,
      summaryAr: `تعديل مرتجع بيع ${updated.number} (مسودة)`,
    });
  } catch {
    /* ignore */
  }
  return updated;
}

/**
 * Post accepted return → restock sellable lines once.
 * Damaged/quarantine do not increase sellable ledger qty (honest FE rule).
 */
export function postSalesReturn(id: string): SalesReturnRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getSalesReturnById(id);
    if (!existing) throw new SalesReturnError("not-found");
    if (existing.status === "posted") return existing;
    if (existing.status !== "draft") throw new SalesReturnError("not-draft");
  
    // Re-validate eligibility against concurrent posted returns
    for (const line of existing.lines) {
      const eligible = eligibleReturnQty(existing.invoiceId, line.itemId);
      if (line.quantity > eligible) {
        throw new SalesReturnError("exceeds-eligible");
      }
    }
    validateWarehouse(existing.warehouseId);
  
    const snap = captureInventoryStockState();
    try {
      for (const line of existing.lines) {
        if (line.condition !== "sellable") continue;
        receiveStock({
          warehouseId: existing.warehouseId,
          itemId: line.itemId,
          qty: line.quantity,
          reason: `Sales return ${existing.number}`,
          referenceType: "sales-return",
          referenceId: existing.id,
          operationId: `sales-return:${existing.id}:restock:${line.itemId}`,
          skipActivity: true,
        });
      }
    } catch (err) {
      restoreInventoryStockState(snap);
      if (err instanceof StockError) {
        throw new SalesReturnError(err.code);
      }
      throw err;
    }
  
    const now = nowIso();
    const credit = salesReturnFinancialCredit(existing);
    const posted: SalesReturnRecord = {
      ...existing,
      status: "posted",
      stockPostedAt: now,
      financialCreditAmount: credit?.amount ?? 0,
      financialCurrency: credit?.currency ?? null,
      updatedAt: now,
    };
    returns = returns.map((r) => (r.id === existing.id ? posted : r));
    persist();
    emit();
    try {
      const creditLabel =
        credit != null
          ? `${credit.amount} ${credit.currency}`
          : "0";
      // EQ-27: say what actually moved; damaged / quarantine lines are not restocked.
      const restocked = posted.lines
        .filter((l) => l.condition === "sellable")
        .reduce((s, l) => s + l.quantity, 0);
      const notRestocked = posted.lines.reduce((s, l) => s + l.quantity, 0) - restocked;
      const stockEn =
        restocked > 0
          ? `${restocked} sellable restocked${notRestocked > 0 ? `, ${notRestocked} not restocked` : ""}`
          : `nothing restocked (${notRestocked} damaged / quarantine)`;
      const stockAr =
        restocked > 0
          ? `إعادة تخزين ${restocked} قابلة للبيع${notRestocked > 0 ? `، و${notRestocked} لم تُعد للمخزون` : ""}`
          : `لم يُعد شيء للمخزون (${notRestocked} تالف / حجر)`;
      logClientActivity({
        entityType: "sales-return",
        entityId: posted.id,
        action: "post",
        summaryEn: `Posted sales return ${posted.number} — ${stockEn}; AR credit ${creditLabel}`,
        summaryAr: `ترحيل مرتجع بيع ${posted.number} — ${stockAr}؛ أثر مالي ${creditLabel}`,
        detailAfter: JSON.stringify({
          financialCreditAmount: posted.financialCreditAmount,
          financialCurrency: posted.financialCurrency,
          invoiceId: posted.invoiceId,
          stockPostedAt: posted.stockPostedAt,
        }),
      });
    } catch {
      /* ignore */
    }
    return posted;
  });
}

export function rejectSalesReturn(id: string): SalesReturnRecord {
  ensureHydrated();
  const existing = getSalesReturnById(id);
  if (!existing) throw new SalesReturnError("not-found");
  if (existing.status !== "draft") throw new SalesReturnError("not-draft");
  const rejected: SalesReturnRecord = {
    ...existing,
    status: "rejected",
    updatedAt: nowIso(),
  };
  returns = returns.map((r) => (r.id === existing.id ? rejected : r));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "sales-return",
      entityId: rejected.id,
      action: "reject",
      summaryEn: `Rejected sales return ${rejected.number}`,
      summaryAr: `رفض مرتجع بيع ${rejected.number}`,
    });
  } catch {
    /* ignore */
  }
  return rejected;
}

export function cancelSalesReturn(id: string): SalesReturnRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getSalesReturnById(id);
    if (!existing) throw new SalesReturnError("not-found");
    if (existing.status === "cancelled") return existing;
    if (existing.status === "posted") {
      // FE policy: posted returns are not reversed here (would need backend).
      throw new SalesReturnError("posted-locked");
    }
    const cancelled: SalesReturnRecord = {
      ...existing,
      status: "cancelled",
      updatedAt: nowIso(),
    };
    returns = returns.map((r) => (r.id === existing.id ? cancelled : r));
    persist();
    emit();
    try {
      logClientActivity({
        entityType: "sales-return",
        entityId: cancelled.id,
        action: "cancel",
        summaryEn: `Cancelled sales return ${cancelled.number}`,
        summaryAr: `إلغاء مرتجع بيع ${cancelled.number}`,
      });
    } catch {
      /* ignore */
    }
    return cancelled;
  });
}

/** Net sold qty after posted returns (for best-seller report). */
export function netSoldQuantityByItem(opts?: {
  warehouseId?: string;
  fromIso?: string;
  toIso?: string;
}): Map<string, number> {
  ensureHydrated();
  // Ensure invoices hydrated too
  listSalesInvoices();
  const map = new Map<string, number>();

  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted") continue;
    if (opts?.warehouseId && inv.warehouseId !== opts.warehouseId) continue;
    if (opts?.fromIso && inv.invoiceDate < opts.fromIso) continue;
    if (opts?.toIso && inv.invoiceDate > opts.toIso) continue;
    for (const line of inv.lines) {
      map.set(line.itemId, (map.get(line.itemId) ?? 0) + line.quantity);
    }
  }

  for (const ret of returns) {
    if (ret.status !== "posted") continue;
    const inv = getSalesInvoiceById(ret.invoiceId);
    if (!inv || inv.status !== "posted") continue;
    if (opts?.warehouseId && ret.warehouseId !== opts.warehouseId) continue;
    if (opts?.fromIso && ret.returnDate < opts.fromIso) continue;
    if (opts?.toIso && ret.returnDate > opts.toIso) continue;
    for (const line of ret.lines) {
      map.set(line.itemId, (map.get(line.itemId) ?? 0) - line.quantity);
    }
  }

  for (const [k, v] of map) {
    if (v <= 0) map.delete(k);
  }
  return map;
}

export function __resetSalesReturnsStoreForTests(
  seed: readonly SalesReturnRecord[] = [],
) {
  returns = seed.map(normalize);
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
