import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { __resetCashboxesStoreForTests, createCashbox, getCashboxById } from "@/lib/cashboxes-store";
import { classifyMovement as classifyCategory } from "@/lib/finance-hub";
import { classifyMovement, INFLOW_CLASSES, OUTFLOW_CLASSES } from "@/lib/financial-reports-hub";
import {
  __resetTreasuryVouchersStoreForTests,
  classificationsFor,
  createTreasuryVoucher,
  deleteTreasuryVoucherDraft,
  postedTreasuryVoucherTotals,
  postTreasuryVoucher,
  TREASURY_VOUCHER_CLASSIFICATIONS,
  TreasuryVoucherError,
  treasuryVoucherShortfall,
  updateTreasuryVoucherDraft,
  voidTreasuryVoucher,
} from "@/lib/treasury-vouchers-store";
import type { TreasuryVoucherFormValues } from "@/types/treasury-voucher";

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

let boxId = "";

function form(overrides: Partial<TreasuryVoucherFormValues> = {}): TreasuryVoucherFormValues {
  return {
    direction: "deposit",
    classification: "misc_income",
    amount: "100",
    currency: "EGP",
    funding: "cashbox",
    cashboxId: boxId,
    bankAccountId: "",
    counterparty: "Scrap buyer",
    documentDate: "2026-12-01",
    notes: "",
    ...overrides,
  };
}

const isCode = (code: string) => (e: unknown) => e instanceof TreasuryVoucherError && e.code === code;

describe("treasury-vouchers-store (TA3-GTM)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetTreasuryVouchersStoreForTests();
    boxId = createCashbox({
      code: "CB-EGP-T",
      nameEn: "EGP box",
      nameAr: "خزينة جنيه",
      currency: "EGP",
      status: "active",
      openingBalance: "500",
    }).id;
  });

  it("deposit credits the account once; void reverses once (TA3-GTM-01)", () => {
    const d = createTreasuryVoucher(form());
    assert.match(d.number, /^DEP-/);
    assert.equal(getCashboxById(boxId)!.balance, 500, "draft moves no money");
    postTreasuryVoucher(d.id);
    postTreasuryVoucher(d.id);
    assert.equal(getCashboxById(boxId)!.balance, 600);

    const m = getCashboxById(boxId)!.movements[0]!;
    assert.equal(m.referenceType, "treasury-voucher");
    assert.equal(classifyMovement(m), "other_receipt");
    assert.equal(classifyCategory(m).category, "general");
    assert.equal(classifyCategory(m).inflow, 100);

    voidTreasuryVoucher(d.id);
    voidTreasuryVoucher(d.id);
    assert.equal(getCashboxById(boxId)!.balance, 500);
    const v = getCashboxById(boxId)!.movements[0]!;
    assert.equal(classifyCategory(v).inflow, -100, "void nets on the inflow side");
  });

  it("withdrawal debits the account and refuses overdraft (TA3-GTM-02)", () => {
    const big = createTreasuryVoucher(form({ direction: "withdrawal", classification: "staff_advance", amount: "700" }));
    assert.match(big.number, /^WDR-/);
    assert.equal(treasuryVoucherShortfall(big), 200);
    assert.throws(() => postTreasuryVoucher(big.id), isCode("insufficient-funds"));
    assert.equal(getCashboxById(boxId)!.balance, 500);

    const w = createTreasuryVoucher(form({ direction: "withdrawal", classification: "loan_repayment", amount: "150" }));
    postTreasuryVoucher(w.id);
    assert.equal(getCashboxById(boxId)!.balance, 350);
    assert.equal(classifyMovement(getCashboxById(boxId)!.movements[0]!), "loan_repayment");
  });

  it("voiding a deposit whose money was spent is refused", () => {
    const d = createTreasuryVoucher(form({ amount: "100" }));
    postTreasuryVoucher(d.id);
    const w = createTreasuryVoucher(form({ direction: "withdrawal", classification: "security_deposit", amount: "550" }));
    postTreasuryVoucher(w.id);
    assert.equal(getCashboxById(boxId)!.balance, 50);
    assert.throws(() => voidTreasuryVoucher(d.id), isCode("insufficient-funds"));
    assert.equal(getCashboxById(boxId)!.balance, 50);
  });

  it("classifications are closed, direction-bound and never duplicate partner capital or expenses (TA3-GTM-03)", () => {
    const flowClasses = new Set(TREASURY_VOUCHER_CLASSIFICATIONS.map((c) => c.flowClass));
    for (const banned of ["partner_contribution", "partner_withdrawal", "operating_expense", "customer_collection", "supplier_payment"]) {
      assert.ok(!flowClasses.has(banned as never), `${banned} must not be offered`);
    }
    for (const c of classificationsFor("deposit")) assert.ok(INFLOW_CLASSES.includes(c.flowClass));
    for (const c of classificationsFor("withdrawal")) assert.ok(OUTFLOW_CLASSES.includes(c.flowClass));

    assert.throws(() => createTreasuryVoucher(form({ classification: "" })), isCode("classification-required"));
    assert.throws(() => createTreasuryVoucher(form({ classification: "loan_repayment" })), isCode("classification-mismatch"));
    assert.throws(() => createTreasuryVoucher(form({ classification: "other_deposit" })), isCode("notes-required"));
    assert.ok(createTreasuryVoucher(form({ classification: "other_deposit", notes: "Insurance claim" })));
  });

  it("validates amount and account; edits and deletes drafts only", () => {
    assert.throws(() => createTreasuryVoucher(form({ amount: "0" })), isCode("invalid-amount"));
    assert.throws(() => createTreasuryVoucher(form({ cashboxId: "" })), isCode("cashbox-required"));
    assert.throws(() => createTreasuryVoucher(form({ funding: "bank" })), isCode("bank-required"));

    const d = createTreasuryVoucher(form());
    assert.equal(updateTreasuryVoucherDraft(d.id, form({ amount: "42.5" })).amount, 42.5);
    assert.throws(() => updateTreasuryVoucherDraft(d.id, form({ direction: "withdrawal", classification: "staff_advance" })), isCode("classification-mismatch"));
    const usd = createTreasuryVoucher(form({ currency: "USD" }));
    assert.throws(() => postTreasuryVoucher(usd.id), isCode("currency-mismatch"));
    deleteTreasuryVoucherDraft(usd.id);

    postTreasuryVoucher(d.id);
    assert.throws(() => updateTreasuryVoucherDraft(d.id, form()), isCode("not-draft"));
    assert.throws(() => deleteTreasuryVoucherDraft(d.id), isCode("not-draft"));
    assert.deepEqual(postedTreasuryVoucherTotals("EGP"), { deposits: 42.5, withdrawals: 0 });
  });
});
