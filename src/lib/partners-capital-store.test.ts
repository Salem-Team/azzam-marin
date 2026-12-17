import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetBankAccountsStoreForTests,
  createBankAccount,
  getBankAccountById,
} from "@/lib/bank-accounts-store";
import {
  __resetCashboxesStoreForTests,
  createCashbox,
  getCashboxById,
} from "@/lib/cashboxes-store";
import {
  __resetClientActivityStoreForTests,
  listClientActivity,
} from "@/lib/client-activity-store";
import {
  __resetPartnersCapitalStoreForTests,
  addOwnershipScheduleEntry,
  appendContribution,
  buildPartnersCapitalDashboard,
  computeTotalPostedPartnerCapital,
  contributionAmountForOwnershipPercent,
  createPartner,
  deletePartner,
  getPartnerById,
  updatePartner,
  EMPTY_PARTNER_FORM,
  getOwnershipMethod,
  partnerLedger,
  partnerStatement,
  peekNextPartnerCode,
  recordPartnerShare,
  recordPartnerWithdrawal,
  recordProfitDistribution,
  resolveOwnershipAsOf,
  setOwnershipMethod,
} from "@/lib/partners-capital-store";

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

const baseForm = {
  ...EMPTY_PARTNER_FORM,
  entryDate: "2026-01-01",
  status: "active" as const,
};

