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
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import {
  BULK_ROUNDINGS,
  computeBulkPreview,
  detectBulkDrift,
  EMPTY_SCOPE,
  EXCLUDE_REASONS,
  scopeIsComplete,
  signedValue,
  type BulkDirection,
  type BulkExcludedLine,
  type BulkJobActor,
  type BulkJobConfig,
  type BulkJobExclusions,
  type BulkJobScope,
  type BulkPriceUpdateJobRecord,
  type BulkRounding,
  type BulkScopeKind,
} from "@/lib/bulk-price-updates-overview";
import { getItemById, listItems } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  getPriceListById,
  setPriceListItemPrice,
} from "@/lib/price-lists-store";
import type {
  BulkPriceUpdateJob,
  BulkUpdateMode,
  PricingCurrency,
} from "@/types/pricing";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";
import { numberFormat } from "@/lib/intl-cache";

function fmtSummaryNumber(value: number, locale: "en" | "ar", digits: number): string {
  return numberFormat(locale === "ar" ? "ar-EG" : "en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
    numberingSystem: "latn",
  }).format(value);
}

/**
 * FE-17: price-history line for a bulk update. The Arabic text used the raw
 * mode token ("percent") and unformatted numbers.
 */
export function bulkPriceChangeSummary(
  locale: "en" | "ar",
  mode: BulkUpdateMode,
  value: number,
  itemCode: string,
  previousPrice: number,
  newPrice: number,
): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  const magnitude = fmtSummaryNumber(Math.abs(value), locale, 2);
  const change = mode === "percent" ? `${sign}${magnitude}%` : `${sign}${magnitude}`;
  const from = fmtSummaryNumber(previousPrice, locale, 2);
  const to = fmtSummaryNumber(newPrice, locale, 2);
  return locale === "ar"
    ? `تحديث جماعي (${mode === "percent" ? "نسبة" : "مبلغ ثابت"} ${change}): ${itemCode} ${from} ← ${to}`
    : `Bulk update (${mode === "percent" ? "percentage" : "fixed amount"} ${change}): ${itemCode} ${from} → ${to}`;
}

export type {
  BulkDirection,
  BulkJobActor,
  BulkJobConfig,
  BulkJobExclusions,
  BulkJobScope,
  BulkPriceUpdateJobRecord,
  BulkRounding,
  BulkScopeKind,
} from "@/lib/bulk-price-updates-overview";

const STORAGE_KEY = "azzam-marine:bulk-price-updates:v1";

export type BulkPriceUpdateErrorCode =
  | "list-not-found"
  | "job-not-found"
  | "already-applied"
  | "not-preview"
  | "invalid-value"
  | "incomplete-scope"
  | "no-lines"
  | "stale-preview";

export class BulkPriceUpdateError extends Error {
  constructor(public readonly code: BulkPriceUpdateErrorCode) {
    super(code);
    this.name = "BulkPriceUpdateError";
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();

let jobs: readonly BulkPriceUpdateJobRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isJob(value: unknown): value is BulkPriceUpdateJobRecord {
  if (!value || typeof value !== "object") return false;
  const j = value as Partial<BulkPriceUpdateJob>;
  return typeof j.id === "string" && typeof j.priceListId === "string";
}

const SCOPE_KINDS: readonly BulkScopeKind[] = ["all", "category", "brand", "item_type", "items", "unrecorded"];

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim() !== "") : [];
}

function normalizeActor(raw: unknown): BulkJobActor | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Partial<BulkJobActor>;
  if (typeof a.userId !== "string") return null;
  return {
    userId: a.userId,
    nameEn: a.nameEn ?? "",
    nameAr: a.nameAr ?? "",
    roleEn: a.roleEn ?? "",
    roleAr: a.roleAr ?? "",
  };
}

function actorSnapshot(): BulkJobActor {
  const a = currentActivityActor();
  return { userId: a.userId, nameEn: a.nameEn, nameAr: a.nameAr, roleEn: a.roleEn, roleAr: a.roleAr };
}

