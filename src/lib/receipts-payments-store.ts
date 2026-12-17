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
  __applyBankMovement,
  BankAccountError,
  getBankAccountById,
  listBankAccounts,
} from "@/lib/bank-accounts-store";
import {
  __applyCashboxMovement,
  CashboxError,
  getCashboxById,
  listCashboxes,
} from "@/lib/cashboxes-store";
import {
  applyCustomerReceiptPosting,
  getCustomerById,
  reverseCustomerReceiptPosting,
} from "@/lib/customers-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  applyPaymentToPurchaseInvoice,
  getPurchaseInvoiceById,
  listPurchaseInvoices,
  PurchaseInvoiceError,
  reversePaymentOnPurchaseInvoice,
} from "@/lib/purchase-invoices-store";
import {
  __clearSalesInvoiceSettlementReceipt,
  getSalesInvoiceById,
  listSalesInvoices,
  salesInvoiceLineNet,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import {
  applySupplierPaymentPosting,
  getSupplierById,
  reverseSupplierPaymentPosting,
} from "@/lib/suppliers-store";
import type {
  ReceiptPaymentFormValues,
  ReceiptPaymentRecord,
  ReceiptPaymentStatus,
  ReceiptPaymentType,
} from "@/types/finance";

import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { chequeCredits } from "@/lib/cheques-store";
import { postedDiscountsForSalesInvoice, postedSettlementDiscounts } from "@/lib/settlement-discounts-store";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";

export const RECEIPTS_PAYMENTS_STORAGE_KEY =
  "azzam-marine:receipts-payments:v1";
const STORAGE_KEY = RECEIPTS_PAYMENTS_STORAGE_KEY;

type Listener = () => void;
const listeners = new Set<Listener>();

let vouchers: readonly ReceiptPaymentRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isVoucher(value: unknown): value is ReceiptPaymentRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ReceiptPaymentRecord>;
  return typeof r.id === "string" && typeof r.number === "string";
}

function normalize(raw: ReceiptPaymentRecord): ReceiptPaymentRecord {
  const status: ReceiptPaymentStatus =
    raw.status === "posted" || raw.status === "void" ? raw.status : "draft";
  const type: ReceiptPaymentType =
    raw.type === "payment" ? "payment" : "receipt";
  return {
    ...raw,
    number: raw.number.trim(),
    type,
    partyType: raw.partyType === "supplier" ? "supplier" : "customer",
    partyId: raw.partyId.trim(),
    cashboxId: raw.cashboxId?.trim() || null,
    bankAccountId: raw.bankAccountId?.trim() || null,
    amount: Math.max(0, Number(raw.amount) || 0),
    currency: raw.currency === "USD" ? "USD" : "EGP",
    status,
    documentDate: raw.documentDate || todayIsoDate(),
    notes: raw.notes?.trim() ?? "",
    purchaseInvoiceId: raw.purchaseInvoiceId?.trim() || null,
    salesInvoiceId: raw.salesInvoiceId?.trim() || null,
    postedAt: raw.postedAt ?? null,
    voidedAt: raw.voidedAt ?? null,
    partyBalanceApplied: Boolean(raw.partyBalanceApplied),
    amendsId: raw.amendsId?.trim() || null,
    amendedById: raw.amendedById?.trim() || null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

/** Soft persist — hydrate / best-effort paths. */
function persist(): ReturnType<typeof saveJsonRecords> {
  const result = saveJsonRecords(STORAGE_KEY, vouchers, normalize);
  if (result.ok) announceEntityWrite(STORAGE_KEY);
  return result;
}

/** Hard persist — posting must not leave in-memory posted without storage. */
function persistOrThrow(): void {
  const result = persist();
  if (!result.ok) {
    throw new ReceiptPaymentError("persist-failed");
  }
}

/** Re-read after another tab wrote — browser-local only. */
export function reloadReceiptsPaymentsFromStorage(): void {
  if (!canUseBrowserStorage()) return;
  hydrated = true;
  hydrateScheduled = true;
  vouchers = loadJsonRecords(STORAGE_KEY, isVoucher, normalize) ?? [];
  emit();
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isVoucher, normalize);
  vouchers = stored ?? [];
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
  return () => listeners.delete(listener);
}

const EMPTY: readonly ReceiptPaymentRecord[] = [];

export function useReceiptsPayments(): readonly ReceiptPaymentRecord[] {
  return useSyncExternalStore(subscribe, () => vouchers, () => EMPTY);
}

export function listReceiptsPayments(): readonly ReceiptPaymentRecord[] {
  ensureHydrated();
  return vouchers;
}

export function getReceiptPaymentById(
  id: string,
): ReceiptPaymentRecord | undefined {
  ensureHydrated();
  return vouchers.find((v) => v.id === id || v.number === id);
}

export class ReceiptPaymentError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "ReceiptPaymentError";
  }
}

