import assert from "node:assert/strict";
import { after, describe, it, beforeEach } from "node:test";

import { DEMO_SESSION_USER_ID } from "@/lib/activity-actor";
import {
  __resetClientActivityStoreForTests,
  listClientActivity,
  recordClientActivity,
} from "@/lib/client-activity-store";
import { reloadRegisteredStores } from "@/lib/storage-transaction";

describe("client activity precision", () => {
  beforeEach(() => {
    __resetClientActivityStoreForTests();
  });

  it("stamps session user and ISO createdAt on every event", () => {
    const event = recordClientActivity({
      entityType: "spare_part",
      entityId: "sp-e2e-a",
      action: "link.create",
      summaryEn: "Linked alternative part",
      summaryAr: "تم ربط قطعة بديلة",
    });

    assert.equal(event.actorUserId, DEMO_SESSION_USER_ID);
    assert.ok(event.actorNameEn.length > 0);
    assert.ok(event.actorNameAr.length > 0);
    assert.ok(event.actorRoleEn.length > 0);
    assert.ok(event.actorRoleAr.length > 0);
    assert.match(event.createdAt, /^\d{4}-\d{2}-\d{2}T/);
    assert.ok(!Number.isNaN(Date.parse(event.createdAt)));

    const listed = listClientActivity();
    assert.equal(listed[0]?.id, event.id);
    assert.equal(listed[0]?.actorUserId, DEMO_SESSION_USER_ID);
  });

  it("rejects nothing but still requires meaningful fields at logClientActivity layer", () => {
    recordClientActivity({
      entityType: "item",
      entityId: "item-001",
      action: "update",
      summaryEn: "Updated item",
      summaryAr: "تم تحديث الصنف",
    });
    assert.equal(listClientActivity().length, 1);
  });
});

describe("activity log chunks (cost per action stays flat as the log grows)", () => {
  const KEY = "azzam-marine:client-activity:v1";
  const map = new Map<string, string>();
  const fake: Storage = {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
  const saved = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const log = (i: number) =>
    recordClientActivity({ entityType: "t", entityId: `e${i}`, action: "update", summaryEn: `s${i}`, summaryAr: `s${i}` });
  const archiveKeys = () => [...map.keys()].filter((k) => k.startsWith(`${KEY}:archive:`));
  const stored = (k: string) => (JSON.parse(map.get(k)!) as { records: { id: string }[] }).records;

  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", { value: fake, configurable: true, writable: true });
    map.clear();
    __resetClientActivityStoreForTests();
  });
  after(() => {
    if (saved) Object.defineProperty(globalThis, "localStorage", saved);
  });

  it("keeps every event, newest first, while the rewritten key stays small", () => {
    for (let i = 0; i < 2600; i += 1) log(i);
    const all = listClientActivity();
    assert.equal(all.length, 2600);
    assert.equal(new Set(all.map((e) => e.id)).size, 2600);
    assert.equal(all[0]!.entityId, "e2599");
    assert.equal(all[2599]!.entityId, "e0");
    assert.ok(stored(KEY).length < 1000);
    assert.ok(archiveKeys().length >= 3);
    const total = stored(KEY).length + archiveKeys().reduce((n, k) => n + stored(k).length, 0);
    assert.equal(total, 2600);
  });

  it("reads the same log back after a reload, and moves an old single-key log into chunks", () => {
    // An install from before chunking: everything in one key.
    for (let i = 0; i < 1200; i += 1) log(i);
    const oneKey = JSON.stringify({ version: 1, records: [...listClientActivity()] });
    for (const k of archiveKeys()) map.delete(k);
    map.set(KEY, oneKey);
    reloadRegisteredStores(KEY);
    assert.equal(listClientActivity().length, 1200);

    const next = log(1200);
    assert.equal(new Set(listClientActivity().map((e) => e.id)).size, 1201);
    assert.notEqual(next.id, listClientActivity()[1]!.id);
    assert.ok(stored(KEY).length <= 500);

    const before = listClientActivity().map((e) => e.id);
    reloadRegisteredStores(KEY);
    assert.deepEqual(listClientActivity().map((e) => e.id), before);
  });
});
