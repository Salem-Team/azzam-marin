"use client";

import { useSyncExternalStore } from "react";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
  retirePrefixedId,
} from "@/lib/browser-entity-store";
import {
  listStockBalances,
  listStockMovements,
} from "@/lib/inventory-stock-store";
import type {
  WarehouseFormValues,
  WarehouseRecord,
  WarehouseStatus,
} from "@/types/warehouse";
import { logClientActivity } from "@/lib/log-client-activity";
import { registerStorageReloader } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:warehouses:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let warehouses: readonly WarehouseRecord[] = INITIAL_WAREHOUSES.map(normalize);
let hydrated = false;
let hydrateScheduled = false;
let lastPersistError: string | null = null;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isWarehouse(value: unknown): value is WarehouseRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<WarehouseRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.code === "string" &&
    typeof r.nameEn === "string" &&
    typeof r.nameAr === "string"
  );
}

function normalize(raw: WarehouseRecord): WarehouseRecord {
  return {
    ...raw,
    code: raw.code.trim().toUpperCase(),
    nameEn: raw.nameEn.trim(),
    nameAr: raw.nameAr.trim(),
    addressEn: raw.addressEn?.trim() ?? "",
    addressAr: raw.addressAr?.trim() ?? "",
    notes: raw.notes?.trim() ?? "",
    status: raw.status === "inactive" ? "inactive" : "active",
    kind: raw.kind ?? "other",
    createdAt: raw.createdAt || todayIsoDate(),
    updatedAt: raw.updatedAt || todayIsoDate(),
  };
}

function persist() {
  lastPersistError = saveJsonRecords(STORAGE_KEY, warehouses, normalize).ok
    ? null
    : "persist-failed";
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isWarehouse, normalize);
  if (stored?.length) warehouses = stored;
  else {
    warehouses = INITIAL_WAREHOUSES.map(normalize);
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

export function useWarehouses(): readonly WarehouseRecord[] {
  return useSyncExternalStore(subscribe, () => warehouses, () => INITIAL_WAREHOUSES);
}

export function useWarehousesHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => hydrated, () => false);
}

export function listWarehouses(): readonly WarehouseRecord[] {
  ensureHydrated();
  return warehouses;
}

export function getWarehouseById(id: string): WarehouseRecord | undefined {
  ensureHydrated();
  return warehouses.find((w) => w.id === id);
}

export function isWarehouseCodeTaken(code: string, exceptId?: string): boolean {
  ensureHydrated();
  const c = code.trim().toUpperCase();
  return warehouses.some(
    (w) => w.code === c && w.id !== exceptId,
  );
}

export const EMPTY_WAREHOUSE_FORM: WarehouseFormValues = {
  code: "",
  nameEn: "",
  nameAr: "",
  kind: "other",
  status: "active",
  addressEn: "",
  addressAr: "",
  notes: "",
};

export function warehouseToForm(w: WarehouseRecord): WarehouseFormValues {
  return {
    code: w.code,
    nameEn: w.nameEn,
    nameAr: w.nameAr,
    kind: w.kind,
    status: w.status,
    addressEn: w.addressEn,
    addressAr: w.addressAr,
    notes: w.notes,
  };
}

/** Suggest next unused WH-### style code for create forms. */
export function suggestNextWarehouseCode(): string {
  ensureHydrated();
  const used = new Set(warehouses.map((w) => w.code.toUpperCase()));
  for (let n = 1; n < 1000; n += 1) {
    const code = `WH-${String(n).padStart(3, "0")}`;
    if (!used.has(code)) return code;
  }
  return generatePrefixedId("WH", warehouses.map((w) => w.code), 3);
}

function fromForm(
  values: WarehouseFormValues,
  existing?: WarehouseRecord,
): WarehouseRecord {
  const stamp = nowIso();
  return normalize({
    id: existing?.id ?? generatePrefixedId("wh", warehouses.map((w) => w.id)),
    code:
      values.code.trim() ||
      generatePrefixedId("WH", warehouses.map((w) => w.code), 3),
    nameEn: values.nameEn,
    nameAr: values.nameAr,
    kind: values.kind,
    status: values.status,
    addressEn: values.addressEn,
    addressAr: values.addressAr,
    notes: values.notes,
    createdAt: existing?.createdAt ?? stamp,
    updatedAt: stamp,
  });
}

