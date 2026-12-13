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
import { getBankAccountById } from "@/lib/bank-accounts-store";
import { getCashboxById } from "@/lib/cashboxes-store";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { getItemById } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  createReceiptPayment,
  getReceiptPaymentById,
  postReceiptPayment,
  __discardUnpostedSettlementDraft,
  ReceiptPaymentError,
  voidReceiptPayment,
} from "@/lib/receipts-payments-store";
import {
  createDirectInvoiceCommitmentOrder,
  getPurchaseOrderById,
  linkPurchaseOrderToInvoice,
  outstandingQty,
  PurchaseOrderError,
  syncDirectInvoiceCommitmentOrder,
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
  PurchasePaymentMethod,
} from "@/types/purchase-invoice";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";
// Cycle is safe: only called inside functions, never at module evaluation.
import { postedPurchaseReturnsForInvoice } from "@/lib/purchase-returns-store";
import { purchaseInvoiceApprovalAllowsPost } from "@/lib/purchase-invoice-approval";
import { postedDiscountsForPurchaseInvoice } from "@/lib/settlement-discounts-store";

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
    paymentMethod: normalizePaymentMethod(raw.paymentMethod),
    cashboxId: raw.cashboxId?.trim() || null,
    bankAccountId: raw.bankAccountId?.trim() || null,
    settlementPaymentId: raw.settlementPaymentId?.trim() || null,
    settlementAmount:
      Number(raw.settlementAmount) > 0 ? Number(raw.settlementAmount) : null,
    outstandingAmount: Math.max(0, Number(raw.outstandingAmount) || 0),
    postedAt: raw.postedAt ?? null,
    voidedAt: raw.voidedAt ?? null,
    revisionOf: raw.revisionOf ?? null,
    revisedBy: raw.revisedBy ?? null,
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

/** Amount drawn from the treasury on post: the chosen partial amount, capped at the total. */
export function purchaseInvoiceSettlementAmount(
  invoice: PurchaseInvoiceRecord,
): number {
  const total = purchaseInvoiceTotal(invoice);
  const chosen = Number(invoice.settlementAmount);
  if (!Number.isFinite(chosen) || chosen <= 0) return total;
  return Math.min(chosen, total);
}

/** Parse the form's payment amount. Empty → null (full total). Credit → null. */
function parseSettlementAmount(
  method: PurchasePaymentMethod,
  raw: string | undefined,
  lines: PurchaseInvoiceLine[],
): number | null {
  if (method === "credit") return null;
  const text = raw?.trim() ?? "";
  if (!text) return null;
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new PurchaseInvoiceError("invalid-settlement-amount");
  }
  const total = lines.reduce((sum, line) => sum + purchaseInvoiceLineTotal(line), 0);
  if (amount > total + 0.009) {
    throw new PurchaseInvoiceError("settlement-exceeds-total");
  }
  return Math.abs(amount - total) < 0.009 ? null : amount;
}

function normalizePaymentMethod(value: unknown): PurchasePaymentMethod {
  if (value === "cash" || value === "bank_transfer") return value;
  return "credit";
}

function assertTreasuryAccount(
  kind: "cashbox" | "bank",
  accountId: string,
  currency: "USD" | "EGP",
): void {
  if (kind === "cashbox") {
    const box = getCashboxById(accountId);
    if (!box) throw new PurchaseInvoiceError("unknown-treasury");
    if (box.status !== "active") throw new PurchaseInvoiceError("treasury-inactive");
    if (box.currency !== currency) {
      throw new PurchaseInvoiceError("treasury-currency");
    }
    return;
  }
  const bank = getBankAccountById(accountId);
  if (!bank) throw new PurchaseInvoiceError("unknown-treasury");
  if (bank.status !== "active") throw new PurchaseInvoiceError("treasury-inactive");
  if (bank.currency !== currency) {
    throw new PurchaseInvoiceError("treasury-currency");
  }
}

