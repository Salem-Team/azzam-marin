"use client";

import { nextYearSequenceNumber } from "@/lib/document-sequence";
import { useSyncExternalStore } from "react";

import { isDashboardSalesSeedId } from "@/config/mock-dashboard-ops";
import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCashboxes } from "@/lib/cashboxes-store";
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
import {
  createReceiptPayment,
  getReceiptPaymentById,
  listReceiptsPayments,
  postReceiptPayment,
  __discardUnpostedSettlementDraft,
  ReceiptPaymentError,
  voidReceiptPayment,
} from "@/lib/receipts-payments-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import {
  createApprovalRequest,
  listApprovalRequests,
  rulesRequiringApproval,
} from "@/lib/approvals-store";
import type {
  ApprovalRequestRecord,
  ApprovalRuleRecord,
} from "@/types/approval-workflow";
// Function-level use only (sales-returns-store imports this module).
import { listSalesReturns } from "@/lib/sales-returns-store";
import { postedDiscountsForSalesInvoice } from "@/lib/settlement-discounts-store";
import { getWarehouseById } from "@/lib/warehouses-store";
import type {
  SalesInvoiceFormValues,
  SalesInvoiceLine,
  SalesInvoiceRecord,
  SalesInvoiceStatus,
  SalesPaymentMethod,
} from "@/types/sales";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";

export const SALES_INVOICES_STORAGE_KEY = "azzam-marine:sales-invoices:v1";
const STORAGE_KEY = SALES_INVOICES_STORAGE_KEY;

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
    settlementReceiptId: raw.settlementReceiptId ?? null,
    salespersonId: raw.salespersonId?.trim() || null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, invoices, normalize);
  announceEntityWrite(STORAGE_KEY);
}

/** Re-read after another tab wrote — browser-local only. */
export function reloadSalesInvoicesFromStorage(): void {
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
  // An empty browser stays empty: demo data is loaded only on request
  // (Settings → Demo data), never injected into operational stores.
  invoices = stored ?? [];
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
  if (!hydrated && canUseBrowserStorage()) {
    applyStored();
  } else {
    scheduleHydrate();
  }
  // Remount after hydrate (Strict Mode / soft nav): notify so React re-reads snapshot.
  queueMicrotask(() => {
    if (listeners.has(listener)) listener();
  });
  return () => {
    listeners.delete(listener);
  };
}

const EMPTY: readonly SalesInvoiceRecord[] = [];

export function useSalesInvoices(): readonly SalesInvoiceRecord[] {
  return useSyncExternalStore(subscribe, () => invoices, () => EMPTY);
}

export function useSalesInvoicesHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => hydrated, () => false);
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

/** Sum of line amounts before discounts. */
export function salesInvoiceGross(invoice: SalesInvoiceRecord): number {
  return invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
}

/** Sum of line discounts (each capped at its line amount). */
export function salesInvoiceDiscount(invoice: SalesInvoiceRecord): number {
  return invoice.lines.reduce(
    (sum, l) => sum + Math.min(l.discount, l.quantity * l.unitPrice),
    0,
  );
}

/** Discount as a share of the gross amount, 0–100 (0 when gross is 0). */
export function salesInvoiceDiscountPct(invoice: SalesInvoiceRecord): number {
  const gross = salesInvoiceGross(invoice);
  if (gross <= 0) return 0;
  return Math.round((salesInvoiceDiscount(invoice) / gross) * 10000) / 100;
}

/* ───────────── Discount approval gate (Annex 02 TA2-APW, FE-local) ───────────── */

export type SalesInvoiceApprovalStatus =
  | "not_required"
  | "required"
  | "pending"
  | "approved"
  | "rejected";

export interface SalesInvoiceApprovalGate {
  status: SalesInvoiceApprovalStatus;
  discountPct: number;
  /** Strictest active `discount_above_threshold` rule the discount meets. */
  rule: ApprovalRuleRecord | null;
  /** Latest request for this invoice at the current discount, if any. */
  request: ApprovalRequestRecord | null;
}

function approvalValue(pct: number): string {
  return `${pct.toFixed(2)}%`;
}

/**
 * Whether posting needs a manager decision: an active
 * `discount_above_threshold` rule matches the invoice discount %. An approval
 * covers only the discount it was requested for — editing the lines to a new
 * discount needs a new request. Browser-local guidance, not server-enforced
 * authorization (TA2-APW-04 / CR-AUTH-01).
 */
