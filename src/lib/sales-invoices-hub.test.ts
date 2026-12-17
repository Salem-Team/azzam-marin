import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { CATALOG_ITEMS } from "@/config/mock-catalog";
import {
  __resetApprovalsStoreForTests,
  approveRequest,
  createApprovalRule,
  EMPTY_APPROVAL_RULE_FORM,
} from "@/lib/approvals-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import {
  buildSalesInvoiceRecordView,
  buildSalesInvoicesHub,
  salesAgingBucket,
  salesInvoiceFinancials,
  salesInvoiceProfitability,
} from "@/lib/sales-invoices-hub";
import {
  __resetSalesInvoicesStoreForTests,
  postSalesInvoice,
  requestSalesInvoiceDiscountApproval,
  salesInvoiceApprovalGate,
  salesInvoiceDiscountPct,
  SalesInvoiceError,
} from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import type { ReceiptPaymentRecord } from "@/types/finance";
import type { SalesInvoiceRecord, SalesReturnRecord } from "@/types/sales";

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

const CID = "cus-si-hub";
const ITEM_ID = "itm-si-hub";
const PERIOD = { from: "2026-02-01", to: "2026-02-28" };

function invoice(overrides: Partial<SalesInvoiceRecord> = {}): SalesInvoiceRecord {
  return {
    id: "si-1",
    number: "SI-1001",
    customerId: CID,
    warehouseId: "wh-1",
    invoiceDate: "2026-02-01",
    paymentMethod: "credit",
    status: "posted",
    currency: "USD",
    notes: "",
    lines: [
      {
        itemId: ITEM_ID,
        itemCode: "ITM-HUB",
        descriptionEn: "Part",
        descriptionAr: "قطعة",
        quantity: 10,
        unitPrice: 100,
        discount: 100,
      },
    ],
    createdAt: "2026-02-01T10:00:00.000Z",
    updatedAt: "2026-02-01T10:00:00.000Z",
    ...overrides,
  };
}

function salesReturn(overrides: Partial<SalesReturnRecord> = {}): SalesReturnRecord {
  return {
    id: "sr-1",
    number: "SR-1001",
    invoiceId: "si-1",
    warehouseId: "wh-1",
    returnDate: "2026-02-05",
    reason: "partial",
    status: "posted",
    notes: "",
    lines: [{ itemId: ITEM_ID, quantity: 2, condition: "sellable" }],
    createdAt: "2026-02-05T10:00:00.000Z",
    updatedAt: "2026-02-05T10:00:00.000Z",
    ...overrides,
  };
}

function receipt(overrides: Partial<ReceiptPaymentRecord> = {}): ReceiptPaymentRecord {
  return {
    id: "rp-1",
    number: "RV-1001",
    type: "receipt",
    partyType: "customer",
    partyId: CID,
    cashboxId: "cb-1",
    bankAccountId: null,
    amount: 300,
    currency: "USD",
    status: "posted",
    documentDate: "2026-02-10",
    notes: "",
    purchaseInvoiceId: null,
    salesInvoiceId: "si-1",
    postedAt: "2026-02-10T10:00:00.000Z",
    voidedAt: null,
    partyBalanceApplied: true,
    createdAt: "2026-02-10T10:00:00.000Z",
    updatedAt: "2026-02-10T10:00:00.000Z",
    ...overrides,
  };
}

function seedItem(costUsd: number) {
  const base = CATALOG_ITEMS[0]!;
  // costEgp: null — the seed row carries an EGP cost; NEW-B04 now counts it, and
  // these cases control cost through costUsd only.
  __resetItemsStoreForTests([{ ...base, id: ITEM_ID, costUsd, costEgp: null, lastLandedCostUsd: null }]);
}

