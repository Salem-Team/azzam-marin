"use client";

/**
 * Operating expenses (Annex 03 Module 01 · TA3-EXP-01…09).
 *
 * Browser-local, not a GL: an expense voucher debits a cashbox or bank account
 * when posted (movement `referenceType: "expense"`, classified as an operating
 * outflow — TA3-EXP-05) and its void credits it back once. Posted vouchers are
 * append-only. Not multi-user ACID.
 */

import { useSyncExternalStore } from "react";

import {
  __applyBankMovement,
  BankAccountError,
  getBankAccountById,
} from "@/lib/bank-accounts-store";
import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  scheduleStoreEmit,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import {
  __applyCashboxMovement,
  CashboxError,
  getCashboxById,
} from "@/lib/cashboxes-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  ExpenseCurrency,
  ExpenseFormValues,
  ExpenseRecord,
  ExpenseStatus,
  ExpenseTypeFormValues,
  ExpenseTypeRecord,
} from "@/types/expense";

export const EXPENSES_STORAGE_KEY = "azzam-marine:expenses:v1";
export const EXPENSE_TYPES_STORAGE_KEY = "azzam-marine:expense-types:v1";

export class ExpenseError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "ExpenseError";
  }
}

/** Starter types offered on first use (editable, deactivatable). */
const DEFAULT_TYPES: ReadonlyArray<Pick<ExpenseTypeRecord, "id" | "code" | "nameEn" | "nameAr">> = [
  { id: "ext-rent", code: "EXT-0001", nameEn: "Rent", nameAr: "إيجار" },
  { id: "ext-salaries", code: "EXT-0002", nameEn: "Salaries & wages", nameAr: "رواتب وأجور" },
  { id: "ext-utilities", code: "EXT-0003", nameEn: "Electricity & water", nameAr: "كهرباء ومياه" },
  { id: "ext-telecom", code: "EXT-0004", nameEn: "Phone & internet", nameAr: "تليفون وإنترنت" },
  { id: "ext-transport", code: "EXT-0005", nameEn: "Transport & delivery", nameAr: "نقل وتوصيل" },
  { id: "ext-maintenance", code: "EXT-0006", nameEn: "Maintenance", nameAr: "صيانة" },
  { id: "ext-hospitality", code: "EXT-0007", nameEn: "Hospitality", nameAr: "ضيافة" },
  { id: "ext-other", code: "EXT-0008", nameEn: "Other expenses", nameAr: "مصروفات أخرى" },
];

type Listener = () => void;
const listeners = new Set<Listener>();

let expenses: readonly ExpenseRecord[] = [];
let types: readonly ExpenseTypeRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

/* ─────────────────────────── Normalize ─────────────────────────── */

function isExpense(value: unknown): value is ExpenseRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ExpenseRecord>;
  return typeof r.id === "string" && typeof r.number === "string";
}

function isType(value: unknown): value is ExpenseTypeRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ExpenseTypeRecord>;
  return typeof r.id === "string" && typeof r.nameEn === "string";
}

function normalizeCurrency(value: unknown): ExpenseCurrency {
  return value === "USD" ? "USD" : "EGP";
}

