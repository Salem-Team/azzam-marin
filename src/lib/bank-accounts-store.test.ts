import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetBankAccountsStoreForTests,
  createBankAccount,
  getBankAccountById,
  listBankAccounts,
  transferBetweenBankAccounts,
  BankAccountError,
} from "@/lib/bank-accounts-store";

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

describe("bank-accounts-store transfers", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetBankAccountsStoreForTests([]);
  });

  it("transfers same-currency balances with paired movements", () => {
    const from = createBankAccount({
      code: "FROM",
      nameEn: "From",
      nameAr: "من",
      bankName: "Demo",
      accountNumber: "1",
      currency: "USD",
      status: "active",
      openingBalance: "500",
    });
    const to = createBankAccount({
      code: "TO",
      nameEn: "To",
      nameAr: "إلى",
      bankName: "Demo",
      accountNumber: "2",
      currency: "USD",
      status: "active",
      openingBalance: "100",
    });

    const result = transferBetweenBankAccounts({
      fromBankAccountId: from.id,
      toBankAccountId: to.id,
      amount: 150,
      notes: "ops",
    });

    assert.equal(getBankAccountById(from.id)?.balance, 350);
    assert.equal(getBankAccountById(to.id)?.balance, 250);
    assert.equal(result.from.movements[0]?.referenceType, "transfer");
    assert.equal(result.to.movements[0]?.referenceType, "transfer");
    assert.equal(result.from.movements[0]?.referenceId, result.transferId);
    assert.equal(result.to.movements[0]?.referenceId, result.transferId);
    assert.equal(result.from.movements[0]?.amount, -150);
    assert.equal(result.to.movements[0]?.amount, 150);
  });

  it("rejects currency mismatch, same account, and insufficient funds", () => {
    const usd = createBankAccount({
      code: "USD1",
      nameEn: "USD",
      nameAr: "دولار",
      bankName: "Demo",
      accountNumber: "1",
      currency: "USD",
      status: "active",
      openingBalance: "50",
    });
    const usd2 = createBankAccount({
      code: "USD2",
      nameEn: "USD 2",
      nameAr: "دولار ٢",
      bankName: "Demo",
      accountNumber: "3",
      currency: "USD",
      status: "active",
      openingBalance: "0",
    });
    const egp = createBankAccount({
      code: "EGP1",
      nameEn: "EGP",
      nameAr: "جنيه",
      bankName: "Demo",
      accountNumber: "2",
      currency: "EGP",
      status: "active",
      openingBalance: "50",
    });

    assert.throws(
      () =>
        transferBetweenBankAccounts({
          fromBankAccountId: usd.id,
          toBankAccountId: egp.id,
          amount: 10,
        }),
      (e: unknown) => e instanceof BankAccountError && e.code === "currency-mismatch",
    );
    assert.throws(
      () =>
        transferBetweenBankAccounts({
          fromBankAccountId: usd.id,
          toBankAccountId: usd.id,
          amount: 10,
        }),
      (e: unknown) => e instanceof BankAccountError && e.code === "same-account",
    );
    assert.throws(
      () =>
        transferBetweenBankAccounts({
          fromBankAccountId: usd.id,
          toBankAccountId: usd2.id,
          amount: 100,
        }),
      (e: unknown) =>
        e instanceof BankAccountError && e.code === "insufficient-funds",
    );
    assert.ok(listBankAccounts().length >= 3);
  });
});
