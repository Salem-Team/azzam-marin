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
  CashboxFormValues,
  CashboxRecord,
  CashMovement,
  FinanceAccountStatus,
} from "@/types/finance";
import { registerStorageReloader } from "@/lib/storage-transaction";
import { normalizeDocumentDate } from "@/lib/treasury-movement-date";

const STORAGE_KEY = "azzam-marine:cashboxes:v1";

/** Demo-mode opening balances (installed only by "Load demo data"). */
const DEMO_OPENINGS: ReadonlyArray<readonly [string, string, number]> = [
  ["cb-main", "cbm-main-open", 50_000],
  ["cb-egp", "cbm-egp-open", 500_000],
];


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
  {
    id: "cb-egp",
    code: "MAIN-EGP",
    nameEn: "Main cashbox EGP",
    nameAr: "الصندوق الرئيسي جنيه",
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
    documentDate: normalizeDocumentDate(m.documentDate),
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
    currency: raw.currency === "USD" ? "USD" : "EGP",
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

/**
 * Ensure the canonical accounts exist (zero balance). Opening balances are
 * never seeded here — demo openings load only via "Load demo data".
 */
function ensureCanonicalSeeds(rows: readonly CashboxRecord[]): {
  rows: CashboxRecord[];
  changed: boolean;
} {
  let next = [...rows];
  let changed = false;
  for (const seed of SEED) {
    const idx = next.findIndex((c) => c.id === seed.id);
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
  const stored = loadJsonRecords(STORAGE_KEY, isCashbox, normalize);
  if (isOfflineInstall()) {
    const cleaned = dropUntouchedSeeds(
      stored ?? [],
      SEED.map((s) => s.id),
      (r) => r.balance === 0 && (r.movements?.length ?? 0) === 0,
    );
    cashboxes = cleaned.rows;
    if (cleaned.changed) persist();
  } else if (stored?.length) {
    const ensured = ensureCanonicalSeeds(stored);
    cashboxes = ensured.rows;
    if (ensured.changed) persist();
  } else {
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
  scheduleStoreEmit(emit);
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  // Sync-load before first client snapshot so hooks never stick on an
  // empty server snapshot while localStorage already has seed cashboxes.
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

export function useCashboxes(): readonly CashboxRecord[] {
  // SEED (not []) so hydration matches the in-memory default before LS apply.
  return useSyncExternalStore(subscribe, () => cashboxes, () => SEED);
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
  if (!code || !values.nameAr.trim()) {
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
    nameEn: values.nameEn.trim() || values.nameAr,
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
/**
 * Edit a cash box profile. Code and currency stay fixed — movements and
 * vouchers reference them. Balance changes only through movements.
 */
export function updateCashbox(
  id: string,
  values: Pick<CashboxFormValues, "nameEn" | "nameAr" | "status">,
): CashboxRecord {
  ensureHydrated();
  const box = getCashboxById(id);
  if (!box) throw new CashboxError("not-found");
  if (!values.nameAr.trim()) {
    throw new CashboxError("required");
  }
  // Inactive boxes drop out of liquidity and the fiscal snapshot — refuse while
  // money is still in it (NEW-BLB-02). Transfer the balance out first.
  if (box.status === "active" && values.status !== "active" && Math.abs(box.balance) > 0.009) {
    throw new CashboxError("has-balance");
  }
  const updated = normalize({
    ...box,
    nameEn: values.nameEn.trim() || values.nameAr,
    nameAr: values.nameAr,
    status: values.status,
    updatedAt: nowIso(),
  });
  cashboxes = cashboxes.map((c) => (c.id === box.id ? updated : c));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "cashbox",
      entityId: updated.id,
      action: "update",
      summaryEn: `Updated cashbox ${updated.code}`,
      summaryAr: `تعديل صندوق ${updated.code}`,
    });
  } catch {
    /* ignore */
  }
  return updated;
}

export function __applyCashboxMovement(
  cashboxId: string,
  amount: number,
  referenceId: string,
  noteEn: string,
  noteAr: string,
  referenceType: CashMovement["referenceType"] = "receipt-payment",
  /** AM-41: source document date (YYYY-MM-DD); omit for "today". */
  documentDate?: string | null,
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
    documentDate: normalizeDocumentDate(documentDate),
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
    // AM-41 / D4: full history is kept (the 500-row cap lost statement lines).
    movements: [movement, ...box.movements],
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

/** Demo mode only: adds the demo opening balances. Returns accounts changed. */
export function installDemoCashboxOpenings(): number {
  ensureHydrated();
  const stamp = nowIso();
  let changed = 0;
  cashboxes = cashboxes.map((acc) => {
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
export function removeDemoCashboxOpenings(): number {
  ensureHydrated();
  const stamp = nowIso();
  let changed = 0;
  cashboxes = cashboxes.map((acc) => {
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

export function hasDemoCashboxOpenings(
  rows: ReadonlyArray<{ id: string; movements: ReadonlyArray<{ id: string }> }>,
): boolean {
  return rows.some((acc) => {
    const spec = DEMO_OPENINGS.find(([id]) => id === acc.id);
    return Boolean(spec && acc.movements.some((m) => m.id === spec[1]));
  });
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

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(STORAGE_KEY, reloadFromStorageForTransaction);
