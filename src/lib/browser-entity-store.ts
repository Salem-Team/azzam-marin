/**
 * Shared browser-local entity catalog helper (frontend demo).
 * Not a multi-user production database.
 */

import { getWorkspaceStorage } from "@/lib/storage-workspace";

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
    return true;
  } catch {
    unpreservedKeys.add(key);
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

export function generatePrefixedId(
  prefix: string,
  existingIds: Iterable<string>,
  pad = 4,
): string {
  const set = new Set(existingIds);
  let n = set.size + 1;
  let id = `${prefix}-${String(n).padStart(pad, "0")}`;
  while (set.has(id)) {
    n += 1;
    id = `${prefix}-${String(n).padStart(pad, "0")}`;
  }
  return id;
}
