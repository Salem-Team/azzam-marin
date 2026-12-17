import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetApprovalsStoreForTests,
  approveRequest,
  createApprovalRule,
  EMPTY_APPROVAL_RULE_FORM,
} from "@/lib/approvals-store";
import { __resetClientActivityStoreForTests } from "@/lib/client-activity-store";
import {
  buildPurchaseInvoicesDashboard,
  purchaseInvoiceApproval,
  purchaseInvoiceCanPost,
  purchaseInvoiceOverdueDays,
  purchaseInvoicePaidAmount,
  purchaseInvoicePaymentState,
  purchaseInvoiceRemaining,
  submitPurchaseInvoiceForApproval,
} from "@/lib/purchase-invoices-hub";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";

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

function invoice(over: Partial<PurchaseInvoiceRecord> & { total?: number }): PurchaseInvoiceRecord {
  const total = over.total ?? 1000;
  return {
    id: over.id ?? "pi-1",
    number: over.number ?? "PI-0001",
    supplierId: "sup-x",
    purchaseOrderId: "po-missing",
    goodsReceiptIds: [],
    supplierInvoiceNumber: "",
    invoiceDate: "2026-03-10",
    dueDate: "2026-04-10",
    currency: "EGP",
    status: "posted",
    warehouseId: "",
    origin: "direct",
    notes: "",
    lines: [
      {
        id: "l1",
        itemId: "it-1",
        itemCode: "IT-1",
        descriptionEn: "",
        descriptionAr: "",
        quantity: 1,
        unitPrice: total,
        goodsReceiptId: null,
      },
    ],
    outstandingAmount: total,
    postedAt: "2026-03-10T10:00:00.000Z",
    voidedAt: null,
    createdAt: "2026-03-10T09:00:00.000Z",
    updatedAt: "2026-03-10T10:00:00.000Z",
    ...over,
  };
}

describe("purchase-invoices-hub", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetClientActivityStoreForTests();
    __resetApprovalsStoreForTests();
  });

  it("derives payment state, paid and remaining amounts", () => {
    assert.equal(purchaseInvoicePaymentState(invoice({ status: "draft" })), "draft");
    assert.equal(purchaseInvoicePaymentState(invoice({ status: "void", outstandingAmount: 0 })), "void");
    assert.equal(purchaseInvoicePaymentState(invoice({})), "unpaid");
    assert.equal(purchaseInvoicePaymentState(invoice({ outstandingAmount: 400 })), "partial");
    assert.equal(purchaseInvoicePaymentState(invoice({ outstandingAmount: 0 })), "paid");

    assert.equal(purchaseInvoicePaidAmount(invoice({ outstandingAmount: 400 })), 600);
    assert.equal(purchaseInvoicePaidAmount(invoice({ status: "draft" })), 0);
    assert.equal(purchaseInvoiceRemaining(invoice({ status: "draft", outstandingAmount: 0 })), 1000);
    assert.equal(purchaseInvoiceRemaining(invoice({ status: "void" })), 0);
  });

  it("computes overdue days only for open posted invoices", () => {
    assert.equal(purchaseInvoiceOverdueDays(invoice({}), "2026-04-15"), 5);
    assert.equal(purchaseInvoiceOverdueDays(invoice({}), "2026-04-05"), -5);
    assert.equal(purchaseInvoiceOverdueDays(invoice({ outstandingAmount: 0 }), "2026-04-15"), null);
    assert.equal(purchaseInvoiceOverdueDays(invoice({ status: "draft" }), "2026-04-15"), null);
  });

  it("aggregates period purchases, open AP aging and drafts", () => {
    const rows = [
      invoice({ id: "a", total: 1000, outstandingAmount: 0 }),
      invoice({ id: "b", total: 500, outstandingAmount: 500, dueDate: "2026-03-01" }),
      invoice({ id: "c", total: 300, status: "draft", postedAt: null }),
      invoice({ id: "d", total: 200, status: "void", outstandingAmount: 0 }),
      // Outside the period — counts toward AP balance, not period purchases.
      invoice({ id: "e", total: 700, invoiceDate: "2025-12-01", dueDate: "2026-05-01" }),
    ];
    const dash = buildPurchaseInvoicesDashboard(rows, { from: "2026-03-01", to: "2026-03-31" }, "2026-04-15");
    assert.equal(dash.count, 4);
    assert.equal(dash.postedCount, 2);
    assert.equal(dash.draftCount, 1);
    assert.equal(dash.voidCount, 1);
    assert.equal(dash.purchasesEgp, 1500);
    assert.equal(dash.paidEgp, 1000);
    assert.equal(dash.draftValueEgp, 300);
    assert.equal(dash.outstandingEgp, 1200);
    assert.equal(dash.overdueEgp, 500);
    assert.equal(dash.overdueCount, 1);
    assert.equal(dash.aging.find((a) => a.bucket === "d31_60")?.amountEgp, 500);
    assert.equal(dash.aging.find((a) => a.bucket === "not_due")?.amountEgp, 700);
    assert.equal(dash.trendGranularity, "day");
    assert.equal(dash.trend.length, 31);
    assert.equal(dash.trend.find((p) => p.key === "2026-03-10")?.posted, 1500);
    assert.equal(dash.paymentMix.find((m) => m.state === "paid")?.count, 1);
    assert.equal(dash.dueRows[0]?.invoice.id, "b");
  });

  it("gates posting of drafts above an active approval threshold (TA2-APW)", () => {
    const small = invoice({ id: "s", status: "draft", total: 50_000, postedAt: null });
    const big = invoice({ id: "b", status: "draft", total: 150_000, postedAt: null });
    assert.equal(purchaseInvoiceApproval(big).state, "not_required");
    assert.equal(purchaseInvoiceCanPost(big), true);

    createApprovalRule({
      ...EMPTY_APPROVAL_RULE_FORM,
      code: "PI100K",
      operationType: "purchase_invoice_above_threshold",
      threshold: 100_000,
      requiredRoleEn: "Owner",
      requiredRoleAr: "المالك",
      effectiveDate: "2020-01-01",
    });

    assert.equal(purchaseInvoiceApproval(small).state, "not_required");
    assert.equal(purchaseInvoiceApproval(big).state, "required");
    assert.equal(purchaseInvoiceCanPost(big), false);

    const req = submitPurchaseInvoiceForApproval(big, "Engine overhaul stock");
    assert.equal(purchaseInvoiceApproval(big).state, "pending");
    assert.equal(purchaseInvoiceCanPost(big), false);

    approveRequest(req.id);
    assert.equal(purchaseInvoiceApproval(big).state, "approved");
    assert.equal(purchaseInvoiceCanPost(big), true);
  });
});