function nextNumber(type: ReceiptPaymentType): string {
  const prefix = type === "receipt" ? "RCT" : "PAY";
  return generatePrefixedId(
    prefix,
    vouchers.map((v) => v.number),
    4,
  );
}

function validateParty(values: ReceiptPaymentFormValues) {
  // Only customer receipts and supplier payments update a party balance. A
  // payment to a customer or a receipt from a supplier would move cash with no
  // AR/AP effect, so the money would vanish from every statement (AM-61).
  // Refunds need an agreed flow before they can be recorded.
  if (
    (values.type === "payment" && values.partyType === "customer") ||
    (values.type === "receipt" && values.partyType === "supplier")
  ) {
    throw new ReceiptPaymentError("unsupported-party");
  }
  if (values.partyType === "customer") {
    if (!getCustomerById(values.partyId)) {
      throw new ReceiptPaymentError("unknown-customer");
    }
  } else if (!getSupplierById(values.partyId)) {
    throw new ReceiptPaymentError("unknown-supplier");
  }
}

function returnCreditForSalesInvoice(invoiceId: string, customerId: string): number {
  const invoice = getSalesInvoiceById(invoiceId);
  if (!invoice || invoice.customerId !== customerId || invoice.status !== "posted") {
    return 0;
  }
  let credit = 0;
  for (const ret of listSalesReturns()) {
    if (ret.invoiceId !== invoiceId || ret.status !== "posted") continue;
    for (const line of ret.lines) {
      const invLine = invoice.lines.find((l) => l.itemId === line.itemId);
      if (!invLine) continue;
      const unitNet =
        invLine.quantity > 0
          ? salesInvoiceLineNet(invLine) / invLine.quantity
          : 0;
      credit += unitNet * line.quantity;
    }
  }
  return credit;
}

function allocatedReceiptsForSalesInvoice(
  invoiceId: string,
  excludeVoucherId?: string,
): number {
  return vouchers
    .filter(
      (v) =>
        v.status === "posted" &&
        v.type === "receipt" &&
        v.salesInvoiceId === invoiceId &&
        v.id !== excludeVoucherId,
    )
    .reduce((s, v) => s + v.amount, 0);
}

/** Remaining on a posted sales invoice after returns and invoice-linked receipts. */
export function salesInvoiceReceiptOutstanding(invoiceId: string): number {
  ensureHydrated();
  const inv = getSalesInvoiceById(invoiceId);
  if (!inv || inv.status !== "posted") return 0;
  const total = salesInvoiceTotal(inv);
  const returned = returnCreditForSalesInvoice(inv.id, inv.customerId);
  const allocated = allocatedReceiptsForSalesInvoice(inv.id);
  // TA3-SDS-01: a posted discount allowed linked to the invoice settles that part.
  const discounted = postedDiscountsForSalesInvoice(inv.id).reduce((s, d) => s + d.amount, 0);
  return Math.max(0, total - returned - allocated - discounted);
}

/** Posted vouchers of one kind for a party + currency that are not linked to an invoice. */
function unlinkedPostedTotal(
  kind: "receipt" | "payment",
  partyId: string,
  currency: "USD" | "EGP",
): number {
  let sum = 0;
  for (const v of vouchers) {
    if (v.status !== "posted" || v.type !== kind || v.partyId !== partyId) continue;
    if (v.currency !== currency) continue;
    if (kind === "receipt" ? v.salesInvoiceId : v.purchaseInvoiceId) continue;
    sum += v.amount;
  }
  // TA3-SDS: unlinked settlement discounts join the same FIFO pool.
  for (const d of postedSettlementDiscounts({ kind: kind === "receipt" ? "allowed" : "earned", partyId })) {
    if (d.currency !== currency || d.salesInvoiceId || d.purchaseInvoiceId) continue;
    sum += d.amount;
  }
  // TA3-CHQ: received / issued cheques credit the account (not bounced / cancelled).
  for (const c of chequeCredits({ direction: kind === "receipt" ? "received" : "issued", partyId })) {
    if (c.currency === currency) sum += c.amount;
  }
  return sum;
}

