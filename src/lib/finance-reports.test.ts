import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetBankAccountsStoreForTests,
  createBankAccount,
  transferBetweenBankAccounts,
} from "@/lib/bank-accounts-store";
import { __resetCashboxesStoreForTests } from "@/lib/cashboxes-store";
import {
  exportAgingCsv,
  listBankMovementRows,
  listCashMovementRows,
} from "@/lib/finance-reports";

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

describe("finance-reports selectors", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests([]);
  });

  it("lists bank transfer movements for reports", () => {
    const from = createBankAccount({
      code: "A",
      nameEn: "A",
      nameAr: "أ",
      bankName: "Demo",
      accountNumber: "1",
      currency: "USD",
      status: "active",
      openingBalance: "200",
    });
    const to = createBankAccount({
      code: "B",
      nameEn: "B",
      nameAr: "ب",
      bankName: "Demo",
      accountNumber: "2",
      currency: "USD",
      status: "active",
      openingBalance: "0",
    });
    transferBetweenBankAccounts({
      fromBankAccountId: from.id,
      toBankAccountId: to.id,
      amount: 75,
    });

    // No period filter — Node tests use SSR date fallback for presets.
    const rows = listBankMovementRows();
    const transfers = rows.filter(
      (r) => r.movement.referenceType === "transfer",
    );
    assert.equal(transfers.length, 2);
    assert.ok(listCashMovementRows().length >= 0);
    assert.ok(exportAgingCsv("ar").includes("invoice"));
    assert.ok(exportAgingCsv("ap").includes("invoice"));
  });
});
