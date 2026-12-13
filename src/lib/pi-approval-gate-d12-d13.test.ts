/**
 * D12 / D13 (Annex 02 §8, local workflow only — not server enforcement).
 * D12: the store posted an unapproved purchase invoice above the threshold.
 * D13: an approval given at 125k still counted after the draft was raised
 * to 500k. An approval covers the value it was granted for (TA2-APW-03
 * records the proposed value); any change needs a new approval.
 */
import { setup, directPi, tryCode } from "@/lib/test-support/finance-fixture";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetApprovalsStoreForTests,
  approveRequest,
  createApprovalRule,
  EMPTY_APPROVAL_RULE_FORM,
} from "@/lib/approvals-store";
import {
  purchaseInvoiceApproval,
  purchaseInvoiceCanPost,
  submitPurchaseInvoiceForApproval,
} from "@/lib/purchase-invoices-hub";
import {
  createDirectPurchaseInvoice,
  getPurchaseInvoiceById,
  postPurchaseInvoice,
  updateDirectPurchaseInvoiceDraft,
} from "@/lib/purchase-invoices-store";
import { getSupplierById } from "@/lib/suppliers-store";

type Ctx = ReturnType<typeof setup>;
let c: Ctx;

function egpPi(qty: number) {
  return directPi(c, { currency: "EGP", lines: [{ itemId: c.itemA, quantity: String(qty), unitPrice: "100" }] });
}

beforeEach(() => {
  c = setup();
  __resetApprovalsStoreForTests();
  createApprovalRule({
    ...EMPTY_APPROVAL_RULE_FORM,
    code: "PI100K",
    operationType: "purchase_invoice_above_threshold",
    threshold: 100_000,
    requiredRoleEn: "Owner",
    requiredRoleAr: "المالك",
    effectiveDate: "2020-01-01",
  });
});

describe("D12: the store refuses to post an unapproved purchase invoice", () => {
  it("150k EGP draft with no approval: post throws and nothing changes", () => {
    const pi = createDirectPurchaseInvoice(egpPi(1500));
    const balanceBefore = getSupplierById(c.sup)?.balance;
    assert.equal(purchaseInvoiceCanPost(pi), false);
    assert.equal(tryCode(() => postPurchaseInvoice(pi.id)), "throw:approval-required");
    assert.equal(getPurchaseInvoiceById(pi.id)?.status, "draft");
    assert.equal(getSupplierById(c.sup)?.balance, balanceBefore);
  });

  it("pending approval is not enough; below the threshold needs none", () => {
    const pi = createDirectPurchaseInvoice(egpPi(1500));
    submitPurchaseInvoiceForApproval(pi, "Stock");
    assert.equal(tryCode(() => postPurchaseInvoice(pi.id)), "throw:approval-required");
    const small = createDirectPurchaseInvoice(egpPi(500));
    assert.equal(tryCode(() => postPurchaseInvoice(small.id)), "ok");
  });

  it("approved and unchanged: posts", () => {
    const pi = createDirectPurchaseInvoice(egpPi(1500));
    approveRequest(submitPurchaseInvoiceForApproval(pi, "Stock").id);
    assert.equal(tryCode(() => postPurchaseInvoice(pi.id)), "ok");
    assert.equal(getPurchaseInvoiceById(pi.id)?.status, "posted");
  });
});

describe("D13: an approval covers only the value it was granted for", () => {
  it("approved at 125k, edited to 500k: approval no longer counts", () => {
    const pi = createDirectPurchaseInvoice(egpPi(1250));
    approveRequest(submitPurchaseInvoiceForApproval(pi, "Stock").id);
    assert.equal(purchaseInvoiceApproval(getPurchaseInvoiceById(pi.id)!).state, "approved");

    const raised = updateDirectPurchaseInvoiceDraft(pi.id, egpPi(5000));
    const after = purchaseInvoiceApproval(raised);
    assert.equal(after.state, "required");
    assert.equal(after.staleApproval, true);
    assert.equal(purchaseInvoiceCanPost(raised), false);
    assert.equal(tryCode(() => postPurchaseInvoice(pi.id)), "throw:approval-required");

    approveRequest(submitPurchaseInvoiceForApproval(raised, "Larger order").id);
    assert.equal(purchaseInvoiceApproval(getPurchaseInvoiceById(pi.id)!).state, "approved");
    assert.equal(tryCode(() => postPurchaseInvoice(pi.id)), "ok");
  });

  it("a pending request for an older value is stale too", () => {
    const pi = createDirectPurchaseInvoice(egpPi(1250));
    submitPurchaseInvoiceForApproval(pi, "Stock");
    const raised = updateDirectPurchaseInvoiceDraft(pi.id, egpPi(1300));
    assert.equal(purchaseInvoiceApproval(raised).state, "required");
  });
});
