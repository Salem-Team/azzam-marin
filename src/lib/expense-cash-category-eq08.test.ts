import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { classifyMovement } from "@/lib/finance-hub";
import type { CashMovement } from "@/types/finance";

/**
 * EQ-08: an expense movement was classified "payment", so the account
 * statement labelled it "Supplier payment". It now has its own category.
 */
const mv = (amount: number): CashMovement =>
  ({ id: "m1", at: "2026-12-01T10:00:00.000Z", amount, referenceType: "expense", referenceId: "exp-1", noteEn: "", noteAr: "" }) as CashMovement;

describe("expense movements are not supplier payments (EQ-08)", () => {
  it("an expense is its own category and still an outflow", () => {
    const c = classifyMovement(mv(-20), new Map());
    assert.equal(c.category, "expense");
    assert.equal(c.outflow, 20);
    assert.equal(c.inflow, 0);
  });
  it("a voided expense nets on the same side", () => {
    assert.equal(classifyMovement(mv(20), new Map()).outflow, -20);
  });
});
