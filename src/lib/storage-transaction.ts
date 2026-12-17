/**
 * All-or-nothing browser-storage writes for multi-store postings (AM-52).
 *
 * A posting (sales invoice, purchase invoice, receipt, stocktake …) writes
 * several stores in turn. Stores used to ignore a failed `setItem`, so a quota
 * error left e.g. the invoice "posted" while stock was unchanged, or the
 * reverse. Inside `runStorageTransaction`:
 *  - the original value of every key is recorded before its first write;
 *  - a failed write is recorded even when the store swallows the error;
 *  - if the body throws or any write failed, every touched key is restored,
 *    each touched store reloads its memory from storage (memory = storage),
 *    and the error is raised.
 *
 * Browser-local only. Not a server transaction, not multi-tab ACID.
 */

import { __setWorkspaceStorageInterceptor } from "@/lib/storage-workspace";

export class StorageTransactionError extends Error {
  readonly code = "persist-failed";
  constructor(
    readonly storageKey: string,
    readonly cause?: unknown,
  ) {
    super("persist-failed");
    this.name = "StorageTransactionError";
  }
}

type Reloader = () => void;
const reloaders = new Map<string, Set<Reloader>>();

/**
 * A store registers how to re-read its key from storage. Call at module load;
 * any store written inside a transaction must be registered, otherwise its
 * memory could keep a change that storage rolled back.
 */
export function registerStorageReloader(storageKey: string, reload: Reloader): void {
  let set = reloaders.get(storageKey);
  if (!set) {
    set = new Set();
    reloaders.set(storageKey, set);
  }
  set.add(reload);
}

/**
 * AM-11: re-read every store registered for `storageKey` from storage (used
 * when another tab wrote the key). Returns false when no store is registered.
 */
export function reloadRegisteredStores(storageKey: string): boolean {
  const set = reloaders.get(storageKey);
  if (!set || set.size === 0) return false;
  for (const reload of set) {
    try {
      reload();
    } catch {
      /* a bad payload is quarantined by the store's own loader */
    }
  }
  return true;
}

/** Test support: keys with a registered reloader. */
export function __registeredReloaderKeys(): string[] {
  return [...reloaders.keys()];
}

interface ActiveTxn {
  originals: Map<string, string | null>;
  failure: { key: string; error: unknown } | null;
}

let active: ActiveTxn | null = null;

export function isStorageTransactionActive(): boolean {
  return active != null;
}

function wrap(base: Storage, txn: ActiveTxn): Storage {
  const remember = (key: string) => {
    if (!txn.originals.has(key)) txn.originals.set(key, base.getItem(key));
  };
  return {
    get length() {
      return base.length;
    },
    key: (i: number) => base.key(i),
    getItem: (key: string) => base.getItem(key),
    setItem: (key: string, value: string) => {
      remember(key);
      try {
        base.setItem(key, value);
      } catch (error) {
        if (!txn.failure) txn.failure = { key, error };
        throw error;
      }
    },
    removeItem: (key: string) => {
      remember(key);
      base.removeItem(key);
    },
    clear: () => {
      throw new Error("clear-in-transaction");
    },
  };
}

function rollback(txn: ActiveTxn, base: Storage | null): void {
  if (base) {
    for (const [key, original] of txn.originals) {
      try {
        if (original == null) base.removeItem(key);
        else base.setItem(key, original);
      } catch {
        /* restoring a smaller-or-equal payload; nothing more can be done */
      }
    }
  }
  for (const key of txn.originals.keys()) {
    for (const reload of reloaders.get(key) ?? []) {
      try {
        reload();
      } catch {
        /* a bad payload is quarantined by the store's own loader */
      }
    }
  }
}

/**
 * Run `body` so its storage writes land together or not at all. Nested calls
 * join the outer transaction.
 */
export function runStorageTransaction<T>(body: () => T): T {
  if (active) return body();
  const txn: ActiveTxn = { originals: new Map(), failure: null };
  let base: Storage | null = null;
  active = txn;
  __setWorkspaceStorageInterceptor((b) => {
    base = b;
    return wrap(b, txn);
  });
  let result: T;
  try {
    result = body();
  } catch (error) {
    __setWorkspaceStorageInterceptor(null);
    active = null;
    rollback(txn, base);
    // Keep the store's own error (its code is mapped to a message in the UI);
    // only a raw storage exception is replaced by StorageTransactionError.
    if (txn.failure && txn.failure.error === error) {
      throw new StorageTransactionError(txn.failure.key, error);
    }
    throw error;
  }
  __setWorkspaceStorageInterceptor(null);
  active = null;
  if (txn.failure) {
    rollback(txn, base);
    throw new StorageTransactionError(txn.failure.key, txn.failure.error);
  }
  return result;
}
