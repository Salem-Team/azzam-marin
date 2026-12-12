import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetApprovalsStoreForTests,
  approvalActionsFor,
  approveRequest,
  buildApprovalsReport,
  cancelApprovalRequest,
  createAnnexExampleRules,
  deleteApprovalRule,
  listApprovalRequests,
  listApprovalRules,
  resubmitRequest,
  returnRequestForModification,
  setApprovalRuleStatus,
  submitDraftRequest,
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

  it("runs a multi-step chain in sequence order (TA2-APW-01-05)", () => {
    createApprovalRule({
      code: "D10", operationType: "discount_above_threshold", threshold: 10, conditionNote: "",
      requiredRoleId: "manager", requiredRoleEn: "Manager", requiredRoleAr: "مدير",
      sequence: 1, effectiveDate: "2026-01-01", status: "active",
    });
    createApprovalRule({
      code: "D20", operationType: "discount_above_threshold", threshold: 20, conditionNote: "",
      requiredRoleId: "owner", requiredRoleEn: "Owner", requiredRoleAr: "المالك",
      sequence: 2, effectiveDate: "2026-01-01", status: "active",
    });
    const small = createApprovalRequest({
      operationType: "discount_above_threshold", entityType: "sales-invoice", entityId: "si-1",
      originalValue: "10%", proposedValue: "12.00%", reason: "Loyal customer",
    });
    assert.equal(small.steps?.length, 1);
    const big = createApprovalRequest({
      operationType: "discount_above_threshold", entityType: "sales-invoice", entityId: "si-2",
      originalValue: "10%", proposedValue: "25.00%", reason: "Fleet deal",
    });
    assert.equal(big.steps?.length, 2);
    assert.equal(big.thresholdNumeric, 20);
    const afterFirst = approveRequest(big.id);
    assert.equal(afterFirst.status, "pending_approval");
    assert.equal(afterFirst.steps?.[0]?.status, "approved");
    assert.equal(afterFirst.steps?.[1]?.status, "pending");
    const done = approveRequest(big.id);
    assert.equal(done.status, "approved");
    assert.throws(() => approveRequest(big.id), /invalid-transition/);
  });

  it("supports draft, return, resubmit and cancel with full history", () => {
    const d = createApprovalRequest({
      operationType: "selling_price_change", entityType: "item", entityId: "ITM-1",
      originalValue: "100", proposedValue: "120", reason: "Supplier increase", asDraft: true,
    });
    assert.equal(d.status, "draft");
    assert.deepEqual(approvalActionsFor("draft"), ["submit", "cancel"]);
    submitDraftRequest(d.id);
    assert.throws(() => returnRequestForModification(d.id, " "), /reason-required/);
    const returned = returnRequestForModification(d.id, "Attach supplier quote");
    assert.equal(returned.status, "returned_for_modification");
    const re = resubmitRequest(d.id, { proposedValue: "115", comment: "Adjusted" });
    assert.equal(re.status, "resubmitted");
    assert.equal(re.proposedNumeric, 115);
    assert.throws(() => rejectRequest(d.id, ""), /reason-required/);
    const rejected = rejectRequest(d.id, "Not justified");
    assert.equal(rejected.status, "rejected");
    assert.deepEqual(
      rejected.history?.map((e) => e.kind),
      ["created_draft", "submitted", "returned", "resubmitted", "rejected"],
    );
    assert.ok(rejected.history?.every((e) => e.actorUserId && e.at.includes("T")));
    assert.throws(() => cancelApprovalRequest(d.id), /invalid-transition/);
  });

  it("blocks duplicate pending requests and supersedes returned ones", () => {
    const base = {
      operationType: "stock_adjustment" as const, entityType: "stock-adjustment", entityId: "ADJ-1",
      originalValue: "0", proposedValue: "-5", reason: "Damaged",
    };
    const first = createApprovalRequest(base);
    assert.throws(() => createApprovalRequest(base), /duplicate-pending/);
    returnRequestForModification(first.id, "Count again");
    createApprovalRequest({ ...base, proposedValue: "-4" });
    assert.equal(listApprovalRequests().find((r) => r.id === first.id)?.status, "cancelled");
  });

  it("keeps used rules (deactivate only) and seeds annex examples on demand", () => {
    const seeded = createAnnexExampleRules();
    assert.equal(seeded.length, 3);
    assert.equal(createAnnexExampleRules().length, 0);
    const pi = listApprovalRules().find((r) => r.code === "PI-100K")!;
    assert.equal(pi.requiredRoleId, "owner");
    createApprovalRequest({
      operationType: "purchase_invoice_above_threshold", entityType: "purchase-invoice", entityId: "pi-9",
      originalValue: "PI-9", proposedValue: "150000.00 EGP", reason: "Engines", proposedNumeric: 150_000,
    });
    assert.throws(() => deleteApprovalRule(pi.id), /rule-in-use/);
    setApprovalRuleStatus(pi.id, "inactive");
    const price = listApprovalRules().find((r) => r.code === "PRICE-CHG")!;
    deleteApprovalRule(price.id);
    assert.equal(listApprovalRules().length, 2);
  });

  it("reports durations, groups and threshold exceedances (TA2-APW-05)", () => {
    createApprovalRule({
      code: "PI", operationType: "purchase_invoice_above_threshold", threshold: 100_000, conditionNote: "",
      requiredRoleId: "owner", requiredRoleEn: "Owner", requiredRoleAr: "المالك",
      sequence: 1, effectiveDate: "2026-01-01", status: "active",
    });
    const a = createApprovalRequest({
      operationType: "purchase_invoice_above_threshold", entityType: "purchase-invoice", entityId: "pi-a",
      originalValue: "A", proposedValue: "150000 EGP", reason: "x", proposedNumeric: 150_000,
    });
    createApprovalRequest({
      operationType: "purchase_invoice_above_threshold", entityType: "purchase-invoice", entityId: "pi-b",
      originalValue: "B", proposedValue: "120000 EGP", reason: "y", proposedNumeric: 120_000,
    });
    approveRequest(a.id);
    const report = buildApprovalsReport(listApprovalRequests(), listApprovalRules());
    assert.equal(report.total, 2);
    assert.equal(report.byGroup.approved, 1);
    assert.equal(report.byGroup.pending, 1);
    assert.equal(report.approvalRate, 100);
    assert.equal(report.exceeding[0]?.entityId, "pi-a");
    assert.equal(report.byOperation[0]?.total, 2);
    assert.ok(report.avgDecisionHours != null && report.avgDecisionHours >= 0);
  });
});
