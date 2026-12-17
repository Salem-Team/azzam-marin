/** AM-07 — the approved closing date drives the snapshot and must fall inside the FY. */
import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { todayIsoDate } from "@/lib/browser-entity-store";
import { __resetClientActivityStoreForTests } from "@/lib/client-activity-store";
import {
  __resetFiscalCloseStoreForTests,
  defaultClosingDate,
  executeFiscalClose,
  stockBalancesAsOf,
  validateClosingDate,
} from "@/lib/fiscal-close-store";
import { __resetFiscalYearsStoreForTests, createFiscalYear } from "@/lib/fiscal-years-store";
import type { StockMovement } from "@/lib/inventory-stock-store";
import { __resetPartnersCapitalStoreForTests } from "@/lib/partners-capital-store";

const FY = { startDate: "2025-01-01", endDate: "2025-12-31" };
const fails = (fn: () => void, code: string) =>
  assert.throws(fn, (e: unknown) => e instanceof Error && e.message === code);

describe("fiscal close date (AM-07)", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
    __resetClientActivityStoreForTests();
    __resetFiscalYearsStoreForTests([]);
    __resetFiscalCloseStoreForTests();
    __resetPartnersCapitalStoreForTests();
  });

  it("validates the closing date against the year and today", () => {
    validateClosingDate(FY, "2025-12-31", "2026-12-12");
    validateClosingDate(FY, "2025-06-30", "2026-12-12");
    fails(() => validateClosingDate(FY, "2020-05-05", "2026-12-12"), "closing-date-outside-year");
    fails(() => validateClosingDate(FY, "2026-01-01", "2026-12-12"), "closing-date-outside-year");
    fails(() => validateClosingDate(FY, "2025-02-30", "2026-12-12"), "closing-date-invalid");
    fails(() => validateClosingDate(FY, "31/12/2025", "2026-12-12"), "closing-date-invalid");
    fails(() => validateClosingDate(FY, "2025-12-31", "2025-11-01"), "closing-date-future");
  });

  it("defaults to the year end, or today while the year runs", () => {
    assert.equal(defaultClosingDate(FY, "2026-12-12"), "2025-12-31");
    assert.equal(defaultClosingDate({ startDate: "2026-01-01", endDate: "2026-12-31" }, "2026-12-12"), "2026-12-12");
  });

  it("refuses to close a year that has not started (future FY)", () => {
    const fy = createFiscalYear({ code: "FY2099", nameEn: "2099", nameAr: "2099", startDate: "2099-01-01", endDate: "2099-12-31" });
    fails(() => executeFiscalClose(fy.id), "closing-date-future");
    fails(() => executeFiscalClose(fy.id, "2099-12-31"), "closing-date-future");
  });

  it("refuses a closing date outside the year", () => {
    const fy = createFiscalYear({ code: "FY2025", nameEn: "2025", nameAr: "2025", ...FY });
    fails(() => executeFiscalClose(fy.id, "2020-05-05"), "closing-date-outside-year");
  });

  it("stores the approved date and the as-of day on the snapshot", () => {
    const fy = createFiscalYear({ code: "FY2025", nameEn: "2025", nameAr: "2025", ...FY });
    const { close } = executeFiscalClose(fy.id, "2025-12-31");
    assert.equal(close.closingDate, "2025-12-31");
    assert.equal(close.snapshot.asOfDate, "2025-12-31");
    assert.ok(todayIsoDate() > "2025-12-31");
    // Money balances are captured now, so a back-dated close is never "captured".
    assert.equal(close.snapshot.reconciliationStatus, "partial");
  });

  it("rolls stock back to the closing date using each movement's sign", () => {
    const mv = (p: Partial<StockMovement>): StockMovement => ({
      id: Math.random().toString(36),
      type: "receipt",
      warehouseId: "w",
      itemId: "i",
      qty: 1,
      reason: "",
      createdAt: "2025-06-01T10:00:00.000Z",
      ...p,
    });
    const balances = [{ warehouseId: "w", itemId: "i", qty: 13, updatedAt: "" }];
    const movements = [
      mv({ qty: 15 }),
      mv({ type: "issue", qty: 5, createdAt: "2025-11-01T10:00:00.000Z" }),
      // After year end: received 10, then a reversal of 3 (adjustment, signed out).
      mv({ qty: 10, createdAt: "2026-12-12T10:00:00.000Z" }),
      mv({ type: "adjustment", direction: "out", qty: 3, createdAt: "2026-12-12T11:00:00.000Z" }),
      mv({ type: "issue", qty: 4, createdAt: "2026-02-01T10:00:00.000Z" }),
    ];
    const r = stockBalancesAsOf(balances, movements, "2025-12-31");
    assert.equal(r.unsignedLater, 0);
    assert.equal(r.balances[0]?.qty, 10); // 15 − 5
    // A later unsigned legacy adjustment is reported, not guessed.
    const r2 = stockBalancesAsOf(balances, [...movements, mv({ type: "adjustment", reason: "found", createdAt: "2026-03-01T10:00:00.000Z" })], "2025-12-31");
    assert.equal(r2.unsignedLater, 1);
  });
});
