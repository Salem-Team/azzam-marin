"use client";

import { useSyncExternalStore } from "react";
import {
  getBrowserLocalStorage,
  nextPrefixedNumber,
  retirePrefixedId,
  scheduleStoreEmit,
} from "@/lib/browser-entity-store";

import { CATALOG_ITEMS } from "@/config/mock-catalog";
import {
  activityTimestampIso,
  currentActivityActor,
} from "@/lib/activity-actor";
import { itemHasInventoryHistory } from "@/lib/inventory-stock-store";
import {
  loadItemsFromStorage,
  normalizeCatalogItem,
  saveItemsToStorage,
  ITEMS_STORAGE_KEY,
} from "@/lib/items/item-persist";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  CatalogItem,
  ExchangeRateSourceId,
  ItemActivityEntry,
  ItemFormValues,
  ItemPriceHistoryEntry,
  ItemStatusId,
  StockCostKind,
  StockCostOverrides,
} from "@/types/catalog";
import { registerStorageReloader } from "@/lib/storage-transaction";

type Listener = () => void;
type AfterItemUpdateHook = (item: CatalogItem) => void;

const listeners = new Set<Listener>();
const afterItemUpdateHooks: AfterItemUpdateHook[] = [];

/** Register a cascade hook (e.g. spare-part spine sync). Avoids circular imports. */
export function registerAfterItemUpdate(hook: AfterItemUpdateHook): void {
  afterItemUpdateHooks.push(hook);
}

/**
 * Frontend item catalog with localStorage persistence.
 * Seeded from CATALOG_ITEMS; user edits survive refresh.
 * Not a multi-user production database / inventory ledger.
 */
const SERVER_ITEMS: readonly CatalogItem[] =
  CATALOG_ITEMS.map(normalizeCatalogItem);
let items: readonly CatalogItem[] = SERVER_ITEMS;
let hydrated = false;
let hydrateScheduled = false;
let lastPersistError: string | null = null;

function emit() {
  for (const listener of listeners) listener();
}

function canUseBrowserStorage(): boolean {
  try {
    return getBrowserLocalStorage() != null;
  } catch {
    return false;
  }
}

function persist() {
  const result = saveItemsToStorage(items);
  lastPersistError = result.ok ? null : result.error;
}

function cloneItem(item: CatalogItem): CatalogItem {
  return normalizeCatalogItem(item);
}

function applyStoredCatalog() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadItemsFromStorage();
  if (stored !== null) {
    // Includes legitimate empty catalogs — never re-seed over saved [].
    items = stored.map(cloneItem);
  } else {
    items = CATALOG_ITEMS.map(cloneItem);
    persist();
  }
}

function scheduleHydrate() {
  if (hydrated || hydrateScheduled || !canUseBrowserStorage()) return;
  hydrateScheduled = true;
  /**
   * Use a macrotask (not queueMicrotask). Microtasks can run while React is still
   * hydrating; flipping `hydrated` then changes loading → table text and triggers
   * React #418. setTimeout(0) runs after the hydration commit.
   */
  setTimeout(() => {
    applyStoredCatalog();
    emit();
  }, 0);
}