/**
 * Bind the invoice to a live cashbox or bank account.
 * Credit may omit the account (legacy callers). Cash and bank transfer require one.
 */
function bindTreasury(input: {
  paymentMethod?: PurchasePaymentMethod;
  cashboxId?: string;
  bankAccountId?: string;
  currency: "USD" | "EGP";
}): {
  paymentMethod: PurchasePaymentMethod;
  cashboxId: string | null;
  bankAccountId: string | null;
} {
  const method = normalizePaymentMethod(input.paymentMethod);
  const cashboxId = input.cashboxId?.trim() ?? "";
  const bankAccountId = input.bankAccountId?.trim() ?? "";
  if (method === "cash") {
    if (!cashboxId) throw new PurchaseInvoiceError("treasury-required");
    assertTreasuryAccount("cashbox", cashboxId, input.currency);
    return { paymentMethod: "cash", cashboxId, bankAccountId: null };
  }
  if (method === "bank_transfer") {
    if (!bankAccountId) throw new PurchaseInvoiceError("treasury-required");
    assertTreasuryAccount("bank", bankAccountId, input.currency);
    return {
      paymentMethod: "bank_transfer",
      cashboxId: null,
      bankAccountId,
    };
  }
  if (cashboxId && bankAccountId) {
    throw new PurchaseInvoiceError("treasury-ambiguous");
  }
  if (cashboxId) {
    assertTreasuryAccount("cashbox", cashboxId, input.currency);
    return { paymentMethod: "credit", cashboxId, bankAccountId: null };
  }
  if (bankAccountId) {
    assertTreasuryAccount("bank", bankAccountId, input.currency);
    return { paymentMethod: "credit", cashboxId: null, bankAccountId };
  }
  return { paymentMethod: "credit", cashboxId: null, bankAccountId: null };
}

function assertImmediateFunds(invoice: PurchaseInvoiceRecord, total: number): void {
  if (invoice.paymentMethod === "credit") return;
  if (invoice.paymentMethod === "cash") {
    const box = getCashboxById(invoice.cashboxId ?? "");
    if (!box) throw new PurchaseInvoiceError("treasury-required");
    if (box.status !== "active") throw new PurchaseInvoiceError("treasury-inactive");
    if (box.currency !== invoice.currency) {
      throw new PurchaseInvoiceError("treasury-currency");
    }
    if (box.balance + 0.009 < total) {
      throw new PurchaseInvoiceError("insufficient-funds");
    }
    return;
  }
  const bank = getBankAccountById(invoice.bankAccountId ?? "");
  if (!bank) throw new PurchaseInvoiceError("treasury-required");
  if (bank.status !== "active") throw new PurchaseInvoiceError("treasury-inactive");
  if (bank.currency !== invoice.currency) {
    throw new PurchaseInvoiceError("treasury-currency");
  }
  if (bank.balance + 0.009 < total) {
    throw new PurchaseInvoiceError("insufficient-funds");
  }
}

export class PurchaseInvoiceError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "PurchaseInvoiceError";
  }
}