export function salesInvoiceApprovalGate(
  invoice: SalesInvoiceRecord,
): SalesInvoiceApprovalGate {
  const discountPct = salesInvoiceDiscountPct(invoice);
  if (discountPct <= 0) {
    return { status: "not_required", discountPct, rule: null, request: null };
  }
  const rules = rulesRequiringApproval("discount_above_threshold", {
    proposedNumeric: discountPct,
  });
  if (rules.length === 0) {
    return { status: "not_required", discountPct, rule: null, request: null };
  }
  const rule =
    [...rules].sort((a, b) => (b.threshold ?? 0) - (a.threshold ?? 0))[0] ??
    null;
  const proposed = approvalValue(discountPct);
  const request =
    [...listApprovalRequests()]
      .filter(
        (r) =>
          r.entityType === "sales-invoice" &&
          r.entityId === invoice.id &&
          r.operationType === "discount_above_threshold" &&
          r.proposedValue === proposed &&
          r.status !== "cancelled",
      )
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0] ?? null;
  if (!request) return { status: "required", discountPct, rule, request };
  if (request.status === "approved") {
    return { status: "approved", discountPct, rule, request };
  }
  if (request.status === "rejected" || request.status === "returned_for_modification") {
    return { status: "rejected", discountPct, rule, request };
  }
  return { status: "pending", discountPct, rule, request };
}

/** Submit the invoice discount for approval (draft invoices only). */
export function requestSalesInvoiceDiscountApproval(
  id: string,
  reason: string,
): ApprovalRequestRecord {
  ensureHydrated();
  const invoice = getSalesInvoiceById(id);
  if (!invoice) throw new SalesInvoiceError("not-found");
  if (invoice.status !== "draft") throw new SalesInvoiceError("not-draft");
  const gate = salesInvoiceApprovalGate(invoice);
  if (gate.status === "not_required" || gate.status === "approved") {
    throw new SalesInvoiceError("approval-not-needed");
  }
  if (gate.status === "pending") {
    throw new SalesInvoiceError("approval-pending");
  }
  if (!reason.trim()) throw new SalesInvoiceError("approval-reason-required");
  return createApprovalRequest({
    ruleId: gate.rule?.id ?? null,
    operationType: "discount_above_threshold",
    entityType: "sales-invoice",
    entityId: invoice.id,
    originalValue: approvalValue(gate.rule?.threshold ?? 0),
    proposedValue: approvalValue(gate.discountPct),
    reason,
    relatedTransactionId: invoice.number,
    proposedNumeric: gate.discountPct,
  });
}

export class SalesInvoiceError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "SalesInvoiceError";
  }
}

function nextNumber(): string {
  return nextYearSequenceNumber("SI", invoices.map((i) => i.number));
}

