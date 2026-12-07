import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetApprovalsStoreForTests,
  approveRequest,
  createApprovalRequest,
  createApprovalRule,
  listPendingApprovals,
  rejectRequest,
  rulesRequiringApproval,
} from "@/lib/approvals-store";
import {
  __resetClientActivityStoreForTests,
  listClientActivity,
} from "@/lib/client-activity-store";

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

describe("approvals-store", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetClientActivityStoreForTests();
    __resetApprovalsStoreForTests();
  });

  it("creates rules and evaluates thresholds", () => {
    const rule = createApprovalRule({
      code: "DISC10",
      operationType: "discount_above_threshold",
      threshold: 10,
      conditionNote: "Discount > 10%",
      requiredRoleEn: "Manager",
      requiredRoleAr: "مدير",
      sequence: 1,
      effectiveDate: "2026-01-01",
      status: "active",
    });
    assert.equal(rule.code, "DISC10");
    const matches = rulesRequiringApproval("discount_above_threshold", {
      proposedNumeric: 12,
    });
    assert.equal(matches.length, 1);
    assert.equal(
      rulesRequiringApproval("discount_above_threshold", {
        proposedNumeric: 5,
      }).length,
      0,
    );
  });

  it("tracks approval request lifecycle", () => {
    createApprovalRule({
      code: "PI100K",
      operationType: "purchase_invoice_above_threshold",
      threshold: 100_000,
      conditionNote: "",
      requiredRoleEn: "Owner",
      requiredRoleAr: "مالك",
      sequence: 1,
      effectiveDate: "2026-01-01",
      status: "active",
    });
    const req = createApprovalRequest({
      operationType: "purchase_invoice_above_threshold",
      entityType: "purchase_invoice",
      entityId: "pi-1",
      originalValue: "90000",
      proposedValue: "120000",
      reason: "Urgent stock",
    });
    assert.equal(listPendingApprovals().length, 1);
    approveRequest(req.id);
    assert.equal(listPendingApprovals().length, 0);
    const req2 = createApprovalRequest({
      operationType: "fiscal_year_close",
      entityType: "fiscal_year",
      entityId: "fy-1",
      originalValue: "open",
      proposedValue: "closed",
      reason: "Year end",
    });
    rejectRequest(req2.id, "Incomplete reconciliation");
    assert.ok(
      listClientActivity().some(
        (e) => e.entityType === "approval_request" && e.action === "rejected",
      ),
    );
  });
});