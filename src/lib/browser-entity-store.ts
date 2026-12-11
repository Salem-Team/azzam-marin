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

export function loadJsonRecords<T>(
  key: string,
  isRecord: (value: unknown) => value is T,
  normalize: (raw: T) => T,
): T[] | null {
  const storage = getBrowserLocalStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: number; records?: unknown };
    if (parsed?.version !== 1 || !Array.isArray(parsed.records)) return null;
    return parsed.records.filter(isRecord).map(normalize);
  } catch {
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