function fifoRemaining<T extends { id: string }>(
  targetId: string,
  ordered: readonly T[],
  remainingOf: (row: T) => number,
  pool: number,
): number | null {
  let left = pool;
  for (const row of ordered) {
    const rem = Math.max(0, remainingOf(row));
    const apply = Math.min(rem, Math.max(0, left));
    left -= apply;
    if (row.id === targetId) return Math.max(0, Math.round((rem - apply) * 1000) / 1000);
  }
  return null;
}

/**
 * What is still collectable on a posted sales invoice: the linked outstanding
 * minus its FIFO share of the customer's unlinked receipts (same currency,
 * oldest invoice date first) — the same rule AR aging and statements use. A
 * settled cash/bank sale has nothing left to absorb; its own settlement voucher
 * is capped by the linked figure only. B5 / BP-02 / D2: the invoice figure ignored
 * unlinked receipts, so the same debt could be collected twice.
 */
export function salesInvoiceEffectiveOutstanding(invoiceId: string): number {
  ensureHydrated();
  const inv = getSalesInvoiceById(invoiceId);
  if (!inv || inv.status !== "posted") return 0;
  const linked = salesInvoiceReceiptOutstanding(inv.id);
  const pool = unlinkedPostedTotal("receipt", inv.customerId, inv.currency);
  if (pool <= 0) return linked;
  const ordered = listSalesInvoices()
    .filter(
      (i) =>
        i.status === "posted" &&
        i.customerId === inv.customerId &&
        i.currency === inv.currency,
    )
    .sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate) || a.id.localeCompare(b.id));
  return fifoRemaining(inv.id, ordered, (i) => salesInvoiceReceiptOutstanding(i.id), pool) ?? linked;
}

/**
 * What is still payable on a posted purchase invoice: linked outstanding minus
 * its FIFO share of the supplier's unlinked payments (same currency, earliest
 * due date first) — the AP aging rule. D2 / AM-15: an unlinked payment followed
 * by a linked one paid the same invoice twice.
 */
export function purchaseInvoiceEffectiveOutstanding(invoiceId: string): number {
  ensureHydrated();
  const inv = getPurchaseInvoiceById(invoiceId);
  if (!inv || inv.status !== "posted") return 0;
  const linked = Math.max(0, inv.outstandingAmount);
  const pool = unlinkedPostedTotal("payment", inv.supplierId, inv.currency);
  if (pool <= 0) return linked;
  const ordered = listPurchaseInvoices()
    .filter((i) => i.status === "posted" && i.supplierId === inv.supplierId && i.currency === inv.currency)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));
  return fifoRemaining(inv.id, ordered, (i) => i.outstandingAmount, pool) ?? linked;
}

/** Internal: a document's own settlement voucher is capped by the linked figure only. */
interface VoucherCapOptions {
  invoiceSettlement?: boolean;
}

function resolvePurchaseInvoiceId(
  values: ReceiptPaymentFormValues,
  opts: VoucherCapOptions = {},
): string | null {
  const id = values.purchaseInvoiceId?.trim() || "";
  if (!id) return null;
  if (values.type !== "payment" || values.partyType !== "supplier") {
    throw new ReceiptPaymentError("invoice-link-invalid");
  }
  const inv = getPurchaseInvoiceById(id);
  if (!inv) throw new ReceiptPaymentError("unknown-invoice");
  if (inv.status !== "posted") throw new ReceiptPaymentError("invoice-not-posted");
  if (inv.supplierId !== values.partyId.trim()) {
    throw new ReceiptPaymentError("invoice-supplier-mismatch");
  }
  if (inv.currency !== values.currency) {
    throw new ReceiptPaymentError("invoice-currency-mismatch");
  }
  const amount = Number(values.amount);
  const cap = opts.invoiceSettlement
    ? inv.outstandingAmount
    : purchaseInvoiceEffectiveOutstanding(inv.id);
  if (Number.isFinite(amount) && amount > cap + 0.009) {
    throw new ReceiptPaymentError("overpayment");
  }
  return inv.id;
}

