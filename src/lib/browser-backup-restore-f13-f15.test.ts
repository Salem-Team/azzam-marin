import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, it } from "node:test";

import { createBrand } from "@/lib/brands-store";
import { listClientActivity } from "@/lib/client-activity-store";
import { EMPTY_CUSTOMER_FORM, createCustomer, listCustomers } from "@/lib/customers-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  applyBrowserBackup,
  browserBackupToCsv,
  exportBrowserBackup,
  validateBrowserBackup,
  type BrowserBackupPayload,
} from "@/lib/settings/browser-backup";
import { reloadRegisteredStores } from "@/lib/storage-transaction";
import {
  RELOAD_SIGNAL_KEY,
  __resetStorageWorkspaceForTests,
  getWorkspaceStorage,
  isPageStorageStale,
} from "@/lib/storage-workspace";

/**
 * DI F13–F15 (assessment 2026-12-12, probe p05): a restore must reproduce the
 * backup, must not be undone by this page's next write, and must reject
 * damaged values. Reproduces the probe on the real stores.
 */

const raw = () => globalThis.localStorage;
const ACTIVITY_KEY = "azzam-marine:client-activity:v1";
const PREFS_KEY = "azzam-marine:preferences:v1";

function snap(): Map<string, string> {
  const m = new Map<string, string>();
  for (let i = 0; i < raw().length; i += 1) {
    const k = raw().key(i)!;
    if (k.startsWith("azzam-marine:") && k !== RELOAD_SIGNAL_KEY) m.set(k, raw().getItem(k)!);
  }
  return m;
}

function diff(a: Map<string, string>, b: Map<string, string>): string[] {
  const out: string[] = [];
  for (const [k, v] of a) if (b.get(k) !== v) out.push(`changed:${k}`);
  for (const k of b.keys()) if (!a.has(k)) out.push(`extra:${k}`);
  return out.sort();
}

/** A fresh page load: new boot state and stores re-read from storage. */
function simulateReload() {
  __resetStorageWorkspaceForTests();
  reloadRegisteredStores(ACTIVITY_KEY);
  reloadRegisteredStores("azzam-marine:customers:v1");
}

function baselineAndBackup() {
  simulateReload();
  raw().setItem(PREFS_KEY, JSON.stringify({ locale: "ar" }));
  createCustomer({ ...EMPTY_CUSTOMER_FORM, nameEn: "Baseline Cust", nameAr: "أساس" } as never);
  const S0 = snap();
  const payload = exportBrowserBackup()!;
  return { S0, payload, csv: browserBackupToCsv(payload) };
}

