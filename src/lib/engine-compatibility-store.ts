"use client";

/**
 * Evidence-based engine ↔ spare compatibility.
 * Verified links sync into spare `compatibleEngineIds` (existing SoT).
 * Purchasing never mutates this store.
 */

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
import { getMarineEngineById } from "@/lib/marine-engines-store";
import {
  getSparePartById,
  syncEngineCompatibleSpares,
  sparePartsCompatibleWithEngine,
} from "@/lib/spare-parts-store";
import type {
  EngineCompatibilityFormValues,
  EngineCompatibilityLink,
  EngineCompatibilityStatus,
} from "@/types/engine-compatibility";
import { registerStorageReloader } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:engine-compatibility:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let links: readonly EngineCompatibilityLink[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isLink(value: unknown): value is EngineCompatibilityLink {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<EngineCompatibilityLink>;
  return (
    typeof r.id === "string" &&
    typeof r.engineId === "string" &&
    typeof r.sparePartId === "string"
  );
}

function normalizeStatus(value: unknown): EngineCompatibilityStatus {
  if (
    value === "unverified" ||
    value === "pending_review" ||
    value === "verified" ||
    value === "rejected" ||
    value === "superseded"
  ) {
    return value;
  }
  return "unverified";
}

function normalize(raw: EngineCompatibilityLink): EngineCompatibilityLink {
  return {
    ...raw,
    engineId: raw.engineId.trim(),
    sparePartId: raw.sparePartId.trim(),
    status: normalizeStatus(raw.status),
    evidenceType: raw.evidenceType ?? "other",
    evidenceRef: raw.evidenceRef?.trim() ?? "",
    evidenceNotes: raw.evidenceNotes?.trim() ?? "",
    serialRangeNote: raw.serialRangeNote?.trim() ?? "",
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
    verifiedAt: raw.verifiedAt ?? null,
    rejectedAt: raw.rejectedAt ?? null,
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, links, normalize);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isLink, normalize);
  links = stored ?? [];
  if (!stored) persist();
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

const EMPTY: readonly EngineCompatibilityLink[] = [];

export function useEngineCompatibilityLinks(): readonly EngineCompatibilityLink[] {
  return useSyncExternalStore(subscribe, () => links, () => EMPTY);
}

export function listEngineCompatibilityLinks(): readonly EngineCompatibilityLink[] {
  ensureHydrated();
  return links;
}

export function getEngineCompatibilityById(
  id: string,
): EngineCompatibilityLink | undefined {
  ensureHydrated();
  return links.find((l) => l.id === id);
}

export class EngineCompatibilityError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "EngineCompatibilityError";
  }
}

function findActiveDuplicate(
  engineId: string,
  sparePartId: string,
  serialRangeNote: string,
  excludeId?: string,
): EngineCompatibilityLink | undefined {
  return links.find((l) => {
    if (excludeId && l.id === excludeId) return false;
    if (l.status === "rejected" || l.status === "superseded") return false;
    if (l.engineId !== engineId || l.sparePartId !== sparePartId) return false;
    return (l.serialRangeNote || "") === (serialRangeNote || "");
  });
}

/** Sync verified spare ids onto the engine's compatibleEngineIds projection. */
function syncVerifiedSparesForEngine(engineId: string): void {
  const verifiedSpareIds = links
    .filter((l) => l.engineId === engineId && l.status === "verified")
    .map((l) => l.sparePartId);
  /** Preserve legacy links that are not managed by this evidence store. */
  const legacy = sparePartsCompatibleWithEngine(engineId)
    .map((p) => p.id)
    .filter((id) => !links.some((l) => l.engineId === engineId && l.sparePartId === id));
  const target = [...new Set([...verifiedSpareIds, ...legacy])];
  syncEngineCompatibleSpares(engineId, target);
}

