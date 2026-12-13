"use client";

/**
 * Settlement discounts (Annex 03 Module 03 · TA3-SDS-01…04).
 *
 *   allowed (خصم مسموح به) — reduces what a customer owes; no cash movement.
 *   earned  (خصم مكتسب)    — reduces what the company owes a supplier; no cash.
 *
 * One numbered voucher, draft → posted → void (TA3-SDS-03). The amount is
 * capped at what is still owed: the linked invoice's effective outstanding, or
 * the party's whole outstanding in that currency when unlinked. Balances are
 * derived from posted documents (customer-ar / accounts-payable / receipts caps
 * read `postedSettlementDiscounts`); a linked earned discount also reduces the
 * purchase invoice's stored outstanding, like a linked payment. P&L: allowed
 * reduces, earned increases company net profit (default of DEC-TA3-SDS-PL).
 * Browser-local, not a GL.
 */

import { useSyncExternalStore } from "react";

import { postedPurchaseInvoiceOutstandingByCurrency } from "@/lib/accounts-payable";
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
import { buildCustomerHistorySummary } from "@/lib/customer-ar";
import { getCustomerById } from "@/lib/customers-store";
import { nextYearSequenceNumber } from "@/lib/document-sequence";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  applyPaymentToPurchaseInvoice,
  getPurchaseInvoiceById,
  reversePaymentOnPurchaseInvoice,
} from "@/lib/purchase-invoices-store";
import {
  purchaseInvoiceEffectiveOutstanding,
  salesInvoiceEffectiveOutstanding,
} from "@/lib/receipts-payments-store";
import { getSalesInvoiceById } from "@/lib/sales-invoices-store";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";
import { getSupplierById } from "@/lib/suppliers-store";
import type {
  SettlementDiscountFormValues,
  SettlementDiscountKind,
  SettlementDiscountRecord,
  SettlementDiscountStatus,
} from "@/types/settlement-discount";

export const SETTLEMENT_DISCOUNTS_STORAGE_KEY = "azzam-marine:settlement-discounts:v1";

export class SettlementDiscountError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "SettlementDiscountError";
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();
let discounts: readonly SettlementDiscountRecord[] = [];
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

function isDiscount(value: unknown): value is SettlementDiscountRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<SettlementDiscountRecord>;
  return typeof r.id === "string" && typeof r.number === "string" && typeof r.partyId === "string";
}

