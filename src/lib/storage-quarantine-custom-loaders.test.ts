import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { listQuarantinedPayloads } from "@/lib/browser-entity-store";
import { ITEMS_STORAGE_KEY, loadItemsFromStorage, saveItemsToStorage } from "@/lib/items/item-persist";
import {
  ITEM_SUPPLIER_STORAGE_KEY,
  loadItemSupplierLinksFromStorage,
} from "@/lib/item-suppliers/item-supplier-persist";
import { SPARE_PARTS_STORAGE_KEY, loadSparePartsFromStorage } from "@/lib/spare-parts/spare-part-persist";
import { SUPPLIERS_STORAGE_KEY, loadSuppliersFromStorage } from "@/lib/suppliers/supplier-persist";
import { SUPPLIER_AUDIT_KEY, listSupplierAudit } from "@/lib/suppliers/supplier-audit";
import { listFiscalCloses } from "@/lib/fiscal-close-store";

/**
 * AM-09 / DI-N1 — stores with their own parsers keep a copy of payloads they
 * cannot read, so the next save cannot destroy the original.
 */
const LOADERS: Array<[string, () => unknown]> = [
  [ITEMS_STORAGE_KEY, loadItemsFromStorage],
  [SPARE_PARTS_STORAGE_KEY, loadSparePartsFromStorage],
  [SUPPLIERS_STORAGE_KEY, loadSuppliersFromStorage],
  [ITEM_SUPPLIER_STORAGE_KEY, loadItemSupplierLinksFromStorage],
  [SUPPLIER_AUDIT_KEY, () => listSupplierAudit("sup-1")],
];

describe("custom-parser stores quarantine unreadable data (AM-09)", () => {
  beforeEach(() => globalThis.localStorage.clear());

  for (const [key, load] of LOADERS) {
    it(`${key}: newer version is kept verbatim`, () => {
      const raw = '{"version":2,"records":[{"id":"x"}],"events":[]}';
      globalThis.localStorage.setItem(key, raw);
      load();
      const q = listQuarantinedPayloads().filter((p) => p.key === key);
      assert.equal(q.length, 1);
      assert.equal(q[0]!.raw, raw);
      assert.equal(q[0]!.reason, "unsupported-version");
    });

    it(`${key}: truncated JSON is kept verbatim`, () => {
      const raw = '{"version":1,"records":[{"id":"x"';
      globalThis.localStorage.setItem(key, raw);
      load();
      const q = listQuarantinedPayloads().filter((p) => p.key === key);
      assert.equal(q.length, 1);
      assert.equal(q[0]!.raw, raw);
      assert.equal(q[0]!.reason, "unparseable");
    });
  }

  // Fiscal closes hydrate once per page, so one case covers the shared loader path.
  it("fiscal closes: newer version is kept verbatim", () => {
    const key = "azzam-marine:fiscal-closes:v1";
    const raw = '{"version":2,"records":[{"id":"c"}]}';
    globalThis.localStorage.setItem(key, raw);
    listFiscalCloses();
    const q = listQuarantinedPayloads().filter((p) => p.key === key);
    assert.equal(q[0]?.raw, raw);
  });

  it("items: a partly invalid record set keeps the full original", () => {
    const raw = JSON.stringify({ version: 1, records: [{ id: "broken" }] });
    globalThis.localStorage.setItem(ITEMS_STORAGE_KEY, raw);
    assert.deepEqual(loadItemsFromStorage(), []);
    const q = listQuarantinedPayloads().filter((p) => p.key === ITEMS_STORAGE_KEY);
    assert.equal(q[0]?.reason, "invalid-records");
    assert.equal(q[0]?.raw, raw);
    // Saving afterwards is allowed because the original is preserved.
    assert.deepEqual(saveItemsToStorage([]), { ok: true });
  });
});