function nextNumber(): string {
  return nextYearSequenceNumber("PI", invoices.map((i) => i.number));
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
    const already = reserved.get(raw.itemId) ?? 0;
    const onThis = qtyOnThisInvoice.get(raw.itemId) ?? 0;
    if (requireReceived) {
      const receivedQty = received.get(raw.itemId) ?? 0;
      if (quantity + already + onThis > receivedQty + 1e-9) {
        throw new PurchaseInvoiceError("qty-exceeds-received");
      }
    } else if (quantity + already + onThis > poLine.quantity + 1e-9) {
      throw new PurchaseInvoiceError("qty-exceeds-ordered");
    }
    qtyOnThisInvoice.set(raw.itemId, onThis + quantity);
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
  options?: { requireReceived?: boolean },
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
  const lines = parseLines(values, undefined, {
    requireReceived: options?.requireReceived !== false,
  });
  const currency = values.currency === "EGP" ? "EGP" : "USD";
  // PO line prices are in the PO currency; billing them in another currency
  // has no approved conversion rule (CR-FX-MULTI-01) — AM-42.
  if (po.currency !== currency) throw new PurchaseInvoiceError("po-currency-mismatch");
  const treasury = bindTreasury({
    paymentMethod: values.paymentMethod,
    cashboxId: values.cashboxId,
    bankAccountId: values.bankAccountId,
    currency,
  });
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
    currency,
    status: "draft",
    warehouseId: po.warehouseId ?? "",
    origin: "matched",
    notes: values.notes,
    lines,
    paymentMethod: treasury.paymentMethod,
    cashboxId: treasury.cashboxId,
    bankAccountId: treasury.bankAccountId,
    settlementPaymentId: null,
    settlementAmount: parseSettlementAmount(
      treasury.paymentMethod,
      values.settlementAmount,
      lines,
    ),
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
      summaryEn: `Created purchase invoice ${record.number} (draft)${treasurySummaryEn(record)}`,
      summaryAr: `إنشاء فاتورة مشتريات ${record.number} (مسودة)${treasurySummaryAr(record)}`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

const CONVERTIBLE_PO_STATUSES = new Set([
  "approved",
  "partially_received",
  "received",
]);

export interface ConvertPurchaseOrderOptions {
  paymentMethod?: PurchasePaymentMethod;
  cashboxId?: string;
  bankAccountId?: string;
  supplierInvoiceNumber?: string;
  invoiceDate?: string;
  dueDate?: string;
  notes?: string;
}

/** Remaining ordered qty not yet covered by a non-void purchase invoice. */
export function remainingOrderedInvoiceableQty(
  purchaseOrderId: string,
): number {
  ensureHydrated();
  const po = getPurchaseOrderById(purchaseOrderId);
  if (!po) return 0;
  const reserved = reservedQtyByItem(po.id);
  let remaining = 0;
  for (const line of po.lines) {
    const already = reserved.get(line.itemId) ?? 0;
    remaining += Math.max(0, line.quantity - already);
  }
  return remaining;
}

export function canConvertPurchaseOrderToInvoice(
  purchaseOrderId: string,
): boolean {
  ensureHydrated();
  const po = getPurchaseOrderById(purchaseOrderId);
  if (!po) return false;
  if (!CONVERTIBLE_PO_STATUSES.has(po.status)) return false;
  return remainingOrderedInvoiceableQty(po.id) > 1e-9;
}

/**
 * Convert an approved/received purchase order into a draft matched purchase
 * invoice from remaining ordered quantities (invoice-before-receive allowed).
 * Stock still posts only via goods receipt.
 */
export function convertPurchaseOrderToInvoice(
  purchaseOrderId: string,
  options: ConvertPurchaseOrderOptions = {},
): PurchaseInvoiceRecord {
  ensureHydrated();
  const po = getPurchaseOrderById(purchaseOrderId);
  if (!po) throw new PurchaseInvoiceError("unknown-po");
  if (!CONVERTIBLE_PO_STATUSES.has(po.status)) {
    throw new PurchaseInvoiceError("po-not-convertible");
  }

  const reserved = reservedQtyByItem(po.id);
  const lines = po.lines
    .map((line) => {
      const already = reserved.get(line.itemId) ?? 0;
      const qty = Math.max(0, line.quantity - already);
      return {
        itemId: line.itemId,
        quantity: String(qty),
        unitPrice: String(line.unitPrice),
      };
    })
    .filter((line) => Number(line.quantity) > 1e-9);

  if (lines.length === 0) {
    throw new PurchaseInvoiceError("nothing-to-invoice");
  }

  const grIds = listGoodsReceipts()
    .filter((g) => g.purchaseOrderId === po.id)
    .map((g) => g.id);

  const record = createPurchaseInvoice(
    {
      supplierId: po.supplierId,
      purchaseOrderId: po.id,
      goodsReceiptIds: grIds,
      supplierInvoiceNumber: options.supplierInvoiceNumber?.trim() || po.referenceNumber || "",
      invoiceDate: options.invoiceDate || todayIsoDate(),
      dueDate: options.dueDate || todayIsoDate(),
      currency: po.currency === "EGP" ? "EGP" : "USD",
      notes:
        options.notes?.trim() ||
        (po.notes?.trim()
          ? `From PO ${po.number}. ${po.notes}`
          : `From PO ${po.number}`),
      paymentMethod: options.paymentMethod ?? "credit",
      cashboxId: options.cashboxId ?? "",
      bankAccountId: options.bankAccountId ?? "",
      lines,
    },
    { requireReceived: false },
  );

  try {
    logClientActivity({
      entityType: "purchase_order",
      entityId: po.id,
      action: "convert",
      summaryEn: `Converted purchase order ${po.number} to invoice ${record.number}`,
      summaryAr: `تحويل أمر الشراء ${po.number} إلى فاتورة ${record.number}`,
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
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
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
    const currency = values.currency === "EGP" ? "EGP" : "USD";
    const treasury = bindTreasury({
      paymentMethod: values.paymentMethod,
      cashboxId: values.cashboxId,
      bankAccountId: values.bankAccountId,
      currency,
    });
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
      currency,
      status: "draft",
      warehouseId: values.warehouseId.trim(),
      origin: "direct",
      notes: values.notes,
      lines,
      paymentMethod: treasury.paymentMethod,
      cashboxId: treasury.cashboxId,
      bankAccountId: treasury.bankAccountId,
      settlementPaymentId: null,
      settlementAmount: parseSettlementAmount(
        treasury.paymentMethod,
        values.settlementAmount,
        lines,
      ),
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
        summaryEn: `Created direct purchase invoice ${record.number} (draft)${treasurySummaryEn(record)}`,
        summaryAr: `إنشاء فاتورة شراء مباشرة ${record.number} (مسودة)${treasurySummaryAr(record)}`,
      });
    } catch {
      /* ignore */
    }
    return record;
  });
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
  const currency = values.currency === "EGP" ? "EGP" : "USD";
  if (existing.origin !== "direct" && po.currency !== currency) {
    throw new PurchaseInvoiceError("po-currency-mismatch"); // AM-42
  }
  const treasury = bindTreasury({
    paymentMethod: values.paymentMethod ?? existing.paymentMethod,
    cashboxId: values.cashboxId ?? existing.cashboxId ?? "",
    bankAccountId: values.bankAccountId ?? existing.bankAccountId ?? "",
    currency,
  });
  const next = normalize({
    ...existing,
    supplierId: values.supplierId.trim(),
    purchaseOrderId: values.purchaseOrderId.trim(),
    goodsReceiptIds: [...values.goodsReceiptIds],
    supplierInvoiceNumber: values.supplierInvoiceNumber,
    invoiceDate: values.invoiceDate || existing.invoiceDate,
    dueDate: values.dueDate || existing.dueDate,
    currency,
    origin: existing.origin,
    warehouseId: existing.warehouseId,
    notes: values.notes,
    lines,
    paymentMethod: treasury.paymentMethod,
    cashboxId: treasury.cashboxId,
    bankAccountId: treasury.bankAccountId,
    settlementAmount:
      values.settlementAmount !== undefined
        ? parseSettlementAmount(
            treasury.paymentMethod,
            values.settlementAmount,
            lines,
          )
        : treasury.paymentMethod === "credit"
          ? null
          : existing.settlementAmount ?? null,
    updatedAt: nowIso(),
  });
  invoices = invoices.map((i) => (i.id === existing.id ? next : i));
  persist();
  emit();
  logDraftUpdate(next);
  return next;
}

