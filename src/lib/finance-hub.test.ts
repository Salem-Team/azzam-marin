import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __applyBankMovement,
  __resetBankAccountsStoreForTests,
  createBankAccount,
  transferBetweenBankAccounts,
} from "@/lib/bank-accounts-store";
import { __applyCashboxMovement, __resetCashboxesStoreForTests, createCashbox } from "@/lib/cashboxes-store";
import { resolveDatePreset } from "@/lib/date-range";
import {
  buildAccountStatement,
  buildCashFlowSeries,
  buildCashFlowSummaries,
  buildTreasurySnapshot,
  classifyMovement,
  getTreasuryAccount,
} from "@/lib/finance-hub";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";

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

function bank(code: string, currency: "USD" | "EGP", opening: string) {
  return createBankAccount({
    code,
    nameEn: code,
    nameAr: code,
    bankName: "Test",
    accountNumber: "",
    currency,
    status: "active",
    openingBalance: opening,
  });
}

describe("finance-hub", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests([]);
    __resetBankAccountsStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([]);
  });

  it("classifies transfers, financing and adjustments explicitly", () => {
    const base = { id: "m", at: "2026-12-01T10:00:00Z", balanceAfter: 0, noteEn: "", noteAr: "" };
    assert.equal(
      classifyMovement({ ...base, amount: 50, referenceType: "transfer", referenceId: "x" }).category,
      "transfer",
    );
    const fin = classifyMovement({ ...base, amount: -40, referenceType: "partner-capital", referenceId: "p" });
    assert.equal(fin.category, "financing");
    assert.equal(fin.outflow, 40);
    const adj = classifyMovement({ ...base, amount: 100, referenceType: "adjustment", referenceId: "a" });
    assert.equal(adj.category, "adjustment");
    assert.equal(adj.inflow, 100);
  });

  it("closing = opening + inflows − outflows; transfers net out on the consolidated view", () => {
    const box = createCashbox({
      code: "C1",
      nameEn: "C1",
      nameAr: "C1",
      currency: "EGP",
      status: "active",
      openingBalance: "1000",
    });
    __applyCashboxMovement(box.id, 300, "rct-unknown", "in", "in");
    __applyCashboxMovement(box.id, -120, "pay-unknown", "out", "out");
    const a = bank("B1", "EGP", "500");
    const b = bank("B2", "EGP", "0");
    transferBetweenBankAccounts({ fromBankAccountId: a.id, toBankAccountId: b.id, amount: 200 });
    __applyBankMovement(b.id, -50, "cap-1", "draw", "draw", "partner-capital");

    const s = buildCashFlowSummaries(resolveDatePreset("thisYear")).EGP;
    assert.equal(s.opening, 0);
    assert.equal(s.adjustmentsIn, 1500);
    assert.equal(s.collections, 300);
    assert.equal(s.payments, 120);
    assert.equal(s.financingOut, 50);
    assert.equal(s.transferIn, 200);
    assert.equal(s.transferOut, 200);
    assert.equal(s.inflows, 1800);
    assert.equal(s.outflows, 170);
    assert.equal(s.closing, 1630);
    assert.equal(s.heldAtEnd, 1630);
    assert.equal(s.reconciled, true);

    const snap = buildTreasurySnapshot();
    assert.equal(snap.total.EGP, 1630);
    assert.equal(snap.cash.EGP, 1180);
  });

  it("keeps currencies separate", () => {
    bank("U1", "USD", "100");
    bank("E1", "EGP", "900");
    const all = buildCashFlowSummaries(resolveDatePreset("thisYear"));
    assert.equal(all.USD.closing, 100);
    assert.equal(all.EGP.closing, 900);
  });

  it("series excludes transfers", () => {
    const a = bank("S1", "USD", "0");
    const b = bank("S2", "USD", "0");
    __applyBankMovement(a.id, 400, "rct-x", "in", "in");
    transferBetweenBankAccounts({ fromBankAccountId: a.id, toBankAccountId: b.id, amount: 100 });
    const series = buildCashFlowSeries(resolveDatePreset("thisYear"), "USD", "month");
    const inflows = series.reduce((t, p) => t + p.inflows, 0);
    const outflows = series.reduce((t, p) => t + p.outflows, 0);
    assert.equal(inflows, 400);
    assert.equal(outflows, 0);
  });

  it("statement carries a running balance from the opening", () => {
    const box = createCashbox({
      code: "ST",
      nameEn: "ST",
      nameAr: "ST",
      currency: "USD",
      status: "active",
      openingBalance: "50",
    });
    __applyCashboxMovement(box.id, 25, "r1", "in", "in");
    __applyCashboxMovement(box.id, -10, "p1", "out", "out");
    const account = getTreasuryAccount("cashbox", box.id);
    assert.ok(account);
    const st = buildAccountStatement(account);
    assert.equal(st.opening, 0);
    assert.equal(st.lines.length, 3);
    assert.equal(st.lines.at(-1)?.balance, 65);
    assert.equal(st.closing, 65);
    assert.equal(st.totalIn, 75);
    assert.equal(st.totalOut, 10);
  });
});
