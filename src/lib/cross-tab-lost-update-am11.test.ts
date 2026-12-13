import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, describe, it } from "node:test";

import { __resetCustomersStoreForTests, createCustomer, listCustomers } from "@/lib/customers-store";
import { reloadRegisteredStores } from "@/lib/storage-transaction";
import type { CustomerFormValues } from "@/types/customer";

const KEY = "azzam-marine:customers:v1";
const form = (code: string): CustomerFormValues => ({
  code, nameEn: code, nameAr: code, countryCode: "EG", phone: "", email: "", whatsapp: "",
  taxId: "", addressEn: "", addressAr: "", notes: "", status: "active",
});

/** What tab B does: write the shared key directly, behind this tab's back. */
function otherTabAddsCustomer(code: string) {
  const payload = JSON.parse(localStorage.getItem(KEY)!) as { version: number; records: Array<Record<string, unknown>> };
  const template = payload.records[0]!;
  payload.records.unshift({ ...template, id: `cus-tab-b-${code}`, code, nameEn: code, nameAr: code });
  localStorage.setItem(KEY, JSON.stringify(payload));
}

function storedCodes(): string[] {
  return (JSON.parse(localStorage.getItem(KEY)!) as { records: Array<{ code: string }> }).records.map((r) => r.code);
}

describe("AM-11: a record created in another tab survives this tab's next save", () => {
  beforeEach(() => {
    localStorage.clear();
    __resetCustomersStoreForTests([]);
    createCustomer(form("CUS-A-1"));
  });

  it("after the cross-tab reload, both tabs' customers are kept", () => {
    otherTabAddsCustomer("CUS-B-1");
    assert.equal(reloadRegisteredStores(KEY), true, "customers store is registered");
    assert.ok(listCustomers().some((c) => c.code === "CUS-B-1"), "this tab now sees tab B's customer");
    createCustomer(form("CUS-A-2"));
    const codes = storedCodes();
    assert.ok(codes.includes("CUS-B-1"), "tab B's customer is not overwritten");
    assert.ok(codes.includes("CUS-A-1") && codes.includes("CUS-A-2"));
  });

  it("the cross-tab bridge uses the registry for every registered store", () => {
    const src = readFileSync("src/providers/cross-tab-store-bridge.tsx", "utf8");
    assert.match(src, /reloadRegisteredStores\(event\.storageKey\)/);
  });
});
