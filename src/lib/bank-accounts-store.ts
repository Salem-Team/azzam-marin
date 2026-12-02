"use client";

import { useSyncExternalStore } from "react";

import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  BankAccountFormValues,
  BankAccountRecord,
  CashMovement,
  FinanceAccountStatus,
} from "@/types/finance";

const STORAGE_KEY = "azzam-marine:bank-accounts:v1";

const SEED: readonly BankAccountRecord[] = [
  {
    id: "bank-usd",
    code: "BANK-USD",
    nameEn: "Operating USD account",
    nameAr: "حساب تشغيلي بالدولار",
    bankName: "Demo Bank",
    accountNumber: "****4521",
    currency: "USD",
    balance: 0,
    status: "active",
    movements: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

type Listener = () => void;
const listeners = new Set<Listener>();

let accounts: readonly BankAccountRecord[] = SEED.map(normalize);
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isAccount(value: unknown): value is BankAccountRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<BankAccountRecord>;
  return typeof r.id === "string" && typeof r.code === "string";
}

function normalizeMovement(m: CashMovement): CashMovement {
  return {
    ...m,
    noteEn: m.noteEn?.trim() ?? "",
    noteAr: m.noteAr?.trim() ?? "",
    amount: Number(m.amount) || 0,
    balanceAfter: Number(m.balanceAfter) || 0,
  };
}

function normalize(raw: BankAccountRecord): BankAccountRecord {
  const status: FinanceAccountStatus =
    raw.status === "inactive" ? "inactive" : "active";
  return {
    ...raw,
    code: raw.code.trim().toUpperCase(),
    nameEn: raw.nameEn.trim(),
    nameAr: raw.nameAr.trim(),
    bankName: raw.bankName?.trim() ?? "",
    accountNumber: raw.accountNumber?.trim() ?? "",
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    balance: Number(raw.balance) || 0,
    status,
    movements: (raw.movements ?? []).map(normalizeMovement),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, accounts, normalize);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isAccount, normalize);
  if (stored?.length) accounts = stored;
  else {
    accounts = SEED.map(normalize);
    persist();
  }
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

const EMPTY: readonly BankAccountRecord[] = [];

export function useBankAccounts(): readonly BankAccountRecord[] {
  return useSyncExternalStore(subscribe, () => accounts, () => EMPTY);
}

export function listBankAccounts(): readonly BankAccountRecord[] {
  ensureHydrated();
  return accounts;
}

export function getBankAccountById(id: string): BankAccountRecord | undefined {
  ensureHydrated();
  return accounts.find((a) => a.id === id || a.code === id);
}

export class BankAccountError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "BankAccountError";
  }
}

export function createBankAccount(
  values: BankAccountFormValues,
): BankAccountRecord {
  ensureHydrated();
  const code = values.code.trim().toUpperCase();
  if (!code || !values.nameEn.trim() || !values.nameAr.trim()) {
    throw new BankAccountError("required");
  }
  if (accounts.some((a) => a.code === code)) {
    throw new BankAccountError("duplicate-code");
  }
  const now = nowIso();
  const record = normalize({
    id: generatePrefixedId("bank", accounts.map((a) => a.id)),
    code,
    nameEn: values.nameEn,
    nameAr: values.nameAr,
    bankName: values.bankName,
    accountNumber: values.accountNumber,
    currency: values.currency,
    balance: 0,
    status: values.status,
    movements: [],
    createdAt: now,
    updatedAt: now,
  });
  accounts = [record, ...accounts];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "bank-account",
      entityId: record.id,
      action: "create",
      summaryEn: `Created bank account ${record.code}`,
      summaryAr: `إنشاء حساب بنكي ${record.code}`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

export function __applyBankMovement(
  bankId: string,
  amount: number,
  referenceId: string,
  noteEn: string,
  noteAr: string,
): BankAccountRecord {
  ensureHydrated();
  const account = getBankAccountById(bankId);
  if (!account) throw new BankAccountError("not-found");
  if (account.status !== "active") throw new BankAccountError("inactive");
  const nextBalance = account.balance + amount;
  const movement = normalizeMovement({
    id: generatePrefixedId("bnkm", account.movements.map((m) => m.id)),
    at: nowIso(),
    amount,
    balanceAfter: nextBalance,
    referenceType: "receipt-payment",
    referenceId,
    noteEn,
    noteAr,
  });
  const updated = normalize({
    ...account,
    balance: nextBalance,
    movements: [movement, ...account.movements].slice(0, 500),
    updatedAt: nowIso(),
  });
  accounts = accounts.map((a) => (a.id === account.id ? updated : a));
  persist();
  emit();
  return updated;
}

export function exportBankAccountsCsv(
  rows: readonly BankAccountRecord[],
): string {
  const header = "code,nameEn,bankName,currency,balance,status";
  const body = rows.map((r) =>
    [
      r.code,
      r.nameEn,
      r.bankName,
      r.currency,
      String(r.balance),
      r.status,
    ].join(","),
  );
  return [header, ...body].join("\n");
}

export function __resetBankAccountsStoreForTests(
  seed: readonly BankAccountRecord[] = SEED,
): void {
  accounts = seed.map(normalize);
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