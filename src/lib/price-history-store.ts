"use client";

import { useSyncExternalStore } from "react";

import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import {
  activityTimestampIso,
  currentActivityActor,
} from "@/lib/activity-actor";
import { getLatestExchangeRate } from "@/lib/exchange-rates-store";
import type { PriceHistoryEntry, PriceHistorySource } from "@/types/pricing";
import { registerStorageReloader } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:price-history:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let history: readonly PriceHistoryEntry[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isEntry(value: unknown): value is PriceHistoryEntry {
  if (!value || typeof value !== "object") return false;
  const e = value as Partial<PriceHistoryEntry>;
  return typeof e.id === "string" && typeof e.at === "string" && typeof e.itemId === "string";
}

function normalize(raw: PriceHistoryEntry): PriceHistoryEntry {
  return {
    ...raw,
    previousPrice:
      raw.previousPrice == null ? null : Number(raw.previousPrice),
    newPrice: Number(raw.newPrice) || 0,
    previousFxEgpPerUsd:
      raw.previousFxEgpPerUsd == null
        ? null
        : Number(raw.previousFxEgpPerUsd) || null,
    newFxEgpPerUsd:
      raw.newFxEgpPerUsd == null ? null : Number(raw.newFxEgpPerUsd) || null,
    sourceRef: raw.sourceRef?.trim() || null,
    reason: raw.reason?.trim() || null,
    effectiveTo: raw.effectiveTo?.trim() || null,
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, history, normalize);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isEntry, normalize);
  history = stored ?? [];
  if (!stored) persist();
}

function scheduleHydrate() {
  if (hydrated || hydrateScheduled || !canUseBrowserStorage()) return;
  hydrateScheduled = true;
  setTimeout(() => {
    applyStored();
    emit();
  }, 0);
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

export interface AppendPriceHistoryInput {
  priceListId: string;
  priceListCode: string;
  itemId: string;
  itemCode: string;
  previousPrice: number | null;
  newPrice: number;
  currency: PriceHistoryEntry["currency"];
  effectiveFrom: string;
  effectiveTo: string | null;
  source: PriceHistorySource;
  sourceRef?: string | null;
  reason?: string | null;
  summaryEn: string;
  summaryAr: string;
  previousFxEgpPerUsd?: number | null;
  newFxEgpPerUsd?: number | null;
}

/** Append-only — used by price-list / bulk / auto stores only. */
export function appendPriceHistory(input: AppendPriceHistoryInput): PriceHistoryEntry {
  ensureHydrated();
  const actor = currentActivityActor();
  const latestFx = getLatestExchangeRate()?.egpPerUsd ?? null;
  const entry = normalize({
    id: generatePrefixedId(
      "ph",
      history.map((h) => h.id),
    ),
    at: activityTimestampIso(),
    priceListId: input.priceListId,
    priceListCode: input.priceListCode,
    itemId: input.itemId,
    itemCode: input.itemCode,
    previousPrice: input.previousPrice,
    newPrice: input.newPrice,
    currency: input.currency,
    previousFxEgpPerUsd:
      input.previousFxEgpPerUsd !== undefined
        ? input.previousFxEgpPerUsd
        : latestFx,
    newFxEgpPerUsd:
      input.newFxEgpPerUsd !== undefined ? input.newFxEgpPerUsd : latestFx,
    effectiveFrom: input.effectiveFrom,
    effectiveTo: input.effectiveTo,
    source: input.source,
    sourceRef: input.sourceRef ?? null,
    reason: input.reason?.trim() || null,
    summaryEn: input.summaryEn,
    summaryAr: input.summaryAr,
    userId: actor.userId,
    userNameEn: actor.nameEn,
    userNameAr: actor.nameAr,
  });
  history = [entry, ...history.map(normalize)];
  persist();
  emit();
  return entry;
}

export function listPriceHistory(): readonly PriceHistoryEntry[] {
  ensureHydrated();
  return [...history].sort((a, b) => b.at.localeCompare(a.at));
}

export function filterPriceHistory(opts: {
  priceListId?: string;
  itemId?: string;
  source?: PriceHistorySource;
  fromIso?: string;
  toIso?: string;
}): readonly PriceHistoryEntry[] {
  return listPriceHistory().filter((row) => {
    if (opts.priceListId && row.priceListId !== opts.priceListId) return false;
    if (opts.itemId && row.itemId !== opts.itemId) return false;
    if (opts.source && row.source !== opts.source) return false;
    if (opts.fromIso && row.at < opts.fromIso) return false;
    if (opts.toIso && row.at > opts.toIso) return false;
    return true;
  });
}

const EMPTY_HISTORY: readonly PriceHistoryEntry[] = [];

export function usePriceHistory(): readonly PriceHistoryEntry[] {
  return useSyncExternalStore(subscribe, () => history, () => EMPTY_HISTORY);
}

export function __resetPriceHistoryStoreForTests(
  seed: readonly PriceHistoryEntry[] = [],
): void {
  history = seed.map(normalize);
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
