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
  CashboxFormValues,
  CashboxRecord,
  CashMovement,
  FinanceAccountStatus,
} from "@/types/finance";

const STORAGE_KEY = "azzam-marine:cashboxes:v1";

const SEED: readonly CashboxRecord[] = [
  {
    id: "cb-main",
    code: "MAIN",
    nameEn: "Main cashbox",
    nameAr: "الصندوق الرئيسي",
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

let cashboxes: readonly CashboxRecord[] = SEED.map(normalize);
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isCashbox(value: unknown): value is CashboxRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<CashboxRecord>;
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

function normalize(raw: CashboxRecord): CashboxRecord {
  const status: FinanceAccountStatus =
    raw.status === "inactive" ? "inactive" : "active";
  return {
    ...raw,
    code: raw.code.trim().toUpperCase(),
    nameEn: raw.nameEn.trim(),
    nameAr: raw.nameAr.trim(),
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    balance: Number(raw.balance) || 0,
    status,
    movements: (raw.movements ?? []).map(normalizeMovement),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, cashboxes, normalize);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isCashbox, normalize);
  if (stored?.length) cashboxes = stored;
  else {
    cashboxes = SEED.map(normalize);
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
  emit();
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

const EMPTY: readonly CashboxRecord[] = [];

export function useCashboxes(): readonly CashboxRecord[] {
  return useSyncExternalStore(subscribe, () => cashboxes, () => EMPTY);
}

export function listCashboxes(): readonly CashboxRecord[] {
  ensureHydrated();
  return cashboxes;
}

export function getCashboxById(id: string): CashboxRecord | undefined {
  ensureHydrated();
  return cashboxes.find((c) => c.id === id || c.code === id);
}

export class CashboxError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "CashboxError";
  }
}

export function createCashbox(values: CashboxFormValues): CashboxRecord {
  ensureHydrated();
  const code = values.code.trim().toUpperCase();
  if (!code || !values.nameEn.trim() || !values.nameAr.trim()) {
    throw new CashboxError("required");
  }
  if (cashboxes.some((c) => c.code === code)) {
    throw new CashboxError("duplicate-code");
  }
  const now = nowIso();
  const opening = Math.max(0, Number(values.openingBalance) || 0);
  const id = generatePrefixedId("cb", cashboxes.map((c) => c.id));
  const openingMovement =
    opening > 0
      ? [
          normalizeMovement({
            id: generatePrefixedId("cbm", []),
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
    nameEn: values.nameEn,
    nameAr: values.nameAr,
    currency: values.currency,
    balance: opening,
    status: values.status,
    movements: openingMovement,
    createdAt: now,
    updatedAt: now,
  });
  cashboxes = [record, ...cashboxes];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "cashbox",
      entityId: record.id,
      action: "create",
      summaryEn: `Created cashbox ${record.code}`,
      summaryAr: `إنشاء صندوق ${record.code}`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

/** Internal — posting receipts/payments adjusts balance with movement history. */
export function __applyCashboxMovement(
  cashboxId: string,
  amount: number,
  referenceId: string,
  noteEn: string,
  noteAr: string,
  referenceType: CashMovement["referenceType"] = "receipt-payment",
): CashboxRecord {
  ensureHydrated();
  const box = getCashboxById(cashboxId);
  if (!box) throw new CashboxError("not-found");
  if (box.status !== "active") throw new CashboxError("inactive");
  const nextBalance = box.balance + amount;
  if (nextBalance < -0.009) {
    throw new CashboxError("insufficient-funds");
  }
  const movement = normalizeMovement({
    id: generatePrefixedId("cbm", box.movements.map((m) => m.id)),
    at: nowIso(),
    amount,
    balanceAfter: nextBalance,
    referenceType,
    referenceId,
    noteEn,
    noteAr,
  });
  const updated = normalize({
    ...box,
    balance: nextBalance,
    movements: [movement, ...box.movements].slice(0, 500),
    updatedAt: nowIso(),
  });
  cashboxes = cashboxes.map((c) => (c.id === box.id ? updated : c));
  persist();
  emit();
  return updated;
}

export function exportCashboxesCsv(rows: readonly CashboxRecord[]): string {
  const header = "code,nameEn,currency,balance,status";
  const body = rows.map((r) =>
    [r.code, r.nameEn, r.currency, String(r.balance), r.status].join(","),
  );
  return [header, ...body].join("\n");
}

export function __resetCashboxesStoreForTests(
  seed: readonly CashboxRecord[] = SEED,
): void {
  cashboxes = seed.map(normalize);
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