function logDraftUpdate(invoice: PurchaseInvoiceRecord) {
  try {
    logClientActivity({
      entityType: "purchase-invoice",
      entityId: invoice.id,
      action: "update",
      summaryEn: `Updated draft purchase invoice ${invoice.number}${treasurySummaryEn(invoice)}`,
      summaryAr: `تعديل مسودة فاتورة شراء ${invoice.number}${treasurySummaryAr(invoice)}`,
    });
  } catch {
    /* ignore */
  }
}

/**
 * Edit a direct draft invoice: header, payment / treasury and free lines.
 * The backing commitment PO is synced first (receipt-safe); stock and AP are
 * untouched because drafts do not post.
 */
export function updateDirectPurchaseInvoiceDraft(
  id: string,
  values: DirectPurchaseInvoiceFormValues,
): PurchaseInvoiceRecord {
  ensureHydrated();
  const existing = getPurchaseInvoiceById(id);
  if (!existing) throw new PurchaseInvoiceError("not-found");
  if (existing.status !== "draft") throw new PurchaseInvoiceError("not-draft");
  if (existing.origin !== "direct") throw new PurchaseInvoiceError("not-direct");
  const supplier = getSupplierById(values.supplierId);
  if (!supplier) throw new PurchaseInvoiceError("unknown-supplier");
  if (supplier.status !== "active" && supplier.id !== existing.supplierId) {
    throw new PurchaseInvoiceError("inactive-supplier");
  }
  if (!values.warehouseId?.trim()) {
    throw new PurchaseInvoiceError("warehouse-required");
  }
  const lines = parseDirectLines(values);
  const currency = values.currency === "EGP" ? "EGP" : "USD";
  const treasury = bindTreasury({
    paymentMethod: values.paymentMethod,
    cashboxId: values.cashboxId,
    bankAccountId: values.bankAccountId,
    currency,
  });
  const settlementAmount = parseSettlementAmount(
    treasury.paymentMethod,
    values.settlementAmount,
    lines,
  );
  const invoiceDate = values.invoiceDate || existing.invoiceDate;

  try {
    syncDirectInvoiceCommitmentOrder(existing.purchaseOrderId, {
      supplierId: values.supplierId.trim(),
      orderDate: invoiceDate,
      currency,
      warehouseId: values.warehouseId.trim(),
      referenceNumber: values.supplierInvoiceNumber?.trim() || existing.number,
      notes: values.notes?.trim() ? values.notes : `Direct PI ${existing.number}`,
      lines: lines.map((l) => ({
        itemId: l.itemId,
        quantity: String(l.quantity),
        unitPrice: String(l.unitPrice),
      })),
    });
  } catch (e) {
    if (e instanceof PurchaseOrderError) throw new PurchaseInvoiceError(e.code);
    throw e;
  }

  const next = normalize({
    ...existing,
    supplierId: values.supplierId.trim(),
    supplierInvoiceNumber: values.supplierInvoiceNumber,
    invoiceDate,
    dueDate: values.dueDate || existing.dueDate,
    currency,
    warehouseId: values.warehouseId.trim(),
    notes: values.notes,
    lines,
    paymentMethod: treasury.paymentMethod,
    cashboxId: treasury.cashboxId,
    bankAccountId: treasury.bankAccountId,
    settlementAmount,
    updatedAt: nowIso(),
  });
  invoices = invoices.map((i) => (i.id === existing.id ? next : i));
  persist();
  emit();
  logDraftUpdate(next);
  return next;
}

