/**
 * Browser-local cross-tab awareness for entity stores.
 * Not multi-user ACID — other tabs in the same browser profile only.
 */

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
    emit({
      storageKey: event.key,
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
    const storage =
      typeof globalThis !== "undefined"
        ? (globalThis as { localStorage?: Storage }).localStorage
        : undefined;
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
