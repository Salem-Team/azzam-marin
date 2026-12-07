import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetClientActivityStoreForTests,
  listClientActivity,
} from "@/lib/client-activity-store";
import {
  __resetPartnersCapitalStoreForTests,
  addOwnershipScheduleEntry,
  appendContribution,
  computeTotalPostedPartnerCapital,
  createPartner,
  partnerStatement,
  recordPartnerWithdrawal,
  recordProfitDistribution,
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

describe("partners-capital-store", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetClientActivityStoreForTests();
    __resetPartnersCapitalStoreForTests();
  });

  it("append-only contributions and manual ownership", () => {
    const a = createPartner({
      code: "PA",
      nameEn: "Partner A",
      nameAr: "شريك أ",
      phone: "",
      email: "",
      addressEn: "",
      addressAr: "",
      entryDate: "2026-01-01",
      status: "active",
      notes: "",
    });
    const b = createPartner({
      code: "PB",
      nameEn: "Partner B",
      nameAr: "شريك ب",
      phone: "",
      email: "",
      addressEn: "",
      addressAr: "",
      entryDate: "2026-01-01",
      status: "active",
      notes: "",
    });
    appendContribution({ partnerId: a.id, amount: 2_000_000 });
    appendContribution({ partnerId: b.id, amount: 500_000 });
    assert.equal(computeTotalPostedPartnerCapital(), 2_500_000);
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

  it("distributable profit distribution and partner statement", () => {
    const a = createPartner({
      code: "PA",
      nameEn: "A",
      nameAr: "أ",
      phone: "",
      email: "",
      addressEn: "",
      addressAr: "",
      entryDate: "2026-01-01",
      status: "active",
      notes: "",
    });
    const b = createPartner({
      code: "PB",
      nameEn: "B",
      nameAr: "ب",
      phone: "",
      email: "",
      addressEn: "",
      addressAr: "",
      entryDate: "2026-01-01",
      status: "active",
      notes: "",
    });
    appendContribution({ partnerId: a.id, amount: 100 });
    addOwnershipScheduleEntry({
      effectiveDate: "2026-01-01",
      partnerPercentages: { [a.id]: 80, [b.id]: 20 },
    });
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
    assert.ok(
      listClientActivity().some(
        (e) => e.entityType === "partner_withdrawal" && e.action === "create",
      ),
    );
  });
});