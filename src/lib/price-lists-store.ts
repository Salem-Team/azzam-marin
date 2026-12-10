"use client";

import { useSyncExternalStore } from "react";

import { activityTimestampIso } from "@/lib/activity-actor";
import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { getItemById, listItems } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { appendPriceHistory } from "@/lib/price-history-store";
import type {
  PriceList,
  PriceListFormValues,
  PriceListItem,
  PriceListStatus,
  PricingCurrency,
} from "@/types/pricing";

const STORAGE_KEY = "azzam-marine:price-lists:v1";

const SEED: readonly PriceList[] = [
  {
    id: "pl-001",
    code: "PL-RETAIL",
    nameEn: "Retail price list",
    nameAr: "قائمة أسعار التجزئة",
    currency: "USD",
    status: "active",
    items: [
      {
        itemId: "item-001",
        price: 17.5,
        currency: "USD",
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
      },
      {
        itemId: "item-002",
        price: 42,
        currency: "USD",
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
      },
    ],
    createdAt: "2026-01-01T08:00:00.000Z",
    updatedAt: "2026-01-01T08:00:00.000Z",
  },
  {
    id: "pl-002",
    code: "PL-EGP",
    nameEn: "Local EGP list",
    nameAr: "قائمة الجنيه المصري",
    currency: "EGP",
    status: "active",
    items: [
      {
        itemId: "item-001",
        price: 850,
        currency: "EGP",
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
      },
    ],
    createdAt: "2026-01-01T08:00:00.000Z",
    updatedAt: "2026-01-01T08:00:00.000Z",
  },
];

type Listener = () => void;
const listeners = new Set<Listener>();

let lists: readonly PriceList[] = SEED.map(normalizeList);
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isList(value: unknown): value is PriceList {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<PriceList>;
  return typeof p.id === "string" && typeof p.code === "string" && Array.isArray(p.items);
}

function normalizeItem(raw: PriceListItem): PriceListItem {
  return {
    itemId: raw.itemId,
    price: Number(raw.price) || 0,
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    effectiveFrom: raw.effectiveFrom || todayIsoDate(),
    effectiveTo: raw.effectiveTo?.trim() || null,
  };
}

function normalizeList(raw: PriceList): PriceList {
  return {
    ...raw,
    code: raw.code.trim().toUpperCase(),
    nameEn: raw.nameEn.trim(),
    nameAr: raw.nameAr.trim() || raw.nameEn.trim(),
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    status: raw.status === "inactive" ? "inactive" : "active",
    items: (raw.items ?? []).map(normalizeItem),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, lists, normalizeList);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isList, normalizeList);
  if (stored?.length) lists = stored;
  else {
    lists = SEED.map(normalizeList);
    persist();
  }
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

export function usePriceLists(): readonly PriceList[] {
  return useSyncExternalStore(subscribe, () => lists, () => SEED);
}

export function listPriceLists(): readonly PriceList[] {
  ensureHydrated();
  return lists.map((l) => normalizeList(l));
}

export function getPriceListById(id: string): PriceList | undefined {
  ensureHydrated();
  const found = lists.find((l) => l.id === id);
  return found ? normalizeList(found) : undefined;
}

export function getPriceListByCode(code: string): PriceList | undefined {
  ensureHydrated();
  const normalized = code.trim().toUpperCase();
  const found = lists.find((l) => l.code === normalized);
  return found ? normalizeList(found) : undefined;
}

export class PriceListError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "PriceListError";
  }
}

export function isPriceListCodeTaken(code: string, excludeId?: string): boolean {
  ensureHydrated();
  const normalized = code.trim().toUpperCase();
  if (!normalized) return false;
  return lists.some(
    (l) => l.code === normalized && (excludeId == null || l.id !== excludeId),
  );
}

function stampActivity(
  action: string,
  entityId: string,
  summaryEn: string,
  summaryAr: string,
) {
  logClientActivity({
    entityType: "price_list",
    entityId,
    action,
    summaryEn,
    summaryAr,
    createdAt: activityTimestampIso(),
  });
}

export function createPriceList(values: PriceListFormValues): PriceList {
  ensureHydrated();
  const code = values.code.trim().toUpperCase();
  if (!code || !values.nameEn.trim()) {
    throw new PriceListError("invalid-form");
  }
  if (isPriceListCodeTaken(code)) throw new PriceListError("duplicate-code");
  const ts = activityTimestampIso();
  const record = normalizeList({
    id: generatePrefixedId(
      "pl",
      lists.map((l) => l.id),
    ),
    code,
    nameEn: values.nameEn.trim(),
    nameAr: values.nameAr.trim() || values.nameEn.trim(),
    currency: values.currency,
    status: values.status,
    items: [],
    createdAt: ts,
    updatedAt: ts,
  });
  lists = [record, ...lists.map(normalizeList)];
  persist();
  emit();
  stampActivity(
    "create",
    record.id,
    `Price list ${record.code} created`,
    `تم إنشاء قائمة الأسعار ${record.code}`,
  );
  return record;
}

