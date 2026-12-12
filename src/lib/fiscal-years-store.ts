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
// Runtime-only use (inside createFiscalYear) — safe despite the reverse import.
import { carryForwardFiscalOpenings } from "@/lib/fiscal-close-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  FiscalYearFormValues,
  FiscalYearRecord,
  FiscalYearStatus,
} from "@/types/fiscal-year";
import { registerStorageReloader } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:fiscal-years:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let fiscalYears: readonly FiscalYearRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;
let lastPersistError: string | null = null;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isFiscalYear(value: unknown): value is FiscalYearRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<FiscalYearRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.code === "string" &&
    typeof r.startDate === "string" &&
    typeof r.endDate === "string"
  );
}

function normalize(raw: FiscalYearRecord): FiscalYearRecord {
  const status: FiscalYearStatus =
    raw.status === "closed" ? "closed" : "open";
  return {
    ...raw,
    code: raw.code.trim().toUpperCase(),
    nameEn: raw.nameEn?.trim() || raw.code,
    nameAr: raw.nameAr?.trim() || raw.code,
    startDate: raw.startDate.trim(),
    endDate: raw.endDate.trim(),
    status,
    createdAt: raw.createdAt || todayIsoDate(),
    updatedAt: raw.updatedAt || todayIsoDate(),
    closedAt: raw.closedAt ?? null,
  };
}

function persist() {
  lastPersistError = saveJsonRecords(STORAGE_KEY, fiscalYears, normalize).ok
    ? null
    : "persist-failed";
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isFiscalYear, normalize);
  if (stored?.length) fiscalYears = stored;
  else {
    fiscalYears = [];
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
  return () => listeners.delete(listener);
}

/** Stable SSR snapshot — a fresh `[]` per call makes React loop. */
const EMPTY_FISCAL_YEARS: readonly FiscalYearRecord[] = [];

export function useFiscalYears(): readonly FiscalYearRecord[] {
  return useSyncExternalStore(subscribe, () => fiscalYears, () => EMPTY_FISCAL_YEARS);
}

export function listFiscalYears(): readonly FiscalYearRecord[] {
  ensureHydrated();
  return [...fiscalYears].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );
}

export function getFiscalYearById(id: string): FiscalYearRecord | undefined {
  ensureHydrated();
  const key = id.trim();
  return fiscalYears.find((y) => y.id === key || y.code === key.toUpperCase());
}

export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function findOverlappingFiscalYear(
  startDate: string,
  endDate: string,
  exceptId?: string,
): FiscalYearRecord | undefined {
  ensureHydrated();
  for (const y of fiscalYears) {
    if (exceptId && y.id === exceptId) continue;
    if (rangesOverlap(startDate, endDate, y.startDate, y.endDate)) return y;
  }
  return undefined;
}

export function resolveFiscalYearForDate(
  isoDate: string,
): FiscalYearRecord | undefined {
  ensureHydrated();
  const d = isoDate.trim().slice(0, 10);
  return fiscalYears.find((y) => y.startDate <= d && d <= y.endDate);
}

export function getCurrentFiscalYear(): FiscalYearRecord | undefined {
  return resolveFiscalYearForDate(todayIsoDate());
}

export function listOpenFiscalYears(): readonly FiscalYearRecord[] {
  return listFiscalYears().filter((y) => y.status === "open");
}

export const EMPTY_FISCAL_YEAR_FORM: FiscalYearFormValues = {
  code: "",
  nameEn: "",
  nameAr: "",
  startDate: "",
  endDate: "",
};

function validateDates(startDate: string, endDate: string) {
  if (!startDate || !endDate) throw new Error("required");
  if (endDate < startDate) throw new Error("invalid-range");
}

