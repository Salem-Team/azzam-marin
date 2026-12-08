import { getBrowserLocalStorage } from "@/lib/browser-entity-store";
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
  | { ok: false; error: BackupValidationError };

export type BackupValidationError =
  | "invalid-json"
  | "wrong-format"
  | "missing-keys"
  | "storage-unavailable";

const CSV_HEADERS = ["type", "key", "value"] as const;

function csvEscape(value: string | number | null | undefined): string {
  const s = value == null ? "" : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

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