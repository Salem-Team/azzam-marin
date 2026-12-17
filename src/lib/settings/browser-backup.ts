import { getBrowserLocalStorage } from "@/lib/browser-entity-store";
import {
  DEMO_KEY_PREFIX,
  RELOAD_SIGNAL_KEY,
  WORKSPACE_FLAG_KEY,
  getBootWorkspace,
  isWorkspaceScopedKey,
  signalAllTabsReload,
} from "@/lib/storage-workspace";
import { parseCsvText } from "@/lib/cross-reference-csv";
import { KNOWN_ERP_STORAGE_KEYS } from "@/lib/settings/known-storage-keys";

export const BROWSER_BACKUP_FORMAT_VERSION = 1 as const;

export interface BrowserBackupPayload {
  formatVersion: typeof BROWSER_BACKUP_FORMAT_VERSION;
  exportedAt: string;
  origin: "azzam-marine-erp-browser";
  keys: Record<string, string | null>;
  extraKeys: string[];
}

export type BackupValidationResult =
  | { ok: true; payload: BrowserBackupPayload; keyCount: number }
  | { ok: false; error: BackupValidationError; badKeys?: string[] };

export type BackupValidationError =
  | "invalid-json"
  | "wrong-format"
  | "missing-keys"
  | "invalid-values"
  | "storage-unavailable";

const CSV_HEADERS = ["type", "key", "value"] as const;

function csvEscape(value: string | number | null | undefined): string {
  const s = value == null ? "" : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** Backups carry real-workspace ERP data only (never demo or control keys). */
function isBackupKey(key: string): boolean {
  return (
    key.startsWith("azzam-marine:") &&
    !key.startsWith(DEMO_KEY_PREFIX) &&
    key !== WORKSPACE_FLAG_KEY &&
    key !== RELOAD_SIGNAL_KEY
  );
}

function collectAllKeys(storage: Storage): string[] {
  const keys = new Set<string>(KNOWN_ERP_STORAGE_KEYS);
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (k && isBackupKey(k)) keys.add(k);
  }
  return [...keys].sort();
}

export interface BrowserStorageStat {
  key: string;
  bytes: number;
  known: boolean;
}

/** What a backup would contain right now (keys present + approximate UTF-16 size). */
export function browserStorageStats(): { stats: BrowserStorageStat[]; knownTotal: number } {
  const storage = getBrowserLocalStorage();
  const known = new Set<string>(KNOWN_ERP_STORAGE_KEYS);
  if (!storage) return { stats: [], knownTotal: known.size };
  const stats: BrowserStorageStat[] = [];
  for (const key of collectAllKeys(storage)) {
    const value = storage.getItem(key);
    if (value == null) continue;
    stats.push({ key, bytes: (key.length + value.length) * 2, known: known.has(key) });
  }
  stats.sort((a, b) => b.bytes - a.bytes);
  return { stats, knownTotal: known.size };
}

export function exportBrowserBackup(): BrowserBackupPayload | null {
  if (getBootWorkspace() !== "real") return null;
  const storage = getBrowserLocalStorage();
  if (!storage) return null;
  const allKeys = collectAllKeys(storage);
  const keys: Record<string, string | null> = {};
  const extraKeys: string[] = [];
  for (const key of allKeys) {
    const value = storage.getItem(key);
    keys[key] = value;
    if (!(KNOWN_ERP_STORAGE_KEYS as readonly string[]).includes(key)) {
      extraKeys.push(key);
    }
  }
  return {
    formatVersion: BROWSER_BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    origin: "azzam-marine-erp-browser",
    keys,
    extraKeys,
  };
}

/** Excel-compatible CSV (UTF-8 BOM) — opens as a spreadsheet in Excel. */
export function browserBackupToCsv(payload: BrowserBackupPayload): string {
  const known = new Set<string>(KNOWN_ERP_STORAGE_KEYS);
  const lines: string[] = [CSV_HEADERS.join(",")];
  lines.push(
    ["meta", "formatVersion", String(payload.formatVersion)]
      .map(csvEscape)
      .join(","),
  );
  lines.push(
    ["meta", "exportedAt", payload.exportedAt].map(csvEscape).join(","),
  );
  lines.push(["meta", "origin", payload.origin].map(csvEscape).join(","));
  for (const [key, value] of Object.entries(payload.keys).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const rowType = known.has(key) ? "data" : "extra";
    lines.push(
      [rowType, key, value === null ? "__NULL__" : value]
        .map(csvEscape)
        .join(","),
    );
  }
  return `\uFEFF${lines.join("\n")}`;
}