function treasuryAccountCode(invoice: PurchaseInvoiceRecord): string {
  if (invoice.cashboxId) return getCashboxById(invoice.cashboxId)?.code ?? invoice.cashboxId;
  if (invoice.bankAccountId) {
    return getBankAccountById(invoice.bankAccountId)?.code ?? invoice.bankAccountId;
  }
  return "";
}

function treasurySummaryEn(invoice: PurchaseInvoiceRecord): string {
  const code = treasuryAccountCode(invoice);
  if (!code) return "";
  return ` — treasury ${code}`;
}

function treasurySummaryAr(invoice: PurchaseInvoiceRecord): string {
  const code = treasuryAccountCode(invoice);
  if (!code) return "";
  return ` — الخزينة ${code}`;
}

/**
 * Cash / bank invoices: post a supplier payment against the bound account.
 * Credit invoices keep the account for a later payment and do not move cash.
 */
function settlePostedPurchaseInvoice(invoice: PurchaseInvoiceRecord): string | null {
  if (invoice.paymentMethod === "credit") return null;
  if (invoice.settlementPaymentId) {
    const existingVoucher = getReceiptPaymentById(invoice.settlementPaymentId);
    if (existingVoucher && existingVoucher.status !== "void") {
      return invoice.settlementPaymentId;
    }
  }
  const funding =
    invoice.paymentMethod === "bank_transfer"
      ? {
          funding: "bank" as const,
          cashboxId: "",
          bankAccountId: invoice.bankAccountId ?? "",
        }
      : {
          funding: "cashbox" as const,
          cashboxId: invoice.cashboxId ?? "",
          bankAccountId: "",
        };
  const amount = purchaseInvoiceSettlementAmount(invoice);
  let draftId: string | null = null;
  try {
    const draft = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: invoice.supplierId,
      funding: funding.funding,
      cashboxId: funding.cashboxId,
      bankAccountId: funding.bankAccountId,
      amount: String(amount),
      currency: invoice.currency,
      documentDate: invoice.invoiceDate,
      notes: `Settlement for purchase invoice ${invoice.number}`,
      purchaseInvoiceId: invoice.id,
    }, { invoiceSettlement: true });
    draftId = draft.id;
    postReceiptPayment(draft.id, { invoiceSettlement: true });
    return draft.id;
  } catch (err) {
    if (draftId) {
      const leftover = getReceiptPaymentById(draftId);
      if (leftover?.status === "draft") __discardUnpostedSettlementDraft(draftId);
      if (leftover?.status === "posted") {
        try {
          voidReceiptPayment(draftId);
        } catch {
          /* best-effort */
        }
      }
    }
    if (err instanceof ReceiptPaymentError) {
      if (err.code === "insufficient-funds") {
        throw new PurchaseInvoiceError("insufficient-funds");
      }
      if (err.code === "currency-mismatch") {
        throw new PurchaseInvoiceError("treasury-currency");
      }
      if (err.code === "cashbox-required" || err.code === "bank-required") {
        throw new PurchaseInvoiceError("treasury-required");
      }
      throw new PurchaseInvoiceError(err.code);
    }
    if (err instanceof PurchaseInvoiceError) throw err;
    throw err;
  }
}

