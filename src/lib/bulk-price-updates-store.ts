"use client";

import { useSyncExternalStore } from "react";

import {
  activityTimestampIso,
  currentActivityActor,
} from "@/lib/activity-actor";
import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { getItemById } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  getPriceListById,
  setPriceListItemPrice,
} from "@/lib/price-lists-store";
import type {
  BulkPricePreviewLine,
  BulkPriceUpdateJob,
  BulkUpdateMode,
  PricingCurrency,
} from "@/types/pricing";

const STORAGE_KEY = "azzam-marine:bulk-price-updates:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let jobs: readonly BulkPriceUpdateJob[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isJob(value: unknown): value is BulkPriceUpdateJob {
  if (!value || typeof value !== "object") return false;
  const j = value as Partial<BulkPriceUpdateJob>;
  return typeof j.id === "string" && typeof j.priceListId === "string";
}

function normalizeJob(raw: BulkPriceUpdateJob): BulkPriceUpdateJob {
  return {
    ...raw,
    value: Number(raw.value) || 0,
    priceListCode: raw.priceListCode?.trim() ?? "",
    previewLines: (raw.previewLines ?? []).map((l) => ({
      ...l,
      previousPrice: Number(l.previousPrice) || 0,
      newPrice: Number(l.newPrice) || 0,
      currency: l.currency === "EGP" ? "EGP" : "USD",
    })),
    status:
      raw.status === "applied" || raw.status === "cancelled"
        ? raw.status
        : "preview",
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, jobs, normalizeJob);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isJob, normalizeJob);
  jobs = stored ?? [];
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

const EMPTY_JOBS: readonly BulkPriceUpdateJob[] = [];

export function useBulkPriceUpdateJobs(): readonly BulkPriceUpdateJob[] {
  return useSyncExternalStore(subscribe, () => jobs, () => EMPTY_JOBS);
}

export function listBulkPriceUpdateJobs(): readonly BulkPriceUpdateJob[] {
  ensureHydrated();
  return [...jobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function computeNewPrice(
  current: number,
  mode: BulkUpdateMode,
  value: number,
): number {
  if (mode === "percent") {
    return Math.round(current * (1 + value / 100) * 100) / 100;
  }
  return Math.round((current + value) * 100) / 100;
}

export function previewBulkPriceUpdate(input: {
  priceListId: string;
  mode: BulkUpdateMode;
  value: number;
  currency?: PricingCurrency;
  itemIds?: string[];
}): BulkPriceUpdateJob {
  ensureHydrated();
  const list = getPriceListById(input.priceListId);
  if (!list) throw new Error("list-not-found");
  const currency = input.currency ?? list.currency;
  const lines: BulkPricePreviewLine[] = [];
  const targets = input.itemIds?.length
    ? list.items.filter((i) => input.itemIds!.includes(i.itemId))
  : list.items;
  for (const row of targets) {
    if (row.currency !== currency) continue;
    const item = getItemById(row.itemId);
    if (item?.excludeFromFxReprice) continue;
    const newPrice = computeNewPrice(row.price, input.mode, input.value);
    lines.push({
      itemId: row.itemId,
      itemCode: item?.itemCode ?? row.itemId,
      previousPrice: row.price,
      newPrice: Math.max(0, newPrice),
      currency: row.currency,
    });
  }
  const job = normalizeJob({
    id: generatePrefixedId(
      "bpu",
      jobs.map((j) => j.id),
    ),
    priceListId: list.id,
    priceListCode: list.code,
    mode: input.mode,
    value: input.value,
    currency,
    status: "preview",
    createdAt: nowIso(),
    appliedAt: null,
    previewLines: lines,
  });
  jobs = [job, ...jobs.map(normalizeJob)];
  persist();
  emit();
  return job;
}

export function applyBulkPriceUpdate(jobId: string): BulkPriceUpdateJob {
  ensureHydrated();
  const job = jobs.find((j) => j.id === jobId);
  if (!job) throw new Error("job-not-found");
  if (job.status === "applied") throw new Error("already-applied");
  const listBefore = getPriceListById(job.priceListId);
  if (!listBefore) throw new Error("list-not-found");

  for (const line of job.previewLines) {
    const existing = listBefore.items.find((i) => i.itemId === line.itemId);
    setPriceListItemPrice(
      job.priceListId,
      line.itemId,
      line.newPrice,
      line.currency,
      existing?.effectiveFrom ?? todayIsoDate(),
      existing?.effectiveTo ?? null,
      {
        historySource: "bulk_update",
        historySourceRef: job.id,
        summaryEn: `Bulk ${job.mode} ${job.value}: ${line.itemCode} ${line.previousPrice} → ${line.newPrice}`,
        summaryAr: `تحديث جماعي ${job.mode} ${job.value}: ${line.itemCode} ${line.previousPrice} → ${line.newPrice}`,
      },
    );
  }

  const applied = normalizeJob({
    ...job,
    status: "applied",
    appliedAt: activityTimestampIso(),
  });
  jobs = jobs.map((j) => (j.id === jobId ? applied : normalizeJob(j)));
  persist();
  emit();

  const actor = currentActivityActor();
  logClientActivity({
    entityType: "bulk_price_update",
    entityId: job.id,
    action: "apply",
    summaryEn: `Bulk price update applied on ${listBefore.code} (${applied.previewLines.length} lines)`,
    summaryAr: `تم تطبيق التحديث الجماعي على ${listBefore.code} (${applied.previewLines.length} سطر)`,
    actor,
    createdAt: activityTimestampIso(),
  });

  return applied;
}

export function __resetBulkPriceUpdatesStoreForTests(
  seed: readonly BulkPriceUpdateJob[] = [],
): void {
  jobs = seed.map(normalizeJob);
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