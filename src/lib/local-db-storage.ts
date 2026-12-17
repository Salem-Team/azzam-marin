/**
 * Offline local database mirror (CR-LOCAL-DB-01), browser side.
 *
 * When the app runs on-premise with AZZAM_LOCAL_DB=1, `LocalDbGate` loads the
 * whole SQLite key/value set once and installs it here. Stores keep their
 * synchronous Storage API: reads come from memory, every write is queued and
 * sent to /api/kv in order (one request in flight, retried until saved), so
 * data survives a cleared browser and is not bound by the localStorage quota.
 * Other tabs receive each write over a BroadcastChannel and a synthetic
 * `storage` event, so existing cross-tab listeners keep working.
 */

import type { KvOp } from "@/lib/server/local-db";

const ERP_PREFIX = "azzam-marine:";
/** Stays in real localStorage: the head boot script reads it before paint. */
const PREFERENCES_KEY = "azzam-marine:preferences:v1";
const CHANNEL_NAME = "azzam-marine:local-db:v1";
const RETRY_MS = 2000;

let mirror: Storage | null = null;
let pending: KvOp[] = [];
let inFlight = false;
let channel: BroadcastChannel | null = null;

export function getLocalDbStorage(): Storage | null {
  return mirror;
}

/** True while some writes have not reached the database yet. */
export function hasUnsavedLocalDbWrites(): boolean {
  return inFlight || pending.length > 0;
}

function flush(): void {
  if (inFlight || pending.length === 0) return;
  const batch = pending;
  pending = [];
  inFlight = true;
  fetch("/api/kv", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ops: batch }),
  })
    .then((res) => {
      if (!res.ok) throw new Error(`kv ${res.status}`);
      inFlight = false;
      flush();
    })
    .catch(() => {
      // Keep order: failed batch goes back in front of anything queued since.
      pending = batch.concat(pending);
      inFlight = false;
      setTimeout(flush, RETRY_MS);
    });
}

function createMirror(map: Map<string, string>, send: (op: KvOp) => void): Storage {
  let keys: string[] | null = null;
  const keyList = () => (keys ??= [...map.keys()]);
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => keyList()[i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, value: string) => {
      const v = String(value);
      if (!map.has(k)) keys = null;
      map.set(k, v);
      send({ k, v });
    },
    removeItem: (k: string) => {
      if (!map.has(k)) return;
      map.delete(k);
      keys = null;
      send({ k, v: null });
    },
    clear: () => {
      for (const k of [...map.keys()]) {
        map.delete(k);
        send({ k, v: null });
      }
      keys = null;
    },
  };
}

/**
 * Installs the mirror from the database snapshot. The first time the database
 * is empty, ERP keys already in this browser's localStorage are copied in.
 */
export function installLocalDbStorage(snapshot: Record<string, string>): Storage {
  const map = new Map(Object.entries(snapshot));
  map.delete(PREFERENCES_KEY);

  const send = (op: KvOp) => {
    pending.push(op);
    channel?.postMessage(op);
    flush();
  };
  const storage = createMirror(map, send);

  if (map.size === 0 && typeof localStorage !== "undefined") {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(ERP_PREFIX) && k !== PREFERENCES_KEY) {
        const v = localStorage.getItem(k);
        if (v != null) storage.setItem(k, v);
      }
    }
  }

  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (msg) => {
      const op = msg.data as KvOp;
      if (typeof op?.k !== "string") return;
      const oldValue = map.get(op.k) ?? null;
      if (op.v == null) map.delete(op.k);
      else map.set(op.k, op.v);
      window.dispatchEvent(new StorageEvent("storage", { key: op.k, oldValue, newValue: op.v }));
    };
  }

  window.addEventListener("beforeunload", (event) => {
    if (hasUnsavedLocalDbWrites()) event.preventDefault();
  });

  mirror = storage;
  return storage;
}

export function __resetLocalDbForTests(): void {
  mirror = null;
  pending = [];
  inFlight = false;
  channel?.close();
  channel = null;
}

/* ───────────── binary files on the offline install ───────────── */

/** True when files (images, documents) go to the local database, not IndexedDB. */
export function usesLocalDbBlobs(): boolean {
  return mirror !== null;
}

const blobUrl = (bucket: string, id: string) =>
  `/api/blob?bucket=${encodeURIComponent(bucket)}&id=${encodeURIComponent(id)}`;

export async function localDbPutBlob(bucket: string, id: string, blob: Blob): Promise<void> {
  const res = await fetch(blobUrl(bucket, id), {
    method: "PUT",
    headers: { "Content-Type": blob.type || "application/octet-stream" },
    body: blob,
  });
  if (!res.ok) throw new Error(`blob-put-failed-${res.status}`);
}

export async function localDbGetBlob(bucket: string, id: string): Promise<Blob | null> {
  const res = await fetch(blobUrl(bucket, id), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`blob-get-failed-${res.status}`);
  return res.blob();
}

export async function localDbDeleteBlob(bucket: string, id: string): Promise<void> {
  const res = await fetch(blobUrl(bucket, id), { method: "DELETE" });
  if (!res.ok) throw new Error(`blob-delete-failed-${res.status}`);
}
