"use client";

import { useSyncExternalStore } from "react";

import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { dropUntouchedSeeds, isOfflineInstall } from "@/lib/offline-seed";
import {
  withDemoOpening,
  withoutDemoOpening,
} from "@/lib/demo-opening-movements";
import type {
  BankAccountFormValues,
  BankAccountRecord,
  CashMovement,
  FinanceAccountStatus,
} from "@/types/finance";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";
import { normalizeDocumentDate } from "@/lib/treasury-movement-date";

const STORAGE_KEY = "azzam-marine:bank-accounts:v1";

/** Demo-mode opening balances (installed only by "Load demo data"). */
const DEMO_OPENINGS: ReadonlyArray<readonly [string, string, number]> = [
  ["bank-usd", "bam-usd-open", 50_000],
  ["bank-egp", "bam-egp-open", 500_000],
];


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
  {
    id: "bank-egp",
    code: "BANK-EGP",
    nameEn: "Operating EGP account",
    nameAr: "حساب تشغيلي بالجنيه",
    bankName: "Demo Bank",
    accountNumber: "****8890",
    currency: "EGP",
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
    documentDate: normalizeDocumentDate(m.documentDate),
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
    currency: raw.currency === "USD" ? "USD" : "EGP",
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

function ensureCanonicalSeeds(rows: readonly BankAccountRecord[]): {
  rows: BankAccountRecord[];
  changed: boolean;
} {
  let next = [...rows];
  let changed = false;
  for (const seed of SEED) {
    const idx = next.findIndex((a) => a.id === seed.id);
    if (idx < 0) {
      next = [...next, normalize(seed)];
      changed = true;
      continue;
    }
    const cur = next[idx]!;
    const pristineEmpty =
      cur.balance === 0 && (cur.movements?.length ?? 0) === 0 && seed.balance > 0;
    if (pristineEmpty) {
      next[idx] = normalize(seed);
      changed = true;
    }
  }
  return { rows: next, changed };
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isAccount, normalize);
  if (isOfflineInstall()) {
    const cleaned = dropUntouchedSeeds(
      stored ?? [],
      SEED.map((s) => s.id),
      (r) => r.balance === 0 && (r.movements?.length ?? 0) === 0,
    );
    accounts = cleaned.rows;
    if (cleaned.changed) persist();
  } else if (stored?.length) {
    const ensured = ensureCanonicalSeeds(stored);
    accounts = ensured.rows;
    if (ensured.changed) persist();
  } else {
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
  if (hydrated || !canUseBrowserStorage()) return;
  applyStored();
  scheduleStoreEmit(emit);
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  // Sync-load before first client snapshot so hooks never stick on the
  // empty server snapshot while localStorage already has seed accounts.
  if (!hydrated && canUseBrowserStorage()) {
    applyStored();
  } else {
    scheduleHydrate();
  }
  queueMicrotask(() => {
    if (listeners.has(listener)) listener();
  });
  return () => listeners.delete(listener);
}

export function useBankAccounts(): readonly BankAccountRecord[] {
  // SEED (not []) so hydration matches the in-memory default before LS apply.
  return useSyncExternalStore(subscribe, () => accounts, () => SEED);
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
  if (!code || !values.nameAr.trim()) {
    throw new BankAccountError("required");
  }
  if (accounts.some((a) => a.code === code)) {
    throw new BankAccountError("duplicate-code");
  }
  const now = nowIso();
  const opening = Math.max(0, Number(values.openingBalance) || 0);
  const id = generatePrefixedId("bank", accounts.map((a) => a.id));
  const openingMovement =
    opening > 0
      ? [
          normalizeMovement({
            id: generatePrefixedId("bnkm", []),
            at: now,
            amount: opening,
            balanceAfter: opening,
            referenceType: "adjustment",
            referenceId: id,
            noteEn: "Opening balance",
            noteAr: "رصيد افتتاحي",
          }),
        ]
      : [];
  const record = normalize({
    id,
    code,
    nameEn: values.nameEn.trim() || values.nameAr,
    nameAr: values.nameAr,
    bankName: values.bankName,
    accountNumber: values.accountNumber,
    currency: values.currency,
    balance: opening,
    status: values.status,
    movements: openingMovement,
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

/**
 * Edit a bank account profile. Code and currency stay fixed — movements and
 * vouchers reference them. Balance changes only through movements.
 */
export function updateBankAccount(
  id: string,
  values: Pick<BankAccountFormValues, "nameEn" | "nameAr" | "bankName" | "accountNumber" | "status">,
): BankAccountRecord {
  ensureHydrated();
  const acct = getBankAccountById(id);
  if (!acct) throw new BankAccountError("not-found");
  if (!values.nameAr.trim()) {
    throw new BankAccountError("required");
  }
  // Same rule as cash boxes (NEW-BLB-02): no deactivation while funded.
  if (acct.status === "active" && values.status !== "active" && Math.abs(acct.balance) > 0.009) {
    throw new BankAccountError("has-balance");
  }
  const updated = normalize({
    ...acct,
    nameEn: values.nameEn.trim() || values.nameAr,
    nameAr: values.nameAr,
    bankName: values.bankName,
    accountNumber: values.accountNumber,
    status: values.status,
    updatedAt: nowIso(),
  });
  accounts = accounts.map((a) => (a.id === acct.id ? updated : a));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "bank-account",
      entityId: updated.id,
      action: "update",
      summaryEn: `Updated bank account ${updated.code}`,
      summaryAr: `تعديل حساب بنكي ${updated.code}`,
    });
  } catch {
    /* ignore */
  }
  return updated;
}

export function __applyBankMovement(
  bankId: string,
  amount: number,
  referenceId: string,
  noteEn: string,
  noteAr: string,
  referenceType: CashMovement["referenceType"] = "receipt-payment",
  /** AM-41: source document date (YYYY-MM-DD); omit for "today". */
  documentDate?: string | null,
): BankAccountRecord {
  ensureHydrated();
  const account = getBankAccountById(bankId);
  if (!account) throw new BankAccountError("not-found");
  if (account.status !== "active") throw new BankAccountError("inactive");
  const nextBalance = account.balance + amount;
  if (nextBalance < -0.009) {
    throw new BankAccountError("insufficient-funds");
  }
  const movement = normalizeMovement({
    id: generatePrefixedId("bnkm", account.movements.map((m) => m.id)),
    at: nowIso(),
    documentDate: normalizeDocumentDate(documentDate),
    amount,
    balanceAfter: nextBalance,
    referenceType,
    referenceId,
    noteEn,
    noteAr,
  });
  const updated = normalize({
    ...account,
    balance: nextBalance,
    // AM-41 / D4: full history is kept (the 500-row cap lost statement lines).
    movements: [movement, ...account.movements],
    updatedAt: nowIso(),
  });
  accounts = accounts.map((a) => (a.id === account.id ? updated : a));
  persist();
  emit();
  return updated;
}

/**
 * Same-currency bank transfer. Dual movements share one transfer id.
 * No silent FX conversion — currencies must match.
 */
export function transferBetweenBankAccounts(input: {
  fromBankAccountId: string;
  toBankAccountId: string;
  amount: number;
  notes?: string;
}): { transferId: string; from: BankAccountRecord; to: BankAccountRecord } {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BankAccountError("invalid-amount");
    }
    const fromId = input.fromBankAccountId.trim();
    const toId = input.toBankAccountId.trim();
    if (!fromId || !toId) throw new BankAccountError("required");
    if (fromId === toId) throw new BankAccountError("same-account");
  
    const from = getBankAccountById(fromId);
    const to = getBankAccountById(toId);
    if (!from || !to) throw new BankAccountError("not-found");
    if (from.status !== "active" || to.status !== "active") {
      throw new BankAccountError("inactive");
    }
    if (from.currency !== to.currency) {
      throw new BankAccountError("currency-mismatch");
    }
    if (from.balance + 0.009 < amount) {
      throw new BankAccountError("insufficient-funds");
    }
  
    const transferId = generatePrefixedId(
      "xfer",
      accounts.flatMap((a) => a.movements.map((m) => m.referenceId)),
    );
    const noteExtra = input.notes?.trim() ? ` — ${input.notes.trim()}` : "";
    const outNoteEn = `Transfer to ${to.code}${noteExtra}`;
    const outNoteAr = `تحويل إلى ${to.code}${noteExtra}`;
    const inNoteEn = `Transfer from ${from.code}${noteExtra}`;
    const inNoteAr = `تحويل من ${from.code}${noteExtra}`;
  
    const updatedFrom = __applyBankMovement(
      from.id,
      -amount,
      transferId,
      outNoteEn,
      outNoteAr,
      "transfer",
    );
    const updatedTo = __applyBankMovement(
      to.id,
      amount,
      transferId,
      inNoteEn,
      inNoteAr,
      "transfer",
    );
  
    try {
      logClientActivity({
        entityType: "bank-account",
        entityId: transferId,
        action: "transfer",
        summaryEn: `Bank transfer ${amount} ${from.currency} ${from.code} → ${to.code}`,
        summaryAr: `تحويل بنكي ${amount} ${from.currency} ${from.code} ← ${to.code}`,
      });
    } catch {
      /* ignore */
    }
  
    return { transferId, from: updatedFrom, to: updatedTo };
  });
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

