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
import { __applyBankMovement } from "@/lib/bank-accounts-store";
import { __applyCashboxMovement } from "@/lib/cashboxes-store";
import {
  applyCustomerReceiptPosting,
  getCustomerById,
  reverseCustomerReceiptPosting,
} from "@/lib/customers-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  applyPaymentToPurchaseInvoice,
  getPurchaseInvoiceById,
  PurchaseInvoiceError,
  reversePaymentOnPurchaseInvoice,
} from "@/lib/purchase-invoices-store";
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

const STORAGE_KEY = "azzam-marine:receipts-payments:v1";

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
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    status,
    documentDate: raw.documentDate || todayIsoDate(),
    notes: raw.notes?.trim() ?? "",
    purchaseInvoiceId: raw.purchaseInvoiceId?.trim() || null,
    postedAt: raw.postedAt ?? null,
    voidedAt: raw.voidedAt ?? null,
    partyBalanceApplied: Boolean(raw.partyBalanceApplied),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, vouchers, normalize);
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
  if (!hydrated && canUseBrowserStorage()) applyStored();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  scheduleHydrate();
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
  if (values.partyType === "customer") {
    if (!getCustomerById(values.partyId)) {
      throw new ReceiptPaymentError("unknown-customer");
    }
  } else if (!getSupplierById(values.partyId)) {
    throw new ReceiptPaymentError("unknown-supplier");
  }
}

function resolvePurchaseInvoiceId(
  values: ReceiptPaymentFormValues,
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
  if (Number.isFinite(amount) && amount > inv.outstandingAmount + 0.009) {
    throw new ReceiptPaymentError("overpayment");
  }
  return inv.id;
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
): ReceiptPaymentRecord {
  ensureHydrated();
  validateParty(values);
  const amount = Number(values.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ReceiptPaymentError("invalid-amount");
  }
  const funding = parseFunding(values);
  const purchaseInvoiceId = resolvePurchaseInvoiceId(values);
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

function cashDeltaForPost(record: ReceiptPaymentRecord): number {
  if (record.type === "receipt") return record.amount;
  return -record.amount;
}

/**
 * Post draft voucher — updates cash/bank and party totals. Idempotent when already posted.
 * Not multi-tab ACID.
 */
export function postReceiptPayment(id: string): ReceiptPaymentRecord {
  ensureHydrated();
  const existing = getReceiptPaymentById(id);
  if (!existing) throw new ReceiptPaymentError("not-found");
  if (existing.status === "posted") return existing;
  if (existing.status === "void") throw new ReceiptPaymentError("voided");

  const delta = cashDeltaForPost(existing);
  const noteEn = `${existing.type} ${existing.number}`;
  const noteAr =
    existing.type === "receipt"
      ? `مقبوض ${existing.number}`
      : `مدفوع ${existing.number}`;

  if (existing.cashboxId) {
    __applyCashboxMovement(
      existing.cashboxId,
      delta,
      existing.id,
      noteEn,
      noteAr,
    );
  } else if (existing.bankAccountId) {
    __applyBankMovement(
      existing.bankAccountId,
      delta,
      existing.id,
      noteEn,
      noteAr,
    );
  } else {
    throw new ReceiptPaymentError("no-funding");
  }

  if (!existing.partyBalanceApplied) {
    if (existing.type === "receipt" && existing.partyType === "customer") {
      applyCustomerReceiptPosting(existing.partyId, existing.amount);
    } else if (existing.type === "payment" && existing.partyType === "supplier") {
      if (existing.purchaseInvoiceId) {
        try {
          applyPaymentToPurchaseInvoice(
            existing.purchaseInvoiceId,
            existing.amount,
          );
        } catch (e) {
          if (e instanceof PurchaseInvoiceError) {
            throw new ReceiptPaymentError(e.code);
          }
          throw e;
        }
      }
      applySupplierPaymentPosting(
        existing.partyId,
        existing.amount,
        existing.id,
      );
    }
  }

  const now = nowIso();
  const posted = normalize({
    ...existing,
    status: "posted",
    postedAt: now,
    partyBalanceApplied: true,
    updatedAt: now,
  });
  vouchers = vouchers.map((v) => (v.id === existing.id ? posted : v));
  persist();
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
}

/** Void posted voucher — reverses balances once. */
export function voidReceiptPayment(id: string): ReceiptPaymentRecord {
  ensureHydrated();
  const existing = getReceiptPaymentById(id);
  if (!existing) throw new ReceiptPaymentError("not-found");
  if (existing.status === "void") return existing;
  if (existing.status !== "posted") {
    throw new ReceiptPaymentError("not-posted");
  }

  const delta = -cashDeltaForPost(existing);
  const noteEn = `Void ${existing.type} ${existing.number}`;
  const noteAr = `إلغاء ${existing.number}`;

  if (existing.cashboxId) {
    __applyCashboxMovement(
      existing.cashboxId,
      delta,
      existing.id,
      noteEn,
      noteAr,
    );
  } else if (existing.bankAccountId) {
    __applyBankMovement(
      existing.bankAccountId,
      delta,
      existing.id,
      noteEn,
      noteAr,
    );
  }

  if (existing.partyBalanceApplied) {
    if (existing.type === "receipt" && existing.partyType === "customer") {
      reverseCustomerReceiptPosting(existing.partyId, existing.amount);
    } else if (existing.type === "payment" && existing.partyType === "supplier") {
      if (existing.purchaseInvoiceId) {
        try {
          reversePaymentOnPurchaseInvoice(
            existing.purchaseInvoiceId,
            existing.amount,
          );
        } catch {
          /* invoice may already be voided */
        }
      }
      reverseSupplierPaymentPosting(existing.partyId, existing.amount);
    }
  }

  const now = nowIso();
  const voided = normalize({
    ...existing,
    status: "void",
    voidedAt: now,
    partyBalanceApplied: false,
    updatedAt: now,
  });
  vouchers = vouchers.map((v) => (v.id === existing.id ? voided : v));
  persist();
  emit();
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

export function __resetReceiptsPaymentsStoreForTests(): void {
  vouchers = [];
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