function normalizeExpense(raw: ExpenseRecord): ExpenseRecord {
  const status: ExpenseStatus =
    raw.status === "posted" || raw.status === "void" ? raw.status : "draft";
  return {
    ...raw,
    number: raw.number.trim(),
    expenseTypeId: raw.expenseTypeId?.trim() ?? "",
    amount: Math.max(0, Number(raw.amount) || 0),
    currency: normalizeCurrency(raw.currency),
    cashboxId: raw.cashboxId?.trim() || null,
    bankAccountId: raw.bankAccountId?.trim() || null,
    payee: raw.payee?.trim() ?? "",
    documentDate: raw.documentDate || todayIsoDate(),
    notes: raw.notes?.trim() ?? "",
    status,
    postedAt: raw.postedAt ?? null,
    voidedAt: raw.voidedAt ?? null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function normalizeType(raw: ExpenseTypeRecord): ExpenseTypeRecord {
  return {
    ...raw,
    code: raw.code?.trim() ?? "",
    nameEn: raw.nameEn.trim(),
    nameAr: raw.nameAr?.trim() || raw.nameEn.trim(),
    active: raw.active !== false,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function seedTypes(): ExpenseTypeRecord[] {
  const now = nowIso();
  return DEFAULT_TYPES.map((t) => normalizeType({ ...t, active: true, createdAt: now, updatedAt: now }));
}

/* ─────────────────────────── Persistence ─────────────────────────── */

function persistExpenses(): boolean {
  const result = saveJsonRecords(EXPENSES_STORAGE_KEY, expenses, normalizeExpense);
  if (result.ok) announceEntityWrite(EXPENSES_STORAGE_KEY);
  return result.ok;
}

function persistTypes(): boolean {
  const result = saveJsonRecords(EXPENSE_TYPES_STORAGE_KEY, types, normalizeType);
  if (result.ok) announceEntityWrite(EXPENSE_TYPES_STORAGE_KEY);
  return result.ok;
}

function readStored() {
  const storedExpenses = loadJsonRecords(EXPENSES_STORAGE_KEY, isExpense, normalizeExpense);
  const storedTypes = loadJsonRecords(EXPENSE_TYPES_STORAGE_KEY, isType, normalizeType);
  expenses = storedExpenses ?? [];
  types = storedTypes ?? seedTypes();
  if (!storedTypes) persistTypes();
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  readStored();
}

/** Re-read after another tab wrote — browser-local only. */
export function reloadExpensesFromStorage(): void {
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

const EMPTY_EXPENSES: readonly ExpenseRecord[] = [];
const EMPTY_TYPES: readonly ExpenseTypeRecord[] = [];

export function useExpenses(): readonly ExpenseRecord[] {
  return useSyncExternalStore(subscribe, () => expenses, () => EMPTY_EXPENSES);
}

export function useExpenseTypes(): readonly ExpenseTypeRecord[] {
  return useSyncExternalStore(subscribe, () => types, () => EMPTY_TYPES);
}

export function listExpenses(): readonly ExpenseRecord[] {
  ensureHydrated();
  return expenses;
}

export function listExpenseTypes(): readonly ExpenseTypeRecord[] {
  ensureHydrated();
  return types;
}

export function getExpenseById(id: string): ExpenseRecord | undefined {
  ensureHydrated();
  return expenses.find((e) => e.id === id || e.number === id);
}

export function getExpenseTypeById(id: string): ExpenseTypeRecord | undefined {
  ensureHydrated();
  return types.find((t) => t.id === id);
}

function log(entityType: string, entityId: string, action: string, summaryEn: string, summaryAr: string) {
  try {
    logClientActivity({ entityType, entityId, action, summaryEn, summaryAr });
  } catch {
    /* activity is best-effort */
  }
}

/* ─────────────────────────── Expense types ─────────────────────────── */

function validateTypeValues(values: ExpenseTypeFormValues, selfId?: string) {
  const en = values.nameEn.trim();
  const ar = values.nameAr.trim();
  if (!ar) throw new ExpenseError("type-name-required");
  const clash = types.some(
    (t) =>
      t.id !== selfId &&
      (t.nameEn.toLowerCase() === en.toLowerCase() || t.nameAr === ar),
  );
  if (clash) throw new ExpenseError("type-duplicate");
}

export function createExpenseType(values: ExpenseTypeFormValues): ExpenseTypeRecord {
  ensureHydrated();
  validateTypeValues(values);
  const now = nowIso();
  const record = normalizeType({
    id: generatePrefixedId("ext", types.map((t) => t.id)),
    code: generatePrefixedId("EXT", types.map((t) => t.code), 4),
    nameEn: values.nameEn.trim() || values.nameAr,
    nameAr: values.nameAr,
    active: values.active,
    createdAt: now,
    updatedAt: now,
  });
  types = [...types, record];
  if (!persistTypes()) {
    types = types.filter((t) => t.id !== record.id);
    throw new ExpenseError("persist-failed");
  }
  emit();
  log("expense-type", record.id, "create", `Created expense type ${record.nameEn}`, `إضافة نوع مصروف ${record.nameAr}`);
  return record;
}

export function updateExpenseType(id: string, values: ExpenseTypeFormValues): ExpenseTypeRecord {
  ensureHydrated();
  const found = getExpenseTypeById(id);
  if (!found) throw new ExpenseError("type-not-found");
  validateTypeValues(values, id);
  const updated = normalizeType({
    ...found,
    nameEn: values.nameEn.trim() || values.nameAr,
    nameAr: values.nameAr,
    active: values.active,
    updatedAt: nowIso(),
  });
  const before = types;
  types = types.map((t) => (t.id === id ? updated : t));
  if (!persistTypes()) {
    types = before;
    throw new ExpenseError("persist-failed");
  }
  emit();
  log("expense-type", id, "update", `Updated expense type ${updated.nameEn}`, `تعديل نوع مصروف ${updated.nameAr}`);
  return updated;
}

/** Number of vouchers (any status) that use a type — used types are never deleted. */
export function expenseTypeUsage(id: string): number {
  ensureHydrated();
  return expenses.filter((e) => e.expenseTypeId === id).length;
}

/* ─────────────────────────── Vouchers ─────────────────────────── */

function nextNumber(): string {
  return generatePrefixedId("EXP", expenses.map((e) => e.number), 4);
}

function parseValues(values: ExpenseFormValues) {
  const type = getExpenseTypeById(values.expenseTypeId.trim());
  if (!type) throw new ExpenseError("type-required");
  const amount = Number(values.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new ExpenseError("invalid-amount");
  let cashboxId: string | null = null;
  let bankAccountId: string | null = null;
  if (values.funding === "bank") {
    if (!values.bankAccountId.trim()) throw new ExpenseError("bank-required");
    bankAccountId = values.bankAccountId.trim();
  } else {
    if (!values.cashboxId.trim()) throw new ExpenseError("cashbox-required");
    cashboxId = values.cashboxId.trim();
  }
  return { type, amount: Math.round(amount * 100) / 100, cashboxId, bankAccountId };
}

export function createExpense(values: ExpenseFormValues): ExpenseRecord {
  ensureHydrated();
  const parsed = parseValues(values);
  if (!parsed.type.active) throw new ExpenseError("type-inactive");
  const now = nowIso();
  const record = normalizeExpense({
    id: generatePrefixedId("exp", expenses.map((e) => e.id)),
    number: nextNumber(),
    expenseTypeId: parsed.type.id,
    amount: parsed.amount,
    currency: values.currency,
    cashboxId: parsed.cashboxId,
    bankAccountId: parsed.bankAccountId,
    payee: values.payee,
    documentDate: values.documentDate || todayIsoDate(),
    notes: values.notes,
    status: "draft",
    postedAt: null,
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  expenses = [record, ...expenses];
  if (!persistExpenses()) {
    expenses = expenses.filter((e) => e.id !== record.id);
    throw new ExpenseError("persist-failed");
  }
  emit();
  log("expense", record.id, "create", `Created expense ${record.number} (draft)`, `إنشاء مصروف ${record.number} (مسودة)`);
  return record;
}

/** Edit a draft. Posted vouchers are append-only — void and re-issue. */
export function updateExpenseDraft(id: string, values: ExpenseFormValues): ExpenseRecord {
  ensureHydrated();
  const found = getExpenseById(id);
  if (!found) throw new ExpenseError("not-found");
  if (found.status !== "draft") throw new ExpenseError("not-draft");
  const parsed = parseValues(values);
  if (!parsed.type.active && parsed.type.id !== found.expenseTypeId) {
    throw new ExpenseError("type-inactive");
  }
  const updated = normalizeExpense({
    ...found,
    expenseTypeId: parsed.type.id,
    amount: parsed.amount,
    currency: values.currency,
    cashboxId: parsed.cashboxId,
    bankAccountId: parsed.bankAccountId,
    payee: values.payee,
    documentDate: values.documentDate || found.documentDate,
    notes: values.notes,
    updatedAt: nowIso(),
  });
  const before = expenses;
  expenses = expenses.map((e) => (e.id === id ? updated : e));
  if (!persistExpenses()) {
    expenses = before;
    throw new ExpenseError("persist-failed");
  }
  emit();
  log("expense", id, "update", `Updated expense ${updated.number} (draft)`, `تعديل مصروف ${updated.number} (مسودة)`);
  return updated;
}

/** Delete a draft that never moved money. Posted / void vouchers are kept. */
export function deleteExpenseDraft(id: string): void {
  ensureHydrated();
  const found = getExpenseById(id);
  if (!found) throw new ExpenseError("not-found");
  if (found.status !== "draft") throw new ExpenseError("not-draft");
  const before = expenses;
  expenses = expenses.filter((e) => e.id !== found.id);
  if (!persistExpenses()) {
    expenses = before;
    throw new ExpenseError("persist-failed");
  }
  emit();
  log("expense", found.id, "delete", `Deleted draft expense ${found.number}`, `حذف مسودة مصروف ${found.number}`);
}

/** Balance of the voucher's treasury account, or null when it is missing / another currency. */
export function expenseTreasuryBalance(
  e: Pick<ExpenseRecord, "cashboxId" | "bankAccountId" | "currency">,
): number | null {
  if (e.cashboxId) {
    const box = getCashboxById(e.cashboxId);
    return box && box.currency === e.currency ? box.balance : null;
  }
  if (e.bankAccountId) {
    const bank = getBankAccountById(e.bankAccountId);
    return bank && bank.currency === e.currency ? bank.balance : null;
  }
  return null;
}

/** Amount the treasury is short of to post this expense (0 when funded). */
export function expenseFundingShortfall(
  e: Pick<ExpenseRecord, "cashboxId" | "bankAccountId" | "currency" | "amount">,
): number {
  const available = expenseTreasuryBalance(e);
  if (available == null) return e.amount;
  return Math.max(0, e.amount - available);
}

function assertTreasury(e: ExpenseRecord) {
  if (e.cashboxId) {
    const box = getCashboxById(e.cashboxId);
    if (!box) throw new ExpenseError("cashbox-required");
    if (box.status !== "active") throw new ExpenseError("treasury-inactive");
    if (box.currency !== e.currency) throw new ExpenseError("currency-mismatch");
  } else if (e.bankAccountId) {
    const bank = getBankAccountById(e.bankAccountId);
    if (!bank) throw new ExpenseError("bank-required");
    if (bank.status !== "active") throw new ExpenseError("treasury-inactive");
    if (bank.currency !== e.currency) throw new ExpenseError("currency-mismatch");
  } else {
    throw new ExpenseError("no-funding");
  }
}

/**
 * `documentDate`: AM-41 business day of the movement. Posting (and its
 * rollback) carries the expense's document date, as vouchers do; a void is
 * dated the day it happens. Without it a back-dated expense landed in today's
 * cash flow.
 */
function applyTreasury(
  e: ExpenseRecord,
  delta: number,
  noteEn: string,
  noteAr: string,
  documentDate?: string | null,
) {
  try {
    if (e.cashboxId) {
      __applyCashboxMovement(e.cashboxId, delta, e.id, noteEn, noteAr, "expense", documentDate);
    } else if (e.bankAccountId) {
      __applyBankMovement(e.bankAccountId, delta, e.id, noteEn, noteAr, "expense", documentDate);
    } else {
      throw new ExpenseError("no-funding");
    }
  } catch (err) {
    if (
      (err instanceof CashboxError || err instanceof BankAccountError) &&
      err.code === "insufficient-funds"
    ) {
      throw new ExpenseError("insufficient-funds");
    }
    throw err;
  }
}

/** TA3-EXP-03/04 — post a draft: debit the treasury. Idempotent when already posted. */
export function postExpense(id: string): ExpenseRecord {
  ensureHydrated();
  const found = getExpenseById(id);
  if (!found) throw new ExpenseError("not-found");
  if (found.status === "posted") return found;
  if (found.status === "void") throw new ExpenseError("voided");
  const type = getExpenseTypeById(found.expenseTypeId);
  if (!type) throw new ExpenseError("type-required");
  assertTreasury(found);
  if (expenseFundingShortfall(found) > 0.009) throw new ExpenseError("insufficient-funds");

  applyTreasury(found, -found.amount, `Expense ${found.number} · ${type.nameEn}`, `مصروف ${found.number} · ${type.nameAr}`, found.documentDate);
  const now = nowIso();
  const posted = normalizeExpense({ ...found, status: "posted", postedAt: now, updatedAt: now });
  expenses = expenses.map((e) => (e.id === id ? posted : e));
  if (!persistExpenses()) {
    // Compensate the treasury so money never moves without a posted voucher.
    expenses = expenses.map((e) => (e.id === id ? found : e));
    try {
      applyTreasury(found, found.amount, `Rollback expense ${found.number}`, `تراجع مصروف ${found.number}`, found.documentDate);
    } catch {
      /* best-effort FE compensation */
    }
    throw new ExpenseError("persist-failed");
  }
  emit();
  log("expense", id, "post", `Posted expense ${posted.number}`, `ترحيل مصروف ${posted.number}`);
  return posted;
}

/** Void a posted voucher — credits the treasury back once. */
export function voidExpense(id: string): ExpenseRecord {
  ensureHydrated();
  const found = getExpenseById(id);
  if (!found) throw new ExpenseError("not-found");
  if (found.status === "void") return found;
  if (found.status !== "posted") throw new ExpenseError("not-posted");
  applyTreasury(found, found.amount, `Void expense ${found.number}`, `إلغاء مصروف ${found.number}`);
  const now = nowIso();
  const voided = normalizeExpense({ ...found, status: "void", voidedAt: now, updatedAt: now });
  expenses = expenses.map((e) => (e.id === id ? voided : e));
  if (!persistExpenses()) {
    expenses = expenses.map((e) => (e.id === id ? found : e));
    try {
      applyTreasury(found, -found.amount, `Rollback void expense ${found.number}`, `تراجع إلغاء مصروف ${found.number}`);
    } catch {
      /* best-effort FE compensation */
    }
    throw new ExpenseError("persist-failed");
  }
  emit();
  log("expense", id, "void", `Voided expense ${voided.number}`, `إبطال مصروف ${voided.number}`);
  return voided;
}

/* ─────────────────────────── Aggregates ─────────────────────────── */

/**
 * TA3-EXP-08 — posted operating expenses in a currency within an inclusive
 * ISO date range (by document date). Void and draft vouchers never count.
 */
export function postedExpensesTotal(
  currency: ExpenseCurrency,
  from?: string | null,
  to?: string | null,
): number {
  ensureHydrated();
  let sum = 0;
  for (const e of expenses) {
    if (e.status !== "posted" || e.currency !== currency) continue;
    if (from && e.documentDate < from) continue;
    if (to && e.documentDate > to) continue;
    sum += e.amount;
  }
  return Math.round(sum * 100) / 100;
}

export function exportExpensesCsv(rows: readonly ExpenseRecord[]): string {
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = "number,date,typeEn,typeAr,amount,currency,funding,account,payee,status,notes";
  const body = rows.map((r) => {
    const type = getExpenseTypeById(r.expenseTypeId);
    const account = r.cashboxId
      ? getCashboxById(r.cashboxId)?.code ?? r.cashboxId
      : r.bankAccountId
        ? getBankAccountById(r.bankAccountId)?.code ?? r.bankAccountId
        : "";
    return [
      r.number,
      r.documentDate,
      type?.nameEn ?? "",
      type?.nameAr ?? "",
      r.amount.toFixed(2),
      r.currency,
      r.cashboxId ? "cashbox" : "bank",
      account,
      r.payee,
      r.status,
      r.notes,
    ]
      .map(cell)
      .join(",");
  });
  return [header, ...body].join("\n");
}

export function __resetExpensesStoreForTests(
  seed: { expenses?: readonly ExpenseRecord[]; types?: readonly ExpenseTypeRecord[] } = {},
): void {
  expenses = (seed.expenses ?? []).map(normalizeExpense);
  types = seed.types ? seed.types.map(normalizeType) : seedTypes();
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) {
    persistExpenses();
    persistTypes();
  }
  emit();
}