/** Demo mode only: adds the demo opening balances. Returns accounts changed. */
export function installDemoBankAccountOpenings(): number {
  ensureHydrated();
  const stamp = nowIso();
  let changed = 0;
  accounts = accounts.map((acc) => {
    const spec = DEMO_OPENINGS.find(([id]) => id === acc.id);
    if (!spec) return acc;
    const next = withDemoOpening(acc, spec[1], spec[0], spec[2], stamp);
    if (!next) return acc;
    changed += 1;
    return next;
  });
  if (changed > 0) {
    persist();
    emit();
  }
  return changed;
}

/** Demo mode only: removes demo opening balances (incl. ones seeded by old builds). */
export function removeDemoBankAccountOpenings(): number {
  ensureHydrated();
  const stamp = nowIso();
  let changed = 0;
  accounts = accounts.map((acc) => {
    const spec = DEMO_OPENINGS.find(([id]) => id === acc.id);
    if (!spec) return acc;
    const next = withoutDemoOpening(acc, spec[1], stamp);
    if (!next) return acc;
    changed += 1;
    return next;
  });
  if (changed > 0) {
    persist();
    emit();
  }
  return changed;
}

export function hasDemoBankAccountOpenings(
  rows: ReadonlyArray<{ id: string; movements: ReadonlyArray<{ id: string }> }>,
): boolean {
  return rows.some((acc) => {
    const spec = DEMO_OPENINGS.find(([id]) => id === acc.id);
    return Boolean(spec && acc.movements.some((m) => m.id === spec[1]));
  });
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

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(STORAGE_KEY, reloadFromStorageForTransaction);