function resolveSalesInvoiceId(
  values: ReceiptPaymentFormValues,
  opts: VoucherCapOptions = {},
): string | null {
  const id = values.salesInvoiceId?.trim() || "";
  if (!id) return null;
  if (values.type !== "receipt" || values.partyType !== "customer") {
    throw new ReceiptPaymentError("invoice-link-invalid");
  }
  const inv = getSalesInvoiceById(id);
  if (!inv) throw new ReceiptPaymentError("unknown-invoice");
  if (inv.status !== "posted") throw new ReceiptPaymentError("invoice-not-posted");
  if (inv.customerId !== values.partyId.trim()) {
    throw new ReceiptPaymentError("invoice-customer-mismatch");
  }
  if (inv.currency !== values.currency) {
    throw new ReceiptPaymentError("invoice-currency-mismatch");
  }
  const outstanding = opts.invoiceSettlement
    ? salesInvoiceReceiptOutstanding(inv.id)
    : salesInvoiceEffectiveOutstanding(inv.id);
  if (outstanding <= 0.009) {
    throw new ReceiptPaymentError("invoice-already-settled");
  }
  const amount = Number(values.amount);
  if (Number.isFinite(amount) && amount > outstanding + 0.009) {
    throw new ReceiptPaymentError("overpayment");
  }
  return inv.id;
}

/** Posted credit invoices with remaining amount for a customer (receipt allocation UI). */
export function listAllocatableSalesInvoices(customerId: string) {
  ensureHydrated();
  return listSalesInvoices().filter((inv) => {
    if (inv.customerId !== customerId || inv.status !== "posted") return false;
    // Any posted invoice with money still due (incl. a cash sale whose settlement was voided — AM-16).
    return salesInvoiceEffectiveOutstanding(inv.id) > 0.009;
  });
}

function parseFunding(values: ReceiptPaymentFormValues) {
  if (values.funding === "bank") {
    if (!values.bankAccountId.trim()) {
      throw new ReceiptPaymentError("bank-required");
    }
    return {
      cashboxId: null as string | null,
      bankAccountId: values.bankAccountId.trim(),
    };
  }
  if (!values.cashboxId.trim()) {
    throw new ReceiptPaymentError("cashbox-required");
  }
  return {
    cashboxId: values.cashboxId.trim(),
    bankAccountId: null as string | null,
  };
}

export function createReceiptPayment(
  values: ReceiptPaymentFormValues,
  opts: VoucherCapOptions = {},
): ReceiptPaymentRecord {
  ensureHydrated();
  validateParty(values);
  const amount = Number(values.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ReceiptPaymentError("invalid-amount");
  }
  const funding = parseFunding(values);
  const purchaseInvoiceId = resolvePurchaseInvoiceId(values, opts);
  const salesInvoiceId = resolveSalesInvoiceId(values, opts);
  const now = nowIso();
  const record = normalize({
    id: generatePrefixedId("rp", vouchers.map((v) => v.id)),
    number: nextNumber(values.type),
    type: values.type,
    partyType: values.partyType,
    partyId: values.partyId.trim(),
    ...funding,
    amount,
    currency: values.currency,
    status: "draft",
    documentDate: values.documentDate || todayIsoDate(),
    notes: values.notes,
    purchaseInvoiceId,
    salesInvoiceId,
    postedAt: null,
    voidedAt: null,
    partyBalanceApplied: false,
    createdAt: now,
    updatedAt: now,
  });
  vouchers = [record, ...vouchers];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "receipt-payment",
      entityId: record.id,
      action: "create",
      summaryEn: `Created ${record.type} ${record.number} (draft)`,
      summaryAr: `إنشاء ${record.type === "receipt" ? "مقبوض" : "مدفوع"} ${record.number} (مسودة)`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

/**
 * Edit a draft voucher. Posted vouchers are append-only — correct them by
 * voiding and re-issuing. Number and type stay fixed.
 */
export function updateReceiptPaymentDraft(
  id: string,
  values: ReceiptPaymentFormValues,
): ReceiptPaymentRecord {
  ensureHydrated();
  const found = getReceiptPaymentById(id);
  if (!found) throw new ReceiptPaymentError("not-found");
  if (found.status !== "draft") throw new ReceiptPaymentError("not-draft");
  if (values.type !== found.type) throw new ReceiptPaymentError("type-locked");
  validateParty(values);
  const amount = Number(values.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ReceiptPaymentError("invalid-amount");
  }
  const funding = parseFunding(values);
  const purchaseInvoiceId = resolvePurchaseInvoiceId(values);
  const salesInvoiceId = resolveSalesInvoiceId(values);
  const updated = normalize({
    ...found,
    partyType: values.partyType,
    partyId: values.partyId.trim(),
    ...funding,
    amount,
    currency: values.currency,
    documentDate: values.documentDate || found.documentDate,
    notes: values.notes,
    purchaseInvoiceId,
    salesInvoiceId,
    updatedAt: nowIso(),
  });
  vouchers = vouchers.map((v) => (v.id === found.id ? updated : v));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "receipt-payment",
      entityId: updated.id,
      action: "update",
      summaryEn: `Updated ${updated.type} ${updated.number} (draft)`,
      summaryAr: `تعديل ${updated.type === "receipt" ? "مقبوض" : "مدفوع"} ${updated.number} (مسودة)`,
    });
  } catch {
    /* ignore */
  }
  return updated;
}

