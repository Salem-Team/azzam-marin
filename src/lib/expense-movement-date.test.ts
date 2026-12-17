import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { __resetCashboxesStoreForTests, createCashbox, getCashboxById } from "@/lib/cashboxes-store";
import { __resetExpensesStoreForTests, createExpense, postExpense, voidExpense } from "@/lib/expenses-store";
import { movementDay } from "@/lib/treasury-movement-date";

/**
 * EQ-02 (AM-41 for expenses): a back-dated expense must reach the treasury on
 * its document date, as vouchers do, so cash flow and daily cash put it in the
 * right period. A void is dated the day it happens.
 */
describe("expense treasury movement uses the expense date", () => {
  let boxId = "";
  beforeEach(() => {
    localStorage.clear();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetExpensesStoreForTests();
    boxId = createCashbox({
      code: "CB-EQ02", nameEn: "Box", nameAr: "خزينة", currency: "EGP", status: "active", openingBalance: "500",
    }).id;
  });

  it("posting a back-dated expense dates the movement on the expense date", () => {
    const e = createExpense({
      expenseTypeId: "ext-rent", amount: "100", currency: "EGP", funding: "cashbox", cashboxId: boxId,
      bankAccountId: "", payee: "Landlord", documentDate: "2026-01-15", notes: "",
    });
    postExpense(e.id);
    const posted = getCashboxById(boxId)!.movements.find((m) => m.referenceId === e.id && m.amount < 0)!;
    assert.equal(posted.documentDate, "2026-01-15");
    assert.equal(movementDay(posted), "2026-01-15");

    voidExpense(e.id);
    const voided = getCashboxById(boxId)!.movements.find((m) => m.referenceId === e.id && m.amount > 0)!;
    assert.notEqual(movementDay(voided), "2026-01-15", "the void is dated when it happens");
  });
});
