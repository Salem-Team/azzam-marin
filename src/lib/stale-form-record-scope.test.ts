import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { captureRecordSnapshot } from "@/lib/cross-tab-sync";
import { createStaleFormTracker } from "@/lib/stale-form-tracker";

const KEY = "azzam-marine:sales-invoices:v1";

function write(records: Array<{ id: string; notes: string }>) {
  globalThis.localStorage.setItem(KEY, JSON.stringify({ version: 1, records }));
}

/** Tracker as the sales form uses it: scoped to one record. */
function trackerFor(id: string) {
  return createStaleFormTracker(() => captureRecordSnapshot(KEY, id));
}

describe("record-scoped conflict detection (RT-03, PH0-18..21)", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
    write([
      { id: "si-1", notes: "a" },
      { id: "si-2", notes: "b" },
    ]);
  });

  it("PH0-18: this tab saving twice never conflicts with itself", () => {
    const t = trackerFor("si-1");
    t.beginEditing();
    write([{ id: "si-1", notes: "a2" }, { id: "si-2", notes: "b" }]); // own save
    assert.equal(t.isStale(), false);
    t.beginEditing(); // reopen
    write([{ id: "si-1", notes: "a3" }, { id: "si-2", notes: "b" }]); // own save
    assert.equal(t.isStale(), false);
  });

  it("PH0-19: another tab saving the SAME record marks this form stale", () => {
    const tabB = trackerFor("si-1");
    tabB.beginEditing();
    write([{ id: "si-1", notes: "saved in tab A" }, { id: "si-2", notes: "b" }]);
    assert.equal(tabB.onExternalWrite(true), true);
    assert.equal(tabB.isStale(), true);
  });

  it("PH0-20: another tab saving a DIFFERENT record is not a conflict", () => {
    const tabB = trackerFor("si-2");
    tabB.beginEditing();
    write([{ id: "si-1", notes: "saved in tab A" }, { id: "si-2", notes: "b" }]);
    assert.equal(tabB.onExternalWrite(true), false);
    assert.equal(tabB.isStale(), false);
  });

  it("another tab creating a new record is not a conflict", () => {
    const tabB = trackerFor("si-2");
    tabB.beginEditing();
    write([
      { id: "si-1", notes: "a" },
      { id: "si-2", notes: "b" },
      { id: "si-3", notes: "new" },
    ]);
    assert.equal(tabB.onExternalWrite(true), false);
  });

  it("PH0-21: after loading the latest version (or reloading) saving is allowed again", () => {
    const tabB = trackerFor("si-1");
    tabB.beginEditing();
    write([{ id: "si-1", notes: "saved in tab A" }, { id: "si-2", notes: "b" }]);
    assert.equal(tabB.onExternalWrite(true), true);
    tabB.acknowledge(); // "Load latest version" — form replaced with tab A's record
    assert.equal(tabB.isStale(), false);
    assert.equal(
      captureRecordSnapshot(KEY, "si-1"),
      JSON.stringify({ id: "si-1", notes: "saved in tab A" }),
    );
    // A reload = a brand-new tracker whose baseline is the latest record.
    const reloaded = trackerFor("si-1");
    reloaded.beginEditing();
    assert.equal(reloaded.isStale(), false);
  });

  it("a record deleted in another tab is a conflict for its editor", () => {
    const tabB = trackerFor("si-2");
    tabB.beginEditing();
    write([{ id: "si-1", notes: "a" }]);
    assert.equal(tabB.onExternalWrite(true), true);
  });
});