/**
 * Post draft invoice → supplier purchase posting + outstanding.
 * Cash / bank settlement draws the bound treasury account.
 * Does not create stock movements. Idempotent when already posted.
 */
export function postPurchaseInvoice(id: string): PurchaseInvoiceRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getPurchaseInvoiceById(id);
    if (!existing) throw new PurchaseInvoiceError("not-found");
    if (existing.status === "void") throw new PurchaseInvoiceError("voided");
  
    const needsSettlement = existing.paymentMethod !== "credit";
    if (
      existing.status === "posted" &&
      needsSettlement &&
      !existing.settlementPaymentId
    ) {
      assertImmediateFunds(existing, purchaseInvoiceSettlementAmount(existing));
      const settlementPaymentId = settlePostedPurchaseInvoice(existing);
      const resumed = normalize({
        ...getPurchaseInvoiceById(existing.id)!,
        settlementPaymentId,
        updatedAt: nowIso(),
      });
      invoices = invoices.map((i) => (i.id === existing.id ? resumed : i));
      persist();
      emit();
      return resumed;
    }
  
    if (existing.status === "posted") return existing;
  
    const total = purchaseInvoiceTotal(existing);
    // D12: the TA2-APW gate is enforced here too, not only in the UI
    // (local workflow — browser data is not tamper-proof, TA2-APW-04).
    if (!purchaseInvoiceApprovalAllowsPost(existing, total)) {
      throw new PurchaseInvoiceError("approval-required");
    }
    if (needsSettlement) {
      assertImmediateFunds(existing, purchaseInvoiceSettlementAmount(existing));
    }
  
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
  
    let settlementPaymentId: string | null = null;
    try {
      settlementPaymentId = settlePostedPurchaseInvoice(posted);
    } catch (err) {
      reverseSupplierPurchasePosting(existing.supplierId, total);
      invoices = invoices.map((i) => (i.id === existing.id ? existing : i));
      persist();
      emit();
      throw err;
    }
  
    const settled = normalize({
      ...getPurchaseInvoiceById(existing.id)!,
      settlementPaymentId,
      updatedAt: nowIso(),
    });
    invoices = invoices.map((i) => (i.id === existing.id ? settled : i));
    persist();
    emit();
    try {
      logClientActivity({
        entityType: "purchase-invoice",
        entityId: settled.id,
        action: "post",
        summaryEn: settlementPaymentId
          ? `Posted purchase invoice ${settled.number} — settled from treasury${treasurySummaryEn(settled)}`
          : `Posted purchase invoice ${settled.number}${treasurySummaryEn(settled)}`,
        summaryAr: settlementPaymentId
          ? `ترحيل فاتورة مشتريات ${settled.number} — سداد من الخزينة${treasurySummaryAr(settled)}`
          : `ترحيل فاتورة مشتريات ${settled.number}${treasurySummaryAr(settled)}`,
      });
    } catch {
      /* ignore */
    }
    return settled;
  });
}

