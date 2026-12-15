/**
 * Storage workspaces (frontend-local, Phase 0 RT-02).
 *
 * The browser holds two fully separate data sets:
 * - "real": the ERP keys as they always were (`azzam-marine:<name>`).
 * - "demo": the same logical keys stored under `azzam-marine:demo-ws:<name>`.
 *
 * Every store reads and writes through `getBrowserLocalStorage()`, which
 * returns the raw storage in the real workspace and a prefixing view in the
 * demo workspace. Demo code therefore never touches a real key, and real
 * reports never see a demo record. Preferences (theme/language/sidebar) are
 * shared by both workspaces.
 *
 * Each page captures the workspace it booted in. If another tab switches the
 * workspace, this page gets no storage at all (reads and writes are refused)
 * until it reloads, so in-memory data of one workspace can never be written
 * into the other.
 *
 * Not a database and not a security boundary: anyone with devtools can edit
 * localStorage directly.
 */

import { getLocalDbStorage } from "@/lib/local-db-storage";

export type StorageWorkspace = "real" | "demo";

/** Raw key holding the active workspace. Absent = real. */
export const WORKSPACE_FLAG_KEY = "azzam-marine:workspace:v1";

/** Raw key bumped to ask every open tab to reload (workspace switch, restore). */
export const RELOAD_SIGNAL_KEY = "azzam-marine:reload-signal:v1";

const ERP_PREFIX = "azzam-marine:";
export const DEMO_KEY_PREFIX = "azzam-marine:demo-ws:";

/** Keys shared by both workspaces (never prefixed). */
const SHARED_KEYS = new Set<string>([
  "azzam-marine:preferences:v1",
  WORKSPACE_FLAG_KEY,
  RELOAD_SIGNAL_KEY,
]);

export function getRawLocalStorage(): Storage | null {
  // On-premise mode: the SQLite-backed mirror replaces localStorage (CR-LOCAL-DB-01).
  const localDb = getLocalDbStorage();
  if (localDb) return localDb;
  try {
    if (typeof globalThis === "undefined") return null;
    return (globalThis as { localStorage?: Storage }).localStorage ?? null;
  } catch {
    return null;
  }
}

export function readWorkspaceFlag(raw: Storage | null = getRawLocalStorage()): StorageWorkspace {
  try {
    return raw?.getItem(WORKSPACE_FLAG_KEY) === "demo" ? "demo" : "real";
  } catch {
    return "real";
  }
}

let bootWorkspace: StorageWorkspace | null = null;
/** Reload-signal value this page accepted (at boot, or written by itself). */
let acceptedReloadSignal: string | null = null;

function readReloadSignal(raw: Storage | null = getRawLocalStorage()): string | null {
  try {
    return raw?.getItem(RELOAD_SIGNAL_KEY) ?? null;
  } catch {
    return null;
  }
}

/** The workspace this page booted in (captured on first storage access). */
export function getBootWorkspace(): StorageWorkspace {
  if (bootWorkspace == null) {
    bootWorkspace = readWorkspaceFlag();
    acceptedReloadSignal = readReloadSignal();
  }
  return bootWorkspace;
}

/**
 * True when another tab has switched the workspace or restored a backup since
 * this page loaded. Its in-memory stores are stale, so it must not write.
 */
export function isPageStorageStale(raw: Storage | null = getRawLocalStorage()): boolean {
  if (!raw) return false;
  const boot = getBootWorkspace();
  if (readWorkspaceFlag(raw) !== boot) return true;
  return readReloadSignal(raw) !== acceptedReloadSignal;
}

/** True when an ERP key belongs to a workspace (i.e. is not shared). */
export function isWorkspaceScopedKey(key: string): boolean {
  return (
    key.startsWith(ERP_PREFIX) &&
    !key.startsWith(DEMO_KEY_PREFIX) &&
    !SHARED_KEYS.has(key)
  );
}

export function toDemoKey(key: string): string {
  return isWorkspaceScopedKey(key)
    ? `${DEMO_KEY_PREFIX}${key.slice(ERP_PREFIX.length)}`
    : key;
}