function normalizeScope(raw: unknown): BulkJobScope {
  if (!raw || typeof raw !== "object") return { ...EMPTY_SCOPE, kind: "unrecorded" };
  const s = raw as Partial<BulkJobScope>;
  return {
    kind: SCOPE_KINDS.includes(s.kind as BulkScopeKind) ? (s.kind as BulkScopeKind) : "unrecorded",
    categories: strings(s.categories) as BulkJobScope["categories"],
    brands: strings(s.brands),
    itemTypes: strings(s.itemTypes) as BulkJobScope["itemTypes"],
    itemIds: strings(s.itemIds),
  };
}

function normalizeExclusions(raw: unknown): BulkJobExclusions {
  if (!raw || typeof raw !== "object") {
    // Jobs stored before exclusions were configurable always skipped flagged items.
    return { itemIds: [], honorItemFlag: true, skipInactive: false };
  }
  const e = raw as Partial<BulkJobExclusions>;
  return {
    itemIds: strings(e.itemIds),
    honorItemFlag: e.honorItemFlag !== false,
    skipInactive: e.skipInactive === true,
  };
}

function normalizeExcluded(raw: unknown): BulkExcludedLine[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((l): l is BulkExcludedLine => Boolean(l) && typeof (l as BulkExcludedLine).itemId === "string")
    .map((l) => ({
      itemId: l.itemId,
      itemCode: l.itemCode ?? l.itemId,
      price: Number(l.price) || 0,
      currency: l.currency === "USD" ? "USD" : "EGP",
      reason: EXCLUDE_REASONS.includes(l.reason) ? l.reason : "manual",
    }));
}