function cashDeltaForPost(record: ReceiptPaymentRecord): number {
  if (record.type === "receipt") return record.amount;
  return -record.amount;
}

/** Available balance on the voucher's cashbox/bank, or null when funding is missing. */
export function treasuryAvailableBalance(
  voucher: Pick<
    ReceiptPaymentRecord,
    "cashboxId" | "bankAccountId" | "currency"
  >,
): number | null {
  ensureHydrated();
  if (voucher.cashboxId) {
    const box = getCashboxById(voucher.cashboxId);
    if (!box || box.currency !== voucher.currency) return null;
    return box.balance;
  }
  if (voucher.bankAccountId) {
    const bank = getBankAccountById(voucher.bankAccountId);
    if (!bank || bank.currency !== voucher.currency) return null;
    return bank.balance;
  }
  return null;
}

/**
 * Payment shortfall vs treasury (0 when funded / receipt / no debit).
 * Used by UI to disable Post before a failed party→treasury rollback.
 */
export function paymentFundingShortfall(
  voucher: Pick<
    ReceiptPaymentRecord,
    "type" | "amount" | "cashboxId" | "bankAccountId" | "currency"
  >,
): number {
  if (voucher.type !== "payment") return 0;
  const available = treasuryAvailableBalance(voucher);
  if (available == null) return voucher.amount;
  return Math.max(0, voucher.amount - available);
}

function assertFundingReady(voucher: ReceiptPaymentRecord): void {
  if (voucher.cashboxId) {
    const box = getCashboxById(voucher.cashboxId);
    if (!box) throw new ReceiptPaymentError("cashbox-required");
    if (box.currency !== voucher.currency) {
      throw new ReceiptPaymentError("currency-mismatch");
    }
  } else if (voucher.bankAccountId) {
    const bank = getBankAccountById(voucher.bankAccountId);
    if (!bank) throw new ReceiptPaymentError("bank-required");
    if (bank.currency !== voucher.currency) {
      throw new ReceiptPaymentError("currency-mismatch");
    }
  } else {
    throw new ReceiptPaymentError("no-funding");
  }
  // Preflight debit so party balances are never mutated then rolled back on shortfall.
  if (voucher.type === "payment" && paymentFundingShortfall(voucher) > 0.009) {
    throw new ReceiptPaymentError("insufficient-funds");
  }
}

/**
 * Prefer an active treasury account in `currency` that can cover `amount`
 * (for payments). Falls back to any matching-currency active account.
 */
export function pickFundedTreasuryAccount(input: {
  funding: "cashbox" | "bank";
  currency: "USD" | "EGP";
  amount: number;
  preferId?: string | null;
}): { cashboxId: string; bankAccountId: string } {
  ensureHydrated();
  const amount = Math.max(0, Number(input.amount) || 0);
  if (input.funding === "bank") {
    const banks = listBankAccounts().filter(
      (b) => b.status === "active" && b.currency === input.currency,
    );
    const prefer = input.preferId
      ? banks.find((b) => b.id === input.preferId)
      : undefined;
    const funded = banks
      .filter((b) => b.balance + 0.009 >= amount)
      .sort((a, b) => b.balance - a.balance);
    const pick = prefer && prefer.balance + 0.009 >= amount ? prefer : funded[0] ?? prefer ?? banks[0];
    return { cashboxId: "", bankAccountId: pick?.id ?? "" };
  }
  const boxes = listCashboxes().filter(
    (c) => c.status === "active" && c.currency === input.currency,
  );
  const prefer = input.preferId
    ? boxes.find((c) => c.id === input.preferId)
    : undefined;
  const funded = boxes
    .filter((c) => c.balance + 0.009 >= amount)
    .sort((a, b) => b.balance - a.balance);
  const pick =
    prefer && prefer.balance + 0.009 >= amount
      ? prefer
      : funded[0] ?? prefer ?? boxes[0];
  return { cashboxId: pick?.id ?? "", bankAccountId: "" };
}