export function updatePriceList(
  id: string,
  values: Partial<PriceListFormValues>,
): PriceList {
  ensureHydrated();
  const existing = lists.find((l) => l.id === id);
  if (!existing) throw new PriceListError("not-found");
  const code = values.code?.trim().toUpperCase() ?? existing.code;
  if (values.code && isPriceListCodeTaken(code, id)) {
    throw new PriceListError("duplicate-code");
  }
  const updated = normalizeList({
    ...existing,
    code,
    nameEn: values.nameEn?.trim() ?? existing.nameEn,
    nameAr: values.nameAr?.trim() ?? existing.nameAr,
    currency: values.currency ?? existing.currency,
    status: values.status ?? existing.status,
    updatedAt: activityTimestampIso(),
  });
  lists = lists.map((l) => (l.id === id ? updated : normalizeList(l)));
  persist();
  emit();
  stampActivity(
    "update",
    id,
    `Price list ${updated.code} updated`,
    `تم تحديث قائمة الأسعار ${updated.code}`,
  );
  return updated;
}

export function setPriceListStatus(id: string, status: PriceListStatus): PriceList {
  return updatePriceList(id, { status });
}

export interface SetItemPriceOptions {
  skipHistory?: boolean;
  historySource?: import("@/types/pricing").PriceHistorySource;
  historySourceRef?: string | null;
  summaryEn?: string;
  summaryAr?: string;
}

export function setPriceListItemPrice(
  listId: string,
  itemId: string,
  price: number,
  currency: PricingCurrency,
  effectiveFrom: string,
  effectiveTo: string | null,
  options?: SetItemPriceOptions,
): PriceList {
  ensureHydrated();
  const list = lists.find((l) => l.id === listId);
  if (!list) throw new PriceListError("not-found");
  if (!Number.isFinite(price) || price < 0) throw new PriceListError("invalid-price");

  const catalog = getItemById(itemId) ?? listItems().find((i) => i.id === itemId);
  if (!catalog) throw new PriceListError("unknown-item");

  const existingLine = list.items.find((i) => i.itemId === itemId);
  const previousPrice = existingLine?.price ?? null;

  const line = normalizeItem({
    itemId,
    price: Math.round(price * 100) / 100,
    currency,
    effectiveFrom: effectiveFrom || todayIsoDate(),
    effectiveTo,
  });

  const nextItems = existingLine
    ? list.items.map((i) => (i.itemId === itemId ? line : normalizeItem(i)))
    : [...list.items.map(normalizeItem), line];

  const updated = normalizeList({
    ...list,
    items: nextItems,
    updatedAt: activityTimestampIso(),
  });

  lists = lists.map((l) => (l.id === listId ? updated : normalizeList(l)));
  persist();
  emit();

  if (!options?.skipHistory) {
    const source = options?.historySource ?? "price_list_manual";
    appendPriceHistory({
      priceListId: list.id,
      priceListCode: list.code,
      itemId,
      itemCode: catalog.itemCode,
      previousPrice,
      newPrice: line.price,
      currency: line.currency,
      effectiveFrom: line.effectiveFrom,
      effectiveTo: line.effectiveTo,
      source,
      sourceRef: options?.historySourceRef ?? null,
      summaryEn:
        options?.summaryEn ??
        `Price for ${catalog.itemCode} on ${list.code}: ${line.price} ${line.currency}`,
      summaryAr:
        options?.summaryAr ??
        `سعر ${catalog.itemCode} في ${list.code}: ${line.price} ${line.currency}`,
    });
    stampActivity(
      "price",
      listId,
      `Item ${catalog.itemCode} price set on ${list.code}`,
      `تعيين سعر الصنف ${catalog.itemCode} في ${list.code}`,
    );
  }

  return updated;
}

export function removePriceListItem(listId: string, itemId: string): PriceList {
  ensureHydrated();
  const list = lists.find((l) => l.id === listId);
  if (!list) throw new PriceListError("not-found");
  const line = list.items.find((i) => i.itemId === itemId);
  if (!line) throw new PriceListError("line-not-found");
  const catalog = getItemById(itemId);
  const updated = normalizeList({
    ...list,
    items: list.items.filter((i) => i.itemId !== itemId).map(normalizeItem),
    updatedAt: activityTimestampIso(),
  });
  lists = lists.map((l) => (l.id === listId ? updated : normalizeList(l)));
  persist();
  emit();
  if (catalog) {
    appendPriceHistory({
      priceListId: list.id,
      priceListCode: list.code,
      itemId,
      itemCode: catalog.itemCode,
      previousPrice: line.price,
      newPrice: line.price,
      currency: line.currency,
      effectiveFrom: line.effectiveFrom,
      effectiveTo: line.effectiveTo,
      source: "price_list_manual",
      sourceRef: null,
      summaryEn: `Removed ${catalog.itemCode} from ${list.code}`,
      summaryAr: `إزالة ${catalog.itemCode} من ${list.code}`,
    });
  }
  return updated;
}

export function deletePriceList(id: string): void {
  ensureHydrated();
  const list = lists.find((l) => l.id === id);
  if (!list) throw new PriceListError("not-found");
  lists = lists.filter((l) => l.id !== id).map(normalizeList);
  persist();
  emit();
  stampActivity(
    "delete",
    id,
    `Price list ${list.code} deleted`,
    `تم حذف قائمة الأسعار ${list.code}`,
  );
}

export function __resetPriceListsStoreForTests(
  seed: readonly PriceList[] = SEED,
): void {
  lists = seed.map(normalizeList);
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