function fromForm(
  values: FiscalYearFormValues,
  existing?: FiscalYearRecord,
): FiscalYearRecord {
  const stamp = nowIso();
  const startDate = values.startDate.trim();
  const endDate = values.endDate.trim();
  validateDates(startDate, endDate);
  const overlap = findOverlappingFiscalYear(
    startDate,
    endDate,
    existing?.id,
  );
  if (overlap) throw new Error("overlap");
  // Codes identify years in closes, openings and reports — keep them unique (AM-27).
  const code = values.code.trim().toUpperCase();
  if (code && fiscalYears.some((y) => y.id !== existing?.id && y.code.trim().toUpperCase() === code)) {
    throw new Error("code-taken");
  }

  return normalize({
    id:
      existing?.id ??
      generatePrefixedId(
        "fy",
        fiscalYears.map((y) => y.id),
      ),
    code:
      values.code.trim() ||
      generatePrefixedId(
        "FY",
        fiscalYears.map((y) => y.code),
        4,
      ),
    nameEn: values.nameEn,
    nameAr: values.nameAr,
    startDate,
    endDate,
    status: existing?.status ?? "open",
    createdAt: existing?.createdAt ?? stamp,
    updatedAt: stamp,
    closedAt: existing?.closedAt ?? null,
  });
}

export function createFiscalYear(
  values: FiscalYearFormValues,
): FiscalYearRecord {
  ensureHydrated();
  if (!values.nameEn.trim() || !values.nameAr.trim()) {
    throw new Error("required");
  }
  const record = fromForm(values);
  const previous = fiscalYears;
  fiscalYears = [record, ...fiscalYears.map(normalize)];
  persist();
  if (lastPersistError) {
    fiscalYears = previous;
    emit();
    throw new Error(lastPersistError);
  }
  emit();
  // A year created after the previous year was closed still gets its openings.
  carryForwardFiscalOpenings();
  try {
    logClientActivity({
      entityType: "fiscal_year",
      entityId: record.id,
      action: "create",
      summaryEn: `Created fiscal year ${record.code} (${record.startDate}–${record.endDate})`,
      summaryAr: `إنشاء سنة مالية ${record.code} (${record.startDate}–${record.endDate})`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

export function updateFiscalYear(
  id: string,
  values: FiscalYearFormValues,
): FiscalYearRecord | undefined {
  ensureHydrated();
  const existing = fiscalYears.find((y) => y.id === id);
  if (!existing) return undefined;
  if (existing.status === "closed") throw new Error("year-closed");
  const next = fromForm(values, existing);
  const previous = fiscalYears;
  fiscalYears = fiscalYears.map((y) => (y.id === id ? next : normalize(y)));
  persist();
  if (lastPersistError) {
    fiscalYears = previous;
    emit();
    throw new Error(lastPersistError);
  }
  emit();
  try {
    logClientActivity({
      entityType: "fiscal_year",
      entityId: next.id,
      action: "update",
      summaryEn: `Updated fiscal year ${next.code}`,
      summaryAr: `تحديث سنة مالية ${next.code}`,
    });
  } catch {
    /* ignore */
  }
  return next;
}

/** Used by fiscal-close store when an approved close completes. */
export function markFiscalYearClosed(id: string, closedAt: string): FiscalYearRecord {
  ensureHydrated();
  const existing = fiscalYears.find((y) => y.id === id);
  if (!existing) throw new Error("not-found");
  if (existing.status === "closed") throw new Error("already-closed");
  const next = normalize({
    ...existing,
    status: "closed",
    closedAt,
    updatedAt: closedAt,
  });
  fiscalYears = fiscalYears.map((y) => (y.id === id ? next : y));
  persist();
  emit();
  return next;
}

const REOPEN_ALLOWED_DEFAULT = false;

export function reopenFiscalYear(
  id: string,
  options?: { allowReopen?: boolean },
): FiscalYearRecord {
  ensureHydrated();
  if (!options?.allowReopen && !REOPEN_ALLOWED_DEFAULT) {
    throw new Error("reopen-blocked");
  }
  const existing = fiscalYears.find((y) => y.id === id);
  if (!existing) throw new Error("not-found");
  const stamp = nowIso();
  const next = normalize({
    ...existing,
    status: "open",
    closedAt: null,
    updatedAt: stamp,
  });
  fiscalYears = fiscalYears.map((y) => (y.id === id ? next : y));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "fiscal_year",
      entityId: next.id,
      action: "reopen",
      summaryEn: `Reopened fiscal year ${next.code} (policy override)`,
      summaryAr: `إعادة فتح السنة المالية ${next.code} (استثناء سياسة)`,
    });
  } catch {
    /* ignore */
  }
  return next;
}

export function __resetFiscalYearsStoreForTests(
  seed: readonly FiscalYearRecord[] = [],
): void {
  fiscalYears = seed.map(normalize);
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

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(STORAGE_KEY, reloadFromStorageForTransaction);
