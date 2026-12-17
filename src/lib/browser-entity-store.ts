/**
 * Shared browser-local entity catalog helper (frontend demo).
 * Not a multi-user production database.
 */

import { getWorkspaceStorage } from "@/lib/storage-workspace";
import { registerStorageReloader } from "@/lib/storage-transaction";

export type PersistResult = { ok: true } | { ok: false; error: string };

/**
 * Notify external-store listeners after the current React render finishes.
 * Sync `ensureHydrated()` during render must apply localStorage without calling
 * listeners inline — otherwise React throws “Cannot update a component while
 * rendering a different component”.
 */
export function scheduleStoreEmit(emit: () => void): void {
  setTimeout(emit, 0);
}

/**
 * Storage for the active workspace (real or demo — see storage-workspace.ts).
 * Every ERP store must read and write through this accessor.
 */
export function getBrowserLocalStorage(): Storage | null {
  return getWorkspaceStorage();
}

/* ───────────── unreadable stored data is preserved, never overwritten ───────────── */

/** Copies of payloads a store could not read (AM-09). Workspace-scoped; in backups. */
export const QUARANTINE_PREFIX = "azzam-marine:quarantine:v1:";

export type QuarantineReason = "unparseable" | "unsupported-version" | "invalid-records";

export interface QuarantinedPayload {
  storageKey: string;
  key: string;
  reason: QuarantineReason;
  at: string;
  raw: string;
}

/** Keys whose unreadable payload could not be preserved: saves are refused. */
const unpreservedKeys = new Set<string>();

/* FE-10: lets the shell tell the user, on the affected page, that data was kept aside. */
const quarantineListeners = new Set<() => void>();
let quarantineVersion = 0;

/** Counter that changes whenever a payload is kept aside (or a save is blocked). */
export function getQuarantineVersion(): number {
  return quarantineVersion;
}

export function subscribeQuarantine(listener: () => void): () => void {
  quarantineListeners.add(listener);
  return () => {
    quarantineListeners.delete(listener);
  };
}

function notifyQuarantine() {
  quarantineVersion += 1;
  // Stores quarantine while a component is rendering: notify after that render.
  setTimeout(() => {
    for (const l of quarantineListeners) l();
  }, 0);
}

function listQuarantineEntries(storage: Storage): QuarantinedPayload[] {
  const out: QuarantinedPayload[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (!k || !k.startsWith(QUARANTINE_PREFIX)) continue;
    try {
      const v = JSON.parse(storage.getItem(k) ?? "") as Omit<QuarantinedPayload, "storageKey">;
      if (typeof v?.key === "string" && typeof v.raw === "string") out.push({ ...v, storageKey: k });
    } catch {
      /* skip */
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * Keeps a copy of a payload the store could not fully read, so the next save
 * cannot destroy it. Identical payloads are kept once. When the copy cannot be
 * written (quota), saves to `key` are refused for the rest of this page.
 */
export function quarantineStoredPayload(
  storage: Storage,
  key: string,
  raw: string,
  reason: QuarantineReason,
): boolean {
  try {
    if (listQuarantineEntries(storage).some((q) => q.key === key && q.raw === raw)) return true;
    const at = new Date().toISOString();
    const storageKey = `${QUARANTINE_PREFIX}${key.replace(/^azzam-marine:/, "")}:${Date.now().toString(36)}`;
    storage.setItem(storageKey, JSON.stringify({ key, reason, at, raw }));
    if (typeof console !== "undefined") {
      console.warn(`[storage] ${key}: ${reason}; original kept in ${storageKey}`);
    }
    notifyQuarantine();
    return true;
  } catch {
    unpreservedKeys.add(key);
    notifyQuarantine();
    return false;
  }
}

/** Quarantined payloads in the active workspace (oldest first). */
export function listQuarantinedPayloads(): QuarantinedPayload[] {
  const storage = getBrowserLocalStorage();
  return storage ? listQuarantineEntries(storage) : [];
}

/** True when saving `key` would destroy data that could not be preserved. */
export function isStorageKeyWriteBlocked(key: string): boolean {
  return unpreservedKeys.has(key);
}

/** Keys whose unreadable payload could not be kept aside in this page (saves refused). */
export function listWriteBlockedKeys(): string[] {
  return [...unpreservedKeys];
}

export function loadJsonRecords<T>(
  key: string,
  isRecord: (value: unknown) => value is T,
  normalize: (raw: T) => T,
): T[] | null {
  const storage = getBrowserLocalStorage();
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: number; records?: unknown };
    if (parsed?.version !== 1 || !Array.isArray(parsed.records)) {
      quarantineStoredPayload(storage, key, raw, "unsupported-version");
      return null;
    }
    const valid = parsed.records.filter(isRecord);
    if (valid.length !== parsed.records.length) {
      quarantineStoredPayload(storage, key, raw, "invalid-records");
    }
    return valid.map(normalize);
  } catch {
    if (raw) quarantineStoredPayload(storage, key, raw, "unparseable");
    return null;
  }
}

/**
 * DI-N1: guarded load for payloads that are not `{version: 1, records}` lists
 * (metadata objects). `accept` returns the value, or null when the shape is
 * not one this build understands. Anything unreadable is kept aside in
 * quarantine (and writes are blocked if no copy could be kept) instead of being
 * treated as empty and overwritten by the next save.
 */
export function loadStoredObject<T>(key: string, accept: (parsed: unknown) => T | null): T | null {
  const storage = getBrowserLocalStorage();
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
    if (!raw) return null;
    const value = accept(JSON.parse(raw));
    if (value == null) quarantineStoredPayload(storage, key, raw, "unsupported-version");
    return value;
  } catch {
    if (raw) quarantineStoredPayload(storage, key, raw, "unparseable");
    return null;
  }
}