function normalizeJob(input: BulkPriceUpdateJob | BulkPriceUpdateJobRecord): BulkPriceUpdateJobRecord {
  const raw = input as Partial<BulkPriceUpdateJobRecord> & BulkPriceUpdateJob;
  const value = Number(raw.value) || 0;
  const mode: BulkUpdateMode = raw.mode === "absolute" ? "absolute" : "percent";
  const currency: PricingCurrency = raw.currency === "USD" ? "USD" : "EGP";
  const direction: BulkDirection =
    raw.direction === "raise" || raw.direction === "lower" ? raw.direction : value < 0 ? "lower" : "raise";
  const magnitude = raw.magnitude != null && Number.isFinite(Number(raw.magnitude)) ? Math.abs(Number(raw.magnitude)) : Math.abs(value);
  const currencyFilter =
    raw.currencyFilter === "all" || raw.currencyFilter === "USD" || raw.currencyFilter === "EGP"
      ? mode === "absolute" && raw.currencyFilter === "all"
        ? currency
        : raw.currencyFilter
      : currency;
  return {
    id: raw.id,
    priceListId: raw.priceListId,
    priceListCode: raw.priceListCode?.trim() ?? "",
    mode,
    value: signedValue(direction, magnitude),
    currency,
    status: raw.status === "applied" || raw.status === "cancelled" ? raw.status : "preview",
    createdAt: raw.createdAt ?? activityTimestampIso(),
    appliedAt: raw.appliedAt ?? null,
    previewLines: (raw.previewLines ?? []).map((l) => ({
      ...l,
      itemCode: l.itemCode ?? l.itemId,
      previousPrice: Number(l.previousPrice) || 0,
      newPrice: Number(l.newPrice) || 0,
      currency: l.currency === "USD" ? "USD" : "EGP",
    })),
    direction,
    magnitude,
    currencyFilter,
    rounding: BULK_ROUNDINGS.includes(raw.rounding as BulkRounding) ? (raw.rounding as BulkRounding) : "none",
    scope: normalizeScope(raw.scope),
    exclusions: normalizeExclusions(raw.exclusions),
    excludedLines: normalizeExcluded(raw.excludedLines),
    reason: typeof raw.reason === "string" ? raw.reason.trim().slice(0, 300) : "",
    createdBy: normalizeActor(raw.createdBy),
    updatedAt: raw.updatedAt ?? raw.appliedAt ?? raw.createdAt ?? activityTimestampIso(),
    updatedBy: normalizeActor(raw.updatedBy),
    appliedBy: normalizeActor(raw.appliedBy),
    cancelledAt: raw.cancelledAt ?? null,
    cancelledBy: normalizeActor(raw.cancelledBy),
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

const EMPTY_JOBS: readonly BulkPriceUpdateJobRecord[] = [];

export function useBulkPriceUpdateJobs(): readonly BulkPriceUpdateJobRecord[] {
  return useSyncExternalStore(subscribe, () => jobs, () => EMPTY_JOBS);
}

function getHydratedSnapshot() {
  return hydrated;
}

/** True once stored jobs have been read (avoids a false "not found" on first paint). */
export function useBulkPriceUpdatesHydrated(): boolean {
  return useSyncExternalStore(subscribe, getHydratedSnapshot, () => false);
}

export function listBulkPriceUpdateJobs(): readonly BulkPriceUpdateJobRecord[] {
  ensureHydrated();
  return [...jobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getBulkPriceUpdateJob(id: string): BulkPriceUpdateJobRecord | undefined {
  ensureHydrated();
  return jobs.find((j) => j.id === id);
}

/* ─────────────────────────── Mutations ─────────────────────────── */

function catalogMap() {
  return new Map(listItems().map((i) => [i.id, i] as const));
}

function validateConfig(config: BulkJobConfig) {
  if (!Number.isFinite(config.magnitude) || config.magnitude <= 0) throw new BulkPriceUpdateError("invalid-value");
  if (config.mode === "percent" && config.direction === "lower" && config.magnitude >= 100) {
    throw new BulkPriceUpdateError("invalid-value");
  }
  if (!scopeIsComplete(config.scope)) throw new BulkPriceUpdateError("incomplete-scope");
}

function buildFromConfig(config: BulkJobConfig) {
  const list = getPriceListById(config.priceListId);
  if (!list) throw new BulkPriceUpdateError("list-not-found");
  validateConfig(config);
  const currencyFilter: PricingCurrency | "all" =
    config.mode === "absolute" && config.currency === "all" ? list.currency : config.currency;
  const normalized: BulkJobConfig = {
    ...config,
    currency: currencyFilter,
    reason: config.reason.trim().slice(0, 300),
    scope: {
      kind: config.scope.kind === "unrecorded" ? "all" : config.scope.kind,
      categories: config.scope.kind === "category" ? [...config.scope.categories] : [],
      brands: config.scope.kind === "brand" ? [...config.scope.brands] : [],
      itemTypes: config.scope.kind === "item_type" ? [...config.scope.itemTypes] : [],
      itemIds: config.scope.kind === "items" ? [...config.scope.itemIds] : [],
    },
    exclusions: { ...config.exclusions, itemIds: [...new Set(config.exclusions.itemIds)] },
  };
  const preview = computeBulkPreview(list, catalogMap(), normalized);
  return { list, normalized, preview };
}

function scopeSummaryEn(scope: BulkJobScope): string {
  switch (scope.kind) {
    case "category":
      return `categories ${scope.categories.join(", ")}`;
    case "brand":
      return `brands ${scope.brands.join(", ")}`;
    case "item_type":
      return `product types ${scope.itemTypes.join(", ")}`;
    case "items":
      return `${scope.itemIds.length} selected items`;
    default:
      return "all lines";
  }
}

function changeLabel(job: Pick<BulkPriceUpdateJobRecord, "mode" | "value" | "currencyFilter" | "currency">): string {
  const sign = job.value > 0 ? "+" : "";
  return job.mode === "percent"
    ? `${sign}${job.value}%`
    : `${sign}${job.value} ${job.currencyFilter === "all" ? job.currency : job.currencyFilter}`;
}

/** Create a job in `preview` status from a full configuration (TA-30-02…07). */
export function createBulkPriceUpdateJob(config: BulkJobConfig): BulkPriceUpdateJobRecord {
  ensureHydrated();
  const { list, normalized, preview } = buildFromConfig(config);
  const at = activityTimestampIso();
  const actor = actorSnapshot();
  const job = normalizeJob({
    id: generatePrefixedId(
      "bpu",
      jobs.map((j) => j.id),
    ),
    priceListId: list.id,
    priceListCode: list.code,
    mode: normalized.mode,
    value: signedValue(normalized.direction, normalized.magnitude),
    currency: normalized.currency === "all" ? list.currency : normalized.currency,
    status: "preview",
    createdAt: at,
    appliedAt: null,
    previewLines: preview.lines,
    direction: normalized.direction,
    magnitude: normalized.magnitude,
    currencyFilter: normalized.currency,
    rounding: normalized.rounding,
    scope: normalized.scope,
    exclusions: normalized.exclusions,
    excludedLines: preview.excluded,
    reason: normalized.reason,
    createdBy: actor,
    updatedAt: at,
    updatedBy: actor,
    appliedBy: null,
    cancelledAt: null,
    cancelledBy: null,
  });
  jobs = [job, ...jobs];
  persist();
  emit();
  logClientActivity({
    entityType: "bulk_price_update",
    entityId: job.id,
    action: "create",
    summaryEn: `Bulk price update ${job.id} prepared on ${list.code}: ${changeLabel(job)} on ${scopeSummaryEn(job.scope)} (${job.previewLines.length} lines, ${job.excludedLines.length} excluded)`,
    summaryAr: `تجهيز تحديث جماعي ${job.id} على ${list.code}: ${changeLabel(job)} (${job.previewLines.length} سطر، ${job.excludedLines.length} مستثنى)`,
    actor: currentActivityActor(),
    createdAt: at,
  });
  return job;
}

/** Edit a job that is still in preview — recomputes every line from live prices. */
export function updateBulkPriceUpdateJob(id: string, config: BulkJobConfig): BulkPriceUpdateJobRecord {
  ensureHydrated();
  const current = jobs.find((j) => j.id === id);
  if (!current) throw new BulkPriceUpdateError("job-not-found");
  if (current.status !== "preview") throw new BulkPriceUpdateError("not-preview");
  const { list, normalized, preview } = buildFromConfig(config);
  const at = activityTimestampIso();
  const updated = normalizeJob({
    ...current,
    priceListId: list.id,
    priceListCode: list.code,
    mode: normalized.mode,
    value: signedValue(normalized.direction, normalized.magnitude),
    currency: normalized.currency === "all" ? list.currency : normalized.currency,
    previewLines: preview.lines,
    direction: normalized.direction,
    magnitude: normalized.magnitude,
    currencyFilter: normalized.currency,
    rounding: normalized.rounding,
    scope: normalized.scope,
    exclusions: normalized.exclusions,
    excludedLines: preview.excluded,
    reason: normalized.reason,
    updatedAt: at,
    updatedBy: actorSnapshot(),
  });
  jobs = jobs.map((j) => (j.id === id ? updated : j));
  persist();
  emit();
  logClientActivity({
    entityType: "bulk_price_update",
    entityId: id,
    action: "update",
    summaryEn: `Bulk price update ${id} edited: ${changeLabel(updated)} on ${list.code} (${updated.previewLines.length} lines, ${updated.excludedLines.length} excluded)`,
    summaryAr: `تعديل التحديث الجماعي ${id}: ${changeLabel(updated)} على ${list.code} (${updated.previewLines.length} سطر، ${updated.excludedLines.length} مستثنى)`,
    actor: currentActivityActor(),
    createdAt: at,
    detailBefore: JSON.stringify({ value: current.value, mode: current.mode, lines: current.previewLines.length }),
    detailAfter: JSON.stringify({ value: updated.value, mode: updated.mode, lines: updated.previewLines.length }),
  });
  return updated;
}

/** Re-read live list prices for a preview job (same configuration). */
export function refreshBulkPriceUpdateJob(id: string): BulkPriceUpdateJobRecord {
  ensureHydrated();
  const current = jobs.find((j) => j.id === id);
  if (!current) throw new BulkPriceUpdateError("job-not-found");
  if (current.status !== "preview") throw new BulkPriceUpdateError("not-preview");
  return updateBulkPriceUpdateJob(id, {
    priceListId: current.priceListId,
    mode: current.mode,
    direction: current.direction,
    magnitude: current.magnitude,
    currency: current.currencyFilter,
    rounding: current.rounding,
    scope: current.scope.kind === "unrecorded" ? { ...current.scope, kind: "all" } : current.scope,
    exclusions: current.exclusions,
    reason: current.reason,
  });
}

/** Legacy entry point (kept for callers/tests): percent or absolute on a list, optional item set. */
export function previewBulkPriceUpdate(input: {
  priceListId: string;
  mode: BulkUpdateMode;
  value: number;
  currency?: PricingCurrency;
  itemIds?: string[];
}): BulkPriceUpdateJobRecord {
  ensureHydrated();
  const list = getPriceListById(input.priceListId);
  if (!list) throw new BulkPriceUpdateError("list-not-found");
  return createBulkPriceUpdateJob({
    priceListId: input.priceListId,
    mode: input.mode,
    direction: input.value < 0 ? "lower" : "raise",
    magnitude: Math.abs(input.value),
    currency: input.currency ?? list.currency,
    rounding: "none",
    scope: input.itemIds?.length ? { ...EMPTY_SCOPE, kind: "items", itemIds: input.itemIds } : { ...EMPTY_SCOPE },
    exclusions: { itemIds: [], honorItemFlag: true, skipInactive: false },
    reason: "",
  });
}

/** Lines whose live price moved since the preview was built (must refresh before applying). */
export function bulkPriceUpdateDrift(jobId: string): string[] {
  const job = getBulkPriceUpdateJob(jobId);
  if (!job) return [];
  return detectBulkDrift(job, getPriceListById(job.priceListId));
}

/**
 * Commit a preview job (§29 — only after the user confirms in the UI).
 * Every price write goes through `setPriceListItemPrice` → price history `bulk_update`.
 */
export function applyBulkPriceUpdate(jobId: string): BulkPriceUpdateJobRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const job = jobs.find((j) => j.id === jobId);
    if (!job) throw new BulkPriceUpdateError("job-not-found");
    if (job.status === "applied") throw new BulkPriceUpdateError("already-applied");
    if (job.status !== "preview") throw new BulkPriceUpdateError("not-preview");
    const listBefore = getPriceListById(job.priceListId);
    if (!listBefore) throw new BulkPriceUpdateError("list-not-found");
    if (job.previewLines.length === 0) throw new BulkPriceUpdateError("no-lines");
    if (detectBulkDrift(job, listBefore).length > 0) throw new BulkPriceUpdateError("stale-preview");
  
    const reasonEn = job.reason ? ` · Reason: ${job.reason}` : "";
    const reasonAr = job.reason ? ` · السبب: ${job.reason}` : "";
    for (const line of job.previewLines) {
      if (!getItemById(line.itemId)) continue;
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
          summaryEn: bulkPriceChangeSummary("en", job.mode, job.value, line.itemCode, line.previousPrice, line.newPrice) + reasonEn,
          summaryAr: bulkPriceChangeSummary("ar", job.mode, job.value, line.itemCode, line.previousPrice, line.newPrice) + reasonAr,
        },
      );
    }
  
    const at = activityTimestampIso();
    const actor = actorSnapshot();
    const applied = normalizeJob({
      ...job,
      status: "applied",
      appliedAt: at,
      appliedBy: actor,
      updatedAt: at,
      updatedBy: actor,
    });
    jobs = jobs.map((j) => (j.id === jobId ? applied : j));
    persist();
    emit();
  
    logClientActivity({
      entityType: "bulk_price_update",
      entityId: job.id,
      action: "apply",
      summaryEn: `Bulk price update applied on ${listBefore.code} (${applied.previewLines.length} lines)`,
      summaryAr: `تم تطبيق التحديث الجماعي على ${listBefore.code} (${applied.previewLines.length} سطر)`,
      actor: currentActivityActor(),
      createdAt: at,
    });
  
    return applied;
  });
}

/** Cancel a preview job — no prices are written. */
export function cancelBulkPriceUpdate(jobId: string): BulkPriceUpdateJobRecord {
  ensureHydrated();
  const job = jobs.find((j) => j.id === jobId);
  if (!job) throw new BulkPriceUpdateError("job-not-found");
  if (job.status !== "preview") throw new BulkPriceUpdateError("not-preview");
  const at = activityTimestampIso();
  const actor = actorSnapshot();
  const cancelled = normalizeJob({
    ...job,
    status: "cancelled",
    cancelledAt: at,
    cancelledBy: actor,
    updatedAt: at,
    updatedBy: actor,
  });
  jobs = jobs.map((j) => (j.id === jobId ? cancelled : j));
  persist();
  emit();
  logClientActivity({
    entityType: "bulk_price_update",
    entityId: job.id,
    action: "cancel",
    summaryEn: `Bulk price update ${job.id} cancelled on ${job.priceListCode} — no prices changed`,
    summaryAr: `إلغاء التحديث الجماعي ${job.id} على ${job.priceListCode} — لم تتغير أي أسعار`,
    actor: currentActivityActor(),
    createdAt: at,
  });
  return cancelled;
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

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(STORAGE_KEY, reloadFromStorageForTransaction);
