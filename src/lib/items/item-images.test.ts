import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  ITEM_IMAGE_MAX_BYTES,
  putItemImageBlob,
  removeItemImageBlob,
  validateItemImageFile,
} from "@/lib/items/item-images";
import { RELOAD_SIGNAL_KEY, WORKSPACE_FLAG_KEY, __resetStorageWorkspaceForTests, isPageStorageStale } from "@/lib/storage-workspace";

describe("item-images validation", () => {
  it("rejects empty files", () => {
    const file = new File([], "empty.png", { type: "image/png" });
    const result = validateItemImageFile(file);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, "empty");
  });

  it("rejects oversized files", () => {
    const bytes = new Uint8Array(ITEM_IMAGE_MAX_BYTES + 1);
    const file = new File([bytes], "big.png", { type: "image/png" });
    const result = validateItemImageFile(file);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, "too-large");
  });

  it("rejects non-image types", () => {
    const file = new File(["x"], "doc.pdf", { type: "application/pdf" });
    const result = validateItemImageFile(file);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, "invalid-type");
  });

  it("accepts png jpeg webp", () => {
    for (const [name, type] of [
      ["a.png", "image/png"],
      ["a.jpg", "image/jpeg"],
      ["a.webp", "image/webp"],
    ] as const) {
      const file = new File(["x"], name, { type });
      assert.equal(validateItemImageFile(file).ok, true);
    }
  });
});


describe("item-images stale workspace protection", () => {
  const originalIndexedDb = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");

  afterEach(() => {
    if (originalIndexedDb) Object.defineProperty(globalThis, "indexedDB", originalIndexedDb);
    else Reflect.deleteProperty(globalThis, "indexedDB");
    globalThis.localStorage.clear();
    __resetStorageWorkspaceForTests();
  });

  function holdCurrentPage() {
    globalThis.localStorage.removeItem(WORKSPACE_FLAG_KEY);
    globalThis.localStorage.setItem(RELOAD_SIGNAL_KEY, "boot-signal");
    __resetStorageWorkspaceForTests();
    assert.equal(isPageStorageStale(), false); // capture the page's boot signal
    // Simulate another tab restoring data after this page booted.
    globalThis.localStorage.setItem(RELOAD_SIGNAL_KEY, "new-signal");
    assert.equal(isPageStorageStale(), true);
  }

  it("refuses an image overwrite before opening IndexedDB in a held tab", async () => {
    holdCurrentPage();
    let opens = 0;
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: { open() { opens += 1; throw new Error("should not open"); } },
    });
    const result = await putItemImageBlob("item-1", new File(["image"], "image.png", { type: "image/png" }));
    assert.deepEqual(result, { ok: false, error: "workspace-stale" });
    assert.equal(opens, 0);
  });

  it("refuses stale-tab image deletion before opening IndexedDB", async () => {
    holdCurrentPage();
    let opens = 0;
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: { open() { opens += 1; throw new Error("should not open"); } },
    });
    await removeItemImageBlob("item-1");
    assert.equal(opens, 0);
  });
});