describe("sales-invoices-hub", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSalesInvoicesStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([]);
    __resetApprovalsStoreForTests();
    seedItem(40);
  });

  it("derives invoice financials: discount, returns credit, collected, outstanding", () => {
    __resetSalesInvoicesStoreForTests([invoice()]);
    __resetSalesReturnsStoreForTests([salesReturn()]);
    __resetReceiptsPaymentsStoreForTests([receipt()]);
    const fin = salesInvoiceFinancials(invoice(), "2026-02-28");
    assert.equal(fin.gross, 1000);
    assert.equal(fin.discount, 100);
    assert.equal(fin.discountPct, 10);
    assert.equal(fin.total, 900);
    // Return 2 × (900 / 10) = 180
    assert.equal(fin.returnsCredit, 180);
    assert.equal(fin.collected, 300);
    assert.equal(fin.outstanding, 420);
    assert.equal(fin.settlement, "partial");
    assert.equal(fin.ageDays, 27);
  });

  it("drafts and cancelled invoices carry no receivable", () => {
    const draft = salesInvoiceFinancials(invoice({ status: "draft" }));
    assert.equal(draft.outstanding, 0);
    assert.equal(draft.settlement, "draft");
    const cancelled = salesInvoiceFinancials(invoice({ status: "cancelled" }));
    assert.equal(cancelled.settlement, "cancelled");
  });

  it("TA2-PFI-01: margin on selling price and markup on cost stay distinct", () => {
    // Sell 140, cost 100 → margin 28.57%, markup 40%.
    seedItem(100);
    const inv = invoice({
      lines: [{ ...invoice().lines[0]!, quantity: 1, unitPrice: 140, discount: 0 }],
    });
    const p = salesInvoiceProfitability(inv, []);
    assert.equal(p.grossProfitUsd, 40);
    assert.equal(Number(p.grossMarginPct!.toFixed(2)), 28.57);
    assert.equal(Number(p.markupPct!.toFixed(2)), 40);
  });

  it("reverses COGS for sellable returns and flags missing cost", () => {
    const p = salesInvoiceProfitability(invoice(), [salesReturn()]);
    // Revenue 900 − 180 = 720; COGS (10 − 2) × 40 = 320 → profit 400.
    assert.equal(p.revenueUsd, 720);
    assert.equal(p.cogsUsd, 320);
    assert.equal(p.grossProfitUsd, 400);
    seedItem(0);
    const missing = salesInvoiceProfitability(invoice(), []);
    assert.equal(missing.costIncomplete, true);
    assert.equal(missing.grossProfitUsd, null);
  });

  it("builds period KPIs, payment mix, aging and trend", () => {
    __resetSalesInvoicesStoreForTests([
      invoice(),
      invoice({ id: "si-2", number: "SI-1002", paymentMethod: "cash", invoiceDate: "2026-02-03" }),
      invoice({ id: "si-3", number: "SI-1003", status: "draft", invoiceDate: "2026-02-04" }),
      invoice({ id: "si-4", number: "SI-1004", status: "cancelled", invoiceDate: "2026-02-04" }),
      invoice({ id: "si-old", number: "SI-0900", invoiceDate: "2025-10-01" }),
    ]);
    __resetSalesReturnsStoreForTests([salesReturn()]);
    __resetReceiptsPaymentsStoreForTests([
      receipt(),
      receipt({ id: "rp-2", number: "RV-1002", salesInvoiceId: "si-2", amount: 900, documentDate: "2026-02-03" }),
    ]);
    const hub = buildSalesInvoicesHub(PERIOD, "2026-02-28");
    assert.equal(hub.postedCount, 2);
    assert.equal(hub.grossSalesUsd, 2000);
    assert.equal(hub.discountsUsd, 200);
    assert.equal(hub.returnsUsd, 180);
    assert.equal(hub.netSalesUsd, 1620);
    assert.equal(hub.collectedUsd, 1200);
    // Open: si-1 420 (in period) + si-old 900 (outside period, still open).
    assert.equal(hub.outstandingUsd, 1320);
    assert.equal(hub.openCount, 2);
    assert.equal(hub.overdueCount, 1);
    assert.equal(hub.draftCount, 1);
    assert.equal(hub.cancelledCount, 1);
    assert.equal(hub.rows.length, 4);
    assert.equal(hub.openInvoices[0]!.invoice.id, "si-old");
    assert.equal(hub.paymentMix.find((s) => s.method === "cash")!.valueUsd, 900);
    assert.equal(hub.aging.find((b) => b.bucket === "d90_plus")!.amountUsd, 900);
    assert.equal(hub.granularity, "day");
    assert.equal(hub.trend.find((p) => p.key === "2026-02-05")!.sales, -180);
    assert.equal(hub.topCustomers[0]!.netSalesUsd, 1620);
    // COGS (20 − 2) × 40 = 720 → profit 1620 − 720 = 900.
    assert.equal(hub.grossProfitUsd, 900);
  });

  it("aging buckets by days since invoice date", () => {
    assert.equal(salesAgingBucket(0), "d0_30");
    assert.equal(salesAgingBucket(31), "d31_60");
    assert.equal(salesAgingBucket(90), "d61_90");
    assert.equal(salesAgingBucket(91), "d90_plus");
  });

  it("record view lists linked receipts, returns and eligible return qty", () => {
    __resetSalesInvoicesStoreForTests([invoice()]);
    __resetSalesReturnsStoreForTests([salesReturn()]);
    __resetReceiptsPaymentsStoreForTests([receipt(), receipt({ id: "rp-x", salesInvoiceId: null })]);
    const view = buildSalesInvoiceRecordView(invoice(), "2026-02-28");
    assert.equal(view.receipts.length, 1);
    assert.equal(view.returns.length, 1);
    assert.equal(view.returnLines[0]!.eligible, 8);
    assert.equal(view.customerOpenCount, 1);
    // EQ-14: the unlinked 300 (rp-x) applies FIFO to this, the customer's only
    // open invoice: 900 − 180 returns − 300 linked − 300 on account = 120. The old
    // 420 ignored rp-x and disagreed with AR aging and the customer balance.
    assert.equal(view.customerOpenAmount, 120);
    assert.equal(view.fin.onAccountApplied, 300);
    assert.equal(view.fin.collected, 300);
  });
});

