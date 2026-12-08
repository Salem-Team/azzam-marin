import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";

import {
  captureStorageSnapshot,
  storageSnapshotChanged,
} from "@/lib/cross-tab-sync";

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") {
    globalThis.localStorage.clear();
    return;
  }
  const map = new Map<string, string>();
  globalThis.localStorage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe("cross-tab-sync snapshots", () => {
  beforeEach(() => {
    ensureLocalStorage();
  });

  it("detects storage snapshot changes", () => {
    const key = "azzam-marine:test-key:v1";
    const snap = captureStorageSnapshot(key);
    assert.equal(storageSnapshotChanged(key, snap), false);
    globalThis.localStorage.setItem(key, JSON.stringify({ v: 1 }));
    assert.equal(storageSnapshotChanged(key, snap), true);
  });
});