/**
 * Posted goods receipts that exist only because of this invoice: for a direct
 * invoice, every non-reversed receipt on its commitment PO. Voiding the invoice
 * while they stand leaves stock with no liability (D1).
 */
export function purchaseInvoiceActiveGoodsReceiptIds(
  invoice: Pick<PurchaseInvoiceRecord, "origin" | "purchaseOrderId">,
): string[] {
  if (invoice.origin !== "direct" || !invoice.purchaseOrderId) return [];
  return listGoodsReceipts()
    .filter((gr) => gr.purchaseOrderId === invoice.purchaseOrderId && gr.status !== "reversed")
    .map((gr) => gr.id);
}

export function voidPurchaseInvoice(id: string): PurchaseInvoiceRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getPurchaseInvoiceById(id);
    if (!existing) throw new PurchaseInvoiceError("not-found");
    if (existing.status === "void") return existing;
    // Refuse before any side effect (settlement reversal) — D1.
    if (postedPurchaseReturnsForInvoice(existing.id).length > 0) {
      throw new PurchaseInvoiceError("has-returns");
    }
    if (postedDiscountsForPurchaseInvoice(existing.id).length > 0) {
      throw new PurchaseInvoiceError("has-discounts");
    }
    if (purchaseInvoiceActiveGoodsReceiptIds(existing).length > 0) {
      throw new PurchaseInvoiceError("goods-received");
    }
    if (existing.status === "posted") {
      // Refuse before any side effect: other payments besides this invoice's own
      // settlement mean the void would orphan them (NEW-01 — the settlement was
      // reversed first, then the void was refused, leaving cash restored).
      const voucher = existing.settlementPaymentId
        ? getReceiptPaymentById(existing.settlementPaymentId)
        : undefined;
      const settled =
        voucher && voucher.status === "posted" && voucher.purchaseInvoiceId === existing.id
          ? voucher.amount
          : 0;
      if (existing.outstandingAmount + settled + 1e-9 < purchaseInvoiceTotal(existing)) {
        throw new PurchaseInvoiceError("has-payments");
      }
    }
    if (existing.status === "posted" && existing.settlementPaymentId) {
      try {
        voidReceiptPayment(existing.settlementPaymentId);
      } catch (err) {
        if (err instanceof ReceiptPaymentError && err.code !== "voided") {
          throw new PurchaseInvoiceError(`settlement-void-${err.code}`);
        }
        if (!(err instanceof ReceiptPaymentError)) throw err;
      }
    }
    const current = getPurchaseInvoiceById(id) ?? existing;
    if (current.status === "posted") {
      if (current.outstandingAmount + 1e-9 < purchaseInvoiceTotal(current)) {
        throw new PurchaseInvoiceError("has-payments");
      }
      reverseSupplierPurchasePosting(
        current.supplierId,
        purchaseInvoiceTotal(current),
      );
    }
    const now = nowIso();
    const voided = normalize({
      ...current,
      status: "void",
      outstandingAmount: 0,
      settlementPaymentId: null,
      voidedAt: now,
      updatedAt: now,
    });
    invoices = invoices.map((i) => (i.id === existing.id ? voided : i));
    persist();
    emit();
    // F16: Annex §34 "cancel invoice". Inside the transaction, so a rollback drops it too.
    logClientActivity({
      entityType: "purchase-invoice",
      entityId: voided.id,
      action: "void",
      summaryEn: `Voided purchase invoice ${voided.number}`,
      summaryAr: `تم إلغاء فاتورة الشراء ${voided.number}`,
    });
    return voided;
  });
}

