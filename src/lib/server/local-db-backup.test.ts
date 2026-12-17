import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { backupStatus, readAll } from "@/lib/server/local-db";

test("daily backup is written and copied to the second folder", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "azzam-bk-"));
  const mirror = path.join(dir, "usb");
  process.env.AZZAM_DB_PATH = path.join(dir, "data", "azzam.db");
  process.env.AZZAM_BACKUP_DIR = path.join(dir, "data", "backups");
  readAll(); // opens the database
  writeFileSync(path.join(dir, "data", "backup-mirror.txt"), `# second copy\n${mirror}\n`);
  const status = backupStatus();
  assert.equal(status.folders.length, 2);
  assert.equal(status.folders[1]!.dir, mirror);
  for (const f of status.folders) {
    assert.equal(f.ok, true);
    assert.equal(f.files.length, 1);
    assert.match(f.files[0]!.name, /^azzam-\d{4}-\d{2}-\d{2}\.db$/);
  }
  assert.equal(status.mirrorError, null);
});
