"use client";

import { useSyncExternalStore } from "react";

import { activityTimestampIso, currentActivityActor } from "@/lib/activity-actor";
import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { dropUntouchedSeeds, isOfflineInstall } from "@/lib/offline-seed";
import type {
  ExchangeRateFormValues,
  ExchangeRateRecord,
} from "@/types/exchange-rate";
import { registerStorageReloader } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:exchange-rates:v1";

const SEED: readonly ExchangeRateRecord[] = [
  // Earlier approved rates — history for the FX screen and dashboard change.
  {
    id: "fx-000a",
    egpPerUsd: 48.2,
    effectiveDate: "2025-12-01",
    source: "system",
    notes: "Seed demo rate — not live market data",
    createdAt: "2025-12-01T09:00:00.000Z",
    createdByUserId: "system",
    createdByNameEn: "System",
    createdByNameAr: "النظام",
  },
  {
    id: "fx-000b",
    egpPerUsd: 48.35,
    effectiveDate: "2025-12-15",
    source: "system",
    notes: "Seed demo rate — not live market data",
    createdAt: "2025-12-15T09:00:00.000Z",
    createdByUserId: "system",
    createdByNameEn: "System",
    createdByNameAr: "النظام",
  },
  {
    id: "fx-001",
    egpPerUsd: 48.5,
    effectiveDate: "2026-01-01",
    source: "system",
    notes: "Seed demo rate — not live market data",
    createdAt: "2026-01-01T00:00:00.000Z",
    createdByUserId: "system",
    createdByNameEn: "System",
    createdByNameAr: "النظام",
  },
];

type Listener = () => void;
const listeners = new Set<Listener>();

let rates: readonly ExchangeRateRecord[] = SEED.map(normalize);
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isRate(value: unknown): value is ExchangeRateRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ExchangeRateRecord>;
  return typeof r.id === "string" && typeof r.egpPerUsd === "number";
}

function normalize(raw: ExchangeRateRecord): ExchangeRateRecord {
  return {
    ...raw,
    egpPerUsd: Number(raw.egpPerUsd) || 0,
    effectiveDate: raw.effectiveDate || todayIsoDate(),
    source: raw.source || "manual",
    notes: raw.notes?.trim() ?? "",
    createdAt: raw.createdAt || nowIso(),
    createdByUserId: raw.createdByUserId || "system",
    createdByNameEn: raw.createdByNameEn || "System",
    createdByNameAr: raw.createdByNameAr || "النظام",
    updatedAt: raw.updatedAt || null,
    updatedByUserId: raw.updatedByUserId || null,
    updatedByNameEn: raw.updatedByNameEn || null,
    updatedByNameAr: raw.updatedByNameAr || null,
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, rates, normalize);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isRate, normalize);
  if (isOfflineInstall()) {
    // Seed rates are demo values, not market data: only rates the client entered stay.
    const cleaned = dropUntouchedSeeds(
      stored ?? [],
      SEED.map((s) => s.id),
      (r) => r.updatedAt == null,
    );
    rates = cleaned.rows;
    if (cleaned.changed) persist();
  } else if (stored?.length) {
    // Sessions created before the history seed: add missing seed rows only.
    const seedIds = new Set(SEED.map((r) => r.id));
    const onlySeed = stored.every((r) => seedIds.has(r.id));
    const missing = SEED.filter((r) => !stored.some((x) => x.id === r.id));
    if (onlySeed && missing.length > 0) {
      rates = [...missing.map(normalize), ...stored];
      persist();
    } else {
      rates = stored;
    }
  } else {
    rates = SEED.map(normalize);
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

export function useExchangeRates(): readonly ExchangeRateRecord[] {
  return useSyncExternalStore(subscribe, () => rates, () => SEED);
}

/** True once browser-saved rates replaced the seed snapshot (record pages wait for it). */
export function useExchangeRatesHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => hydrated, () => false);
}

/** Newest effective date first; a same-day tie goes to the most recently recorded rate. */
export function listExchangeRates(): readonly ExchangeRateRecord[] {
  ensureHydrated();
  return [...rates].sort(
    (a, b) =>
      b.effectiveDate.localeCompare(a.effectiveDate) ||
      b.createdAt.localeCompare(a.createdAt),
  );
}

export function getExchangeRateById(id: string): ExchangeRateRecord | undefined {
  ensureHydrated();
  return rates.find((r) => r.id === id);
}

/** Latest rate on or before `asOf` (YYYY-MM-DD). */
export function getRateAsOf(asOf: string = todayIsoDate()): ExchangeRateRecord | undefined {
  ensureHydrated();
  return listExchangeRates().find((r) => r.effectiveDate <= asOf);
}

/** Most recent stored FX row (same as getRateAsOf for today). */
export function getLatestExchangeRate(
  asOf: string = todayIsoDate(),
): ExchangeRateRecord | undefined {
  return getRateAsOf(asOf);
}

export function convertUsdToEgp(usd: number, asOf?: string): number | null {
  const rate = getRateAsOf(asOf);
  if (!rate || rate.egpPerUsd <= 0) return null;
  return Math.round(usd * rate.egpPerUsd * 100) / 100;
}

export function convertEgpToUsd(egp: number, asOf?: string): number | null {
  const rate = getRateAsOf(asOf);
  if (!rate || rate.egpPerUsd <= 0) return null;
  return Math.round((egp / rate.egpPerUsd) * 100) / 100;
}

export class ExchangeRateError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "ExchangeRateError";
  }
}