/**
 * Post draft voucher — updates cash/bank and party totals. Idempotent when already posted.
 * Not multi-tab ACID.
 */
export function postReceiptPayment(
  id: string,
  opts: VoucherCapOptions = {},
): ReceiptPaymentRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const found = getReceiptPaymentById(id);
    if (!found) throw new ReceiptPaymentError("not-found");
    if (found.status === "posted") return found;
    if (found.status === "void") throw new ReceiptPaymentError("voided");
    const voucher: ReceiptPaymentRecord = found;
  
    if (voucher.salesInvoiceId) {
      // Re-checked at post: another receipt may have been posted since the draft.
      const outstanding = opts.invoiceSettlement
        ? salesInvoiceReceiptOutstanding(voucher.salesInvoiceId)
        : salesInvoiceEffectiveOutstanding(voucher.salesInvoiceId);
      if (voucher.amount > outstanding + 0.009) {
        throw new ReceiptPaymentError("overpayment");
      }
    }
    if (voucher.purchaseInvoiceId) {
      const inv = getPurchaseInvoiceById(voucher.purchaseInvoiceId);
      if (!inv || inv.status !== "posted") {
        throw new ReceiptPaymentError("invoice-not-posted");
      }
      const cap = opts.invoiceSettlement
        ? inv.outstandingAmount
        : purchaseInvoiceEffectiveOutstanding(inv.id);
      if (voucher.amount > cap + 0.009) {
        throw new ReceiptPaymentError("overpayment");
      }
    }
  
    assertFundingReady(voucher);
  
    const delta = cashDeltaForPost(voucher);
    const noteEn = `${voucher.type} ${voucher.number}`;
    const noteAr =
      voucher.type === "receipt"
        ? `مقبوض ${voucher.number}`
        : `مدفوع ${voucher.number}`;
  
    function applyTreasury(movementDelta: number, labelEn: string, labelAr: string) {
      // AM-41: the movement carries the voucher's document date (statements,
      // daily cash); `at` stays the posting time.
      if (voucher.cashboxId) {
        __applyCashboxMovement(
          voucher.cashboxId,
          movementDelta,
          voucher.id,
          labelEn,
          labelAr,
          "receipt-payment",
          voucher.documentDate,
        );
      } else if (voucher.bankAccountId) {
        __applyBankMovement(
          voucher.bankAccountId,
          movementDelta,
          voucher.id,
          labelEn,
          labelAr,
          "receipt-payment",
          voucher.documentDate,
        );
      } else {
        throw new ReceiptPaymentError("no-funding");
      }
    }
  
    function applyPartySide() {
      if (voucher.partyBalanceApplied) return;
      if (voucher.type === "receipt" && voucher.partyType === "customer") {
        applyCustomerReceiptPosting(
          voucher.partyId,
          voucher.amount,
          voucher.id,
        );
        return;
      }
      if (voucher.type === "payment" && voucher.partyType === "supplier") {
        if (voucher.purchaseInvoiceId) {
          try {
            applyPaymentToPurchaseInvoice(
              voucher.purchaseInvoiceId,
              voucher.amount,
            );
          } catch (e) {
            if (e instanceof PurchaseInvoiceError) {
              throw new ReceiptPaymentError(e.code);
            }
            throw e;
          }
        }
        applySupplierPaymentPosting(voucher.partyId, voucher.amount, voucher.id);
      }
    }
  
    function reversePartySide() {
      if (voucher.partyBalanceApplied) return;
      if (voucher.type === "receipt" && voucher.partyType === "customer") {
        reverseCustomerReceiptPosting(voucher.partyId, voucher.amount);
        return;
      }
      if (voucher.type === "payment" && voucher.partyType === "supplier") {
        if (voucher.purchaseInvoiceId) {
          try {
            reversePaymentOnPurchaseInvoice(
              voucher.purchaseInvoiceId,
              voucher.amount,
            );
          } catch {
            /* best-effort compensate */
          }
        }
        reverseSupplierPaymentPosting(voucher.partyId, voucher.amount);
      }
    }
  
    let treasuryApplied = false;
    let partyAppliedThisCall = false;
    try {
      // Party first so a failed PI/customer apply never leaves orphan cash/bank.
      applyPartySide();
      if (!voucher.partyBalanceApplied) partyAppliedThisCall = true;
  
      try {
        applyTreasury(delta, noteEn, noteAr);
        treasuryApplied = true;
      } catch (e) {
        if (
          (e instanceof CashboxError || e instanceof BankAccountError) &&
          e.code === "insufficient-funds"
        ) {
          throw new ReceiptPaymentError("insufficient-funds");
        }
        throw e;
      }
  
      const now = nowIso();
      const posted = normalize({
        ...voucher,
        status: "posted",
        postedAt: now,
        partyBalanceApplied: true,
        updatedAt: now,
      });
      vouchers = vouchers.map((v) => (v.id === voucher.id ? posted : v));
      try {
        persistOrThrow();
      } catch (persistErr) {
        // Persist failed after in-memory party/treasury — roll back voucher row;
        // catch below reverses party/treasury mutations.
        vouchers = vouchers.map((v) => (v.id === voucher.id ? voucher : v));
        throw persistErr;
      }
      emit();
      try {
        logClientActivity({
          entityType: "receipt-payment",
          entityId: posted.id,
          action: "post",
          summaryEn: `Posted ${posted.type} ${posted.number}`,
          summaryAr: `ترحيل ${posted.type === "receipt" ? "مقبوض" : "مدفوع"} ${posted.number}`,
        });
      } catch {
        /* ignore */
      }
      return posted;
    } catch (e) {
      // Compensating FE rollback — not server ACID / multi-user isolation.
      // Does not cover process crash between store writes (BLOCKED for FE-only).
      if (treasuryApplied) {
        try {
          applyTreasury(
            -delta,
            `Rollback ${voucher.type} ${voucher.number}`,
            `تراجع ${voucher.number}`,
          );
        } catch {
          /* best-effort */
        }
      }
      if (partyAppliedThisCall) {
        try {
          reversePartySide();
        } catch {
          /* best-effort */
        }
      }
      throw e;
    }
  });
}

