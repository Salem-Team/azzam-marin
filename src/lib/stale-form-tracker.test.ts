import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createStaleFormTracker } from "@/lib/stale-form-tracker";

function fakeStorage(initial: string | null) {
  let value = initial;
  return {
    read: () => value,
    write: (next: string) => {
      value = next;
    },
  };
}

describe("stale form tracker (AM-10)", () => {
  it("own saves never block the next save", () => {
    const store = fakeStorage(null);
    const t = createStaleFormTracker(store.read);
    // Create → save (own write, no external event).
    t.beginEditing();
    store.write('[{"id":"a"}]');
    assert.equal(t.isStale(), false);
    // Edit → save again.
    t.beginEditing();
    store.write('[{"id":"a","v":2}]');
    assert.equal(t.isStale(), false);
    // Own write while the form stays open (e.g. posting from the list).
    store.write('[{"id":"a","v":3}]');
    assert.equal(t.isStale(), false);
  });

  it("a write from another tab while editing marks the form stale", () => {
    const store = fakeStorage("[]");
    const t = createStaleFormTracker(store.read);
    t.beginEditing();
    store.write('[{"id":"other-tab"}]');
    assert.equal(t.onExternalWrite(true), true);
    assert.equal(t.isStale(), true);
    t.acknowledge();
    assert.equal(t.isStale(), false);
  });

  it("an external write while not editing only moves the baseline", () => {
    const store = fakeStorage("[]");
    const t = createStaleFormTracker(store.read);
    store.write('[{"id":"other-tab"}]');
    assert.equal(t.onExternalWrite(false), false);
    t.beginEditing();
    assert.equal(t.isStale(), false);
  });

  it("an external event with unchanged content is not a conflict", () => {
    const store = fakeStorage("[]");
    const t = createStaleFormTracker(store.read);
    t.beginEditing();
    assert.equal(t.onExternalWrite(true), false);
  });
});
