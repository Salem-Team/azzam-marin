import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { __resetCustomersStoreForTests, createCustomer } from "@/lib/customers-store";
import { normalizeSearchText, searchGlobalRecords } from "@/lib/global-record-search";

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") {
    globalThis.localStorage.clear();
    return;
  }
  const map = new Map<string, string>();
  globalThis.localStorage = {
    get length() { return map.size; },
    clear() { map.clear(); },
    getItem(key: string) { return map.has(key) ? map.get(key)! : null; },
    key(index: number) { return [...map.keys()][index] ?? null; },
    removeItem(key: string) { map.delete(key); },
    setItem(key: string, value: string) { map.set(key, value); },
  };
}

describe("global record search", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCustomersStoreForTests([]);
  });

  it("folds Arabic letter variants", () => {
    assert.equal(normalizeSearchText("أحمد عزّام"), normalizeSearchText("احمد عزام"));
    assert.equal(normalizeSearchText("مكتبة"), "مكتبه");
  });

  it("finds a customer by Arabic name, code or phone and links to its record", () => {
    const c = createCustomer({
      code: "CUS-777", nameEn: "", nameAr: "أحمد عزام", countryCode: "EG", phone: "01000292115",
      email: "", whatsapp: "", taxId: "", addressEn: "", addressAr: "", notes: "", status: "active",
    });
    for (const q of ["احمد", "cus-777", "0100029"]) {
      const group = searchGlobalRecords(q, "ar").find((g) => g.kind === "customers");
      assert.ok(group, `no customer group for "${q}"`);
      assert.equal(group.hits[0]!.href, `/customers/${c.id}`);
      assert.equal(group.hits[0]!.title, "أحمد عزام");
    }
    assert.equal(searchGlobalRecords("zzz-nothing", "ar").length, 0);
  });
});