function parseRate(raw: string): number {
  const egpPerUsd = Number(String(raw).trim().replace(/,/g, "."));
  if (!Number.isFinite(egpPerUsd) || egpPerUsd <= 0 || egpPerUsd > 10_000) {
    throw new ExchangeRateError("invalid-rate");
  }
  return Math.round(egpPerUsd * 10_000) / 10_000;
}

function assertDate(value: string): string {
  const date = value || todayIsoDate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ExchangeRateError("invalid-date");
  return date;
}

function assertNotDuplicate(egpPerUsd: number, effectiveDate: string, exceptId?: string) {
  const dup = rates.some(
    (r) =>
      r.id !== exceptId &&
      r.effectiveDate === effectiveDate &&
      Math.abs(r.egpPerUsd - egpPerUsd) < 0.005,
  );
  if (dup) throw new ExchangeRateError("duplicate");
}

export function addExchangeRate(
  values: ExchangeRateFormValues,
): ExchangeRateRecord {
  ensureHydrated();
  const egpPerUsd = parseRate(values.egpPerUsd);
  const effectiveDate = assertDate(values.effectiveDate);
  assertNotDuplicate(egpPerUsd, effectiveDate);
  const previous = getLatestExchangeRate();
  const actor = currentActivityActor();
  const record = normalize({
    id: generatePrefixedId(
      "fx",
      rates.map((r) => r.id),
    ),
    egpPerUsd,
    effectiveDate,
    source: "manual",
    notes: values.notes,
    createdAt: activityTimestampIso(),
    createdByUserId: actor.userId,
    createdByNameEn: actor.nameEn,
    createdByNameAr: actor.nameAr,
  });
  rates = [record, ...rates.map(normalize)];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "exchange-rate",
      entityId: record.id,
      action: "create",
      actor,
      createdAt: record.createdAt,
      summaryEn: `Exchange rate set to ${record.egpPerUsd} EGP/USD (effective ${record.effectiveDate}) by ${actor.nameEn}`,
      summaryAr: `تعيين سعر الصرف ${record.egpPerUsd} ج.م/دولار (ساري ${record.effectiveDate}) بواسطة ${actor.nameAr}`,
      detailBefore: previous
        ? JSON.stringify({
            egpPerUsd: previous.egpPerUsd,
            effectiveDate: previous.effectiveDate,
            id: previous.id,
          })
        : null,
      detailAfter: JSON.stringify({
        egpPerUsd: record.egpPerUsd,
        effectiveDate: record.effectiveDate,
        id: record.id,
        userId: actor.userId,
      }),
    });
  } catch {
    /* activity must not break FX CRUD */
  }
  return record;
}

/**
 * Edit a rate. When `valueLocked` (the rate already priced lines, synced catalog
 * EGP prices, or was superseded) only notes may change — history stays truthful.
 * Every save stamps the session actor + ISO datetime and writes activity.
 */
export function updateExchangeRate(
  id: string,
  values: ExchangeRateFormValues,
  options: { valueLocked: boolean },
): ExchangeRateRecord {
  ensureHydrated();
  const existing = rates.find((r) => r.id === id);
  if (!existing) throw new ExchangeRateError("not-found");
  const egpPerUsd = parseRate(values.egpPerUsd);
  const effectiveDate = assertDate(values.effectiveDate);
  const valueChanged =
    Math.abs(egpPerUsd - existing.egpPerUsd) >= 0.00005 ||
    effectiveDate !== existing.effectiveDate;
  if (valueChanged && options.valueLocked) {
    throw new ExchangeRateError("rate-locked");
  }
  if (valueChanged) assertNotDuplicate(egpPerUsd, effectiveDate, id);
  const notes = values.notes.trim();
  if (!valueChanged && notes === existing.notes) {
    throw new ExchangeRateError("no-changes");
  }
  const actor = currentActivityActor();
  const at = activityTimestampIso();
  const updated = normalize({
    ...existing,
    egpPerUsd,
    effectiveDate,
    notes,
    updatedAt: at,
    updatedByUserId: actor.userId,
    updatedByNameEn: actor.nameEn,
    updatedByNameAr: actor.nameAr,
  });
  rates = rates.map((r) => (r.id === id ? updated : normalize(r)));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "exchange-rate",
      entityId: id,
      action: "update",
      actor,
      createdAt: at,
      summaryEn: valueChanged
        ? `Exchange rate ${id} corrected ${existing.egpPerUsd} → ${egpPerUsd} EGP/USD (effective ${effectiveDate}) by ${actor.nameEn}`
        : `Exchange rate ${id} notes updated by ${actor.nameEn}`,
      summaryAr: valueChanged
        ? `تصحيح سعر الصرف ${id} من ${existing.egpPerUsd} إلى ${egpPerUsd} ج.م/دولار (ساري ${effectiveDate}) بواسطة ${actor.nameAr}`
        : `تحديث ملاحظات سعر الصرف ${id} بواسطة ${actor.nameAr}`,
      detailBefore: JSON.stringify({
        egpPerUsd: existing.egpPerUsd,
        effectiveDate: existing.effectiveDate,
        notes: existing.notes,
      }),
      detailAfter: JSON.stringify({
        egpPerUsd,
        effectiveDate,
        notes,
        userId: actor.userId,
      }),
    });
  } catch {
    /* activity must not break FX CRUD */
  }
  return updated;
}

export function __resetExchangeRatesStoreForTests(
  seed: readonly ExchangeRateRecord[] = SEED,
): void {
  rates = seed.map(normalize);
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
