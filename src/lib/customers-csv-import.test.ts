import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { commitCustomersImport, previewCustomersCsv } from "@/lib/customers-csv-import";
import { __resetCustomersStoreForTests, listCustomers } from "@/lib/customers-store";
import { INITIAL_CUSTOMERS } from "@/config/mock-customers";

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") {
    globalThis.localStorage.clear();
    return;
  }
  const map = new Map<string, string>();
  globalThis.localStorage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe("customers-csv-import", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCustomersStoreForTests(INITIAL_CUSTOMERS);
  });

  it("maps Arabic headers in any order and mirrors a single-language name", () => {
    const csv = "الاسم (عربي),الهاتف,الدولة\nشركة السويس,+20-62-1,AE\n";
    const p = previewCustomersCsv(csv);
    assert.equal(p.headerError, false);
    assert.equal(p.validCount, 1);
    assert.equal(p.rows[0]!.values.nameEn, "شركة السويس");
    assert.equal(p.rows[0]!.values.countryCode, "AE");
  });

  it("flags duplicate codes, bad email and missing names", () => {
    const csv = [
      "Code,Name (EN),Email",
      "CUS-ALEX,Dup,ok@x.io",
      "NEW-1,Good,bad-mail",
      "NEW-2,,",
      "NEW-3,Fine,",
      "NEW-3,Again,",
    ].join("\n");
    const p = previewCustomersCsv(csv);
    assert.deepEqual(
      p.rows.map((r) => r.issues),
      [["duplicate-code"], ["bad-email"], ["missing-name"], [], ["duplicate-in-file"]],
    );
    const before = listCustomers().length;
    const res = commitCustomersImport(p);
    assert.equal(res.created, 1);
    assert.equal(listCustomers().length, before + 1);
  });

  it("rejects a file without name columns", () => {
    assert.equal(previewCustomersCsv("Foo,Bar\n1,2").headerError, true);
  });
});
