"use client";

/**
 * General treasury deposit / withdrawal — توريد · صرف (Annex 03 Module 04 ·
 * TA3-GTM-01…03).
 *
 * Browser-local, not a GL. A posted deposit credits a cashbox / bank account and
 * a posted withdrawal debits it (movement `referenceType: "treasury-voucher"`);
 * a void reverses it once. Every voucher carries one classification from a
 * closed list whose cash-flow class is fixed (TA3-GTM-03). Partner capital,
 * operating expenses, customer receipts and supplier payments are not offered
 * here so the same money is never recorded twice. Not multi-user ACID.
 */

import { useSyncExternalStore } from "react";

import { __applyBankMovement, BankAccountError, getBankAccountById } from "@/lib/bank-accounts-store";
import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  scheduleStoreEmit,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { __applyCashboxMovement, CashboxError, getCashboxById } from "@/lib/cashboxes-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  TreasuryVoucherClassification,
  TreasuryVoucherCurrency,
  TreasuryVoucherDirection,
  TreasuryVoucherFormValues,
  TreasuryVoucherRecord,
  TreasuryVoucherStatus,
} from "@/types/treasury-voucher";

export const TREASURY_VOUCHERS_STORAGE_KEY = "azzam-marine:treasury-vouchers:v1";

export class TreasuryVoucherError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "TreasuryVoucherError";
  }
}

/** Cash-flow class a classification lands in (mirrors `CashFlowClass`). */
export type TreasuryVoucherFlowClass = "other_receipt" | "other_payment" | "loan_proceeds" | "loan_repayment";

export interface TreasuryVoucherClassificationDef {
  id: TreasuryVoucherClassification;
  direction: TreasuryVoucherDirection;
  flowClass: TreasuryVoucherFlowClass;
  /** "Other" needs a written reason so the bucket stays explainable. */
  notesRequired: boolean;
}

export const TREASURY_VOUCHER_CLASSIFICATIONS: readonly TreasuryVoucherClassificationDef[] = [
  { id: "misc_income", direction: "deposit", flowClass: "other_receipt", notesRequired: false },
  { id: "refund_received", direction: "deposit", flowClass: "other_receipt", notesRequired: false },
  { id: "loan_received", direction: "deposit", flowClass: "loan_proceeds", notesRequired: false },
  { id: "other_deposit", direction: "deposit", flowClass: "other_receipt", notesRequired: true },
  { id: "loan_repayment", direction: "withdrawal", flowClass: "loan_repayment", notesRequired: false },
  { id: "security_deposit", direction: "withdrawal", flowClass: "other_payment", notesRequired: false },
  { id: "staff_advance", direction: "withdrawal", flowClass: "other_payment", notesRequired: false },
  { id: "other_withdrawal", direction: "withdrawal", flowClass: "other_payment", notesRequired: true },
];

export function treasuryVoucherClassification(
  id: string,
): TreasuryVoucherClassificationDef | undefined {
  return TREASURY_VOUCHER_CLASSIFICATIONS.find((c) => c.id === id);
}

export function classificationsFor(direction: TreasuryVoucherDirection): readonly TreasuryVoucherClassificationDef[] {
  return TREASURY_VOUCHER_CLASSIFICATIONS.filter((c) => c.direction === direction);
}

type Listener = () => void;
const listeners = new Set<Listener>();

let vouchers: readonly TreasuryVoucherRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

/* ─────────────────────────── Normalize ─────────────────────────── */

function isVoucher(value: unknown): value is TreasuryVoucherRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<TreasuryVoucherRecord>;
  return typeof r.id === "string" && typeof r.number === "string";
}

