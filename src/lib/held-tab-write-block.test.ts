import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  applyBrowserBackup,
  rollbackBackupWrites,
  type BrowserBackupPayload,
} from "@/lib/settings/browser-backup";
import {
  RELOAD_SIGNAL_KEY,
  WORKSPACE_FLAG_KEY,
  __resetStorageWorkspaceForTests,
  getWorkspaceStorage,
  isPageStorageStale,
  signalAllTabsReload,
} from "@/lib/storage-workspace";

const raw = () => globalThis.localStorage;
const KEY = "azzam-marine:customers:v1";

describe("tabs held after another tab restores a backup (Codex P1)", () => {
  beforeEach(() => {
    raw().clear();
    __resetStorageWorkspaceForTests();
  });

  it("refuses storage once another tab writes the reload signal", () => {
    raw().setItem(RELOAD_SIGNAL_KEY, "100");
    assert.ok(getWorkspaceStorage(), "page boots writable");
    raw().setItem(KEY, '{"version":1,"records":["restored"]}');
    // Another tab finished a restore and signalled every tab.
    raw().setItem(RELOAD_SIGNAL_KEY, "200");
    assert.equal(isPageStorageStale(), true);
    assert.equal(getWorkspaceStorage(), null, "held tab gets no storage");
    // A store save in the held tab therefore cannot touch the restored key.
    getWorkspaceStorage()?.setItem(KEY, '{"version":1,"records":["stale"]}');
    assert.equal(raw().getItem(KEY), '{"version":1,"records":["restored"]}');
  });

  it("a page that boots after the signal is writable", () => {
    raw().setItem(RELOAD_SIGNAL_KEY, "200");
    assert.ok(getWorkspaceStorage());
    assert.equal(isPageStorageStale(), false);
  });

  it("the restoring tab stays writable after signalling, other tabs do not", () => {
    assert.ok(getWorkspaceStorage());
    signalAllTabsReload();
    assert.ok(getWorkspaceStorage(), "own signal keeps this tab writable");
    // Simulate a second page that booted before the signal.
    const signal = raw().getItem(RELOAD_SIGNAL_KEY);
    raw().setItem(RELOAD_SIGNAL_KEY, "older");
    __resetStorageWorkspaceForTests();
    assert.ok(getWorkspaceStorage());
    raw().setItem(RELOAD_SIGNAL_KEY, signal!);
    assert.equal(getWorkspaceStorage(), null);
  });

  it("workspace switch still blocks writes", () => {
    assert.ok(getWorkspaceStorage());
    raw().setItem(WORKSPACE_FLAG_KEY, "demo");
    assert.equal(getWorkspaceStorage(), null);
  });
});

/** Storage with a byte quota, to reproduce quota-ordering failures. */
function quotaStorage(limit: number): Storage {
  const map = new Map<string, string>();
  const used = () => [...map].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem(k, v) {
      const next = used() - (map.has(k) ? k.length + map.get(k)!.length : 0) + k.length + v.length;
      if (next > limit) throw new Error("QuotaExceededError");
      map.set(k, v);
    },
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
  };
}

describe("backup rollback order (Codex P2)", () => {
  it("restores a large earlier key that forward-order rollback could not", () => {
    // a (big) was shrunk, b grew into the freed space, c failed on quota.
    const s = quotaStorage(30);
    s.setItem("a", "x".repeat(20)); // 21
    const previous = new Map<string, string | null>([
      ["a", "x".repeat(20)],
      ["b", null],
    ]);
    s.setItem("a", "y"); // 2
    s.setItem("b", "z".repeat(20)); // 22 → total 24
    // Forward order would try to grow "a" back to 21 first and fail (45 > 30).
    const failed = rollbackBackupWrites(s, previous);
    assert.deepEqual(failed, []);
    assert.equal(s.getItem("a"), "x".repeat(20));
    assert.equal(s.getItem("b"), null);
  });

  it("applyBrowserBackup leaves every key unchanged when a later write fails", () => {
    raw().clear();
    __resetStorageWorkspaceForTests();
    raw().setItem("azzam-marine:customers:v1", "C0");
    raw().setItem("azzam-marine:suppliers:v1", "S0");
    const realSetItem = raw().setItem.bind(raw());
    let calls = 0;
    (raw() as Storage).setItem = (k: string, v: string) => {
      calls += 1;
      if (k === "azzam-marine:suppliers:v1" && v === "S1") throw new Error("QuotaExceededError");
      realSetItem(k, v);
    };
    try {
      const payload: BrowserBackupPayload = {
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        origin: "azzam-marine-erp-browser",
        keys: { "azzam-marine:customers:v1": "C1", "azzam-marine:suppliers:v1": "S1" },
        extraKeys: [],
      };
      assert.equal(applyBrowserBackup(payload), false);
    } finally {
      (raw() as Storage).setItem = realSetItem;
    }
    assert.ok(calls >= 2);
    assert.equal(raw().getItem("azzam-marine:customers:v1"), "C0");
    assert.equal(raw().getItem("azzam-marine:suppliers:v1"), "S0");
  });
});