function parseLines(
  values: SalesInvoiceFormValues,
): SalesInvoiceLine[] {
  const lines: SalesInvoiceLine[] = [];
  const seen = new Set<string>();
  for (const raw of values.lines) {
    const item = getItemById(raw.itemId);
    if (!item) throw new SalesInvoiceError("item-not-found");
    if (seen.has(item.id)) {
      throw new SalesInvoiceError("duplicate-line-item");
    }
    seen.add(item.id);
    const quantity = Number(raw.quantity);
    const unitPrice = Number(raw.unitPrice);
    const discount = Number(raw.discount || 0);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new SalesInvoiceError("invalid-qty");
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      throw new SalesInvoiceError("invalid-price");
    }
    // A discount can't exceed its line amount (NEW-04): it was stored as
    // entered while totals capped it, so the record and reports disagreed.
    if (!Number.isFinite(discount) || discount < 0 || discount > quantity * unitPrice + 1e-9) {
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
    salespersonId: values.salespersonId?.trim() || null,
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

export function salesInvoiceToForm(
  inv: SalesInvoiceRecord,
): SalesInvoiceFormValues {
  return {
    customerId: inv.customerId,
    salespersonId: inv.salespersonId ?? "",
    warehouseId: inv.warehouseId,
    invoiceDate: inv.invoiceDate,
    paymentMethod: inv.paymentMethod,
    currency: inv.currency,
    notes: inv.notes,
    lines: inv.lines.map((l) => ({
      itemId: l.itemId,
      quantity: String(l.quantity),
      unitPrice: String(l.unitPrice),
      discount: String(l.discount),
    })),
  };
}

function resolveSettlementFunding(
  method: SalesPaymentMethod,
  currency: "USD" | "EGP",
): { funding: "cashbox" | "bank"; cashboxId: string; bankAccountId: string } | null {
  if (method === "credit") return null;
  if (method === "cash") {
    const boxes = listCashboxes().filter((c) => c.status === "active");
    // Same currency only: a box in another currency always failed at post with
    // currency-mismatch and left an orphan draft receipt (AM-34).
    const match = boxes.find((c) => c.currency === currency) ?? null;
    if (!match) return null;
    return { funding: "cashbox", cashboxId: match.id, bankAccountId: "" };
  }
  const banks = listBankAccounts().filter((b) => b.status === "active");
  const match = banks.find((b) => b.currency === currency) ?? null;
  if (!match) return null;
  return { funding: "bank", cashboxId: "", bankAccountId: match.id };
}

/**
 * For cash / bank_transfer: create+post a customer receipt once (idempotent via settlementReceiptId).
 * Credit sales: no receipt. Failures after stock issue are restored with the inventory snapshot.
 */
/**
 * Clear settlement binding when the voucher is voided (cancel or manual void).
 * Exported for receipts-payments void path without duplicating SoT.
 */
export function __clearSalesInvoiceSettlementReceipt(
  salesInvoiceId: string,
  receiptId: string,
): void {
  ensureHydrated();
  const inv = getSalesInvoiceById(salesInvoiceId);
  if (!inv || inv.settlementReceiptId !== receiptId) return;
  const next: SalesInvoiceRecord = {
    ...inv,
    settlementReceiptId: null,
    updatedAt: nowIso(),
  };
  invoices = invoices.map((i) => (i.id === inv.id ? next : i));
  persist();
  emit();
}

function settlePostedInvoice(invoice: SalesInvoiceRecord): string | null {
  if (invoice.paymentMethod === "credit") return null;
  if (invoice.settlementReceiptId) {
    const existingVoucher = getReceiptPaymentById(invoice.settlementReceiptId);
    if (existingVoucher && existingVoucher.status !== "void") {
      return invoice.settlementReceiptId;
    }
    // Stale / voided settlement — allow re-settle
  }

  const funding = resolveSettlementFunding(
    invoice.paymentMethod,
    invoice.currency,
  );
  if (!funding) {
    throw new SalesInvoiceError("settlement-funding-missing");
  }

  const draft = createReceiptPayment({
    type: "receipt",
    partyType: "customer",
    partyId: invoice.customerId,
    funding: funding.funding,
    cashboxId: funding.cashboxId,
    bankAccountId: funding.bankAccountId,
    amount: String(salesInvoiceTotal(invoice)),
    currency: invoice.currency,
    documentDate: invoice.invoiceDate,
    notes: `Settlement for sales invoice ${invoice.number}`,
    /** Bind to this invoice so FIFO AR aging does not steal from open credit invoices. */
    salesInvoiceId: invoice.id,
  }, { invoiceSettlement: true });
  try {
    postReceiptPayment(draft.id, { invoiceSettlement: true });
  } catch (err) {
    __discardUnpostedSettlementDraft(draft.id);
    throw err;
  }
  return draft.id;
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
    salespersonId: values.salespersonId?.trim() || null,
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
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getSalesInvoiceById(id);
    if (!existing) throw new SalesInvoiceError("not-found");
    if (existing.status === "cancelled") {
      throw new SalesInvoiceError("cancelled");
    }
    if (existing.lines.length === 0) throw new SalesInvoiceError("no-lines");
  
    const needsSettlement =
      existing.paymentMethod === "cash" ||
      existing.paymentMethod === "bank_transfer";
  
    /**
     * Resume path: already posted but cash/bank settlement missing after an
     * interrupted prior attempt — complete settlement without re-issuing stock
     * (issueStock is idempotent via operationId).
     */
    if (
      existing.status === "posted" &&
      needsSettlement &&
      !existing.settlementReceiptId
    ) {
      if (!resolveSettlementFunding(existing.paymentMethod, existing.currency)) {
        throw new SalesInvoiceError("settlement-funding-missing");
      }
      const settlementReceiptId = settlePostedInvoice(existing);
      const resumed: SalesInvoiceRecord = {
        ...existing,
        settlementReceiptId,
        updatedAt: nowIso(),
      };
      invoices = invoices.map((i) => (i.id === existing.id ? resumed : i));
      persist();
      emit();
      return resumed;
    }
  
    if (existing.status === "posted") return existing;
  
    const gate = salesInvoiceApprovalGate(existing);
    if (gate.status === "required" || gate.status === "rejected") {
      throw new SalesInvoiceError("approval-required");
    }
    if (gate.status === "pending") {
      throw new SalesInvoiceError("approval-pending");
    }
  
    const wh = getWarehouseById(existing.warehouseId);
    if (!wh || wh.status !== "active") {
      throw new SalesInvoiceError("warehouse-inactive");
    }
  
    if (
      needsSettlement &&
      !resolveSettlementFunding(existing.paymentMethod, existing.currency)
    ) {
      throw new SalesInvoiceError("settlement-funding-missing");
    }
  
    const snap = captureInventoryStockState();
    const now = nowIso();
    /** Promote to posted before settlement so receipt linking sees a posted invoice. */
    let posted: SalesInvoiceRecord = {
      ...existing,
      status: "posted",
      stockPostedAt: now,
      settlementReceiptId: existing.settlementReceiptId ?? null,
      updatedAt: now,
    };
    invoices = invoices.map((i) => (i.id === existing.id ? posted : i));
    persist();
  
    let settlementReceiptId: string | null = posted.settlementReceiptId ?? null;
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
      settlementReceiptId = settlePostedInvoice(posted);
      posted = {
        ...posted,
        settlementReceiptId,
        updatedAt: nowIso(),
      };
      invoices = invoices.map((i) => (i.id === existing.id ? posted : i));
      persist();
    } catch (err) {
      restoreInventoryStockState(snap);
      if (settlementReceiptId) {
        try {
          voidReceiptPayment(settlementReceiptId);
        } catch {
          /* best-effort */
        }
        settlementReceiptId = null;
      }
      invoices = invoices.map((i) => (i.id === existing.id ? existing : i));
      persist();
      emit();
      if (err instanceof StockError) {
        throw new SalesInvoiceError(err.code);
      }
      if (err instanceof SalesInvoiceError) throw err;
      throw err;
    }
  
    emit();
    try {
      logClientActivity({
        entityType: "sales-invoice",
        entityId: posted.id,
        action: "post",
        summaryEn: settlementReceiptId
          ? `Posted sales invoice ${posted.number} — stock issued + settlement receipt`
          : `Posted sales invoice ${posted.number} — stock issued (credit)`,
        summaryAr: settlementReceiptId
          ? `ترحيل فاتورة بيع ${posted.number} — صرف مخزون + سند قبض`
          : `ترحيل فاتورة بيع ${posted.number} — صرف مخزون (آجل)`,
      });
    } catch {
      /* ignore */
    }
    return posted;
  });
}