/** Void posted voucher — reverses balances once. */
/**
 * Internal: drop a settlement draft that failed to post. It never moved money or
 * a party balance, so removing it leaves no trace (AM-34 orphan draft receipt).
 * Posted or void vouchers are never removed.
 */
export function __discardUnpostedSettlementDraft(id: string): boolean {
  ensureHydrated();
  const found = getReceiptPaymentById(id);
  if (!found || found.status !== "draft") return false;
  vouchers = vouchers.filter((v) => v.id !== id);
  persist();
  emit();
  return true;
}

/**
 * Correct a posted customer receipt (legacy "تعديل سداد العملاء"). Posted vouchers stay
 * append-only: the original is voided and a corrected receipt is posted in one
 * transaction, each pointing at the other, so the history keeps both.
 */
export function amendPostedReceipt(
  id: string,
  values: ReceiptPaymentFormValues,
): ReceiptPaymentRecord {
  return runStorageTransaction(() => {
    ensureHydrated();
    const original = getReceiptPaymentById(id);
    if (!original) throw new ReceiptPaymentError("not-found");
    if (original.status !== "posted") throw new ReceiptPaymentError("not-posted");
    if (original.type !== "receipt" || original.partyType !== "customer") {
      throw new ReceiptPaymentError("unsupported-party");
    }
    if (values.type !== "receipt" || values.partyType !== "customer") {
      throw new ReceiptPaymentError("type-locked");
    }
    const correctedValues: ReceiptPaymentFormValues = {
      ...values,
      documentDate: values.documentDate || original.documentDate,
    };
    // An invoice-linked receipt must free the invoice first, or the correction
    // would look like an overpayment. Otherwise post first, so voiding the old
    // receipt never fails on a cashbox that has since been spent from.
    const voidFirst = Boolean(original.salesInvoiceId);
    if (voidFirst) voidReceiptPayment(original.id);
    const draft = createReceiptPayment(correctedValues);
    vouchers = vouchers.map((v) =>
      v.id === draft.id ? normalize({ ...v, amendsId: original.id }) : v,
    );
    persistOrThrow();
    const posted = postReceiptPayment(draft.id);
    if (!voidFirst) voidReceiptPayment(original.id);
    vouchers = vouchers.map((v) =>
      v.id === original.id ? normalize({ ...v, amendedById: posted.id }) : v,
    );
    persistOrThrow();
    emit();
    try {
      logClientActivity({
        entityType: "receipt-payment",
        entityId: posted.id,
        action: "amend",
        summaryEn: `Corrected receipt ${original.number} → ${posted.number} (${original.amount} → ${posted.amount} ${posted.currency})`,
        summaryAr: `تعديل سداد ${original.number} ← ${posted.number} (${original.amount} ← ${posted.amount} ${posted.currency})`,
      });
    } catch {
      /* ignore */
    }
    return getReceiptPaymentById(posted.id) ?? posted;
  });
}

