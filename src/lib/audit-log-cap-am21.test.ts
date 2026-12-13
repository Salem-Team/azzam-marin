import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetClientActivityStoreForTests,
  getClientActivityPersistError,
  listClientActivity,
  recordClientActivity,
} from "@/lib/client-activity-store";

const KEY = "azzam-marine:client-activity:v1";

function log(i: number) {
  return recordClientActivity({
    entityType: "item",
    entityId: `it-${i}`,
    action: "update",
    summaryEn: `Edit ${i}`,
    summaryAr: `تعديل ${i}`,
  });
}

function storedCount(): number {
  const raw = localStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as { records: unknown[] }).records.length : 0;
}

describe("AM-21: the activity log keeps every event", () => {
  beforeEach(() => {
    __resetClientActivityStoreForTests();
  });

  it("keeps event 1 after 650 events, in memory and in storage", () => {
    const first = log(1);
    for (let i = 2; i <= 650; i += 1) log(i);
    const all = listClientActivity();
    assert.equal(all.length, 650);
    assert.equal(storedCount(), 650);
    assert.ok(all.some((e) => e.id === first.id), "the oldest event is still there");
    assert.equal(new Set(all.map((e) => e.id)).size, 650, "ids stay unique");
    assert.equal(getClientActivityPersistError(), null);
  });

  it("reports a refused save instead of dropping events, and recovers", () => {
    log(1);
    const realSet = localStorage.setItem.bind(localStorage);
    localStorage.setItem = (k: string, v: string) => {
      if (k === KEY) throw new Error("QuotaExceededError");
      realSet(k, v);
    };
    try {
      log(2);
      assert.equal(getClientActivityPersistError(), "QuotaExceededError");
      assert.equal(listClientActivity().length, 2, "the event is kept in memory");
      assert.equal(storedCount(), 1);
    } finally {
      localStorage.setItem = realSet;
    }
    log(3);
    assert.equal(getClientActivityPersistError(), null);
    assert.equal(storedCount(), 3, "the next write saves the whole log, including event 2");
  });
});