/** DI-N1: guarded save matching `loadStoredObject`. */
export function saveStoredObject(key: string, value: unknown): PersistResult {
  const storage = getBrowserLocalStorage();
  if (!storage) return { ok: false, error: "storage-unavailable" };
  if (isStorageKeyWriteBlocked(key)) return { ok: false, error: "stored-data-unreadable" };
  try {
    storage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "persist-failed" };
  }
}

export function saveJsonRecords<T>(
  key: string,
  records: readonly T[],
  normalize: (raw: T) => T,
): PersistResult {
  const storage = getBrowserLocalStorage();
  if (!storage) return { ok: false, error: "storage-unavailable" };
  if (isStorageKeyWriteBlocked(key)) return { ok: false, error: "stored-data-unreadable" };
  try {
    storage.setItem(
      key,
      JSON.stringify({
        version: 1,
        records: records.map(normalize),
      }),
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "persist-failed",
    };
  }
}

/** Test-only. */
export function __resetStorageQuarantineForTests(): void {
  unpreservedKeys.clear();
}

export function todayIsoDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Highest number ever issued per ID prefix that has since been deleted (AM-12).
 * Workspace-scoped and included in browser backups (azzam-marin: prefix).
 */
export const RETIRED_IDS_STORAGE_KEY = "azzam-marine:id-retired:v1";

function readRetiredIds(): Record<string, number> {
  try {
    const raw = getBrowserLocalStorage()?.getItem(RETIRED_IDS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
    }
    return out;
  } catch {
    return {};
  }
}

export function splitPrefixedId(id: string): { prefix: string; n: number } | null {
  const m = /^(.*)-(\d+)$/.exec(id);
  return m ? { prefix: m[1]!, n: Number(m[2]) } : null;
}

/**
 * Record that a prefixed ID / code was deleted so it is never issued again
 * (AM-12: a deleted `qt-0004` was re-issued and old references then pointed at
 * the new record). Call from every hard-delete path.
 */
export function retirePrefixedId(...ids: readonly (string | null | undefined)[]): void {
  const storage = getBrowserLocalStorage();
  if (!storage) return;
  const map = readRetiredIds();
  let changed = false;
  for (const id of ids) {
    const parts = id ? splitPrefixedId(id) : null;
    if (!parts) continue;
    if ((map[parts.prefix] ?? 0) < parts.n) {
      map[parts.prefix] = parts.n;
      changed = true;
    }
  }
  if (!changed) return;
  try {
    storage.setItem(RETIRED_IDS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* quota — next ID still skips every live ID */
  }
}

/** First number above every live and retired ID for this prefix. */
export function nextPrefixedNumber(prefix: string, ids: ReadonlySet<string>): number {
  let max = ids.size;
  for (const id of ids) {
    const parts = splitPrefixedId(id);
    if (parts && parts.prefix === prefix && parts.n > max) max = parts.n;
  }
  return Math.max(max, readRetiredIds()[prefix] ?? 0) + 1;
}

export function generatePrefixedId(
  prefix: string,
  existingIds: Iterable<string>,
  pad = 4,
): string {
  const set = new Set(existingIds);
  let n = nextPrefixedNumber(prefix, set);
  let id = `${prefix}-${String(n).padStart(pad, "0")}`;
  while (set.has(id)) {
    n += 1;
    id = `${prefix}-${String(n).padStart(pad, "0")}`;
  }
  return id;
}

// AM-52: retired IDs are read from storage on demand; nothing to reload.
registerStorageReloader(RETIRED_IDS_STORAGE_KEY, () => {});