function ensureHydrated() {
  if (hydrated || !canUseBrowserStorage()) return;
  applyStoredCatalog();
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

function getSnapshot(): readonly CatalogItem[] {
  return items;
}

function getServerSnapshot(): readonly CatalogItem[] {
  return SERVER_ITEMS;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseNum(raw: string, fallback = 0): number {
  const t = raw.trim();
  if (!t) return fallback;
  const n = Number(t);
  return Number.isFinite(n) ? n : fallback;
}

function parseOptionalNum(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function pushActivity(
  list: readonly ItemActivityEntry[],
  entry: Omit<ItemActivityEntry, "id" | "at"> & { at?: string },
): ItemActivityEntry[] {
  const actor = currentActivityActor();
  return [
    {
      id: `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      at: entry.at ?? activityTimestampIso(),
      action: entry.action,
      summaryEn: entry.summaryEn,
      summaryAr: entry.summaryAr,
      actorUserId: entry.actorUserId ?? actor.userId,
      actorNameEn: entry.actorNameEn ?? actor.nameEn,
      actorNameAr: entry.actorNameAr ?? actor.nameAr,
      actorRoleEn: entry.actorRoleEn ?? actor.roleEn,
      actorRoleAr: entry.actorRoleAr ?? actor.roleAr,
    },
    ...list,
  ].slice(0, 80);
}

export function generateItemId(
  existing: readonly CatalogItem[] = items,
): string {
  const ids = new Set(existing.map((i) => i.id));
  let n = nextPrefixedNumber("item", ids); // AM-12: never re-issue a deleted id
  let id = `item-${String(n).padStart(3, "0")}`;
  while (ids.has(id)) {
    n += 1;
    id = `item-${String(n).padStart(3, "0")}`;
  }
  return id;
}

export function generateItemCode(
  existing: readonly CatalogItem[] = items,
): string {
  let max = 0;
  for (const item of existing) {
    const m = /^ITM-(\d+)$/i.exec(item.itemCode.trim());
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `ITM-${String(max + 1).padStart(4, "0")}`;
}

/** Internal company barcode prefix (EAN-13-style numeric, matches seed catalog). */
const BARCODE_PREFIX = "6221001";

/**
 * Allocate the next unique numeric barcode for a new/edited item.
 * Uses existing catalog barcodes under the company prefix when present.
 */
export function generateItemBarcode(
  existing: readonly CatalogItem[] = items,
): string {
  let max = 0;
  for (const item of existing) {
    const raw = item.barcode?.trim() ?? "";
    if (!raw.startsWith(BARCODE_PREFIX) || !/^\d+$/.test(raw)) continue;
    const suffix = Number(raw.slice(BARCODE_PREFIX.length));
    if (Number.isFinite(suffix)) max = Math.max(max, suffix);
  }
  return `${BARCODE_PREFIX}${String(max + 1).padStart(6, "0")}`;
}

export function isItemCodeTaken(
  code: string,
  exceptId?: string,
): boolean {
  ensureHydrated();
  const normalized = code.trim().toUpperCase();
  return items.some(
    (i) =>
      i.itemCode.trim().toUpperCase() === normalized &&
      i.id !== exceptId,
  );
}

export function isBarcodeTaken(
  barcode: string,
  exceptId?: string,
): boolean {
  ensureHydrated();
  const normalized = barcode.trim();
  if (!normalized) return false;
  return items.some(
    (i) =>
      (i.barcode?.trim() ?? "") === normalized && i.id !== exceptId,
  );
}

export function getLastItemPersistError(): string | null {
  return lastPersistError;
}

export function useItems(): readonly CatalogItem[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useItemsHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hydrated,
    () => false,
  );
}

export function getItemByCode(itemCode: string): CatalogItem | undefined {
  ensureHydrated();
  const code = itemCode.trim().toUpperCase();
  return items.find((i) => i.itemCode.trim().toUpperCase() === code);
}

/**
 * Read-only lookup against the in-memory catalog. Does not force localStorage
 * hydrate — safe during React render when the tree already uses `useItems()`.
 * Imperative callers that need persisted data should call `listItems()` first.
 */
export function getItemById(id: string): CatalogItem | undefined {
  return items.find((i) => i.id === id);
}

export function listItems(): readonly CatalogItem[] {
  ensureHydrated();
  return items;
}

export function itemToFormValues(item: CatalogItem): ItemFormValues {
  return {
    itemCode: item.itemCode,
    nameEn: item.nameEn,
    nameAr: item.nameAr,
    descriptionEn: item.descriptionEn,
    descriptionAr: item.descriptionAr,
    itemType: item.itemType,
    mainCategory: item.mainCategory,
    subCategoryEn: item.subCategoryEn,
    subCategoryAr: item.subCategoryAr,
    manufacturer: item.manufacturer,
    countryCode: item.countryCode,
    countryOfOrigin: item.countryOfOrigin,
    oemNumber: item.oemNumber ?? "",
    partNumber: item.partNumber ?? "",
    relatedEngineType: item.relatedEngineType ?? "",
    unitOfMeasure: item.unitOfMeasure,
    barcode: item.barcode ?? "",
    serialTracked: item.serialTracked,
    minStock: String(item.minStock),
    costUsd: String(item.costUsd),
    costEgp: item.costEgp != null ? String(item.costEgp) : "",
    sellUsd: String(item.sellUsd),
    sellEgp: String(item.sellEgp),
    targetMarginPct: String(item.targetMarginPct),
    exchangeRate: String(item.exchangeRate),
    exchangeRateSource: item.exchangeRateSource,
    excludeFromFxReprice: Boolean(item.excludeFromFxReprice),
    status: item.status,
  };
}

function fromForm(
  values: ItemFormValues,
  existing?: CatalogItem,
): CatalogItem {
  const today = todayIso();
  const costUsd = parseNum(values.costUsd);
  const sellUsd = parseNum(values.sellUsd);
  const sellEgp = parseNum(values.sellEgp);
  const margin = parseNum(values.targetMarginPct);
  const fx = parseNum(values.exchangeRate, existing?.exchangeRate ?? 48.5);
  const costEgp = parseOptionalNum(values.costEgp);

  let priceHistory = [...(existing?.priceHistory ?? [])];
  let activity = [...(existing?.activity ?? [])];
  let priceUpdatedAt = existing?.priceUpdatedAt ?? today;
  const rateSource = values.exchangeRateSource as ExchangeRateSourceId;
  const minStock = Math.max(0, Math.round(parseNum(values.minStock)));
  const itemCode = values.itemCode.trim().toUpperCase();
  const nameAr = values.nameAr.trim();
  const nameEn = values.nameEn.trim() || nameAr;
  const descriptionEn = values.descriptionEn.trim();
  const descriptionAr = values.descriptionAr.trim();
  const subCategoryEn = values.subCategoryEn.trim();
  const subCategoryAr = values.subCategoryAr.trim();
  const manufacturer = values.manufacturer.trim();
  const countryCode = values.countryCode.trim();
  const countryOfOrigin =
    values.countryOfOrigin.trim() || values.countryCode;
  const oemNumber = values.oemNumber.trim() || null;
  const partNumber = values.partNumber.trim() || null;
  const relatedEngineType = values.relatedEngineType.trim() || null;
  const unitOfMeasure = values.unitOfMeasure.trim() || "PCS";
  const barcode = values.barcode.trim() || null;

  const pricingChanged = Boolean(
    existing &&
      (existing.costUsd !== costUsd ||
        existing.costEgp !== costEgp ||
        existing.sellUsd !== sellUsd ||
        existing.sellEgp !== sellEgp ||
        existing.exchangeRate !== fx ||
        existing.targetMarginPct !== margin ||
        existing.exchangeRateSource !== rateSource),
  );

  const masterChanged = Boolean(
    existing &&
      (existing.itemCode !== itemCode ||
        existing.nameEn !== nameEn ||
        existing.nameAr !== nameAr ||
        existing.descriptionEn !== descriptionEn ||
        existing.descriptionAr !== descriptionAr ||
        existing.itemType !== values.itemType ||
        existing.mainCategory !== values.mainCategory ||
        existing.subCategoryEn !== subCategoryEn ||
        existing.subCategoryAr !== subCategoryAr ||
        existing.manufacturer !== manufacturer ||
        existing.countryCode !== countryCode ||
        existing.countryOfOrigin !== countryOfOrigin ||
        existing.oemNumber !== oemNumber ||
        existing.partNumber !== partNumber ||
        existing.relatedEngineType !== relatedEngineType ||
        existing.unitOfMeasure !== unitOfMeasure ||
        existing.barcode !== barcode ||
        existing.serialTracked !== values.serialTracked ||
        existing.minStock !== minStock ||
        Boolean(existing.excludeFromFxReprice) !==
          Boolean(values.excludeFromFxReprice) ||
        existing.status !== values.status),
  );

  if (pricingChanged && existing) {
    const entry: ItemPriceHistoryEntry = {
      id: `ph-${Date.now().toString(36)}`,
      at: today,
      costUsd,
      costEgp,
      sellUsd,
      sellEgp,
      targetMarginPct: margin,
      exchangeRate: fx,
      exchangeRateSource: rateSource,
      reasonEn: "Manual price update",
      reasonAr: "تحديث سعر يدوي",
    };
    priceHistory = [entry, ...priceHistory].slice(0, 50);
    priceUpdatedAt = today;
    activity = pushActivity(activity, {
      action: "price",
      summaryEn: `Price updated (EGP sell ${sellEgp})`,
      summaryAr: `تم تحديث السعر (بيع ${sellEgp} ج.م)`,
    });
  }

  if (!existing) {
    activity = pushActivity(activity, {
      action: "create",
      summaryEn: "Item created",
      summaryAr: "تم إنشاء الصنف",
    });
  } else if (masterChanged && !pricingChanged) {
    activity = pushActivity(activity, {
      action: "update",
      summaryEn: "Item master data updated",
      summaryAr: "تم تحديث بيانات الصنف",
    });
  }

  /** No-op save: keep timestamps/history untouched. */
  if (existing && !masterChanged && !pricingChanged) {
    return cloneItem(existing);
  }

  return normalizeCatalogItem({
    id: existing?.id ?? generateItemId(),
    itemCode,
    nameEn,
    nameAr,
    descriptionEn,
    descriptionAr,
    itemType: values.itemType,
    mainCategory: values.mainCategory,
    subCategoryEn,
    subCategoryAr,
    manufacturer,
    countryOfOrigin,
    countryCode,
    oemNumber,
    partNumber,
    relatedEngineType,
    unitOfMeasure,
    barcode,
    serialTracked: values.serialTracked,
    imageSrc: existing?.imageSrc ?? null,
    costUsd,
    costEgp,
    sellUsd,
    sellEgp,
    sellPrices: existing?.sellPrices ?? null,
    targetMarginPct: margin,
    exchangeRate: fx,
    exchangeRateSource: rateSource,
    excludeFromFxReprice: Boolean(values.excludeFromFxReprice),
    lastLandedCostUsd: existing?.lastLandedCostUsd ?? null,
    lastLandedCostAt: existing?.lastLandedCostAt ?? null,
    lastLandedShipmentId: existing?.lastLandedShipmentId ?? null,
    lastLandedImportCostId: existing?.lastLandedImportCostId ?? null,
    priceUpdatedAt,
    status: values.status,
    minStock,
    qtyOnHand: existing?.qtyOnHand ?? 0,
    createdAt: existing?.createdAt ?? today,
    updatedAt: today,
    priceHistory,
    activity,
  });
}

function assertPersistOk(): void {
  if (lastPersistError) {
    throw new Error(`persist-failed:${lastPersistError}`);
  }
}

export function createItem(values: ItemFormValues): CatalogItem {
  ensureHydrated();
  if (isItemCodeTaken(values.itemCode)) {
    throw new Error("duplicate-code");
  }
  const record = fromForm(values);
  const previous = items;
  items = [record, ...items.map(cloneItem)];
  persist();
  if (lastPersistError) {
    items = previous;
    emit();
    assertPersistOk();
  }
  emit();
  logClientActivity({
    entityType: "item",
    entityId: record.id,
    action: "create",
    summaryEn: `Created item ${record.itemCode}`,
    summaryAr: `تم إنشاء الصنف ${record.itemCode}`,
  });
  return record;
}

/** Append a local activity row on an item (e.g. document attach/remove). */
export function appendItemActivityEntry(
  itemId: string,
  entry: Omit<ItemActivityEntry, "id" | "at"> & { at?: string },
): CatalogItem | null {
  ensureHydrated();
  const existing = getItemById(itemId);
  if (!existing) return null;
  const next = normalizeCatalogItem({
    ...existing,
    activity: pushActivity(existing.activity ?? [], entry),
    updatedAt: activityTimestampIso(),
  });
  items = items.map((i) => (i.id === existing.id ? next : cloneItem(i)));
  persist();
  emit();
  return next;
}

/**
 * Item fields whose old / new values go into the audit log. Cost, landed cost
 * and target margin are left out: cost is hidden from some roles (cost
 * visibility, AM-23), and the audit log is not filtered by role.
 */
const AUDITED_ITEM_FIELDS = [
  "itemCode", "nameEn", "nameAr", "descriptionEn", "descriptionAr", "itemType",
  "mainCategory", "subCategoryEn", "subCategoryAr", "manufacturer", "countryCode",
  "oemNumber", "partNumber", "relatedEngineType", "unitOfMeasure", "barcode",
  "serialTracked", "sellUsd", "sellEgp", "exchangeRate", "excludeFromFxReprice",
  "status", "minStock",
] as const satisfies readonly (keyof CatalogItem)[];

type AuditedItemField = (typeof AUDITED_ITEM_FIELDS)[number];

function changedAuditFields(before: CatalogItem, after: CatalogItem): AuditedItemField[] {
  return AUDITED_ITEM_FIELDS.filter((f) => (before[f] ?? null) !== (after[f] ?? null));
}

function auditSnapshot(item: CatalogItem, fields: readonly AuditedItemField[]): string {
  return JSON.stringify(Object.fromEntries(fields.map((f) => [f, item[f] ?? null])));
}

export function updateItem(
  id: string,
  values: ItemFormValues,
): CatalogItem | undefined {
  ensureHydrated();
  const existing = items.find((i) => i.id === id);
  if (!existing) return undefined;
  if (isItemCodeTaken(values.itemCode, id)) {
    throw new Error("duplicate-code");
  }
  const next = fromForm(values, existing);
  const previous = items;
  items = items.map((i) => (i.id === id ? next : cloneItem(i)));
  persist();
  if (lastPersistError) {
    items = previous;
    emit();
    assertPersistOk();
  }
  emit();
  // F16: Annex §34 "add or edit item", with old / new values of the fields that changed.
  const changed = changedAuditFields(existing, next);
  logClientActivity({
    entityType: "item",
    entityId: id,
    action: "update",
    summaryEn: `Updated item ${next.itemCode}`,
    summaryAr: `تم تعديل الصنف ${next.itemCode}`,
    detailBefore: changed.length ? auditSnapshot(existing, changed) : null,
    detailAfter: changed.length ? auditSnapshot(next, changed) : null,
  });
  for (const hook of afterItemUpdateHooks) {
    try {
      hook(next);
    } catch {
      /* ignore cascade persist race in demo store */
    }
  }
  return next;
}

function statusActivity(status: ItemStatusId): Omit<ItemActivityEntry, "id" | "at"> {
  return {
    action: "status",
    summaryEn:
      status === "active" ? "Item activated" : `Item set to ${status}`,
    summaryAr:
      status === "active"
        ? "تم تنشيط الصنف"
        : status === "inactive"
          ? "تم إلغاء تنشيط الصنف"
          : "تم إيقاف الصنف",
  };
}

export function setItemStatus(
  id: string,
  status: ItemStatusId,
): CatalogItem | undefined {
  ensureHydrated();
  const existing = items.find((i) => i.id === id);
  if (!existing) return undefined;
  if (existing.status === status) return cloneItem(existing);
  const activity = pushActivity(existing.activity ?? [], statusActivity(status));
  const next = cloneItem({
    ...existing,
    status,
    updatedAt: todayIso(),
    activity,
  });
  const previous = items;
  items = items.map((i) => (i.id === id ? next : cloneItem(i)));
  persist();
  if (lastPersistError) {
    items = previous;
    emit();
    assertPersistOk();
  }
  emit();
  return next;
}

/** Permanent remove from the local catalog (frontend store). */
export function deleteItem(id: string): boolean {
  ensureHydrated();
  const existing = items.find((i) => i.id === id);
  if (!existing) return false;

  // Store-level stock guard. Document / record references are checked by
  // `deleteItemChecked` (item-delete.ts) — importing those stores here would
  // create a module-init cycle (spare-parts-store registers hooks on this one).
  const history = itemHasInventoryHistory(id);
  if (history.hasBalances) throw new Error("has-stock");
  if (history.hasMovements) throw new Error("has-movements");

  const code = existing.itemCode;
  const previous = items;
  items = items.filter((i) => i.id !== id).map(cloneItem);
  retirePrefixedId(id); // AM-12
  persist();
  if (lastPersistError) {
    items = previous;
    emit();
    assertPersistOk();
  }
  emit();
  try {
    logClientActivity({
      entityType: "item",
      entityId: id,
      action: "delete",
      summaryEn: `Deleted item ${code}`,
      summaryAr: `تم حذف الصنف ${code}`,
    });
  } catch {
    /* activity must not abort delete */
  }
  // Cascade relationship + image cleanup (lazy imports avoid circular init).
  void import("@/lib/item-suppliers-store").then(({ removeLinksForItem }) => {
    try {
      removeLinksForItem(id);
    } catch {
      /* ignore cascade persist race in demo store */
    }
  });
  void import("@/lib/items/item-images").then(({ removeItemImageBlob }) => {
    void removeItemImageBlob(id);
  });
  return true;
}

/** Update primary image reference only (blob lives in IndexedDB when marker). */
export function setItemImageSrc(
  id: string,
  imageSrc: string | null,
): CatalogItem | undefined {
  ensureHydrated();
  const existing = items.find((i) => i.id === id);
  if (!existing) return undefined;
  if (existing.imageSrc === imageSrc) return cloneItem(existing);
  const next = cloneItem({
    ...existing,
    imageSrc,
    updatedAt: todayIso(),
    activity: pushActivity(existing.activity ?? [], {
      action: "update",
      summaryEn: imageSrc ? "Item image updated" : "Item image removed",
      summaryAr: imageSrc ? "تم تحديث صورة الصنف" : "تم إزالة صورة الصنف",
    }),
  });
  const previous = items;
  items = items.map((i) => (i.id === id ? next : cloneItem(i)));
  persist();
  if (lastPersistError) {
    items = previous;
    emit();
    assertPersistOk();
  }
  emit();
  return next;
}

/** DEC-TA3-D03 — set the item's foreign list prices (EUR / GBP / TRY); empty clears one. */
export function setItemForeignPrices(
  id: string,
  prices: Partial<Record<"EUR" | "GBP" | "TRY", number | null>>,
): CatalogItem | undefined {
  ensureHydrated();
  const existing = items.find((i) => i.id === id);
  if (!existing) return undefined;
  const merged: Partial<Record<"EUR" | "GBP" | "TRY", number>> = {};
  for (const code of ["EUR", "GBP", "TRY"] as const) {
    const v = code in prices ? prices[code] : existing.sellPrices?.[code];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) merged[code] = Math.round(v * 100) / 100;
  }
  const summary = (["EUR", "GBP", "TRY"] as const).map((c) => `${c} ${merged[c] ?? "—"}`).join(" · ");
  const next = cloneItem({
    ...existing,
    sellPrices: Object.keys(merged).length ? merged : null,
    updatedAt: todayIso(),
    activity: pushActivity(existing.activity ?? [], {
      action: "update",
      summaryEn: `Foreign list prices: ${summary}`,
      summaryAr: `أسعار بعملات أخرى: ${summary}`,
    }),
  });
  const previous = items;
  items = items.map((i) => (i.id === id ? next : cloneItem(i)));
  persist();
  if (lastPersistError) {
    items = previous;
    emit();
    assertPersistOk();
  }
  emit();
  try {
    logClientActivity({
      entityType: "item",
      entityId: id,
      action: "update",
      summaryEn: `${existing.itemCode} foreign list prices: ${summary}`,
      summaryAr: `${existing.itemCode} أسعار بعملات أخرى: ${summary}`,
    });
  } catch {
    /* best-effort */
  }
  return next;
}

/**
 * TA3-SSR — legacy stock search F1 (average) / F2 (last purchase) price edit.
 * Stores a manual cost for one currency; it is shown until a newer purchase
 * invoice in that currency is posted. Writes item + client activity.
 */
export function setItemStockCost(
  id: string,
  kind: StockCostKind,
  currency: "USD" | "EGP",
  value: number,
): CatalogItem {
  ensureHydrated();
  const existing = items.find((i) => i.id === id);
  if (!existing) throw new Error("item-not-found");
  if (!Number.isFinite(value) || value < 0) throw new Error("invalid-cost");
  const rounded = Math.round(value * 10000) / 10000;
  const at = activityTimestampIso();
  const prevKind = existing.stockCostOverrides?.[kind] ?? {};
  const overrides: StockCostOverrides = {
    ...(existing.stockCostOverrides ?? {}),
    [kind]: { ...prevKind, [currency]: { value: rounded, at } },
  };
  const labelEn = kind === "avg" ? "Average purchase cost" : "Last purchase cost";
  const labelAr = kind === "avg" ? "متوسط سعر الشراء" : "آخر سعر شراء";
  const next = normalizeCatalogItem({
    ...existing,
    stockCostOverrides: overrides,
    updatedAt: at,
    activity: pushActivity(existing.activity ?? [], {
      action: "price",
      summaryEn: `${labelEn} set to ${rounded} ${currency} (stock search)`,
      summaryAr: `${labelAr} = ${rounded} ${currency} (بحث في المخزن)`,
    }),
  });
  const previous = items;
  items = items.map((i) => (i.id === id ? next : cloneItem(i)));
  persist();
  if (lastPersistError) {
    items = previous;
    emit();
    assertPersistOk();
  }
  emit();
  try {
    logClientActivity({
      entityType: "item",
      entityId: id,
      action: "update",
      summaryEn: `${existing.itemCode} ${labelEn.toLowerCase()}: ${rounded} ${currency}`,
      summaryAr: `${existing.itemCode} ${labelAr}: ${rounded} ${currency}`,
    });
  } catch {
    /* best-effort */
  }
  return next;
}

/** Bulk status change — one persist; preserves history; skips unchanged rows. */
export function setItemsStatus(
  ids: readonly string[],
  status: ItemStatusId,
): number {
  ensureHydrated();
  const idSet = new Set(ids);
  if (idSet.size === 0) return 0;
  let changed = 0;
  const previous = items;
  const today = todayIso();
  items = items.map((item) => {
    if (!idSet.has(item.id) || item.status === status) {
      return cloneItem(item);
    }
    changed += 1;
    return cloneItem({
      ...item,
      status,
      updatedAt: today,
      activity: pushActivity(item.activity ?? [], statusActivity(status)),
    });
  });
  if (changed === 0) return 0;
  persist();
  if (lastPersistError) {
    items = previous;
    emit();
    assertPersistOk();
  }
  emit();
  return changed;
}

/**
 * Records approved import landed unit cost without rewriting master costUsd
 * (last purchase / master cost stays intact) or creating stock movements.
 */
export function applyItemLandedCostFromImport(input: {
  itemId: string;
  landedUnitCostUsd: number;
  shipmentId: string;
  /** Human shipment number (SHP-…) for history/activity text; falls back to the id. */
  shipmentNumber?: string;
  importCostId: string;
  originalUnitCostUsd: number;
}): CatalogItem {
  ensureHydrated();
  const existing = getItemById(input.itemId);
  if (!existing) throw new Error("item-not-found");
  const landed = Math.max(0, Number(input.landedUnitCostUsd) || 0);
  // EQ-35/36: users read "7.6667 USD … SHP-0001", not "7.666666666666666 … ish-0001".
  const landedText = landed.toFixed(4);
  const shipmentLabel = input.shipmentNumber?.trim() || input.shipmentId;
  const today = activityTimestampIso();
  const entry: ItemPriceHistoryEntry = {
    id: `ph-landed-${Date.now().toString(36)}`,
    at: today,
    costUsd: existing.costUsd,
    costEgp: existing.costEgp,
    sellUsd: existing.sellUsd,
    sellEgp: existing.sellEgp,
    targetMarginPct: existing.targetMarginPct,
    exchangeRate: existing.exchangeRate,
    exchangeRateSource: existing.exchangeRateSource,
    reasonEn: `Import landed cost ${landedText} USD (purchase ${input.originalUnitCostUsd}; shipment ${shipmentLabel})`,
    reasonAr: `تكلفة استيراد نهائية ${landedText} USD (شراء ${input.originalUnitCostUsd}؛ شحنة ${shipmentLabel})`,
  };
  const next = normalizeCatalogItem({
    ...existing,
    lastLandedCostUsd: landed,
    lastLandedCostAt: today,
    lastLandedShipmentId: input.shipmentId,
    lastLandedImportCostId: input.importCostId,
    priceHistory: [entry, ...(existing.priceHistory ?? [])].slice(0, 50),
    activity: pushActivity(existing.activity ?? [], {
      action: "price",
      summaryEn: `Landed cost recorded from import ${shipmentLabel} (${landedText} USD)`,
      summaryAr: `تسجيل تكلفة الاستيراد النهائية من ${shipmentLabel} (${landedText} دولار)`,
    }),
    updatedAt: today,
  });
  items = items.map((i) => (i.id === existing.id ? next : cloneItem(i)));
  persist();
  emit();
  for (const hook of afterItemUpdateHooks) {
    try {
      hook(next);
    } catch {
      /* ignore cascade */
    }
  }
  return next;
}

/**
 * The catalog EGP sell price an FX sync would write for `item`, or null when the
 * sync leaves it alone. One rule for the sync and its preview (EQ-44).
 */
function fxSyncedSellEgp(
  item: CatalogItem,
  fx: number,
  idFilter: ReadonlySet<string> | null,
): number | null {
  if (item.excludeFromFxReprice) return null;
  if (idFilter && !idFilter.has(item.id)) return null;
  if (item.status !== "active") return null;
  // EGP-only items (no USD sell) keep their own EGP price — USD 0 × FX wiped it (NEW-BLA-02).
  if (!(item.sellUsd > 0)) return null;
  const sellEgp = Math.round(item.sellUsd * fx * 100) / 100;
  if (item.sellEgp === sellEgp && item.exchangeRate === fx && item.exchangeRateSource === "manual") {
    return null;
  }
  return sellEgp;
}

/**
 * Dry run of `syncCatalogSellEgpFromApprovedFx`: how many catalog EGP sell
 * prices it would change. The FX confirm dialog showed only price-list lines
 * ("1 will change") while confirming also rewrote every catalog EGP price (EQ-44).
 */
export function countCatalogSellEgpFxChanges(input: {
  itemIds?: readonly string[];
  egpPerUsd: number;
}): number {
  ensureHydrated();
  const fx = Number(input.egpPerUsd);
  if (!Number.isFinite(fx) || fx <= 0) return 0;
  const idFilter = input.itemIds?.length ? new Set(input.itemIds) : null;
  return items.filter((item) => fxSyncedSellEgp(item, fx, idFilter) != null).length;
}

/**
 * Sync catalog sellEgp + exchangeRate stamp from approved FX for selected items.
 * Preserves sellUsd and targetMarginPct. Skips excludeFromFxReprice.
 * Frontend-local — not a forced market feed.
 */
export function syncCatalogSellEgpFromApprovedFx(input: {
  itemIds?: readonly string[];
  egpPerUsd: number;
  reasonEn?: string;
  reasonAr?: string;
}): number {
  ensureHydrated();
  const fx = Number(input.egpPerUsd);
  if (!Number.isFinite(fx) || fx <= 0) return 0;
  const idFilter = input.itemIds?.length ? new Set(input.itemIds) : null;
  const today = activityTimestampIso();
  let changed = 0;
  const previous = items;
  items = items.map((item) => {
    const sellEgp = fxSyncedSellEgp(item, fx, idFilter);
    if (sellEgp == null) return cloneItem(item);
    changed += 1;
    const entry: ItemPriceHistoryEntry = {
      id: `ph-fx-${Date.now().toString(36)}-${changed}`,
      at: today,
      costUsd: item.costUsd,
      costEgp: item.costEgp,
      sellUsd: item.sellUsd,
      sellEgp,
      targetMarginPct: item.targetMarginPct,
      exchangeRate: fx,
      exchangeRateSource: "manual",
      reasonEn:
        input.reasonEn ??
        `EGP sell recalculated from USD ${item.sellUsd} × FX ${fx}`,
      reasonAr:
        input.reasonAr ??
        `إعادة احتساب سعر البيع بالجنيه من ${item.sellUsd}$ × ${fx}`,
    };
    return cloneItem(
      normalizeCatalogItem({
        ...item,
        sellEgp,
        exchangeRate: fx,
        exchangeRateSource: "manual",
        priceUpdatedAt: today,
        priceHistory: [entry, ...(item.priceHistory ?? [])].slice(0, 50),
        activity: pushActivity(item.activity ?? [], {
          action: "price",
          summaryEn: entry.reasonEn,
          summaryAr: entry.reasonAr,
        }),
        updatedAt: today,
      }),
    );
  });
  if (changed === 0) return 0;
  persist();
  if (lastPersistError) {
    items = previous;
    emit();
    assertPersistOk();
  }
  emit();
  return changed;
}

/** Test helpers */
export function __resetItemsStoreForTests(
  seed?: readonly CatalogItem[],
): void {
  const next = (seed ?? CATALOG_ITEMS).map(normalizeCatalogItem);
  items = next;
  hydrated = true;
  hydrateScheduled = true;
  lastPersistError = null;
  if (canUseBrowserStorage()) {
    try {
      getBrowserLocalStorage()?.removeItem("azzam-marine:items:v1");
    } catch {
      /* ignore */
    }
    persist();
  }
  emit();
}

export function __rehydrateItemsStoreForTests(): void {
  hydrated = false;
  hydrateScheduled = false;
  applyStoredCatalog();
  emit();
}

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStoredCatalog();
  emit();
}
registerStorageReloader(ITEMS_STORAGE_KEY, reloadFromStorageForTransaction);
