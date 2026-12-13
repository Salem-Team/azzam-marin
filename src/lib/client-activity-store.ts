"use client";

import { useSyncExternalStore } from "react";

import {
  activityTimestampIso,
  currentActivityActor,
  type ActivityActorSnapshot,
} from "@/lib/activity-actor";
import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { registerStorageReloader } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:client-activity:v1";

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
  const result = saveJsonRecords(STORAGE_KEY, events, normalize);
  persistError = result.ok ? null : result.error;
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  events = loadJsonRecords(STORAGE_KEY, isEvent, normalize) ?? [];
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
  const event = normalize({
    id: generatePrefixedId(
      "act",
      events.map((e) => e.id),
    ),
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
  persist();
  emit();
  return event;
}

export function __resetClientActivityStoreForTests(): void {
  events = [];
  persistError = null;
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