export function voidReceiptPayment(id: string): ReceiptPaymentRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const found = getReceiptPaymentById(id);
    if (!found) throw new ReceiptPaymentError("not-found");
    if (found.status === "void") return found;
    if (found.status !== "posted") {
      throw new ReceiptPaymentError("not-posted");
    }
    const voucher: ReceiptPaymentRecord = found;
  
    const delta = -cashDeltaForPost(voucher);
    const noteEn = `Void ${voucher.type} ${voucher.number}`;
    const noteAr = `إلغاء ${voucher.number}`;
  
    function applyTreasury(movementDelta: number, labelEn: string, labelAr: string) {
      if (voucher.cashboxId) {
        __applyCashboxMovement(
          voucher.cashboxId,
          movementDelta,
          voucher.id,
          labelEn,
          labelAr,
        );
      } else if (voucher.bankAccountId) {
        __applyBankMovement(
          voucher.bankAccountId,
          movementDelta,
          voucher.id,
          labelEn,
          labelAr,
        );
      }
    }
  
    function reversePartySide() {
      if (!voucher.partyBalanceApplied) return;
      if (voucher.type === "receipt" && voucher.partyType === "customer") {
        reverseCustomerReceiptPosting(voucher.partyId, voucher.amount);
        return;
      }
      if (voucher.type === "payment" && voucher.partyType === "supplier") {
        if (voucher.purchaseInvoiceId) {
          try {
            reversePaymentOnPurchaseInvoice(
              voucher.purchaseInvoiceId,
              voucher.amount,
            );
          } catch {
            /* invoice may already be voided */
          }
        }
        reverseSupplierPaymentPosting(voucher.partyId, voucher.amount);
      }
    }
  
    let treasuryReversed = false;
    try {
      try {
        applyTreasury(delta, noteEn, noteAr);
        treasuryReversed = true;
      } catch (e) {
        if (
          (e instanceof CashboxError || e instanceof BankAccountError) &&
          e.code === "insufficient-funds"
        ) {
          throw new ReceiptPaymentError("insufficient-funds");
        }
        throw e;
      }
  
      try {
        reversePartySide();
      } catch (e) {
        if (treasuryReversed) {
          try {
            applyTreasury(
              -delta,
              `Rollback void ${voucher.type} ${voucher.number}`,
              `تراجع إلغاء ${voucher.number}`,
            );
          } catch {
            /* best-effort FE compensate */
          }
        }
        throw e;
      }
    } catch (e) {
      throw e;
    }
  
    const now = nowIso();
    const voided = normalize({
      ...voucher,
      status: "void",
      voidedAt: now,
      partyBalanceApplied: false,
      updatedAt: now,
    });
    vouchers = vouchers.map((v) => (v.id === voucher.id ? voided : v));
    persist();
    emit();
  
    if (voucher.salesInvoiceId) {
      try {
        __clearSalesInvoiceSettlementReceipt(voucher.salesInvoiceId, voucher.id);
      } catch {
        /* best-effort SoT sync */
      }
    }
  
    try {
      logClientActivity({
        entityType: "receipt-payment",
        entityId: voided.id,
        action: "void",
        summaryEn: `Voided ${voided.type} ${voided.number}`,
        summaryAr: `إبطال ${voided.number}`,
      });
    } catch {
      /* ignore */
    }
    return voided;
  });
}

export function exportReceiptsPaymentsCsv(
  rows: readonly ReceiptPaymentRecord[],
): string {
  const header = "number,type,partyType,partyId,amount,currency,status,date";
  const body = rows.map((r) =>
    [
      r.number,
      r.type,
      r.partyType,
      r.partyId,
      String(r.amount),
      r.currency,
      r.status,
      r.documentDate,
    ].join(","),
  );
  return [header, ...body].join("\n");
}

export function __resetReceiptsPaymentsStoreForTests(
  seed: readonly ReceiptPaymentRecord[] = [],
): void {
  vouchers = seed.map(normalize);
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) {
    try {
      if (seed.length === 0) {
        getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
      }
    } catch {
      /* ignore */
    }
    persist();
  }
  emit();
}

registerStorageReloader(RECEIPTS_PAYMENTS_STORAGE_KEY, reloadReceiptsPaymentsFromStorage); // AM-52
