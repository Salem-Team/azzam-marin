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
  buildAgingReport,
  buildCashFlowAccountRows,
  buildCashFlowReport,
  classifyMovement,
  listTreasuryLedger,
  type AgingInvoiceRow,
} from "@/lib/financial-reports-hub";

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

function seedTreasury() {
  const box = createCashbox({
    code: "HUB-CASH",
    nameEn: "Hub cash",
    nameAr: "صندوق",
    currency: "USD",
    status: "active",
    openingBalance: "100",
  });
  __applyCashboxMovement(box.id, 50, "rct-x", "collection", "تحصيل");
  __applyCashboxMovement(box.id, -20, "pay-x", "payment", "دفع");
  __applyCashboxMovement(box.id, 40, "ptr-1", "partner in", "مساهمة", "partner-capital");
  const b1 = createBankAccount({
    code: "HUB-B1",
    nameEn: "Bank 1",
    nameAr: "بنك 1",
    bankName: "T",
    accountNumber: "1",
    currency: "USD",
    status: "active",
    openingBalance: "200",
  });
  const b2 = createBankAccount({
    code: "HUB-B2",
    nameEn: "Bank 2",
    nameAr: "بنك 2",
    bankName: "T",
    accountNumber: "2",
    currency: "USD",
    status: "active",
    openingBalance: "0",
  });
  transferBetweenBankAccounts({ fromBankAccountId: b1.id, toBankAccountId: b2.id, amount: 30, notes: "internal" });
  return { box, b1, b2 };
}

describe("financial-reports-hub", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests([]);
    __resetBankAccountsStoreForTests([]);
  });

  it("classifies movements by cash-flow class (TA2-CFM-01/02/04, §3.6)", () => {
    assert.equal(classifyMovement({ referenceType: "transfer", referenceId: "t", amount: 10 }), "transfer_in");
    assert.equal(classifyMovement({ referenceType: "transfer", referenceId: "t", amount: -10 }), "transfer_out");
    assert.equal(classifyMovement({ referenceType: "partner-capital", referenceId: "p", amount: 5 }), "partner_contribution");
    assert.equal(classifyMovement({ referenceType: "partner-capital", referenceId: "p", amount: -5 }), "partner_withdrawal");
    assert.equal(classifyMovement({ referenceType: "adjustment", referenceId: "", amount: 100 }), "opening_adjustment");
    // Unknown voucher id → generic receipt / payment, never a party class.
    assert.equal(classifyMovement({ referenceType: "receipt-payment", referenceId: "missing", amount: 1 }), "other_receipt");
    assert.equal(classifyMovement({ referenceType: "receipt-payment", referenceId: "missing", amount: -1 }), "other_payment");
  });

  it("consolidated report: formula holds and transfers stay out of in/out", () => {
    seedTreasury();
    const r = buildCashFlowReport(undefined, "USD");
    assert.equal(r.formulaOk, true);
    assert.ok(Math.abs(r.closing - (r.opening + r.inflows - r.outflows)) < 0.001);
    assert.equal(r.net, r.inflows - r.outflows);
    assert.equal(r.transferIn, 30);
    assert.equal(r.transferOut, 30);
    // Openings (100 + 200) + collection 50 + partner 40 — the 30 transfer is excluded.
    assert.equal(r.inflows, 390);
    assert.equal(r.outflows, 20);
    const partner = r.inflowByClass.find((t) => t.flowClass === "partner_contribution");
    assert.equal(partner?.amount, 40);
    assert.ok(!r.inflowByClass.some((t) => t.flowClass.startsWith("transfer")));
    assert.equal(buildCashFlowReport(undefined, "EGP").lines.length, 0);
  });

  it("account rows reconcile to live balances, transfers shown per account", () => {
    const { box, b1, b2 } = seedTreasury();
    const rows = buildCashFlowAccountRows(undefined, { currency: "USD" });
    const byId = new Map(rows.map((r) => [r.accountId, r]));
    assert.equal(byId.get(box.id)?.closing, 170);
    assert.equal(byId.get(b1.id)?.closing, 170);
    assert.equal(byId.get(b1.id)?.transferOut, 30);
    assert.equal(byId.get(b2.id)?.closing, 30);
    assert.equal(byId.get(b2.id)?.transferIn, 30);
    assert.equal(buildCashFlowAccountRows(undefined, { kind: "cash" }).length, 1);
  });

  it("treasury ledger filters by kind and account, newest first", () => {
    const { box, b2 } = seedTreasury();
    const cash = listTreasuryLedger("cash", undefined);
    assert.ok(cash.every((r) => r.kind === "cash"));
    assert.equal(cash.length, 4);
    for (let i = 1; i < cash.length; i++) assert.ok(cash[i - 1]!.at >= cash[i]!.at);
    const one = listTreasuryLedger("bank", undefined, b2.id);
    assert.ok(one.length >= 1 && one.every((r) => r.accountId === b2.id));
    assert.ok(one.some((r) => r.flowClass === "transfer_in"));
    assert.equal(listTreasuryLedger("bank", undefined, box.id).length, 0);
  });

  it("aging report aggregates buckets and parties per currency", () => {
    const inv = (id: string, party: string, bucket: AgingInvoiceRow["bucket"], amount: number, currency: "USD" | "EGP" = "USD"): AgingInvoiceRow => ({
      invoiceId: id,
      invoiceNumber: id,
      partyId: party,
      partyCode: party,
      partyNameEn: party,
      partyNameAr: party,
      currency,
      referenceDate: "2026-01-01",
      daysPast: 10,
      outstanding: amount,
      bucket,
    });
    const rows = [
      inv("A", "p1", "not_due", 100),
      inv("B", "p1", "d90_plus", 50),
      inv("C", "p2", "d31_60", 25),
      inv("D", "p2", "d31_60", 999, "EGP"),
      inv("E", "p3", "d1_30", 0),
    ];
    const r = buildAgingReport("ar", "2026-06-01", "USD", rows);
    assert.equal(r.total, 175);
    assert.equal(r.buckets.not_due.amount, 100);
    assert.equal(r.buckets.d90_plus.count, 1);
    assert.equal(r.buckets.d31_60.amount, 25);
    assert.equal(r.invoices.length, 3);
    assert.deepEqual(
      r.parties.map((p) => [p.partyId, p.total]),
      [
        ["p1", 150],
        ["p2", 25],
      ],
    );
    const sumBuckets = Object.values(r.buckets).reduce((s, b) => s + b.amount, 0);
    assert.equal(sumBuckets, r.total);
  });
});