/**
 * Apply a posted supplier payment against a posted invoice.
 * Prevents overpayment unless remaining is zero after clamp refusal.
 */
export function applyPaymentToPurchaseInvoice(
  invoiceId: string,
  amount: number,
): PurchaseInvoiceRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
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
  });
}

export function reversePaymentOnPurchaseInvoice(
  invoiceId: string,
  amount: number,
): PurchaseInvoiceRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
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
  });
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

registerStorageReloader(PURCHASE_INVOICES_STORAGE_KEY, reloadPurchaseInvoicesFromStorage); // AM-52

/**
 * DEC-TA3-D01 — "edit" a posted direct purchase invoice the legacy way while
 * keeping the audit trail: void it (settlement reversed, AP reversed) and open
 * a draft copy. Refused while goods receipts, returns, discounts or other
 * payments depend on it — the void rules apply unchanged.
 */
export function revisePurchaseInvoice(id: string): PurchaseInvoiceRecord {
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getPurchaseInvoiceById(id);
    if (!existing) throw new PurchaseInvoiceError("not-found");
    if (existing.status !== "posted") throw new PurchaseInvoiceError("not-posted");
    if (existing.origin !== "direct") throw new PurchaseInvoiceError("revise-direct-only");
    voidPurchaseInvoice(existing.id);
    const draft = createDirectPurchaseInvoice({
      supplierId: existing.supplierId,
      warehouseId: existing.warehouseId,
      supplierInvoiceNumber: existing.supplierInvoiceNumber,
      invoiceDate: existing.invoiceDate,
      dueDate: existing.dueDate,
      currency: existing.currency,
      notes: existing.notes,
      paymentMethod: existing.paymentMethod,
      cashboxId: existing.cashboxId ?? "",
      bankAccountId: existing.bankAccountId ?? "",
      settlementAmount: existing.settlementAmount != null ? String(existing.settlementAmount) : "",
      lines: existing.lines.map((l) => ({ itemId: l.itemId, quantity: String(l.quantity), unitPrice: String(l.unitPrice) })),
    });
    const now = nowIso();
    const linked = normalize({ ...draft, revisionOf: existing.id, updatedAt: now });
    invoices = invoices.map((i) =>
      i.id === draft.id ? linked : i.id === existing.id ? normalize({ ...i, revisedBy: draft.id, updatedAt: now }) : i,
    );
    persist();
    emit();
    try {
      logClientActivity({
        entityType: "purchase-invoice",
        entityId: draft.id,
        action: "update",
        summaryEn: `Edit of posted ${existing.number}: voided and reopened as draft ${draft.number}`,
        summaryAr: `تعديل فاتورة الشراء المرحّلة ${existing.number}: أُبطلت وفُتحت كمسودة ${draft.number}`,
      });
    } catch {
      /* ignore */
    }
    return linked;
  });
}
