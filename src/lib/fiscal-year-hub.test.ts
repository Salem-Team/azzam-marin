import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildFiscalYearMonthly,
  compareSnapshots,
  daysBetweenInclusive,
  fiscalYearTimeline,
  pickCurrentFiscalYear,
} from "@/lib/fiscal-year-hub";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import type { FiscalClosingSnapshot } from "@/types/fiscal-close";
import type { FiscalYearRecord } from "@/types/fiscal-year";

function fy(id: string, startDate: string, endDate: string, status: "open" | "closed" = "open"): FiscalYearRecord {
  return { id, code: id.toUpperCase(), nameEn: id, nameAr: id, startDate, endDate, status, createdAt: "", updatedAt: "" };
}

function snap(cashEgp: number): FiscalClosingSnapshot {
  return {
    capturedAt: "2026-12-31T10:00:00.000Z",
    inventory: { totalValueEgp: 100, totalValueUsd: null, totalQty: 5, lineCount: 1, valuationNoteEn: "", valuationNoteAr: "" },
    cash: { egp: cashEgp, usd: 0 },
    bank: { egp: 0, usd: 50 },
    receivables: { egp: 10, usd: 0, partyCount: 1 },
    payables: { egp: 0, usd: 0, partyCount: 0 },
    partnerCapitalTotal: 0,
    profitLossNoteEn: "",
    profitLossNoteAr: "",
    reconciliationStatus: "captured",
  };
}

describe("fiscal-year-hub", () => {
  it("counts days inclusively and tracks phase/progress for a non-calendar year", () => {
    const year = { startDate: "2026-07-01", endDate: "2027-06-30" };
    assert.equal(daysBetweenInclusive(year.startDate, year.endDate), 365);
    assert.equal(fiscalYearTimeline(year, "2026-06-30").phase, "future");
    assert.equal(fiscalYearTimeline(year, "2027-07-01").phase, "past");
    const mid = fiscalYearTimeline(year, "2026-07-10");
    assert.equal(mid.phase, "current");
    assert.equal(mid.elapsedDays, 10);
    assert.equal(mid.remainingDays, 355);
  });

  it("picks the year containing today, else the latest open year", () => {
    const years = [fy("a", "2025-01-01", "2025-12-31", "closed"), fy("b", "2026-01-01", "2026-12-31")];
    assert.equal(pickCurrentFiscalYear(years, "2026-05-01")?.id, "b");
    assert.equal(pickCurrentFiscalYear(years, "2028-01-01")?.id, "b");
    assert.equal(pickCurrentFiscalYear([], "2026-05-01"), undefined);
  });

  it("builds month buckets across a year boundary with no documents", () => {
    __resetSalesInvoicesStoreForTests([]);
    __resetPurchaseInvoicesStoreForTests([]);
    const months = buildFiscalYearMonthly({ startDate: "2026-07-01", endDate: "2027-06-30" }, "EGP");
    assert.equal(months.length, 12);
    assert.equal(months[0].key, "2026-07");
    assert.equal(months[11].key, "2027-06");
    assert.ok(months.every((m) => m.sales === 0 && m.purchases === 0));
  });

  it("flags opening balances that differ from the source closing snapshot", () => {
    assert.equal(compareSnapshots(snap(500), snap(500)).matched, true);
    const diff = compareSnapshots(snap(500), snap(480));
    assert.equal(diff.matched, false);
    assert.equal(diff.lines.find((l) => l.id === "cash-egp")?.variance, -20);
  });
});