describe("sales invoice discount approval gate (TA2-APW)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSalesInvoicesStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([]);
    __resetApprovalsStoreForTests();
    seedItem(40);
  });

  it("is not required without an active discount rule", () => {
    const gate = salesInvoiceApprovalGate(invoice({ status: "draft" }));
    assert.equal(gate.status, "not_required");
    assert.equal(salesInvoiceDiscountPct(invoice()), 10);
  });

  it("blocks posting until the discount is approved, and an edit needs a new approval", () => {
    createApprovalRule({ ...EMPTY_APPROVAL_RULE_FORM, threshold: 10, effectiveDate: "2026-01-01" });
    __resetSalesInvoicesStoreForTests([invoice({ status: "draft" })]);
    assert.equal(salesInvoiceApprovalGate(invoice({ status: "draft" })).status, "required");
    assert.throws(
      () => postSalesInvoice("si-1"),
      (e: unknown) => e instanceof SalesInvoiceError && e.code === "approval-required",
    );
    assert.throws(
      () => requestSalesInvoiceDiscountApproval("si-1", "  "),
      (e: unknown) => e instanceof SalesInvoiceError && e.code === "approval-reason-required",
    );
    const req = requestSalesInvoiceDiscountApproval("si-1", "Fleet customer");
    assert.equal(req.proposedValue, "10.00%");
    assert.equal(salesInvoiceApprovalGate(invoice({ status: "draft" })).status, "pending");
    assert.throws(
      () => postSalesInvoice("si-1"),
      (e: unknown) => e instanceof SalesInvoiceError && e.code === "approval-pending",
    );
    approveRequest(req.id);
    assert.equal(salesInvoiceApprovalGate(invoice({ status: "draft" })).status, "approved");
    // A larger discount is not covered by the earlier approval.
    const edited = invoice({
      status: "draft",
      lines: [{ ...invoice().lines[0]!, discount: 200 }],
    });
    assert.equal(salesInvoiceApprovalGate(edited).status, "required");
  });
});
