"use client";

import { useSyncExternalStore } from "react";

import {
  activityTimestampIso,
  currentActivityActor,
  type ActivityActorSnapshot,
} from "@/lib/activity-actor";
import {
  scheduleStoreEmit,
  getBrowserLocalStorage,
  loadJsonRecords,
  saveJsonRecords,
  splitPrefixedId,
} from "@/lib/browser-entity-store";
import { registerStorageReloader } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:client-activity:v1";
/**
 * The log never drops events (AM-21), so it is kept in chunks: STORAGE_KEY holds
 * the newest events and is the only key rewritten per action; older events move
 * to `…:archive:<n>` keys that are written once. Saving an action then costs the
 * same at 100 events or 100,000.
 */
const ARCHIVE_PREFIX = `${STORAGE_KEY}:archive:`;
const ARCHIVE_CHUNK = 500;

export interface ClientActivityEvent {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  summaryEn: string;
  summaryAr: string;
  /** ISO-8601 UTC with milliseconds — never a relative “ago” string. */
  createdAt: string;
  actorUserId: string;
  actorNameEn: string;
  actorNameAr: string;
  actorRoleEn: string;
  actorRoleAr: string;
  actorEmail: string;
  /**
   * Optional structured before/after snapshots (JSON-serializable strings).
   * Frontend-local audit detail — not a tamper-proof server audit.
   */
  detailBefore: string | null;
  detailAfter: string | null;
  /**
   * Client IP — always null in browser-only mode (no server request context).
   * Field kept for annex shape honesty.
   */
  ipAddress: string | null;
}

export type ClientActivityInput = {
  entityType: string;
  entityId: string;
  action: string;
  summaryEn: string;
  summaryAr: string;
  /** Optional override; defaults to current session actor. */
  actor?: ActivityActorSnapshot;
  /** Optional override; defaults to now (ISO). */
  createdAt?: string;
  detailBefore?: string | null;
  detailAfter?: string | null;
};

type Listener = () => void;
const listeners = new Set<Listener>();

let events: readonly ClientActivityEvent[] = [];
/** The first `recentCount` events (newest first) live in STORAGE_KEY; the rest are archived. */
let recentCount = 0;
let nextArchiveSeq = 1;
let lastActNumber = 0;
let hydrated = false;
let hydrateScheduled = false;
/**
 * AM-21: the last save error, or null. Events are never dropped to make room;
 * when the browser refuses the write (e.g. storage full) the error is kept
 * here so the shell can say so, and the next write retries the whole log.
 */
let persistError: string | null = null;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isEvent(value: unknown): value is ClientActivityEvent {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ClientActivityEvent>;
  return typeof r.id === "string" && typeof r.action === "string";
}

function stampFromActor(actor: ActivityActorSnapshot) {
  return {
    actorUserId: actor.userId,
    actorNameEn: actor.nameEn,
    actorNameAr: actor.nameAr,
    actorRoleEn: actor.roleEn,
    actorRoleAr: actor.roleAr,
    actorEmail: actor.email,
  };
}

function normalize(raw: ClientActivityEvent): ClientActivityEvent {
  const fallback = currentActivityActor();
  return {
    id: raw.id,
    entityType: raw.entityType || "unknown",
    entityId: raw.entityId || "",
    action: raw.action,
    summaryEn: raw.summaryEn ?? raw.action,
    summaryAr: raw.summaryAr ?? raw.action,
    createdAt: raw.createdAt || activityTimestampIso(),
    actorUserId: raw.actorUserId || fallback.userId,
    actorNameEn: raw.actorNameEn || fallback.nameEn,
    actorNameAr: raw.actorNameAr || fallback.nameAr,
    actorRoleEn: raw.actorRoleEn || fallback.roleEn,
    actorRoleAr: raw.actorRoleAr || fallback.roleAr,
    actorEmail: raw.actorEmail || fallback.email,
    detailBefore:
      typeof raw.detailBefore === "string" && raw.detailBefore.trim()
        ? raw.detailBefore.trim()
        : null,
    detailAfter:
      typeof raw.detailAfter === "string" && raw.detailAfter.trim()
        ? raw.detailAfter.trim()
        : null,
    ipAddress: null,
  };
}