describe("DI F13–F15: browser backup restore", () => {
  beforeEach(() => {
    raw().clear();
    simulateReload();
  });

  it("F13: restore removes keys created after the backup (brands, quarantine, custom)", () => {
    const { S0, csv } = baselineAndBackup();
    createBrand({ nameEn: "AfterBrand", nameAr: "علامة" } as never);
    raw().setItem("azzam-marine:quarantine:v1:probe:zz", JSON.stringify({ key: "x", raw: "x" }));
    raw().setItem("azzam-marine:custom:after", JSON.stringify(1));
    assert.ok(raw().getItem("azzam-marine:brands:v1"), "setup: brand key exists after the backup");

    const v = validateBrowserBackup(csv);
    assert.equal(v.ok, true);
    assert.equal(applyBrowserBackup(v.ok ? v.payload : (null as never)), true);
    assert.deepEqual(diff(S0, snap()), []);
  });

  it("F13: shared preferences are overwritten from the backup but never removed", () => {
    const { payload } = baselineAndBackup();
    const withoutPrefs: BrowserBackupPayload = { ...payload, keys: { ...payload.keys } };
    delete withoutPrefs.keys[PREFS_KEY];
    raw().setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
    assert.equal(applyBrowserBackup(withoutPrefs), true);
    assert.equal(raw().getItem(PREFS_KEY), JSON.stringify({ locale: "en" }));
  });

  it("F13: a failed restore also puts removed keys back", () => {
    const { payload } = baselineAndBackup();
    raw().setItem("azzam-marine:custom:a", "1");
    raw().setItem("azzam-marine:custom:b", "2");
    const before = snap();
    const realRemove = raw().removeItem.bind(raw());
    raw().removeItem = (k: string) => {
      if (k === "azzam-marine:custom:b") throw new Error("blocked");
      realRemove(k);
    };
    try {
      assert.equal(applyBrowserBackup(payload), false);
    } finally {
      raw().removeItem = realRemove;
    }
    assert.deepEqual(diff(before, snap()), []);
    assert.equal(isPageStorageStale(), false, "a failed restore does not hold the page");
  });

  it("F14: after a restore this page cannot write; rows from after the backup do not come back", () => {
    const { csv } = baselineAndBackup();
    const restoredLog = () => JSON.parse(raw().getItem(ACTIVITY_KEY)!).records as Array<{ summaryEn: string }>;
    createCustomer({ ...EMPTY_CUSTOMER_FORM, nameEn: "After-backup Cust", nameAr: "بعد" } as never);
    const v = validateBrowserBackup(csv);
    assert.equal(applyBrowserBackup(v.ok ? v.payload : (null as never)), true);
    const logAtRestore = raw().getItem(ACTIVITY_KEY);
    const customersAtRestore = raw().getItem("azzam-marine:customers:v1");

    assert.equal(isPageStorageStale(), true);
    assert.equal(getWorkspaceStorage(), null);
    // What the restore page used to do before reloading, plus a stray store save.
    logClientActivity({ entityType: "browser_backup", entityId: "import", action: "import", summaryEn: "Restored", summaryAr: "استعادة" });
    assert.throws(() => createCustomer({ ...EMPTY_CUSTOMER_FORM, nameEn: "Stale write", nameAr: "قديم" } as never));
    assert.equal(raw().getItem(ACTIVITY_KEY), logAtRestore);
    assert.equal(raw().getItem("azzam-marine:customers:v1"), customersAtRestore);

    // After the reload the restore row is appended to the restored log.
    const restored = restoredLog().map((r) => r.summaryEn);
    simulateReload();
    logClientActivity({ entityType: "browser_backup", entityId: "import", action: "import", summaryEn: "Restored", summaryAr: "استعادة" });
    const after = restoredLog().map((r) => r.summaryEn);
    assert.equal(after.length, restored.length + 1);
    for (const s of restored) assert.ok(after.includes(s));
    assert.ok(!after.some((s) => /After-backup|Stale write/.test(s)));
    assert.ok(!listCustomers().some((c) => c.nameEn === "After-backup Cust"));
    assert.equal(listClientActivity().length, after.length);
  });

  it("F14: the restore page logs the restore only after the reload", () => {
    const src = readFileSync(join(process.cwd(), "src/components/settings/backup-hub.tsx"), "utf8");
    const body = src.slice(src.indexOf("function applyImport()"), src.indexOf("const maxBytes"));
    assert.ok(body.includes("applyBrowserBackup("));
    assert.ok(!body.includes("logClientActivity("), "no activity write between restore and reload");
    assert.ok(body.includes("RESTORE_REPORT_KEY"));
  });

  it("F15: a backup with a non-JSON business value is rejected (CSV and JSON) and nothing is applied", () => {
    const { payload } = baselineAndBackup();
    const bad: BrowserBackupPayload = {
      ...payload,
      keys: { ...payload.keys, "azzam-marine:sales-invoices:v1": "NOT JSON AT ALL", "azzam-marine:items:v1": "{broken" },
    };
    const before = snap();
    for (const text of [JSON.stringify(bad), browserBackupToCsv(bad)]) {
      const v = validateBrowserBackup(text);
      assert.equal(v.ok, false);
      if (v.ok) continue;
      assert.equal(v.error, "invalid-values");
      assert.deepEqual(v.badKeys, ["azzam-marine:items:v1", "azzam-marine:sales-invoices:v1"]);
    }
    assert.deepEqual(diff(before, snap()), []);
  });

  it("F15: valid values still pass (null markers, JSON numbers and strings)", () => {
    const { payload } = baselineAndBackup();
    const ok: BrowserBackupPayload = {
      ...payload,
      keys: { ...payload.keys, "azzam-marine:custom:extra": null, "azzam-marine:demo-pack:v1": "1", "azzam-marine:custom:s": '"text"' },
    };
    const v = validateBrowserBackup(browserBackupToCsv(ok));
    assert.equal(v.ok, true);
  });
});
