import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { buildDailyJournal } from "@/lib/daily-journal";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import type { SalesInvoiceRecord } from "@/types/sales";
import type { ReceiptPaymentRecord } from "@/types/finance";

const inv = (id: string, date: string, status: SalesInvoiceRecord["status"], price: number): SalesInvoiceRecord => ({
  id, number: id.toUpperCase(), customerId: "cus-x", warehouseId: "wh", invoiceDate: date, paymentMethod: "credit", status, currency: "USD", notes: "",
  lines: [{ itemId: "it", itemCode: "IT", descriptionEn: "I", descriptionAr: "I", quantity: 2, unitPrice: price, discount: 0 }],
  stockPostedAt: `${date}T09:30:00.000Z`, createdAt: `${date}T09:00:00.000Z`, updatedAt: `${date}T09:30:00.000Z`,
});

describe("daily journal (TA3-DJR)", () => {
  beforeEach(() => {
    __resetSalesInvoicesStoreForTests([inv("si-a", "2026-05-01", "posted", 50), inv("si-b", "2026-05-02", "posted", 10), inv("si-c", "2026-05-01", "draft", 99)]);
    const rv: ReceiptPaymentRecord = {
      id: "rp-1", number: "RV-1", type: "receipt", partyType: "customer", partyId: "cus-x", cashboxId: "cb", bankAccountId: null, amount: 300, currency: "EGP",
      status: "posted", documentDate: "2026-05-01", notes: "", purchaseInvoiceId: null, salesInvoiceId: null, postedAt: "2026-05-01T12:00:00.000Z", voidedAt: null,
      createdAt: "2026-05-01T12:00:00.000Z", updatedAt: "2026-05-01T12:00:00.000Z",
    } as ReceiptPaymentRecord;
    __resetReceiptsPaymentsStoreForTests([rv]);
  });

  it("lists only posted documents in range, newest time first, with per-type totals by currency", () => {
    const j = buildDailyJournal("2026-05-01", "2026-05-01");
    const docs = j.rows.filter((r) => r.type !== "stock");
    assert.deepEqual(docs.map((r) => r.id), ["rp-1", "si-a"]);
    const si = j.totals.find((t) => t.type === "sales_invoice")!;
    assert.equal(si.count, 1);
    assert.equal(si.usd, 100);
    assert.equal(j.totals.find((t) => t.type === "receipt")!.egp, 300);
    assert.equal(docs[1]!.href, "/sales-invoices/si-a");
  });

  it("filters by document type", () => {
    const j = buildDailyJournal("2026-05-01", "2026-05-02", new Set(["sales_invoice"]));
    assert.deepEqual(j.rows.map((r) => r.id), ["si-b", "si-a"]);
  });
});
