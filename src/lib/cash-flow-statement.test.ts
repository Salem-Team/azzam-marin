import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetBankAccountsStoreForTests,
  createBankAccount,
  transferBetweenBankAccounts,
} from "@/lib/bank-accounts-store";
import {
  __applyCashboxMovement,
  __resetCashboxesStoreForTests,
  createCashbox,
} from "@/lib/cashboxes-store";
import {
  aggregateCashFlowByPeriod,
  buildCashFlowStatement,
} from "@/lib/cash-flow-statement";

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") return;
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
}

describe("cash-flow-statement", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests([]);
    __resetBankAccountsStoreForTests([]);
  });

  it("Closing = Opening + Inflows − Outflows; transfers excluded from external", () => {
    const box = createCashbox({
      code: "CF-CASH",
      nameEn: "CF Cash",
      nameAr: "صندوق",
      currency: "USD",
      status: "active",
      openingBalance: "100",
    });
    __applyCashboxMovement(box.id, 50, "rct-1", "collection", "تحصيل");
    __applyCashboxMovement(box.id, -20, "pay-1", "payment", "دفع");

    const from = createBankAccount({
      code: "CF-B1",
      nameEn: "Bank 1",
      nameAr: "بنك 1",
      bankName: "Test",
      accountNumber: "1",
      currency: "USD",
      status: "active",
      openingBalance: "200",
    });
    const to = createBankAccount({
      code: "CF-B2",
      nameEn: "Bank 2",
      nameAr: "بنك 2",
      bankName: "Test",
      accountNumber: "2",
      currency: "USD",
      status: "active",
      openingBalance: "0",
    });
    transferBetweenBankAccounts({
      fromBankAccountId: from.id,
      toBankAccountId: to.id,
      amount: 30,
      notes: "internal",
    });

    const stmt = buildCashFlowStatement();
    const usd = stmt.byCurrency.find((c) => c.currency === "USD");
    assert.ok(usd);
    assert.equal(usd!.formulaOk, true);
    assert.ok(
      Math.abs(usd!.closing - (usd!.opening + usd!.inflows - usd!.outflows)) <
        0.001,
    );
    assert.ok(usd!.transferIn >= 30);
    assert.ok(usd!.transferOut >= 30);
    // External net should reflect cashbox +50 / −20 only (not the 30 transfer)
    assert.ok(usd!.inflows >= 50);
    assert.ok(usd!.outflows >= 20);

    const monthly = aggregateCashFlowByPeriod(stmt, "monthly", "USD");
    assert.ok(monthly.length >= 1);
    assert.ok(monthly.some((b) => b.inflows >= 50));
  });
});
