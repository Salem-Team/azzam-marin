import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  QUARANTINE_PREFIX,
  __resetStorageQuarantineForTests,
  isStorageKeyWriteBlocked,
  listQuarantinedPayloads,
  loadJsonRecords,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { __resetStorageWorkspaceForTests } from "@/lib/storage-workspace";

const raw = () => globalThis.localStorage;
const KEY = "azzam-marine:customers:v1";
const hasId = (v: unknown): v is { id: string } =>
  typeof (v as { id?: unknown })?.id === "string";
const same = <T,>(r: T) => r;

function quarantineKeys(): string[] {
  const out: string[] = [];
  for (let i = 0; i < raw().length; i += 1) {
    const k = raw().key(i)!;
    if (k.startsWith(QUARANTINE_PREFIX)) out.push(k);
  }
  return out;
}

/** AM-09: unreadable or newer stored data is preserved, never silently overwritten. */
describe("storage quarantine (AM-09)", () => {
  beforeEach(() => {
    raw().clear();
    __resetStorageWorkspaceForTests();
    __resetStorageQuarantineForTests();
  });

  for (const [label, payload, reason] of [
    ["truncated JSON", '{"version":1,"records":[{"id":"c-1"', "unparseable"],
    ["newer envelope version", '{"version":2,"records":[{"id":"c-9"}]}', "unsupported-version"],
  ] as const) {
    it(`${label}: a byte-identical copy survives the next save`, () => {
      raw().setItem(KEY, payload);
      assert.equal(loadJsonRecords(KEY, hasId, same), null);
      // The store now believes it is empty and saves a new record over the key.
      assert.deepEqual(saveJsonRecords(KEY, [{ id: "new" }], same), { ok: true });
      const q = listQuarantinedPayloads().filter((p) => p.key === KEY);
      assert.equal(q.length, 1);
      assert.equal(q[0]!.raw, payload);
      assert.equal(q[0]!.reason, reason);
      // Reading the same bad payload again does not duplicate the copy.
      raw().setItem(KEY, payload);
      loadJsonRecords(KEY, hasId, same);
      assert.equal(quarantineKeys().length, 1);
    });
  }

  it("invalid records are left out of the view, and the full payload is kept", () => {
    const payload = JSON.stringify({ version: 1, records: [{ id: "a" }, { broken: true }, { id: "b" }] });
    raw().setItem(KEY, payload);
    assert.deepEqual(loadJsonRecords(KEY, hasId, same)!.map((r) => r.id), ["a", "b"]);
    const q = listQuarantinedPayloads();
    assert.equal(q.length, 1);
    assert.equal(q[0]!.raw, payload);
    assert.equal(q[0]!.reason, "invalid-records");
  });

  it("a clean payload is not quarantined", () => {
    raw().setItem(KEY, JSON.stringify({ version: 1, records: [{ id: "a" }] }));
    assert.equal(loadJsonRecords(KEY, hasId, same)!.length, 1);
    assert.equal(quarantineKeys().length, 0);
  });

  it("when the copy cannot be written, saves to that key are refused", () => {
    raw().setItem(KEY, "{not json");
    const realSet = raw().setItem.bind(raw());
    (raw() as Storage).setItem = (k: string, v: string) => {
      if (k.startsWith(QUARANTINE_PREFIX)) throw new Error("QuotaExceededError");
      realSet(k, v);
    };
    try {
      assert.equal(loadJsonRecords(KEY, hasId, same), null);
      assert.equal(isStorageKeyWriteBlocked(KEY), true);
      assert.deepEqual(saveJsonRecords(KEY, [{ id: "new" }], same), {
        ok: false,
        error: "stored-data-unreadable",
      });
    } finally {
      (raw() as Storage).setItem = realSet;
    }
    assert.equal(raw().getItem(KEY), "{not json", "original untouched");
  });
});
