import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { createBankAccount, getBankAccountById, __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { createCashbox, getCashboxById, __resetCashboxesStoreForTests } from "@/lib/cashboxes-store";
import { classifyMovement } from "@/lib/financial-reports-hub";
import { classifyMovement as classifyCategory, movementHref } from "@/lib/finance-hub";
import {
  convertedAmount,
  createTreasuryTransfer,
  TreasuryTransferError,
  voidTreasuryTransfer,
  __resetTreasuryTransfersStoreForTests,
} from "@/lib/treasury-transfers-store";
import type { TreasuryTransferFormValues } from "@/types/treasury-transfer";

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


const isCode = (code: string) => (e: unknown) => e instanceof TreasuryTransferError && e.code === code;

let cashEgp = "";
let cashEgp2 = "";
let bankUsd = "";

function form(p: Partial<TreasuryTransferFormValues>): TreasuryTransferFormValues {
  return { fromKind: "cashbox", fromId: cashEgp, toKind: "cashbox", toId: cashEgp2, amountOut: "100", rate: "", documentDate: "2026-12-01", notes: "", ...p };
}

describe("treasury transfer & conversion (TA3-TFX)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests([]);
    __resetBankAccountsStoreForTests([]);
    __resetTreasuryTransfersStoreForTests([]);
    cashEgp = createCashbox({ code: "CB-1", nameEn: "Main", nameAr: "رئيسي", currency: "EGP", status: "active", openingBalance: "10000" }).id;
    cashEgp2 = createCashbox({ code: "CB-2", nameEn: "Branch", nameAr: "فرع", currency: "EGP", status: "active" }).id;
    bankUsd = createBankAccount({ code: "BK-USD", nameEn: "USD", nameAr: "دولار", bankName: "NBE", accountNumber: "1", currency: "USD", status: "active" }).id;
  });

  it("same-currency transfer moves money once and is classified as a transfer (TA3-TFX-01/03)", () => {
    const t = createTreasuryTransfer(form({ amountOut: "2500" }));
    assert.match(t.number, /^TRF-/);
    assert.equal(t.rate, null);
    assert.equal(getCashboxById(cashEgp)!.balance, 7500);
    assert.equal(getCashboxById(cashEgp2)!.balance, 2500);
    const out = getCashboxById(cashEgp)!.movements[0]!;
    assert.equal(out.referenceType, "transfer");
    assert.equal(classifyMovement(out), "transfer_out");
    assert.equal(classifyCategory(out).category, "transfer");
    assert.equal(movementHref(out), `/treasury-transfers/${t.id}`);
  });

  it("conversion EGP → USD stores both amounts at the entered rate (TA3-TFX-02)", () => {
    assert.throws(() => createTreasuryTransfer(form({ toKind: "bank", toId: bankUsd, amountOut: "5000" })), isCode("rate-required"));
    const t = createTreasuryTransfer(form({ toKind: "bank", toId: bankUsd, amountOut: "5000", rate: "50" }));
    assert.equal(t.fromCurrency, "EGP");
    assert.equal(t.toCurrency, "USD");
    assert.equal(t.amountOut, 5000);
    assert.equal(t.amountIn, 100);
    assert.equal(t.rate, 50);
    assert.equal(getCashboxById(cashEgp)!.balance, 5000);
    assert.equal(getBankAccountById(bankUsd)!.balance, 100);
    assert.equal(convertedAmount(100, "USD", "EGP", 49.5), 4950);
  });

  it("refuses overdraft, same account and bad input; void reverses once and needs the money back", () => {
    assert.throws(() => createTreasuryTransfer(form({ amountOut: "20000" })), isCode("insufficient-funds"));
    assert.throws(() => createTreasuryTransfer(form({ toId: cashEgp })), isCode("same-account"));
    assert.throws(() => createTreasuryTransfer(form({ amountOut: "0" })), isCode("invalid-amount"));
    assert.equal(getCashboxById(cashEgp)!.balance, 10000, "failed attempts move nothing");

    const t = createTreasuryTransfer(form({ amountOut: "1000" }));
    createTreasuryTransfer(form({ fromId: cashEgp2, toId: cashEgp, amountOut: "600" }));
    assert.throws(() => voidTreasuryTransfer(t.id), isCode("insufficient-funds"), "branch has only 400 left");
    createTreasuryTransfer(form({ amountOut: "600" }));
    voidTreasuryTransfer(t.id);
    voidTreasuryTransfer(t.id);
    assert.equal(getCashboxById(cashEgp2)!.balance, 0);
    assert.equal(getCashboxById(cashEgp)!.balance, 10000);
  });
});