describe("partners-capital-store", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetClientActivityStoreForTests();
    __resetPartnersCapitalStoreForTests();
    __resetCashboxesStoreForTests([]);
    __resetBankAccountsStoreForTests([]);
  });

  it("auto-assigns partner codes and ignores supplied codes", () => {
    const first = peekNextPartnerCode();
    const a = createPartner({
      ...baseForm,
      code: "CUSTOM",
      nameEn: "Partner A",
      nameAr: "شريك أ",
    });
    assert.equal(a.code, first);
    assert.notEqual(a.code, "CUSTOM");
    const b = createPartner({
      ...baseForm,
      code: "",
      nameEn: "Partner B",
      nameAr: "شريك ب",
    });
    assert.notEqual(b.code, a.code);
    assert.match(b.code, /^PTR-\d+$/);
  });

  it("defaults ownership to capital pro-rata from contributions", () => {
    assert.equal(getOwnershipMethod(), "capital_pro_rata");
    const a = createPartner({
      ...baseForm,
      nameEn: "A",
      nameAr: "أ",
    });
    const b = createPartner({
      ...baseForm,
      nameEn: "B",
      nameAr: "ب",
    });
    appendContribution({ partnerId: a.id, amount: 2_000_000 });
    appendContribution({ partnerId: b.id, amount: 500_000 });
    assert.equal(computeTotalPostedPartnerCapital(), 2_500_000);
    const own = resolveOwnershipAsOf("2026-12-31");
    assert.equal(own[a.id], 80);
    assert.equal(own[b.id], 20);
  });

  it("percent share derives contribution from company capital", () => {
    const a = createPartner({
      ...baseForm,
      nameEn: "A",
      nameAr: "أ",
    });
    const b = createPartner({
      ...baseForm,
      nameEn: "B",
      nameAr: "ب",
    });
    appendContribution({ partnerId: a.id, amount: 800_000 });
    const needed = contributionAmountForOwnershipPercent(20);
    assert.equal(needed, 200_000);
    const share = recordPartnerShare({
      partnerId: b.id,
      mode: "percent",
      percent: 20,
    });
    assert.equal(share.amount, 200_000);
    const own = resolveOwnershipAsOf("2026-12-31");
    assert.equal(own[a.id], 80);
    assert.equal(own[b.id], 20);
  });

  it("posts contribution and withdrawal to treasury as partner-capital", () => {
    const box = createCashbox({
      code: "PTR-CB",
      nameEn: "Partner cash",
      nameAr: "صندوق شركاء",
      currency: "EGP",
      status: "active",
      openingBalance: "1000000",
    });
    const a = createPartner({
      ...baseForm,
      nameEn: "A",
      nameAr: "أ",
    });
    appendContribution({
      partnerId: a.id,
      amount: 50_000,
      currency: "EGP",
      cashboxId: box.id,
    });
    const afterIn = getCashboxById(box.id);
    assert.ok(afterIn);
    assert.equal(afterIn!.balance, 1_050_000);
    assert.equal(afterIn!.movements[0]?.referenceType, "partner-capital");

    recordPartnerWithdrawal({
      partnerId: a.id,
      amount: 10_000,
      currency: "EGP",
      classification: "current_account_draw",
      cashboxId: box.id,
    });
    const afterOut = getCashboxById(box.id);
    assert.ok(afterOut);
    assert.equal(afterOut!.balance, 1_040_000);
    assert.equal(afterOut!.movements[0]?.referenceType, "partner-capital");
    assert.ok(afterOut!.movements[0]!.amount < 0);
  });

  it("manual ownership schedule still validates 100%", () => {
    setOwnershipMethod("manual_schedule");
    const a = createPartner({
      ...baseForm,
      nameEn: "A",
      nameAr: "أ",
    });
    const b = createPartner({
      ...baseForm,
      nameEn: "B",
      nameAr: "ب",
    });
    addOwnershipScheduleEntry({
      effectiveDate: "2026-01-01",
      partnerPercentages: { [a.id]: 80, [b.id]: 20 },
    });
    assert.throws(
      () =>
        addOwnershipScheduleEntry({
          effectiveDate: "2026-02-01",
          partnerPercentages: { [a.id]: 70, [b.id]: 20 },
        }),
      (e: unknown) => e instanceof Error && e.message === "ownership-not-100",
    );
  });

  it("distributable profit, statement, and dashboard earnings", () => {
    const a = createPartner({
      ...baseForm,
      nameEn: "A",
      nameAr: "أ",
    });
    const b = createPartner({
      ...baseForm,
      nameEn: "B",
      nameAr: "ب",
    });
    appendContribution({ partnerId: a.id, amount: 800_000 });
    appendContribution({ partnerId: b.id, amount: 200_000 });
    recordProfitDistribution({
      fiscalYearId: "fy-1",
      fiscalYearCode: "FY1",
      distributableProfit: 1_000_000,
    });
    assert.throws(
      () =>
        recordProfitDistribution({
          fiscalYearId: "fy-1",
          fiscalYearCode: "FY1",
          distributableProfit: 1_000_000,
        }),
      (e: unknown) => e instanceof Error && e.message === "duplicate-distribution",
    );
    recordPartnerWithdrawal({
      partnerId: a.id,
      amount: 50_000,
      classification: "current_account_draw",
    });
    const stmt = partnerStatement(a.id, {
      from: "2026-01-01",
      to: "2026-12-31",
    });
    assert.ok(stmt);
    assert.equal(stmt?.allocatedProfit, 800_000);
    assert.equal(stmt?.withdrawals, 50_000);

    const dash = buildPartnersCapitalDashboard("2026-12-31");
    assert.equal(dash.totalCapital, 1_000_000);
    assert.equal(dash.totalAllocatedProfit, 1_000_000);
    const rowA = dash.rows.find((r) => r.partnerId === a.id);
    assert.ok(rowA);
    assert.equal(rowA?.ownershipPercent, 80);
    assert.equal(rowA?.allocatedProfit, 800_000);
    assert.equal(rowA?.outstandingDue, 750_000);

    assert.ok(
      listClientActivity().some(
        (e) => e.entityType === "partner_withdrawal" && e.action === "create",
      ),
    );
  });

  it("bank contribution posts financing inflow", () => {
    const bank = createBankAccount({
      code: "PTR-BK",
      nameEn: "Equity bank",
      nameAr: "بنك رأس المال",
      bankName: "Test",
      accountNumber: "1",
      currency: "USD",
      status: "active",
      openingBalance: "0",
    });
    const a = createPartner({
      ...baseForm,
      nameEn: "A",
      nameAr: "أ",
    });
    appendContribution({
      partnerId: a.id,
      amount: 12_000,
      currency: "USD",
      bankAccountId: bank.id,
    });
    const updated = getBankAccountById(bank.id);
    assert.ok(updated);
    assert.equal(updated!.balance, 12_000);
    assert.equal(updated!.movements[0]?.referenceType, "partner-capital");
  });

  it("separates entitlement, paid distributions and classified offsets", () => {
    const a = createPartner({ ...baseForm, nameEn: "A", nameAr: "أ" });
    const b = createPartner({ ...baseForm, nameEn: "B", nameAr: "ب" });
    appendContribution({ partnerId: a.id, amount: 2_000_000, contributionDate: "2026-01-05" });
    appendContribution({ partnerId: b.id, amount: 500_000, contributionDate: "2026-01-05" });
    recordProfitDistribution({
      fiscalYearId: "fy-2026",
      fiscalYearCode: "FY2026",
      distributableProfit: 1_000_000,
      distributionDate: "2026-06-30",
    });
    // Same fiscal year with a different amount is still a duplicate allocation.
    assert.throws(
      () =>
        recordProfitDistribution({
          fiscalYearId: "fy-2026",
          fiscalYearCode: "FY2026",
          distributableProfit: 900_000,
          distributionDate: "2026-07-01",
        }),
      (e: unknown) => e instanceof Error && e.message === "duplicate-distribution",
    );
    recordPartnerWithdrawal({
      partnerId: a.id,
      amount: 300_000,
      classification: "approved_profit_distribution",
      withdrawalDate: "2026-07-10",
    });
    recordPartnerWithdrawal({
      partnerId: a.id,
      amount: 100_000,
      classification: "advance_against_profit",
      withdrawalDate: "2026-07-11",
    });
    assert.throws(
      () =>
        recordPartnerWithdrawal({
          partnerId: a.id,
          amount: 600_000,
          classification: "approved_profit_distribution",
          withdrawalDate: "2026-07-12",
        }),
      (e: unknown) => e instanceof Error && e.message === "exceeds-entitlement",
    );
    const stmt = partnerStatement(a.id, { from: "2026-01-01", to: "2026-12-31" });
    assert.equal(stmt?.allocatedProfit, 800_000);
    assert.equal(stmt?.approvedDistributions, 300_000);
    assert.equal(stmt?.advances, 100_000);
    assert.equal(stmt?.withdrawals, 400_000);
    assert.equal(stmt?.outstandingDue, 400_000);
    assert.equal(stmt?.capitalBalance, 2_000_000);
  });

  it("capital reduction lowers capital and pro-rata ownership; cannot exceed capital", () => {
    const a = createPartner({ ...baseForm, nameEn: "A", nameAr: "أ" });
    const b = createPartner({ ...baseForm, nameEn: "B", nameAr: "ب" });
    appendContribution({ partnerId: a.id, amount: 600_000, contributionDate: "2026-01-01" });
    appendContribution({ partnerId: b.id, amount: 400_000, contributionDate: "2026-01-01" });
    assert.throws(
      () =>
        recordPartnerWithdrawal({
          partnerId: b.id,
          amount: 500_000,
          classification: "capital_reduction",
          withdrawalDate: "2026-02-01",
        }),
      (e: unknown) => e instanceof Error && e.message === "exceeds-capital",
    );
    recordPartnerWithdrawal({
      partnerId: b.id,
      amount: 200_000,
      classification: "capital_reduction",
      withdrawalDate: "2026-02-01",
    });
    assert.equal(computeTotalPostedPartnerCapital("2026-03-01"), 800_000);
    assert.equal(resolveOwnershipAsOf("2026-03-01")[a.id], 75);
    // Ownership history is preserved: before the reduction it was 60/40.
    assert.equal(resolveOwnershipAsOf("2026-01-15")[a.id], 60);
    const dash = buildPartnersCapitalDashboard({ to: "2026-03-01" });
    assert.equal(dash.ownershipTotal, 100);
    assert.deepEqual(
      dash.capitalTimeline.map((p) => p.capital),
      [1_000_000, 800_000],
    );
  });

  it("manual schedule distribution requires a 100% ownership base", () => {
    setOwnershipMethod("manual_schedule");
    assert.throws(
      () =>
        recordProfitDistribution({
          fiscalYearId: "fy-x",
          fiscalYearCode: "FYX",
          distributableProfit: 10_000,
        }),
      (e: unknown) => e instanceof Error && e.message === "no-ownership",
    );
  });

  it("ledger running balance reconciles with the statement closing", () => {
    const a = createPartner({ ...baseForm, nameEn: "A", nameAr: "أ" });
    appendContribution({ partnerId: a.id, amount: 1_000, contributionDate: "2026-01-02" });
    appendContribution({ partnerId: a.id, amount: 500, contributionDate: "2026-03-02" });
    recordProfitDistribution({
      fiscalYearId: "fy",
      fiscalYearCode: "FY",
      distributableProfit: 300,
      distributionDate: "2026-04-01",
    });
    recordPartnerWithdrawal({
      partnerId: a.id,
      amount: 100,
      classification: "approved_profit_distribution",
      withdrawalDate: "2026-05-01",
    });
    const ledger = partnerLedger(a.id, { from: "2026-02-01", to: "2026-12-31" });
    assert.equal(ledger.opening, 1_000);
    assert.deepEqual(ledger.rows.map((r) => r.kind), ["contribution", "allocation", "approved_profit_distribution"]);
    assert.equal(ledger.rows.at(-1)?.balance, ledger.closing);
    assert.equal(ledger.closing, 1_700);
  });

  it("edits profile (code fixed) and deletes only partners without history", () => {
    const a = createPartner({ ...baseForm, nameEn: "A", nameAr: "أ" });
    const b = createPartner({ ...baseForm, nameEn: "B", nameAr: "ب" });
    const edited = updatePartner(a.id, { ...baseForm, code: "HACK", nameEn: "A2", nameAr: "أ٢", phone: "123" });
    assert.equal(edited.nameEn, "A2");
    assert.equal(edited.code, a.code);
    appendContribution({ partnerId: a.id, amount: 100 });
    assert.throws(() => deletePartner(a.id), (e: unknown) => e instanceof Error && e.message === "partner-has-ledger");
    deletePartner(b.id);
    assert.equal(getPartnerById(b.id), undefined);
    assert.ok(getPartnerById(a.id));
  });
});
