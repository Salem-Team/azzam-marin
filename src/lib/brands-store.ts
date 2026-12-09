"use client";

import { useSyncExternalStore } from "react";

import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { listItems } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type { BrandFormValues, BrandRecord } from "@/types/brand";

export const BRANDS_STORAGE_KEY = "azzam-marine:brands:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let brands: readonly BrandRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;
let lastPersistError: string | null = null;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isBrand(value: unknown): value is BrandRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<BrandRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.nameEn === "string" &&
    typeof r.nameAr === "string"
  );
}

function normalize(raw: BrandRecord): BrandRecord {
  return {
    id: raw.id.trim(),
    nameEn: raw.nameEn.trim(),
    nameAr: raw.nameAr.trim(),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  lastPersistError = saveJsonRecords(BRANDS_STORAGE_KEY, brands, normalize).ok
    ? null
    : "persist-failed";
}

function seedFromCatalogManufacturers(): BrandRecord[] {
  const stamp = nowIso();
  const seen = new Set<string>();
  const seeded: BrandRecord[] = [];
  for (const item of listItems()) {
    const name = item.manufacturer?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    seeded.push(
      normalize({
        id: generatePrefixedId(
          "br",
          seeded.map((b) => b.id),
        ),
        nameEn: name,
        nameAr: name,
        createdAt: stamp,
        updatedAt: stamp,
      }),
    );
  }
  return seeded;
}

function ensureHydrated() {
  if (hydrated) return;
  hydrated = true;
  if (!canUseBrowserStorage()) {
    brands = seedFromCatalogManufacturers();
    return;
  }
  const loaded = loadJsonRecords(BRANDS_STORAGE_KEY, isBrand, normalize);
  brands = loaded && loaded.length > 0 ? loaded : seedFromCatalogManufacturers();
  if (!loaded || loaded.length === 0) {
    persist();
  }
}

function scheduleHydrate() {
  if (hydrateScheduled || hydrated) return;
  hydrateScheduled = true;
  queueMicrotask(() => {
    ensureHydrated();
    emit();
  });
}

export function listBrands(): readonly BrandRecord[] {
  ensureHydrated();
  return brands;
}

export function getBrandById(id: string): BrandRecord | undefined {
  return listBrands().find((b) => b.id === id);
}

export function useBrands(): readonly BrandRecord[] {
  scheduleHydrate();
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => {
      ensureHydrated();
      return brands;
    },
    () => brands,
  );
}

export class BrandError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "BrandError";
  }
}

export function createBrand(values: BrandFormValues): BrandRecord {
  ensureHydrated();
  const nameEn = values.nameEn.trim();
  const nameAr = values.nameAr.trim();
  if (!nameEn || !nameAr) throw new BrandError("required");
  const dup = brands.some(
    (b) =>
      b.nameEn.toLowerCase() === nameEn.toLowerCase() ||
      b.nameAr === nameAr,
  );
  if (dup) throw new BrandError("duplicate");
  const stamp = nowIso();
  const record = normalize({
    id: generatePrefixedId(
      "br",
      brands.map((b) => b.id),
    ),
    nameEn,
    nameAr,
    createdAt: stamp,
    updatedAt: stamp,
  });
  const previous = brands;
  brands = [record, ...brands.map(normalize)];
  persist();
  if (lastPersistError) {
    brands = previous;
    emit();
    throw new BrandError("persist-failed");
  }
  emit();
  try {
    logClientActivity({
      entityType: "brand",
      entityId: record.id,
      action: "create",
      summaryEn: `Created brand ${record.nameEn}`,
      summaryAr: `تم إنشاء الماركة ${record.nameAr}`,
    });
  } catch {
    /* activity must not abort create */
  }
  return record;
}
