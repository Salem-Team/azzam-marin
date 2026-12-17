/** AM-24 (rounding leak) and AM-27 (duplicate FY code). */
import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { __resetFiscalYearsStoreForTests, createFiscalYear } from "@/lib/fiscal-years-store";
import * as P from "@/lib/partners-capital-store";

describe("profit distribution adds up (AM-24)", () => {
  it("three equal pro-rata partners receive the full 100,000", () => {
    globalThis.localStorage.clear();
    P.__resetPartnersCapitalStoreForTests();
    const mk = (n: string) =>
      P.createPartner({ nameEn: n, nameAr: n, email: "", phone: "", nationalId: "", notes: "", status: "active" } as never);
    for (const p of [mk("A"), mk("B"), mk("C")]) {
      P.appendContribution({ partnerId: p.id, amount: 1000, currency: "EGP", contributionDate: "2026-01-01", status: "posted" } as never);
    }
    P.setOwnershipMethod("capital_pro_rata");
    const d = P.recordProfitDistribution({ fiscalYearId: "fy-1", fiscalYearCode: "FY1", distributableProfit: 100000, distributionDate: "2026-06-01" });
    const total = Math.round(d.lines.reduce((s, l) => s + l.allocatedAmount, 0) * 100) / 100;
    assert.equal(total, 100000);
    assert.deepEqual(d.lines.map((l) => l.allocatedAmount).sort(), [33333.33, 33333.33, 33333.34]);
  });

  it("allocateByShares is exact to the cent", () => {
    assert.deepEqual(P.allocateByShares(100, [1, 1, 1]), [33.34, 33.33, 33.33]);
    assert.deepEqual(P.allocateByShares(0.05, [50, 50]), [0.03, 0.02]);
    assert.deepEqual(P.allocateByShares(1000, [70, 20, 10]), [700, 200, 100]);
  });
});

describe("fiscal year codes are unique (AM-27)", () => {
  it("refuses a second FY with the same code, case-insensitively", () => {
    globalThis.localStorage.clear();
    __resetFiscalYearsStoreForTests([]);
    createFiscalYear({ code: "FY2025", nameEn: "2025", nameAr: "2025", startDate: "2025-01-01", endDate: "2025-12-31" });
    assert.throws(
      () => createFiscalYear({ code: "fy2025", nameEn: "x", nameAr: "x", startDate: "2026-01-01", endDate: "2026-12-31" }),
      (e: unknown) => e instanceof Error && e.message === "code-taken",
    );
    assert.ok(createFiscalYear({ code: "FY2026", nameEn: "x", nameAr: "x", startDate: "2026-01-01", endDate: "2026-12-31" }));
  });
});

describe("openings for a year created after the close (AM-27)", () => {
  it("creates the next year's opening when that year is added later, once", async () => {
    globalThis.localStorage.clear();
    const { __resetFiscalCloseStoreForTests, executeFiscalClose, getOpeningBalanceForYear, listFiscalOpenings } =
      await import("@/lib/fiscal-close-store");
    __resetFiscalYearsStoreForTests([]);
    __resetFiscalCloseStoreForTests();
    const fy25 = createFiscalYear({ code: "FY2025", nameEn: "2025", nameAr: "2025", startDate: "2025-01-01", endDate: "2025-12-31" });
    const { close, opening } = executeFiscalClose(fy25.id, "2025-12-31");
    assert.equal(opening, undefined);
    const fy26 = createFiscalYear({ code: "FY2026", nameEn: "2026", nameAr: "2026", startDate: "2026-01-01", endDate: "2026-12-31" });
    assert.equal(getOpeningBalanceForYear(fy26.id)?.sourceCloseId, close.id);
    assert.equal(getOpeningBalanceForYear(fy26.id)?.balances.asOfDate, "2025-12-31");
    createFiscalYear({ code: "FY2027", nameEn: "2027", nameAr: "2027", startDate: "2027-01-01", endDate: "2027-12-31" });
    assert.equal(listFiscalOpenings().length, 1);
  });
});
