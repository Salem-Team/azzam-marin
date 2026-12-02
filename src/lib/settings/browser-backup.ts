import { getBrowserLocalStorage } from "@/lib/browser-entity-store";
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
  | { ok: false; error: BackupValidationError };

export type BackupValidationError =
  | "invalid-json"
  | "wrong-format"
  | "missing-keys"
  | "storage-unavailable";

function collectAllKeys(storage: Storage): string[] {
  const keys = new Set<string>(KNOWN_ERP_STORAGE_KEYS);
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (k?.startsWith("azzam-marine:")) keys.add(k);
  }
  return [...keys].sort();
}

export function exportBrowserBackup(): BrowserBackupPayload | null {
  const storage = getBrowserLocalStorage();
  if (!storage) return null;
  const allKeys = collectAllKeys(storage);
  const keys: Record<string, string | null> = {};
  const extraKeys: string[] = [];
  for (const key of allKeys) {
    const value = storage.getItem(key);
    keys[key] = value;
    if (!KNOWN_ERP_STORAGE_KEYS.includes(key)) extraKeys.push(key);
  }
  return {
    formatVersion: BROWSER_BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    origin: "azzam-marine-erp-browser",
    keys,
    extraKeys,
  };
}

export function validateBrowserBackup(raw: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "invalid-json" };
  }
  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "wrong-format" };
  }
  const p = parsed as BrowserBackupPayload;
  if (
    p.formatVersion !== BROWSER_BACKUP_FORMAT_VERSION ||
    p.origin !== "azzam-marine-erp-browser" ||
    !p.keys ||
    typeof p.keys !== "object"
  ) {
    return { ok: false, error: "wrong-format" };
  }
  const keyCount = Object.keys(p.keys).length;
  if (keyCount === 0) return { ok: false, error: "missing-keys" };
  return { ok: true, payload: p, keyCount };
}

export function applyBrowserBackup(payload: BrowserBackupPayload): boolean {
  const storage = getBrowserLocalStorage();
  if (!storage) return false;
  try {
    for (const [key, value] of Object.entries(payload.keys)) {
      if (!key.startsWith("azzam-marine:")) continue;
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, value);
    }
    return true;
  } catch {
    return false;
  }
}