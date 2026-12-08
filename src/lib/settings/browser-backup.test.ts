import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  BROWSER_BACKUP_FORMAT_VERSION,
  browserBackupToCsv,
  validateBrowserBackup,
  type BrowserBackupPayload,
} from "@/lib/settings/browser-backup";

function samplePayload(): BrowserBackupPayload {
  return {
    formatVersion: BROWSER_BACKUP_FORMAT_VERSION,
    exportedAt: "2026-03-08T12:00:00.000Z",
    origin: "azzam-marine-erp-browser",
    keys: {
      "azzam-marine:settings:company:v1": '{"nameEn":"Azzam"}',
      "azzam-marine:custom:extra": null,
    },
    extraKeys: ["azzam-marine:custom:extra"],
  };
}

describe("browserBackupToCsv / validateBrowserBackup", () => {
  it("round-trips CSV with quoted JSON and null markers", () => {
    const csv = browserBackupToCsv(samplePayload());
    assert.ok(csv.startsWith("\uFEFF"));
    assert.match(csv, /type,key,value/);
    const result = validateBrowserBackup(csv);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.keyCount, 2);
    assert.equal(
      result.payload.keys["azzam-marine:settings:company:v1"],
      '{"nameEn":"Azzam"}',
    );
    assert.equal(result.payload.keys["azzam-marine:custom:extra"], null);
    assert.equal(result.payload.origin, "azzam-marine-erp-browser");
  });

  it("still accepts legacy JSON backups", () => {
    const raw = JSON.stringify(samplePayload());
    const result = validateBrowserBackup(raw);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.keyCount, 2);
  });

  it("rejects empty / wrong CSV", () => {
    assert.equal(validateBrowserBackup("").ok, false);
    assert.equal(validateBrowserBackup("a,b\n1,2").ok, false);
  });
});
