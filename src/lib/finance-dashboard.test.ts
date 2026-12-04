import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { __resetBankAccountsStoreForTests, createBankAccount } from "@/lib/bank-accounts-store";
import { __resetCashboxesStoreForTests } from "@/lib/cashboxes-store";
import {
  buildFinanceIndicators,
  buildFinancePeriodTotals,
  buildTreasuryDistribution,
  listFinanceAccountSummaries,
  listRecentFinanceActivity,
} from "@/lib/finance-dashboard";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import { resolveDatePreset } from "@/lib/date-range";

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

describe("finance-dashboard selectors", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([]);
    __resetSalesInvoicesStoreForTests([]);
    __resetPurchaseInvoicesStoreForTests([]);
  });

  it("builds treasury distribution from active balances", () => {
    createBankAccount({
      code: "B1",
      nameEn: "Bank",
      nameAr: "بنك",
      bankName: "Demo",
      accountNumber: "1",
      currency: "USD",
      status: "active",
      openingBalance: "250",
    });
    const dist = buildTreasuryDistribution();
    assert.ok(dist.slices.length >= 1);
    assert.ok(listFinanceAccountSummaries().length >= 1);
  });

  it("computes period totals as zero without posted docs", () => {
    const period = resolveDatePreset("last30", new Date("2026-12-04T12:00:00Z"));
    const totals = buildFinancePeriodTotals(period);
    assert.equal(totals.salesUsd, 0);
    assert.equal(totals.purchasesUsd, 0);
    assert.equal(totals.spreadUsd, 0);
  });

  it("exposes indicator ratios as null when AR/AP are zero", () => {
    const ind = buildFinanceIndicators();
    assert.equal(ind.overdueArRatioUsd, null);
    assert.equal(ind.overdueApRatioUsd, null);
    assert.ok(Array.isArray(listRecentFinanceActivity()));
  });
});
