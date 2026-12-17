import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { classifyMovement } from "@/lib/financial-reports-hub";
import {
  __resetBankAccountsStoreForTests,
} from "@/lib/bank-accounts-store";
import {
  __resetCashboxesStoreForTests,
  createCashbox,
  getCashboxById,
} from "@/lib/cashboxes-store";
import {
  __resetExpensesStoreForTests,
  createExpense,
  createExpenseType,
  deleteExpenseDraft,
  ExpenseError,
  expenseFundingShortfall,
  getExpenseById,
  listExpenseTypes,
  postExpense,
  postedExpensesTotal,
  updateExpenseDraft,
  updateExpenseType,
  voidExpense,
} from "@/lib/expenses-store";
import type { ExpenseFormValues } from "@/types/expense";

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

let egpBoxId = "";

function form(overrides: Partial<ExpenseFormValues> = {}): ExpenseFormValues {
  return {
    expenseTypeId: "ext-rent",
    amount: "100",
    currency: "EGP",
    funding: "cashbox",
    cashboxId: egpBoxId,
    bankAccountId: "",
    payee: "Landlord",
    documentDate: "2026-12-01",
    notes: "",
    ...overrides,
  };
}

describe("expenses-store (TA3-EXP)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetExpensesStoreForTests();
    egpBoxId = createCashbox({
      code: "CB-EGP-T",
      nameEn: "EGP box",
      nameAr: "خزينة جنيه",
      currency: "EGP",
      status: "active",
      openingBalance: "500",
    }).id;
  });

  it("seeds starter expense types", () => {
    assert.ok(listExpenseTypes().length >= 5);
    assert.ok(listExpenseTypes().every((t) => t.active));
  });

  it("posting debits the cashbox and void credits it back once (acceptance)", () => {
    const draft = createExpense(form());
    assert.equal(draft.status, "draft");
    assert.equal(getCashboxById(egpBoxId)!.balance, 500, "draft moves no money");

    const posted = postExpense(draft.id);
    assert.equal(posted.status, "posted");
    assert.equal(getCashboxById(egpBoxId)!.balance, 400);
    assert.equal(postExpense(draft.id).status, "posted", "post is idempotent");
    assert.equal(getCashboxById(egpBoxId)!.balance, 400);

    const movement = getCashboxById(egpBoxId)!.movements[0]!;
    assert.equal(movement.referenceType, "expense");
    assert.equal(classifyMovement(movement), "operating_expense");

    voidExpense(draft.id);
    assert.equal(getCashboxById(egpBoxId)!.balance, 500);
    voidExpense(draft.id);
    assert.equal(getCashboxById(egpBoxId)!.balance, 500, "void is idempotent");
  });

  it("refuses posting when funds are short or currency differs", () => {
    const big = createExpense(form({ amount: "900" }));
    assert.equal(expenseFundingShortfall(big), 400);
    assert.throws(() => postExpense(big.id), (e: unknown) => e instanceof ExpenseError && e.code === "insufficient-funds");
    assert.equal(getCashboxById(egpBoxId)!.balance, 500);

    const usd = createExpense(form({ currency: "USD" }));
    assert.throws(() => postExpense(usd.id), (e: unknown) => e instanceof ExpenseError && e.code === "currency-mismatch");
  });

  it("validates amount, type and funding", () => {
    assert.throws(() => createExpense(form({ amount: "0" })), /invalid-amount/);
    assert.throws(() => createExpense(form({ expenseTypeId: "nope" })), /type-required/);
    assert.throws(() => createExpense(form({ cashboxId: "" })), /cashbox-required/);
    assert.throws(() => createExpense(form({ funding: "bank", bankAccountId: "" })), /bank-required/);
  });

  it("edits and deletes drafts only", () => {
    const draft = createExpense(form());
    const edited = updateExpenseDraft(draft.id, form({ amount: "75.5" }));
    assert.equal(edited.amount, 75.5);
    postExpense(draft.id);
    assert.throws(() => updateExpenseDraft(draft.id, form()), /not-draft/);
    assert.throws(() => deleteExpenseDraft(draft.id), /not-draft/);

    const other = createExpense(form());
    deleteExpenseDraft(other.id);
    assert.equal(getExpenseById(other.id), undefined);
  });

  it("totals only posted vouchers by currency and date range", () => {
    const a = createExpense(form({ amount: "100", documentDate: "2026-11-05" }));
    const b = createExpense(form({ amount: "50", documentDate: "2026-12-05" }));
    createExpense(form({ amount: "30", documentDate: "2026-12-06" })); // draft
    postExpense(a.id);
    postExpense(b.id);
    assert.equal(postedExpensesTotal("EGP"), 150);
    assert.equal(postedExpensesTotal("EGP", "2026-12-01", "2026-12-31"), 50);
    assert.equal(postedExpensesTotal("USD"), 0);
    voidExpense(b.id);
    assert.equal(postedExpensesTotal("EGP", "2026-12-01", "2026-12-31"), 0);
  });

  it("manages expense types: no duplicates, inactive types refused on new vouchers", () => {
    const t = createExpenseType({ nameEn: "Fuel", nameAr: "وقود", active: true });
    assert.throws(() => createExpenseType({ nameEn: "fuel", nameAr: "بنزين", active: true }), /type-duplicate/);
    updateExpenseType(t.id, { nameEn: "Fuel", nameAr: "وقود", active: false });
    assert.throws(() => createExpense(form({ expenseTypeId: t.id })), /type-inactive/);
  });
});