function persist() {
  // Archive is written before the recent key shrinks, so a failed write never loses events.
  if (recentCount >= ARCHIVE_CHUNK * 2) {
    const archived = saveJsonRecords(
      `${ARCHIVE_PREFIX}${nextArchiveSeq}`,
      events.slice(ARCHIVE_CHUNK, recentCount),
      normalize,
    );
    if (archived.ok) {
      nextArchiveSeq += 1;
      recentCount = ARCHIVE_CHUNK;
    }
  }
  const result = saveJsonRecords(STORAGE_KEY, events.slice(0, recentCount), normalize);
  persistError = result.ok ? null : result.error;
}

function archiveKeysNewestFirst(storage: Storage): { key: string; seq: number }[] {
  const out: { key: string; seq: number }[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (!key?.startsWith(ARCHIVE_PREFIX)) continue;
    const seq = Number(key.slice(ARCHIVE_PREFIX.length));
    if (Number.isInteger(seq) && seq > 0) out.push({ key, seq });
  }
  return out.sort((a, b) => b.seq - a.seq);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const storage = getBrowserLocalStorage()!;
  const recent = loadJsonRecords(STORAGE_KEY, isEvent, normalize) ?? [];
  const archives = archiveKeysNewestFirst(storage);
  const seen = new Set<string>();
  const all: ClientActivityEvent[] = [];
  // Duplicates are skipped so a half-finished archive move can never show an event twice.
  for (const list of [recent, ...archives.map((a) => loadJsonRecords(a.key, isEvent, normalize) ?? [])]) {
    for (const e of list) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      all.push(e);
    }
  }
  events = all;
  recentCount = Math.min(recent.length, all.length);
  nextArchiveSeq = (archives[0]?.seq ?? 0) + 1;
  lastActNumber = all.length;
  for (const e of all) {
    const parts = splitPrefixedId(e.id);
    if (parts && parts.prefix === "act" && parts.n > lastActNumber) lastActNumber = parts.n;
  }
}

function scheduleHydrate() {
  if (hydrated || hydrateScheduled || !canUseBrowserStorage()) return;
  hydrateScheduled = true;
  // Macrotask so first client paint matches getServerSnapshot (EMPTY_EVENTS).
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
  return () => {
    listeners.delete(listener);
  };
}

const EMPTY_EVENTS: readonly ClientActivityEvent[] = [];

export function useClientActivity(): readonly ClientActivityEvent[] {
  return useSyncExternalStore(subscribe, () => events, () => EMPTY_EVENTS);
}

/** AM-21: non-null while the activity log could not be saved in this browser. */
export function useClientActivityPersistError(): string | null {
  return useSyncExternalStore(subscribe, () => persistError, () => null);
}

export function getClientActivityPersistError(): string | null {
  return persistError;
}

export function listClientActivity(): readonly ClientActivityEvent[] {
  ensureHydrated();
  return events;
}

export function recordClientActivity(
  input: ClientActivityInput,
): ClientActivityEvent {
  ensureHydrated();
  const actor = input.actor ?? currentActivityActor();
  lastActNumber += 1;
  const event = normalize({
    id: `act-${String(lastActNumber).padStart(4, "0")}`,
    entityType: input.entityType.trim(),
    entityId: input.entityId.trim(),
    action: input.action.trim(),
    summaryEn: input.summaryEn.trim(),
    summaryAr: input.summaryAr.trim(),
    createdAt: input.createdAt ?? activityTimestampIso(),
    detailBefore: input.detailBefore ?? null,
    detailAfter: input.detailAfter ?? null,
    ipAddress: null,
    ...stampFromActor(actor),
  });
  // AM-21: no cap. Annex §34 sets no retention limit, so nothing is dropped.
  events = [event, ...events];
  recentCount += 1;
  persist();
  emit();
  return event;
}

export function __resetClientActivityStoreForTests(): void {
  events = [];
  recentCount = 0;
  nextArchiveSeq = 1;
  lastActNumber = 0;
  persistError = null;
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) {
    try {
      const storage = getBrowserLocalStorage();
      for (const { key } of storage ? archiveKeysNewestFirst(storage) : []) storage?.removeItem(key);
      storage?.removeItem(STORAGE_KEY);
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