export function createEngineCompatibility(
  values: EngineCompatibilityFormValues,
): EngineCompatibilityLink {
  ensureHydrated();
  if (!getMarineEngineById(values.engineId)) {
    throw new EngineCompatibilityError("unknown-engine");
  }
  if (!getSparePartById(values.sparePartId)) {
    throw new EngineCompatibilityError("unknown-spare");
  }
  const serial = values.serialRangeNote?.trim() ?? "";
  if (
    findActiveDuplicate(
      values.engineId.trim(),
      values.sparePartId.trim(),
      serial,
    )
  ) {
    throw new EngineCompatibilityError("duplicate");
  }
  const now = nowIso();
  const record = normalize({
    id: generatePrefixedId(
      "ecl",
      links.map((l) => l.id),
    ),
    engineId: values.engineId.trim(),
    sparePartId: values.sparePartId.trim(),
    status: "pending_review",
    evidenceType: values.evidenceType,
    evidenceRef: values.evidenceRef,
    evidenceNotes: values.evidenceNotes,
    serialRangeNote: serial,
    createdAt: now,
    updatedAt: now,
    verifiedAt: null,
    rejectedAt: null,
  });
  if (!record.evidenceRef.trim()) {
    throw new EngineCompatibilityError("evidence-required");
  }
  links = [record, ...links];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "engine-compatibility",
      entityId: record.id,
      action: "create",
      summaryEn: `Compatibility review opened for engine ${record.engineId} / spare ${record.sparePartId}`,
      summaryAr: `فتح مراجعة توافق للمحرك ${record.engineId} / القطعة ${record.sparePartId}`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

export function verifyEngineCompatibility(
  id: string,
): EngineCompatibilityLink {
  ensureHydrated();
  const existing = getEngineCompatibilityById(id);
  if (!existing) throw new EngineCompatibilityError("not-found");
  if (existing.status === "verified") return existing;
  if (existing.status === "rejected" || existing.status === "superseded") {
    throw new EngineCompatibilityError("terminal-status");
  }
  if (!existing.evidenceRef.trim()) {
    throw new EngineCompatibilityError("evidence-required");
  }
  const now = nowIso();
  const next = normalize({
    ...existing,
    status: "verified",
    verifiedAt: now,
    rejectedAt: null,
    updatedAt: now,
  });
  links = links.map((l) => (l.id === existing.id ? next : l));
  persist();
  emit();
  syncVerifiedSparesForEngine(next.engineId);
  try {
    logClientActivity({
      entityType: "engine-compatibility",
      entityId: next.id,
      action: "verify",
      summaryEn: `Verified compatibility ${next.engineId} ↔ ${next.sparePartId}`,
      summaryAr: `اعتماد توافق ${next.engineId} ↔ ${next.sparePartId}`,
    });
  } catch {
    /* ignore */
  }
  return next;
}

export function rejectEngineCompatibility(
  id: string,
): EngineCompatibilityLink {
  ensureHydrated();
  const existing = getEngineCompatibilityById(id);
  if (!existing) throw new EngineCompatibilityError("not-found");
  if (existing.status === "rejected") return existing;
  const wasVerified = existing.status === "verified";
  const now = nowIso();
  const next = normalize({
    ...existing,
    status: "rejected",
    rejectedAt: now,
    updatedAt: now,
  });
  links = links.map((l) => (l.id === existing.id ? next : l));
  persist();
  emit();
  if (wasVerified) syncVerifiedSparesForEngine(next.engineId);
  logClientActivity({
    entityType: "engine-compatibility",
    entityId: next.id,
    action: "reject",
    summaryEn: `Rejected compatibility ${next.engineId} ↔ ${next.sparePartId}`,
    summaryAr: `رفض توافق ${next.engineId} ↔ ${next.sparePartId}`,
  });
  return next;
}

export function listCompatibilityForEngine(
  engineId: string,
): EngineCompatibilityLink[] {
  ensureHydrated();
  return links.filter((l) => l.engineId === engineId);
}

export function listCompatibilityForSpare(
  sparePartId: string,
): EngineCompatibilityLink[] {
  ensureHydrated();
  return links.filter((l) => l.sparePartId === sparePartId);
}

export function searchVerifiedCompatibility(filters: {
  engineId?: string;
  sparePartId?: string;
  includeUnverified?: boolean;
}): EngineCompatibilityLink[] {
  ensureHydrated();
  return links.filter((l) => {
    if (!filters.includeUnverified && l.status !== "verified") return false;
    if (filters.engineId && l.engineId !== filters.engineId) return false;
    if (filters.sparePartId && l.sparePartId !== filters.sparePartId) {
      return false;
    }
    return true;
  });
}

export function __resetEngineCompatibilityStoreForTests(
  seed: readonly EngineCompatibilityLink[] = [],
): void {
  links = seed.map(normalize);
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