function normalize(raw: TreasuryVoucherRecord): TreasuryVoucherRecord {
  const status: TreasuryVoucherStatus =
    raw.status === "posted" || raw.status === "void" ? raw.status : "draft";
  const direction: TreasuryVoucherDirection = raw.direction === "withdrawal" ? "withdrawal" : "deposit";
  const def = treasuryVoucherClassification(raw.classification);
  return {
    ...raw,
    number: raw.number.trim(),
    direction,
    classification:
      def && def.direction === direction
        ? def.id
        : direction === "deposit"
          ? "other_deposit"
          : "other_withdrawal",
    amount: Math.max(0, Number(raw.amount) || 0),
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    cashboxId: raw.cashboxId?.trim() || null,
    bankAccountId: raw.bankAccountId?.trim() || null,
    counterparty: raw.counterparty?.trim() ?? "",
    documentDate: raw.documentDate || todayIsoDate(),
    notes: raw.notes?.trim() ?? "",
    status,
    postedAt: raw.postedAt ?? null,
    voidedAt: raw.voidedAt ?? null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

/* ─────────────────────────── Persistence ─────────────────────────── */

function persist(): boolean {
  const result = saveJsonRecords(TREASURY_VOUCHERS_STORAGE_KEY, vouchers, normalize);
  if (result.ok) announceEntityWrite(TREASURY_VOUCHERS_STORAGE_KEY);
  return result.ok;
}

function readStored() {
  vouchers = loadJsonRecords(TREASURY_VOUCHERS_STORAGE_KEY, isVoucher, normalize) ?? [];
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  readStored();
}

/** Re-read after another tab wrote — browser-local only. */
export function reloadTreasuryVouchersFromStorage(): void {
  if (!canUseBrowserStorage()) return;
  hydrated = true;
  hydrateScheduled = true;
  readStored();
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
  return () => listeners.delete(listener);
}

const EMPTY: readonly TreasuryVoucherRecord[] = [];

export function useTreasuryVouchers(): readonly TreasuryVoucherRecord[] {
  return useSyncExternalStore(subscribe, () => vouchers, () => EMPTY);
}

export function listTreasuryVouchers(): readonly TreasuryVoucherRecord[] {
  ensureHydrated();
  return vouchers;
}

export function getTreasuryVoucherById(id: string): TreasuryVoucherRecord | undefined {
  ensureHydrated();
  return vouchers.find((v) => v.id === id || v.number === id);
}

function log(entityId: string, action: string, summaryEn: string, summaryAr: string) {
  try {
    logClientActivity({ entityType: "treasury-voucher", entityId, action, summaryEn, summaryAr });
  } catch {
    /* activity is best-effort */
  }
}

const KIND_EN: Record<TreasuryVoucherDirection, string> = { deposit: "deposit", withdrawal: "withdrawal" };
const KIND_AR: Record<TreasuryVoucherDirection, string> = { deposit: "توريد", withdrawal: "صرف" };

/* ─────────────────────────── Drafts ─────────────────────────── */

function nextNumber(direction: TreasuryVoucherDirection): string {
  const prefix = direction === "deposit" ? "DEP" : "WDR";
  return generatePrefixedId(
    prefix,
    vouchers.filter((v) => v.direction === direction).map((v) => v.number),
    4,
  );
}

function parseValues(values: TreasuryVoucherFormValues) {
  const def = treasuryVoucherClassification(values.classification);
  if (!def) throw new TreasuryVoucherError("classification-required");
  if (def.direction !== values.direction) throw new TreasuryVoucherError("classification-mismatch");
  const amount = Number(values.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new TreasuryVoucherError("invalid-amount");
  if (def.notesRequired && !values.notes.trim()) throw new TreasuryVoucherError("notes-required");
  let cashboxId: string | null = null;
  let bankAccountId: string | null = null;
  if (values.funding === "bank") {
    if (!values.bankAccountId.trim()) throw new TreasuryVoucherError("bank-required");
    bankAccountId = values.bankAccountId.trim();
  } else {
    if (!values.cashboxId.trim()) throw new TreasuryVoucherError("cashbox-required");
    cashboxId = values.cashboxId.trim();
  }
  return { def, amount: Math.round(amount * 100) / 100, cashboxId, bankAccountId };
}

export function createTreasuryVoucher(values: TreasuryVoucherFormValues): TreasuryVoucherRecord {
  ensureHydrated();
  const parsed = parseValues(values);
  const now = nowIso();
  const record = normalize({
    id: generatePrefixedId("gtv", vouchers.map((v) => v.id)),
    number: nextNumber(values.direction),
    direction: values.direction,
    classification: parsed.def.id,
    amount: parsed.amount,
    currency: values.currency,
    cashboxId: parsed.cashboxId,
    bankAccountId: parsed.bankAccountId,
    counterparty: values.counterparty,
    documentDate: values.documentDate || todayIsoDate(),
    notes: values.notes,
    status: "draft",
    postedAt: null,
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  vouchers = [record, ...vouchers];
  if (!persist()) {
    vouchers = vouchers.filter((v) => v.id !== record.id);
    throw new TreasuryVoucherError("persist-failed");
  }
  emit();
  log(
    record.id,
    "create",
    `Created general ${KIND_EN[record.direction]} ${record.number} (draft)`,
    `إنشاء ${KIND_AR[record.direction]} ${record.number} (مسودة)`,
  );
  return record;
}

/** Edit a draft. The direction is fixed once created; posted vouchers are append-only. */
export function updateTreasuryVoucherDraft(id: string, values: TreasuryVoucherFormValues): TreasuryVoucherRecord {
  ensureHydrated();
  const found = getTreasuryVoucherById(id);
  if (!found) throw new TreasuryVoucherError("not-found");
  if (found.status !== "draft") throw new TreasuryVoucherError("not-draft");
  if (values.direction !== found.direction) throw new TreasuryVoucherError("classification-mismatch");
  const parsed = parseValues(values);
  const updated = normalize({
    ...found,
    classification: parsed.def.id,
    amount: parsed.amount,
    currency: values.currency,
    cashboxId: parsed.cashboxId,
    bankAccountId: parsed.bankAccountId,
    counterparty: values.counterparty,
    documentDate: values.documentDate || found.documentDate,
    notes: values.notes,
    updatedAt: nowIso(),
  });
  const before = vouchers;
  vouchers = vouchers.map((v) => (v.id === found.id ? updated : v));
  if (!persist()) {
    vouchers = before;
    throw new TreasuryVoucherError("persist-failed");
  }
  emit();
  log(found.id, "update", `Updated ${updated.number} (draft)`, `تعديل ${updated.number} (مسودة)`);
  return updated;
}

export function deleteTreasuryVoucherDraft(id: string): void {
  ensureHydrated();
  const found = getTreasuryVoucherById(id);
  if (!found) throw new TreasuryVoucherError("not-found");
  if (found.status !== "draft") throw new TreasuryVoucherError("not-draft");
  const before = vouchers;
  vouchers = vouchers.filter((v) => v.id !== found.id);
  if (!persist()) {
    vouchers = before;
    throw new TreasuryVoucherError("persist-failed");
  }
  emit();
  log(found.id, "delete", `Deleted draft ${found.number}`, `حذف مسودة ${found.number}`);
}

/* ─────────────────────────── Treasury ─────────────────────────── */

/** Balance of the voucher's account, or null when it is missing / another currency. */
export function treasuryVoucherAccountBalance(
  v: Pick<TreasuryVoucherRecord, "cashboxId" | "bankAccountId" | "currency">,
): number | null {
  if (v.cashboxId) {
    const box = getCashboxById(v.cashboxId);
    return box && box.currency === v.currency ? box.balance : null;
  }
  if (v.bankAccountId) {
    const bank = getBankAccountById(v.bankAccountId);
    return bank && bank.currency === v.currency ? bank.balance : null;
  }
  return null;
}

/**
 * Amount the account is short of to post (withdrawal) or to void (deposit:
 * the money may already have been spent). 0 when it can go ahead.
 */
export function treasuryVoucherShortfall(
  v: Pick<TreasuryVoucherRecord, "cashboxId" | "bankAccountId" | "currency" | "amount" | "direction" | "status">,
): number {
  const debits = (v.direction === "withdrawal" && v.status === "draft") || (v.direction === "deposit" && v.status === "posted");
  if (!debits) return 0;
  const available = treasuryVoucherAccountBalance(v);
  if (available == null) return v.amount;
  return Math.max(0, Math.round((v.amount - available) * 100) / 100);
}

function assertAccount(v: TreasuryVoucherRecord) {
  if (v.cashboxId) {
    const box = getCashboxById(v.cashboxId);
    if (!box) throw new TreasuryVoucherError("cashbox-required");
    if (box.status !== "active") throw new TreasuryVoucherError("treasury-inactive");
    if (box.currency !== v.currency) throw new TreasuryVoucherError("currency-mismatch");
  } else if (v.bankAccountId) {
    const bank = getBankAccountById(v.bankAccountId);
    if (!bank) throw new TreasuryVoucherError("bank-required");
    if (bank.status !== "active") throw new TreasuryVoucherError("treasury-inactive");
    if (bank.currency !== v.currency) throw new TreasuryVoucherError("currency-mismatch");
  } else {
    throw new TreasuryVoucherError("no-account");
  }
}

function applyTreasury(v: TreasuryVoucherRecord, delta: number, noteEn: string, noteAr: string) {
  try {
    if (v.cashboxId) {
      __applyCashboxMovement(v.cashboxId, delta, v.id, noteEn, noteAr, "treasury-voucher");
    } else if (v.bankAccountId) {
      __applyBankMovement(v.bankAccountId, delta, v.id, noteEn, noteAr, "treasury-voucher");
    } else {
      throw new TreasuryVoucherError("no-account");
    }
  } catch (err) {
    if ((err instanceof CashboxError || err instanceof BankAccountError) && err.code === "insufficient-funds") {
      throw new TreasuryVoucherError("insufficient-funds");
    }
    throw err;
  }
}

function signed(v: TreasuryVoucherRecord): number {
  return v.direction === "deposit" ? v.amount : -v.amount;
}

/** TA3-GTM-01/02 — post a draft: credit (deposit) or debit (withdrawal) the account once. */
export function postTreasuryVoucher(id: string): TreasuryVoucherRecord {
  ensureHydrated();
  const found = getTreasuryVoucherById(id);
  if (!found) throw new TreasuryVoucherError("not-found");
  if (found.status === "posted") return found;
  if (found.status === "void") throw new TreasuryVoucherError("voided");
  const def = treasuryVoucherClassification(found.classification);
  if (!def || def.direction !== found.direction) throw new TreasuryVoucherError("classification-required");
  if (def.notesRequired && !found.notes) throw new TreasuryVoucherError("notes-required");
  assertAccount(found);
  if (treasuryVoucherShortfall(found) > 0.009) throw new TreasuryVoucherError("insufficient-funds");

  const label = found.direction === "deposit" ? "Deposit" : "Withdrawal";
  applyTreasury(found, signed(found), `${label} ${found.number}`, `${KIND_AR[found.direction]} ${found.number}`);
  const now = nowIso();
  const posted = normalize({ ...found, status: "posted", postedAt: now, updatedAt: now });
  vouchers = vouchers.map((v) => (v.id === found.id ? posted : v));
  if (!persist()) {
    vouchers = vouchers.map((v) => (v.id === found.id ? found : v));
    try {
      applyTreasury(found, -signed(found), `Rollback ${found.number}`, `تراجع ${found.number}`);
    } catch {
      /* best-effort FE compensation */
    }
    throw new TreasuryVoucherError("persist-failed");
  }
  emit();
  log(found.id, "post", `Posted ${posted.number}`, `ترحيل ${posted.number}`);
  return posted;
}

/** Void a posted voucher — reverses its movement once. */
export function voidTreasuryVoucher(id: string): TreasuryVoucherRecord {
  ensureHydrated();
  const found = getTreasuryVoucherById(id);
  if (!found) throw new TreasuryVoucherError("not-found");
  if (found.status === "void") return found;
  if (found.status !== "posted") throw new TreasuryVoucherError("not-posted");
  applyTreasury(found, -signed(found), `Void ${found.number}`, `إلغاء ${found.number}`);
  const now = nowIso();
  const voided = normalize({ ...found, status: "void", voidedAt: now, updatedAt: now });
  vouchers = vouchers.map((v) => (v.id === found.id ? voided : v));
  if (!persist()) {
    vouchers = vouchers.map((v) => (v.id === found.id ? found : v));
    try {
      applyTreasury(found, signed(found), `Rollback void ${found.number}`, `تراجع إلغاء ${found.number}`);
    } catch {
      /* best-effort FE compensation */
    }
    throw new TreasuryVoucherError("persist-failed");
  }
  emit();
  log(found.id, "void", `Voided ${voided.number}`, `إبطال ${voided.number}`);
  return voided;
}

/* ─────────────────────────── Aggregates ─────────────────────────── */

/** Posted totals in a currency within an inclusive ISO date range. */
export function postedTreasuryVoucherTotals(
  currency: TreasuryVoucherCurrency,
  from?: string | null,
  to?: string | null,
): { deposits: number; withdrawals: number } {
  ensureHydrated();
  let deposits = 0;
  let withdrawals = 0;
  for (const v of vouchers) {
    if (v.status !== "posted" || v.currency !== currency) continue;
    if (from && v.documentDate < from) continue;
    if (to && v.documentDate > to) continue;
    if (v.direction === "deposit") deposits += v.amount;
    else withdrawals += v.amount;
  }
  return { deposits: Math.round(deposits * 100) / 100, withdrawals: Math.round(withdrawals * 100) / 100 };
}

export function exportTreasuryVouchersCsv(rows: readonly TreasuryVoucherRecord[]): string {
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = "number,date,direction,classification,cashFlowClass,amount,currency,account,counterparty,status,notes";
  const body = rows.map((r) => {
    const account = r.cashboxId
      ? (getCashboxById(r.cashboxId)?.code ?? r.cashboxId)
      : r.bankAccountId
        ? (getBankAccountById(r.bankAccountId)?.code ?? r.bankAccountId)
        : "";
    return [
      r.number,
      r.documentDate,
      r.direction,
      r.classification,
      treasuryVoucherClassification(r.classification)?.flowClass ?? "",
      r.amount.toFixed(2),
      r.currency,
      account,
      r.counterparty,
      r.status,
      r.notes,
    ]
      .map(cell)
      .join(",");
  });
  return [header, ...body].join("\n");
}

export function __resetTreasuryVouchersStoreForTests(seed: readonly TreasuryVoucherRecord[] = []): void {
  vouchers = seed.map(normalize);
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) persist();
  emit();
}
