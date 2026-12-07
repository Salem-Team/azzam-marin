import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetClientActivityStoreForTests,
  listClientActivity,
} from "@/lib/client-activity-store";
import {
  __resetFiscalCloseStoreForTests,
  executeFiscalClose,
  gatherClosingSnapshot,
  getFiscalCloseForYear,
  getOpeningBalanceForYear,
} from "@/lib/fiscal-close-store";
import {
  __resetFiscalYearsStoreForTests,
  createFiscalYear,
} from "@/lib/fiscal-years-store";
import { __resetPartnersCapitalStoreForTests } from "@/lib/partners-capital-store";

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

describe("fiscal-close-store", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetClientActivityStoreForTests();
    __resetFiscalYearsStoreForTests([]);
    __resetFiscalCloseStoreForTests();
    __resetPartnersCapitalStoreForTests();
  });

  it("gathers live snapshot with honest profit note", () => {
    const snap = gatherClosingSnapshot();
    assert.ok(snap.profitLossNoteEn.includes("no double-entry"));
    assert.equal(typeof snap.cash.usd, "number");
  });

  it("closes fiscal year once and propagates opening to next FY", () => {
    const fy2025 = createFiscalYear({
      code: "FY2025",
      nameEn: "2025",
      nameAr: "2025",
      startDate: "2025-01-01",
      endDate: "2025-12-31",
    });
    const fy2026 = createFiscalYear({
      code: "FY2026",
      nameEn: "2026",
      nameAr: "2026",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
    });
    const { close, opening } = executeFiscalClose(fy2025.id);
    assert.equal(close.fiscalYearId, fy2025.id);
    assert.ok(opening);
    assert.equal(opening?.fiscalYearId, fy2026.id);
    assert.equal(getOpeningBalanceForYear(fy2026.id)?.sourceCloseId, close.id);
    assert.throws(
      () => executeFiscalClose(fy2025.id),
      (e: unknown) =>
        e instanceof Error &&
        (e.message === "duplicate-close" || e.message === "already-closed"),
    );
    assert.ok(getFiscalCloseForYear(fy2025.id));
    assert.ok(
      listClientActivity().some(
        (e) => e.entityType === "fiscal_close" && e.action === "close",
      ),
    );
  });
});