/**
 * F16: warehouse changes are logged here, so every path (form, status and
 * delete dialogs, quick-add from a picker) writes one row.
 */
function logWarehouse(w: WarehouseRecord, action: string, en: string, ar: string) {
  logClientActivity({
    entityType: "warehouse",
    entityId: w.id,
    action,
    summaryEn: `${en} warehouse ${w.code}`,
    summaryAr: `${ar} المخزن ${w.code}`,
  });
}

export function createWarehouse(values: WarehouseFormValues): WarehouseRecord {
  ensureHydrated();
  if (!values.nameEn.trim() || !values.nameAr.trim()) {
    throw new Error("required");
  }
  if (values.code.trim() && isWarehouseCodeTaken(values.code)) {
    throw new Error("duplicate-code");
  }
  const record = fromForm(values);
  const previous = warehouses;
  warehouses = [record, ...warehouses.map(normalize)];
  persist();
  if (lastPersistError) {
    warehouses = previous;
    emit();
    throw new Error(lastPersistError);
  }
  emit();
  logWarehouse(record, "create", "Created", "إنشاء");
  return record;
}

export function updateWarehouse(
  id: string,
  values: WarehouseFormValues,
): WarehouseRecord | undefined {
  ensureHydrated();
  const existing = warehouses.find((w) => w.id === id);
  if (!existing) return undefined;
  if (!values.nameEn.trim() || !values.nameAr.trim()) {
    throw new Error("required");
  }
  if (values.code.trim() && isWarehouseCodeTaken(values.code, id)) {
    throw new Error("duplicate-code");
  }
  const next = fromForm(values, existing);
  const previous = warehouses;
  warehouses = warehouses.map((w) => (w.id === id ? next : normalize(w)));
  persist();
  if (lastPersistError) {
    warehouses = previous;
    emit();
    throw new Error(lastPersistError);
  }
  emit();
  logWarehouse(next, "update", "Updated", "تحديث");
  return next;
}

export function setWarehouseStatus(
  id: string,
  status: WarehouseStatus,
): WarehouseRecord | undefined {
  ensureHydrated();
  const existing = warehouses.find((w) => w.id === id);
  if (!existing) return undefined;
  if (existing.status === status) return existing;
  const next = normalize({
    ...existing,
    status,
    updatedAt: nowIso(),
  });
  const previous = warehouses;
  warehouses = warehouses.map((w) => (w.id === id ? next : normalize(w)));
  persist();
  if (lastPersistError) {
    warehouses = previous;
    emit();
    throw new Error(lastPersistError);
  }
  emit();
  logWarehouse(
    next,
    "status",
    status === "active" ? "Activated" : "Deactivated",
    status === "active" ? "تفعيل" : "إيقاف",
  );
  return next;
}

/**
 * Hard-delete a warehouse. Refuses when any ledger balance row or movement
 * history exists for the warehouse (deactivate instead). Frontend-local only.
 */
export function deleteWarehouse(id: string): void {
  ensureHydrated();
  const existing = warehouses.find((w) => w.id === id);
  if (!existing) throw new Error("not-found");
  const hasLedgerRows = listStockBalances().some(
    (b) => b.warehouseId === id,
  );
  if (hasLedgerRows) throw new Error("has-stock");
  const hasMovements = listStockMovements().some(
    (m) => m.warehouseId === id || m.toWarehouseId === id,
  );
  if (hasMovements) throw new Error("has-movements");
  const previous = warehouses;
  warehouses = warehouses.filter((w) => w.id !== id).map(normalize);
  retirePrefixedId(existing.id, existing.code); // AM-12
  persist();
  if (lastPersistError) {
    warehouses = previous;
    emit();
    throw new Error(lastPersistError);
  }
  emit();
  logWarehouse(existing, "delete", "Deleted", "حذف");
}

export function __resetWarehousesStoreForTests(
  seed: readonly WarehouseRecord[] = INITIAL_WAREHOUSES,
): void {
  warehouses = seed.map(normalize);
  hydrated = true;
  hydrateScheduled = true;
  lastPersistError = null;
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

export function getLastWarehousePersistError(): string | null {
  return lastPersistError;
}

export { nowIso as warehouseNowIso };

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(STORAGE_KEY, reloadFromStorageForTransaction);