/** Inverse of `toDemoKey` for raw demo keys; null when not a demo key. */
export function fromDemoKey(rawKey: string): string | null {
  return rawKey.startsWith(DEMO_KEY_PREFIX)
    ? `${ERP_PREFIX}${rawKey.slice(DEMO_KEY_PREFIX.length)}`
    : null;
}

/** Raw keys that make up the demo workspace. */
export function listRawDemoKeys(raw: Storage | null = getRawLocalStorage()): string[] {
  if (!raw) return [];
  const keys: string[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const k = raw.key(i);
    if (k && k.startsWith(DEMO_KEY_PREFIX)) keys.push(k);
  }
  return keys;
}

/** Storage view over the demo workspace (scoped keys are prefixed). */
function createDemoStorageView(raw: Storage): Storage {
  const visibleKeys = () => {
    const keys: string[] = [];
    for (let i = 0; i < raw.length; i += 1) {
      const k = raw.key(i);
      if (!k) continue;
      const logical = fromDemoKey(k);
      if (logical) keys.push(logical);
      else if (!isWorkspaceScopedKey(k) && !k.startsWith(DEMO_KEY_PREFIX)) keys.push(k);
    }
    return keys;
  };
  return {
    get length() {
      return visibleKeys().length;
    },
    key(index: number) {
      return visibleKeys()[index] ?? null;
    },
    getItem(key: string) {
      return raw.getItem(toDemoKey(key));
    },
    setItem(key: string, value: string) {
      raw.setItem(toDemoKey(key), value);
    },
    removeItem(key: string) {
      raw.removeItem(toDemoKey(key));
    },
    clear() {
      for (const k of listRawDemoKeys(raw)) raw.removeItem(k);
    },
  };
}

let demoView: { raw: Storage; view: Storage } | null = null;

/**
 * Storage for the workspace this page booted in, or null when unavailable
 * or when another tab has switched the workspace since this page loaded.
 */
/** Set by storage-transaction.ts while an atomic posting runs (AM-52). */
let storageInterceptor: ((base: Storage) => Storage) | null = null;

export function __setWorkspaceStorageInterceptor(
  fn: ((base: Storage) => Storage) | null,
): void {
  storageInterceptor = fn;
}

function baseWorkspaceStorage(): Storage | null {
  const raw = getRawLocalStorage();
  if (!raw) return null;
  const boot = getBootWorkspace();
  if (isPageStorageStale(raw)) return null;
  if (boot === "real") return raw;
  if (!demoView || demoView.raw !== raw) {
    demoView = { raw, view: createDemoStorageView(raw) };
  }
  return demoView.view;
}

export function getWorkspaceStorage(): Storage | null {
  const base = baseWorkspaceStorage();
  return base && storageInterceptor ? storageInterceptor(base) : base;
}

/** Workspace-specific IndexedDB name (images / documents). */
export function workspaceDbName(base: string): string {
  return getBootWorkspace() === "demo" ? `${base}::demo-ws` : base;
}

/**
 * Ask every open tab (including this one, via the caller) to reload.
 * By default this tab stays writable until it reloads; with `holdThisTab`
 * it is blocked like every other tab (after a restore, F14).
 */
export function signalAllTabsReload(options: { holdThisTab?: boolean } = {}): void {
  try {
    const raw = getRawLocalStorage();
    if (!raw) return;
    getBootWorkspace();
    const value = String(Date.now());
    raw.setItem(RELOAD_SIGNAL_KEY, value);
    // This tab issued the signal; it reloads itself.
    if (!options.holdThisTab) acceptedReloadSignal = value;
  } catch {
    /* ignore */
  }
}

/** Re-capture the boot workspace from the current storage (after LocalDbGate installs the DB mirror). */
export function rebaseBootWorkspace(): void {
  __resetStorageWorkspaceForTests();
  getBootWorkspace();
}

export function __resetStorageWorkspaceForTests(): void {
  bootWorkspace = null;
  acceptedReloadSignal = null;
  demoView = null;
}