/**
 * Cancel posted invoice → reverse stock once via receive (idempotent).
 * Draft cancel has no stock effect.
 */
/**
 * Posted documents that keep a posted invoice from being cancelled: posted
 * returns against it, and posted customer receipts applied to it other than
 * its own cash settlement receipt (which cancel voids itself).
 */
export function salesInvoiceCancelBlockers(invoice: SalesInvoiceRecord): {
  returns: string[];
  receipts: string[];
} {
  if (invoice.status !== "posted") return { returns: [], receipts: [] };
  const returns = listSalesReturns()
    .filter((r) => r.invoiceId === invoice.id && r.status === "posted")
    .map((r) => r.number);
  const receipts = listReceiptsPayments()
    .filter(
      (r) =>
        r.salesInvoiceId === invoice.id &&
        r.status === "posted" &&
        r.id !== invoice.settlementReceiptId,
    )
    .map((r) => r.number);
  return { returns, receipts };
}

export function cancelSalesInvoice(id: string): SalesInvoiceRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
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
  
    // AM-02 / AM-03 (RT-05): refuse while other documents depend on the
    // invoice. CD-01 (forbid vs convert to credit) is open; forbid is the safe
    // default — nothing changes, so stock and AR cannot be counted twice.
    const blocked = salesInvoiceCancelBlockers(existing);
    if (blocked.returns.length > 0) {
      throw new SalesInvoiceError("cancel-has-returns");
    }
    if (blocked.receipts.length > 0) {
      throw new SalesInvoiceError("cancel-has-receipts");
    }
    if (postedDiscountsForSalesInvoice(existing.id).length > 0) {
      throw new SalesInvoiceError("cancel-has-discounts");
    }
  
    // posted → reverse settlement first (fail closed), then stock.
    // Swallowing void failure previously left cancelled SI + orphan posted receipt.
    if (existing.settlementReceiptId) {
      try {
        voidReceiptPayment(existing.settlementReceiptId);
      } catch (err) {
        if (err instanceof ReceiptPaymentError) {
          throw new SalesInvoiceError(`settlement-void-${err.code}`);
        }
        throw err;
      }
    }
  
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
      settlementReceiptId: null,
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
  });
}

/**
 * Demo mode only: replaces any demo-id invoices (`si-ref-*`) with `records`.
 * Real invoices are never touched.
 */
export function installDemoSalesInvoices(
  records: readonly SalesInvoiceRecord[],
): void {
  ensureHydrated();
  invoices = [
    ...invoices.filter((inv) => !isDashboardSalesSeedId(inv.id)),
    ...records.filter((inv) => isDashboardSalesSeedId(inv.id)).map(normalize),
  ];
  persist();
  emit();
}

/** Demo mode only: removes demo-id invoices. Returns how many were removed. */
export function removeDemoSalesInvoices(): number {
  ensureHydrated();
  const before = invoices.length;
  invoices = invoices.filter((inv) => !isDashboardSalesSeedId(inv.id));
  const removed = before - invoices.length;
  if (removed > 0) {
    persist();
    emit();
  }
  return removed;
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

registerStorageReloader(SALES_INVOICES_STORAGE_KEY, reloadSalesInvoicesFromStorage); // AM-52
