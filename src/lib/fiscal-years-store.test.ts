import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetClientActivityStoreForTests,
  listClientActivity,
} from "@/lib/client-activity-store";
import {
  __resetFiscalYearsStoreForTests,
  createFiscalYear,
  findOverlappingFiscalYear,
  listFiscalYears,
  reopenFiscalYear,
  resolveFiscalYearForDate,
  markFiscalYearClosed,
} from "@/lib/fiscal-years-store";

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

describe("fiscal-years-store", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetClientActivityStoreForTests();
    __resetFiscalYearsStoreForTests([]);
  });

  it("creates fiscal year and resolves date", () => {
    const fy = createFiscalYear({
      code: "FY2026",
      nameEn: "FY 2026",
      nameAr: "2026",
      startDate: "2026-04-01",
      endDate: "2027-03-31",
    });
    assert.equal(fy.status, "open");
    assert.equal(resolveFiscalYearForDate("2026-06-15")?.id, fy.id);
    assert.ok(
      listClientActivity().some(
        (e) => e.entityType === "fiscal_year" && e.action === "create",
      ),
    );
  });

  it("rejects invalid and overlapping ranges", () => {
    createFiscalYear({
      code: "A",
      nameEn: "A",
      nameAr: "أ",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
    });
    assert.throws(
      () =>
        createFiscalYear({
          code: "B",
          nameEn: "B",
          nameAr: "ب",
          startDate: "2026-06-01",
          endDate: "2027-05-31",
        }),
      (e: unknown) => e instanceof Error && e.message === "overlap",
    );
    assert.ok(
      findOverlappingFiscalYear("2026-06-01", "2026-07-01") !== undefined,
    );
    assert.throws(
      () =>
        createFiscalYear({
          code: "C",
          nameEn: "C",
          nameAr: "ج",
          startDate: "2027-01-02",
          endDate: "2027-01-01",
        }),
      (e: unknown) => e instanceof Error && e.message === "invalid-range",
    );
  });

  it("marks closed and blocks reopen by default", () => {
    const fy = createFiscalYear({
      code: "FY",
      nameEn: "FY",
      nameAr: "سنة",
      startDate: "2025-01-01",
      endDate: "2025-12-31",
    });
    markFiscalYearClosed(fy.id, new Date().toISOString());
    assert.equal(listFiscalYears()[0]?.status, "closed");
    assert.throws(
      () => reopenFiscalYear(fy.id),
      (e: unknown) => e instanceof Error && e.message === "reopen-blocked",
    );
    reopenFiscalYear(fy.id, { allowReopen: true });
    assert.equal(listFiscalYears()[0]?.status, "open");
  });
});