function normalize(raw: SettlementDiscountRecord): SettlementDiscountRecord {
  const status: SettlementDiscountStatus = raw.status === "posted" || raw.status === "void" ? raw.status : "draft";
  const kind: SettlementDiscountKind = raw.kind === "earned" ? "earned" : "allowed";
  return {
    ...raw,
    number: raw.number.trim(),
    kind,
    partyId: raw.partyId.trim(),
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    documentDate: raw.documentDate || todayIsoDate(),
    amount: round2(Math.max(0, Number(raw.amount) || 0)),
    salesInvoiceId: kind === "allowed" ? raw.salesInvoiceId?.trim() || null : null,
    purchaseInvoiceId: kind === "earned" ? raw.purchaseInvoiceId?.trim() || null : null,
    appliedToInvoice: Math.max(0, Number(raw.appliedToInvoice) || 0),
    notes: raw.notes?.trim() ?? "",
    status,
    postedAt: raw.postedAt ?? null,
    voidedAt: raw.voidedAt ?? null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  const result = saveJsonRecords(SETTLEMENT_DISCOUNTS_STORAGE_KEY, discounts, normalize);
  if (result.ok) announceEntityWrite(SETTLEMENT_DISCOUNTS_STORAGE_KEY);
  if (!result.ok) throw new SettlementDiscountError("persist-failed");
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  discounts = loadJsonRecords(SETTLEMENT_DISCOUNTS_STORAGE_KEY, isDiscount, normalize) ?? [];
}

/** Re-read after another tab wrote — browser-local only. */
export function reloadSettlementDiscountsFromStorage(): void {
  if (!canUseBrowserStorage()) return;
  hydrated = true;
  hydrateScheduled = true;
  discounts = loadJsonRecords(SETTLEMENT_DISCOUNTS_STORAGE_KEY, isDiscount, normalize) ?? [];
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

const EMPTY: readonly SettlementDiscountRecord[] = [];

export function useSettlementDiscounts(): readonly SettlementDiscountRecord[] {
  return useSyncExternalStore(subscribe, () => discounts, () => EMPTY);
}

export function listSettlementDiscounts(): readonly SettlementDiscountRecord[] {
  ensureHydrated();
  return discounts;
}

export function getSettlementDiscountById(id: string): SettlementDiscountRecord | undefined {
  ensureHydrated();
  return discounts.find((d) => d.id === id || d.number === id);
}

/** Posted discounts (AR / AP / caps / P&L), optionally by kind, party, date. */
export function postedSettlementDiscounts(opts?: {
  kind?: SettlementDiscountKind;
  partyId?: string;
  asOf?: string;
}): SettlementDiscountRecord[] {
  ensureHydrated();
  return discounts.filter(
    (d) =>
      d.status === "posted" &&
      (!opts?.kind || d.kind === opts.kind) &&
      (!opts?.partyId || d.partyId === opts.partyId) &&
      (!opts?.asOf || d.documentDate <= opts.asOf),
  );
}

/** Posted allowed discounts linked to a sales invoice. */
export function postedDiscountsForSalesInvoice(invoiceId: string): SettlementDiscountRecord[] {
  ensureHydrated();
  return discounts.filter((d) => d.status === "posted" && d.kind === "allowed" && d.salesInvoiceId === invoiceId);
}

/** Posted earned discounts linked to a purchase invoice. */
export function postedDiscountsForPurchaseInvoice(invoiceId: string): SettlementDiscountRecord[] {
  ensureHydrated();
  return discounts.filter((d) => d.status === "posted" && d.kind === "earned" && d.purchaseInvoiceId === invoiceId);
}

/**
 * What a new discount may still take off (TA3-SDS-03): the linked invoice's
 * effective outstanding, else the party's outstanding in that currency.
 */
export function settlementDiscountCap(input: {
  kind: SettlementDiscountKind;
  partyId: string;
  currency: "USD" | "EGP";
  invoiceId?: string | null;
}): number {
  const invoiceId = input.invoiceId?.trim();
  if (input.kind === "allowed") {
    if (invoiceId) return round2(salesInvoiceEffectiveOutstanding(invoiceId));
    const s = buildCustomerHistorySummary(input.partyId);
    return round2(input.currency === "EGP" ? s.outstandingEgp : s.outstandingUsd);
  }
  if (invoiceId) return round2(purchaseInvoiceEffectiveOutstanding(invoiceId));
  return round2(postedPurchaseInvoiceOutstandingByCurrency(input.partyId)[input.currency]);
}

function parse(values: SettlementDiscountFormValues): {
  kind: SettlementDiscountKind;
  partyId: string;
  currency: "USD" | "EGP";
  documentDate: string;
  amount: number;
  salesInvoiceId: string | null;
  purchaseInvoiceId: string | null;
  notes: string;
} {
  const kind: SettlementDiscountKind = values.kind === "earned" ? "earned" : "allowed";
  const partyId = values.partyId.trim();
  if (!partyId) throw new SettlementDiscountError("party-required");
  if (kind === "allowed" && !getCustomerById(partyId)) throw new SettlementDiscountError("party-not-found");
  if (kind === "earned" && !getSupplierById(partyId)) throw new SettlementDiscountError("party-not-found");
  const amount = Number(String(values.amount).trim());
  if (!Number.isFinite(amount) || amount <= 0) throw new SettlementDiscountError("invalid-amount");
  let currency: "USD" | "EGP" = values.currency === "EGP" ? "EGP" : "USD";
  const invoiceId = values.invoiceId.trim();
  let salesInvoiceId: string | null = null;
  let purchaseInvoiceId: string | null = null;
  if (invoiceId) {
    if (kind === "allowed") {
      const inv = getSalesInvoiceById(invoiceId);
      if (!inv) throw new SettlementDiscountError("invoice-not-found");
      if (inv.status !== "posted") throw new SettlementDiscountError("invoice-not-posted");
      if (inv.customerId !== partyId) throw new SettlementDiscountError("invoice-party-mismatch");
      currency = inv.currency;
      salesInvoiceId = inv.id;
    } else {
      const inv = getPurchaseInvoiceById(invoiceId);
      if (!inv) throw new SettlementDiscountError("invoice-not-found");
      if (inv.status !== "posted") throw new SettlementDiscountError("invoice-not-posted");
      if (inv.supplierId !== partyId) throw new SettlementDiscountError("invoice-party-mismatch");
      currency = inv.currency;
      purchaseInvoiceId = inv.id;
    }
  }
  return {
    kind,
    partyId,
    currency,
    documentDate: values.documentDate || todayIsoDate(),
    amount: round2(amount),
    salesInvoiceId,
    purchaseInvoiceId,
    notes: values.notes,
  };
}

function kindLabel(kind: SettlementDiscountKind): { en: string; ar: string } {
  return kind === "allowed"
    ? { en: "discount allowed", ar: "خصم مسموح به" }
    : { en: "discount earned", ar: "خصم مكتسب" };
}

function log(record: SettlementDiscountRecord, action: string, en: string, ar: string, detailAfter?: unknown) {
  try {
    logClientActivity({
      entityType: "settlement-discount",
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

export function createSettlementDiscount(values: SettlementDiscountFormValues): SettlementDiscountRecord {
  ensureHydrated();
  const p = parse(values);
  const now = nowIso();
  const record = normalize({
    id: generatePrefixedId("sds", discounts.map((d) => d.id)),
    number: nextYearSequenceNumber(p.kind === "allowed" ? "DSA" : "DSE", discounts.map((d) => d.number)),
    ...p,
    appliedToInvoice: 0,
    status: "draft",
    postedAt: null,
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  const prev = discounts;
  discounts = [record, ...discounts];
  try {
    persist();
  } catch (e) {
    discounts = prev;
    throw e;
  }
  emit();
  const k = kindLabel(record.kind);
  log(record, "create", `Created ${k.en} ${record.number} (draft)`, `إنشاء ${k.ar} ${record.number} (مسودة)`);
  return record;
}

export function updateSettlementDiscountDraft(id: string, values: SettlementDiscountFormValues): SettlementDiscountRecord {
  ensureHydrated();
  const existing = getSettlementDiscountById(id);
  if (!existing) throw new SettlementDiscountError("not-found");
  if (existing.status !== "draft") throw new SettlementDiscountError("not-draft");
  const p = parse({ ...values, kind: existing.kind });
  const updated = normalize({ ...existing, ...p, kind: existing.kind, updatedAt: nowIso() });
  const prev = discounts;
  discounts = discounts.map((d) => (d.id === existing.id ? updated : d));
  try {
    persist();
  } catch (e) {
    discounts = prev;
    throw e;
  }
  emit();
  const k = kindLabel(updated.kind);
  log(updated, "update", `Edited ${k.en} ${updated.number} (draft)`, `تعديل ${k.ar} ${updated.number} (مسودة)`);
  return updated;
}

export function deleteSettlementDiscountDraft(id: string): void {
  ensureHydrated();
  const existing = getSettlementDiscountById(id);
  if (!existing) throw new SettlementDiscountError("not-found");
  if (existing.status !== "draft") throw new SettlementDiscountError("not-draft");
  const prev = discounts;
  discounts = discounts.filter((d) => d.id !== existing.id);
  try {
    persist();
  } catch (e) {
    discounts = prev;
    throw e;
  }
  emit();
  const k = kindLabel(existing.kind);
  log(existing, "delete", `Deleted draft ${k.en} ${existing.number}`, `حذف مسودة ${k.ar} ${existing.number}`);
}

/** TA3-SDS-01/02 — reduce the customer / supplier balance once; no cash. */
export function postSettlementDiscount(id: string): SettlementDiscountRecord {
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getSettlementDiscountById(id);
    if (!existing) throw new SettlementDiscountError("not-found");
    if (existing.status === "posted") return existing;
    if (existing.status !== "draft") throw new SettlementDiscountError("not-draft");
    // Re-validate party / invoice and re-check the cap: a receipt, payment or
    // another discount may have been posted since the draft was saved.
    parse({
      kind: existing.kind,
      partyId: existing.partyId,
      currency: existing.currency,
      documentDate: existing.documentDate,
      amount: String(existing.amount),
      invoiceId: existing.salesInvoiceId ?? existing.purchaseInvoiceId ?? "",
      notes: existing.notes,
    });
    const cap = settlementDiscountCap({
      kind: existing.kind,
      partyId: existing.partyId,
      currency: existing.currency,
      invoiceId: existing.salesInvoiceId ?? existing.purchaseInvoiceId,
    });
    if (existing.amount > cap + EPS) throw new SettlementDiscountError("exceeds-outstanding");

    let applied = 0;
    if (existing.kind === "earned" && existing.purchaseInvoiceId) {
      const inv = getPurchaseInvoiceById(existing.purchaseInvoiceId);
      applied = round2(Math.min(existing.amount, Math.max(0, inv?.outstandingAmount ?? 0)));
      if (applied > EPS) applyPaymentToPurchaseInvoice(existing.purchaseInvoiceId, applied);
    }

    const now = nowIso();
    const posted = normalize({
      ...existing,
      status: "posted",
      appliedToInvoice: applied > EPS ? applied : 0,
      postedAt: now,
      updatedAt: now,
    });
    discounts = discounts.map((d) => (d.id === existing.id ? posted : d));
    persist();
    emit();
    const k = kindLabel(posted.kind);
    log(
      posted,
      "post",
      `Posted ${k.en} ${posted.number} — ${posted.amount} ${posted.currency}, no cash movement`,
      `ترحيل ${k.ar} ${posted.number} — ${posted.amount} ${posted.currency} بدون حركة نقدية`,
      { amount: posted.amount, salesInvoiceId: posted.salesInvoiceId, purchaseInvoiceId: posted.purchaseInvoiceId },
    );
    return posted;
  });
}

/** Restore the balance the discount removed, once. */
export function voidSettlementDiscount(id: string): SettlementDiscountRecord {
  return runStorageTransaction(() => {
    ensureHydrated();
    const existing = getSettlementDiscountById(id);
    if (!existing) throw new SettlementDiscountError("not-found");
    if (existing.status === "void") return existing;
    if (existing.status !== "posted") throw new SettlementDiscountError("not-posted");
    if (existing.appliedToInvoice > EPS && existing.purchaseInvoiceId) {
      const inv = getPurchaseInvoiceById(existing.purchaseInvoiceId);
      if (inv?.status === "posted") reversePaymentOnPurchaseInvoice(inv.id, existing.appliedToInvoice);
    }
    const now = nowIso();
    const voided = normalize({ ...existing, status: "void", voidedAt: now, updatedAt: now });
    discounts = discounts.map((d) => (d.id === existing.id ? voided : d));
    persist();
    emit();
    const k = kindLabel(voided.kind);
    log(voided, "void", `Voided ${k.en} ${voided.number} — balance restored`, `إبطال ${k.ar} ${voided.number} — استعادة الرصيد`);
    return voided;
  });
}

/** Posted discounts dated in a period, per kind, in one currency (P&L). */
export function postedDiscountTotals(from: string, to: string): {
  allowed: { USD: number; EGP: number };
  earned: { USD: number; EGP: number };
} {
  ensureHydrated();
  const out = { allowed: { USD: 0, EGP: 0 }, earned: { USD: 0, EGP: 0 } };
  for (const d of discounts) {
    if (d.status !== "posted" || d.documentDate < from || d.documentDate > to) continue;
    out[d.kind][d.currency] = round2(out[d.kind][d.currency] + d.amount);
  }
  return out;
}

export function exportSettlementDiscountsCsv(
  rows: readonly SettlementDiscountRecord[],
  resolve: { party: (d: SettlementDiscountRecord) => string; invoice: (d: SettlementDiscountRecord) => string },
): string {
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ["number", "kind", "date", "party", "invoice", "amount", "currency", "status", "notes"];
  const body = rows.map((d) =>
    [d.number, d.kind, d.documentDate, resolve.party(d), resolve.invoice(d), d.amount.toFixed(2), d.currency, d.status, d.notes]
      .map(cell)
      .join(","),
  );
  return [head.join(","), ...body].join("\n");
}

export function __resetSettlementDiscountsStoreForTests(seed: readonly SettlementDiscountRecord[] = []): void {
  discounts = seed.map(normalize);
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) persist();
  emit();
}

registerStorageReloader(SETTLEMENT_DISCOUNTS_STORAGE_KEY, reloadSettlementDiscountsFromStorage); // AM-52