function validatePayloadShape(
  candidate: Partial<BrowserBackupPayload>,
): BackupValidationResult {
  if (
    candidate.formatVersion !== BROWSER_BACKUP_FORMAT_VERSION ||
    candidate.origin !== "azzam-marine-erp-browser" ||
    !candidate.keys ||
    typeof candidate.keys !== "object"
  ) {
    return { ok: false, error: "wrong-format" };
  }
  const keyCount = Object.keys(candidate.keys).length;
  if (keyCount === 0) return { ok: false, error: "missing-keys" };
  // F15 / AM-36: every ERP value is written as JSON, so a value that does not
  // parse is damaged or hand-edited. Reject the whole file (nothing applied).
  const badKeys = Object.entries(candidate.keys)
    .filter(([key, value]) => isBackupKey(key) && !isStorableValue(value))
    .map(([key]) => key)
    .sort();
  if (badKeys.length > 0) return { ok: false, error: "invalid-values", badKeys };
  const extraKeys = Array.isArray(candidate.extraKeys)
    ? candidate.extraKeys.filter((k): k is string => typeof k === "string")
    : Object.keys(candidate.keys).filter(
        (k) => !(KNOWN_ERP_STORAGE_KEYS as readonly string[]).includes(k),
      );
  return {
    ok: true,
    payload: {
      formatVersion: BROWSER_BACKUP_FORMAT_VERSION,
      exportedAt:
        typeof candidate.exportedAt === "string"
          ? candidate.exportedAt
          : new Date().toISOString(),
      origin: "azzam-marine-erp-browser",
      keys: candidate.keys,
      extraKeys,
    },
    keyCount,
  };
}

function isStorableValue(value: unknown): boolean {
  if (value === null) return true;
  if (typeof value !== "string") return false;
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

function validateBrowserBackupJson(raw: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "invalid-json" };
  }
  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "wrong-format" };
  }
  return validatePayloadShape(parsed as Partial<BrowserBackupPayload>);
}

function validateBrowserBackupCsv(raw: string): BackupValidationResult {
  const matrix = parseCsvText(raw);
  if (matrix.length < 2) return { ok: false, error: "wrong-format" };
  const headers = matrix[0]!.map((h) => h.trim().toLowerCase());
  const typeIdx = headers.indexOf("type");
  const keyIdx = headers.indexOf("key");
  const valueIdx = headers.indexOf("value");
  if (typeIdx < 0 || keyIdx < 0 || valueIdx < 0) {
    return { ok: false, error: "wrong-format" };
  }

  let formatVersion: number | undefined;
  let exportedAt: string | undefined;
  let origin: string | undefined;
  const keys: Record<string, string | null> = {};
  const extraKeys: string[] = [];

  for (let r = 1; r < matrix.length; r += 1) {
    const row = matrix[r]!;
    const type = (row[typeIdx] ?? "").trim().toLowerCase();
    const key = row[keyIdx] ?? "";
    const value = row[valueIdx] ?? "";
    if (type === "meta") {
      if (key === "formatVersion") formatVersion = Number(value);
      else if (key === "exportedAt") exportedAt = value;
      else if (key === "origin") origin = value;
      continue;
    }
    if (type === "data" || type === "extra") {
      if (!key) continue;
      keys[key] = value === "__NULL__" ? null : value;
      if (type === "extra") extraKeys.push(key);
    }
  }

  return validatePayloadShape({
    formatVersion: formatVersion as typeof BROWSER_BACKUP_FORMAT_VERSION,
    exportedAt,
    origin: origin as BrowserBackupPayload["origin"],
    keys,
    extraKeys,
  });
}

/** Accepts Excel CSV (preferred) or legacy JSON backups. */
export function validateBrowserBackup(raw: string): BackupValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "wrong-format" };
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return validateBrowserBackupJson(raw);
  }
  return validateBrowserBackupCsv(raw);
}

/**
 * Writes a validated backup into the REAL workspace, replacing its data:
 * workspace keys the backup does not carry (created after it was taken) are
 * removed (F13). Shared keys (preferences) are only overwritten, never removed.
 *
 * All-or-nothing: if any write fails (e.g. quota), every key already written
 * or removed is put back to its previous value, so "Import failed — no
 * changes applied" stays true. Refused in the demo workspace.
 *
 * On success every tab, this one included, is signalled to reload and this
 * page gets no storage from then on (F14): its in-memory stores still hold the
 * pre-restore data, and any save before the reload (an activity row, a
 * debounced store write) would write rows from after the backup back over it.
 * Record anything about the restore after the reload.
 */
export function applyBrowserBackup(payload: BrowserBackupPayload): boolean {
  if (getBootWorkspace() !== "real") return false;
  const storage = getBrowserLocalStorage();
  if (!storage) return false;
  const entries: Array<[string, string | null]> = Object.entries(
    payload.keys,
  ).filter(([key]) => isBackupKey(key));
  const inBackup = new Set(entries.map(([key]) => key));
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && isBackupKey(key) && isWorkspaceScopedKey(key) && !inBackup.has(key)) {
      entries.push([key, null]);
    }
  }
  // Insertion order of `previous` is write order.
  const previous = new Map<string, string | null>();
  try {
    for (const [key, value] of entries) {
      if (!previous.has(key)) previous.set(key, storage.getItem(key));
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, value);
    }
  } catch {
    rollbackBackupWrites(storage, previous);
    return false;
  }
  signalAllTabsReload({ holdThisTab: true });
  return true;
}

/**
 * Puts every touched key back to its pre-import value. Keys are restored in
 * reverse write order (later writes consumed the quota earlier keys need), and
 * keys that still fail are retried while each pass makes progress.
 * Returns the keys that could not be restored (empty on full rollback).
 */
export function rollbackBackupWrites(
  storage: Storage,
  previous: Map<string, string | null>,
): string[] {
  let pending = [...previous.keys()].reverse();
  while (pending.length > 0) {
    const failed: string[] = [];
    for (const key of pending) {
      const value = previous.get(key) ?? null;
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
      } catch {
        failed.push(key);
      }
    }
    if (failed.length === pending.length) return failed;
    pending = failed;
  }
  return [];
}
