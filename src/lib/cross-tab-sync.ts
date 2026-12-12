/**
 * Browser-local cross-tab awareness for entity stores.
 * Not multi-user ACID — other tabs in the same browser profile only.
 */

import {
  fromDemoKey,
  getBootWorkspace,
  isWorkspaceScopedKey,
} from "@/lib/storage-workspace";
import { getBrowserLocalStorage } from "@/lib/browser-entity-store";

export type CrossTabSource = "storage" | "broadcast";

export type CrossTabWriteEvent = {
  storageKey: string;
  source: CrossTabSource;
  at: number;
  tabId: string;
};

type Listener = (event: CrossTabWriteEvent) => void;

const CHANNEL_NAME = "azzam-marine:entity-sync:v1";
const TAB_ID =
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const listeners = new Set<Listener>();
const keyListeners = new Map<string, Set<Listener>>();

let channel: BroadcastChannel | null = null;
let storageBound = false;

function ensureChannel(): BroadcastChannel | null {
  if (typeof window === "undefined") return null;
  if (typeof BroadcastChannel === "undefined") return null;
  if (channel) return channel;
  try {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (msg) => {
      const data = msg.data as {
        type?: string;
        storageKey?: string;
        tabId?: string;
        at?: number;
      };
      if (data?.type !== "entity-write" || !data.storageKey) return;
      if (data.tabId === TAB_ID) return;
      // Only tabs in the same workspace (real / demo) share entity writes.
      if ((data as { workspace?: string }).workspace !== getBootWorkspace()) return;
      emit({
        storageKey: data.storageKey,
        source: "broadcast",
        at: typeof data.at === "number" ? data.at : Date.now(),
        tabId: data.tabId ?? "unknown",
      });
    };
  } catch {
    channel = null;
  }
  return channel;
}

function ensureStorageListener() {
  if (storageBound || typeof window === "undefined") return;
  storageBound = true;
  window.addEventListener("storage", (event) => {
    if (!event.key) return;
    // Translate raw keys to logical keys of this page's workspace; ignore the other workspace.
    const demoLogical = fromDemoKey(event.key);
    let logicalKey: string;
    if (getBootWorkspace() === "demo") {
      if (demoLogical) logicalKey = demoLogical;
      else if (isWorkspaceScopedKey(event.key)) return;
      else logicalKey = event.key;
    } else {
      if (demoLogical) return;
      logicalKey = event.key;
    }
    emit({
      storageKey: logicalKey,
      source: "storage",
      at: Date.now(),
      tabId: "remote",
    });
  });
}

function emit(event: CrossTabWriteEvent) {
  for (const listener of listeners) listener(event);
  const keyed = keyListeners.get(event.storageKey);
  if (!keyed) return;
  for (const listener of keyed) listener(event);
}

/** Call after a successful localStorage write from this tab. */
export function announceEntityWrite(storageKey: string): void {
  if (!storageKey || typeof window === "undefined") return;
  ensureChannel();
  ensureStorageListener();
  try {
    channel?.postMessage({
      type: "entity-write",
      storageKey,
      workspace: getBootWorkspace(),
      tabId: TAB_ID,
      at: Date.now(),
    });
  } catch {
    /* ignore */
  }
}

/** Subscribe to all entity writes from other tabs. */
export function subscribeEntityWrites(listener: Listener): () => void {
  ensureChannel();
  ensureStorageListener();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Subscribe to writes for one storage key from other tabs. */
export function subscribeEntityKey(
  storageKey: string,
  listener: Listener,
): () => void {
  ensureChannel();
  ensureStorageListener();
  let set = keyListeners.get(storageKey);
  if (!set) {
    set = new Set();
    keyListeners.set(storageKey, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) keyListeners.delete(storageKey);
  };
}

export function getCrossTabId(): string {
  return TAB_ID;
}

/** Opaque snapshot of a localStorage payload for stale-write detection. */
export function captureStorageSnapshot(storageKey: string): string | null {
  try {
    const storage = getBrowserLocalStorage();
    if (!storage) return null;
    return storage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function storageSnapshotChanged(
  storageKey: string,
  snapshot: string | null,
): boolean {
  const current = captureStorageSnapshot(storageKey);
  if (snapshot == null && current == null) return false;
  return snapshot !== current;
}

/**
 * Serialized snapshot of ONE record (by id) inside a `{version, records}` or
 * array payload; null when the key or record is absent. Used so that edits of
 * different records in other tabs are not reported as conflicts.
 */
export function captureRecordSnapshot(
  storageKey: string,
  recordId: string,
): string | null {
  const raw = captureStorageSnapshot(storageKey);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { records?: unknown } | unknown[];
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as { records?: unknown }).records)
        ? ((parsed as { records: unknown[] }).records)
        : [];
    const found = list.find(
      (r) => !!r && typeof r === "object" && (r as { id?: unknown }).id === recordId,
    );
    return found ? JSON.stringify(found) : null;
  } catch {
    return null;
  }
}
