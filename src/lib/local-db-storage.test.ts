import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { getRawLocalStorage } from "@/lib/storage-workspace";

test("local DB mirror: writes reach /api/kv in order, failures retry", async () => {
  const sent: unknown[] = [];
  let failNext = true;
  globalThis.window = globalThis as unknown as Window & typeof globalThis;
  globalThis.addEventListener ??= () => {};
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    if (failNext) {
      failNext = false;
      throw new Error("offline");
    }
    sent.push(...(JSON.parse(String(init?.body)) as { ops: unknown[] }).ops);
    return new Response("{}", { status: 200 });
  }) as typeof fetch;

  const { installLocalDbStorage, hasUnsavedLocalDbWrites } = await import("@/lib/local-db-storage");
  const s = installLocalDbStorage({ "azzam-marine:a": "1", "azzam-marine:preferences:v1": "x" });

  assert.equal(getRawLocalStorage(), s, "storage-workspace uses the mirror");
  assert.equal(s.getItem("azzam-marine:a"), "1");
  assert.equal(s.getItem("azzam-marine:preferences:v1"), null, "preferences stay in localStorage");

  s.setItem("azzam-marine:b", "2");
  s.removeItem("azzam-marine:a");
  assert.equal(s.length, 1);
  assert.equal(s.key(0), "azzam-marine:b");

  for (let i = 0; i < 50 && hasUnsavedLocalDbWrites(); i += 1) {
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.deepEqual(sent, [
    { k: "azzam-marine:b", v: "2" },
    { k: "azzam-marine:a", v: null },
  ]);
  const { __resetLocalDbForTests } = await import("@/lib/local-db-storage");
  __resetLocalDbForTests();
});

test("local DB server: batches apply atomically", async () => {
  process.env.AZZAM_DB_PATH = path.join(mkdtempSync(path.join(tmpdir(), "azzam-db-")), "t.db");
  const { applyOps, readAll, isValidOps } = await import("@/lib/server/local-db");
  applyOps([{ k: "a", v: "1" }, { k: "b", v: "2" }]);
  applyOps([{ k: "a", v: null }]);
  assert.deepEqual(readAll(), { b: "2" });
  assert.equal(isValidOps({ ops: [{ k: "a", v: 3 }] }), false);
});

test("local DB server: one backup per day, newest 30 kept", async () => {
  const { backupIfDue, backupDir } = await import("@/lib/server/local-db");
  const { readdirSync } = await import("node:fs");
  const { DatabaseSync } = await import("node:sqlite");
  const day = new Date(Date.UTC(2099, 0, 1));
  const first = backupIfDue(day);
  assert.ok(first, "a new day writes a backup");
  assert.equal(backupIfDue(day), null, "second call the same day writes nothing");
  const copy = new DatabaseSync(first);
  assert.deepEqual(copy.prepare("SELECT key, value FROM kv").all().map((r) => ({ ...r })), [{ key: "b", value: "2" }]);
  copy.close();
  for (let d = 1; d <= 35; d += 1) backupIfDue(new Date(Date.UTC(2020, 0, d)));
  assert.equal(readdirSync(backupDir()).length, 30);
});
