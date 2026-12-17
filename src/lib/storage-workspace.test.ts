import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  applyBrowserBackup,
  exportBrowserBackup,
  type BrowserBackupPayload,
} from "@/lib/settings/browser-backup";
import {
  DEMO_KEY_PREFIX,
  WORKSPACE_FLAG_KEY,
  __resetStorageWorkspaceForTests,
  fromDemoKey,
  getWorkspaceStorage,
  isWorkspaceScopedKey,
  listRawDemoKeys,
  toDemoKey,
  workspaceDbName,
} from "@/lib/storage-workspace";

const raw = () => globalThis.localStorage;

function boot(workspace: "real" | "demo") {
  if (workspace === "demo") raw().setItem(WORKSPACE_FLAG_KEY, "demo");
  else raw().removeItem(WORKSPACE_FLAG_KEY);
  __resetStorageWorkspaceForTests();
}

describe("storage workspaces", () => {
  beforeEach(() => {
    raw().clear();
    __resetStorageWorkspaceForTests();
  });

  it("maps ERP keys into the demo namespace; shared keys stay global", () => {
    assert.equal(toDemoKey("azzam-marine:sales-invoices:v1"), `${DEMO_KEY_PREFIX}sales-invoices:v1`);
    assert.equal(fromDemoKey(`${DEMO_KEY_PREFIX}sales-invoices:v1`), "azzam-marine:sales-invoices:v1");
    assert.equal(isWorkspaceScopedKey("azzam-marine:preferences:v1"), false);
    assert.equal(isWorkspaceScopedKey(WORKSPACE_FLAG_KEY), false);
    assert.equal(isWorkspaceScopedKey("azzam-marine-erp.theme"), false);
  });

  it("demo writes never touch real keys, and real reads never see demo keys", () => {
    raw().setItem("azzam-marine:sales-invoices:v1", "REAL");
    boot("demo");
    const demo = getWorkspaceStorage()!;
    assert.equal(demo.getItem("azzam-marine:sales-invoices:v1"), null);
    demo.setItem("azzam-marine:sales-invoices:v1", "DEMO");
    demo.setItem("azzam-marine:preferences:v1", "PREFS");
    assert.equal(raw().getItem("azzam-marine:sales-invoices:v1"), "REAL");
    assert.equal(raw().getItem(`${DEMO_KEY_PREFIX}sales-invoices:v1`), "DEMO");
    assert.equal(raw().getItem("azzam-marine:preferences:v1"), "PREFS");
    demo.clear();
    assert.deepEqual(listRawDemoKeys(), []);
    assert.equal(raw().getItem("azzam-marine:sales-invoices:v1"), "REAL");
    assert.equal(raw().getItem("azzam-marine:preferences:v1"), "PREFS");
  });

  it("a page refuses storage once another tab switches the workspace", () => {
    boot("real");
    assert.ok(getWorkspaceStorage());
    raw().setItem(WORKSPACE_FLAG_KEY, "demo"); // other tab entered demo
    assert.equal(getWorkspaceStorage(), null);
    __resetStorageWorkspaceForTests(); // reload
    assert.ok(getWorkspaceStorage());
    raw().removeItem(WORKSPACE_FLAG_KEY); // other tab exited demo
    assert.equal(getWorkspaceStorage(), null);
  });

  it("demo workspace uses separate IndexedDB databases", () => {
    boot("real");
    assert.equal(workspaceDbName("azzam-marine-item-images"), "azzam-marine-item-images");
    boot("demo");
    assert.equal(workspaceDbName("azzam-marine-item-images"), "azzam-marine-item-images::demo-ws");
  });
});

describe("backup and restore (PH0-22)", () => {
  beforeEach(() => {
    raw().clear();
    __resetStorageWorkspaceForTests();
  });

  it("exports real data only — never demo keys or the workspace flag", () => {
    raw().setItem("azzam-marine:customers:v1", "REAL");
    raw().setItem(`${DEMO_KEY_PREFIX}customers:v1`, "DEMO");
    raw().setItem("azzam-marine:reload-signal:v1", "1");
    const payload = exportBrowserBackup()!;
    assert.equal(payload.keys["azzam-marine:customers:v1"], "REAL");
    assert.ok(!Object.keys(payload.keys).some((k) => k.startsWith(DEMO_KEY_PREFIX)));
    assert.ok(!(WORKSPACE_FLAG_KEY in payload.keys));
    assert.ok(!("azzam-marine:reload-signal:v1" in payload.keys));
  });

  it("export and restore are refused inside the demo workspace", () => {
    boot("demo");
    assert.equal(exportBrowserBackup(), null);
    const payload: BrowserBackupPayload = {
      formatVersion: 1,
      exportedAt: "x",
      origin: "azzam-marine-erp-browser",
      keys: { "azzam-marine:customers:v1": "X" },
      extraKeys: [],
    };
    assert.equal(applyBrowserBackup(payload), false);
    assert.equal(raw().getItem("azzam-marine:customers:v1"), null);
  });

  it("a restore that fails part-way puts every key back (no silent partial restore)", () => {
    raw().setItem("azzam-marine:customers:v1", "OLD-C");
    raw().setItem("azzam-marine:items:v1", "OLD-I");
    const payload: BrowserBackupPayload = {
      formatVersion: 1,
      exportedAt: "x",
      origin: "azzam-marine-erp-browser",
      keys: {
        "azzam-marine:customers:v1": "NEW-C",
        "azzam-marine:items:v1": "NEW-I",
        [`${DEMO_KEY_PREFIX}items:v1`]: "INJECTED",
        [WORKSPACE_FLAG_KEY]: "demo",
      },
      extraKeys: [],
    };
    const realSet = raw().setItem.bind(raw());
    raw().setItem = (k: string, v: string) => {
      if (v === "NEW-I") throw new Error("QuotaExceededError");
      realSet(k, v);
    };
    try {
      assert.equal(applyBrowserBackup(payload), false);
    } finally {
      raw().setItem = realSet;
    }
    assert.equal(raw().getItem("azzam-marine:customers:v1"), "OLD-C");
    assert.equal(raw().getItem("azzam-marine:items:v1"), "OLD-I");
    assert.equal(raw().getItem(`${DEMO_KEY_PREFIX}items:v1`), null);
    assert.equal(raw().getItem(WORKSPACE_FLAG_KEY), null);
  });

  it("a successful restore writes real keys and ignores demo/control keys", () => {
    const payload: BrowserBackupPayload = {
      formatVersion: 1,
      exportedAt: "x",
      origin: "azzam-marine-erp-browser",
      keys: {
        "azzam-marine:customers:v1": "NEW-C",
        [WORKSPACE_FLAG_KEY]: "demo",
      },
      extraKeys: [],
    };
    assert.equal(applyBrowserBackup(payload), true);
    assert.equal(raw().getItem("azzam-marine:customers:v1"), "NEW-C");
    assert.equal(raw().getItem(WORKSPACE_FLAG_KEY), null);
  });
});
