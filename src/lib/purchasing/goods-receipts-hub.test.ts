import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { GoodsReceiptRecord } from "@/lib/goods-receipts-store";
import { buildGoodsReceiptsHub, filterReceiptDocuments } from "@/lib/purchasing/goods-receipts-hub";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { PurchaseOrderRecord } from "@/types/purchase-order";

function po(id: string, over: Partial<PurchaseOrderRecord> = {}): PurchaseOrderRecord {
  return {
    id,
    number: `PO-${id}`,
    supplierId: "sup-1",
    orderDate: "2026-03-01",
    expectedDeliveryDate: "2026-03-10",
    currency: "USD",
    status: "partially_received",
    notes: "",
    warehouseId: "wh-1",
    cashboxId: "",
    brandIds: [],
    referenceNumber: "",
    origin: "manual",
    linkedPurchaseInvoiceId: null,
    exchangeRateEgpPerUsd: null,
    lines: [{ id: `${id}-l1`, itemId: "item-1", itemCode: "IT-1", descriptionEn: "Pump", descriptionAr: "مضخة", quantity: 10, unitPrice: 5, receivedQty: 4 }],
    createdByUserId: "",
    createdByNameEn: "",
    createdByNameAr: "",
    createdAt: "2026-03-01T00:00:00.000Z",
    updatedAt: "2026-03-01T00:00:00.000Z",
    ...over,
  };
}

function gr(id: string, over: Partial<GoodsReceiptRecord> = {}): GoodsReceiptRecord {
  return {
    id,
    number: `GR-${id}`,
    purchaseOrderId: "a",
    warehouseId: "wh-1",
    receiptDate: "2026-03-05",
    deliveryNoteRef: "DN-9",
    notes: "",
    lines: [{ itemId: "item-1", quantity: 4, unitCost: 5, damagedQty: 1, note: "" }],
    status: "posted",
    clientRequestId: "",
    receivedByUserId: "u",
    receivedByNameEn: "User",
    receivedByNameAr: "مستخدم",
    createdAt: "2026-03-05T09:00:00.000Z",
    updatedAt: "2026-03-05T09:00:00.000Z",
    reversedAt: null,
    reversalReason: "",
    reversedByNameEn: "",
    reversedByNameAr: "",
    ...over,
  };
}

const invoice = {
  id: "pi-1",
  number: "PI-0001",
  status: "posted",
  purchaseOrderId: "b",
  warehouseId: "wh-1",
} as unknown as PurchaseInvoiceRecord;

describe("goods-receipts-hub", () => {
  const base = {
    orders: [po("a"), po("b", { origin: "direct_invoice", linkedPurchaseInvoiceId: "pi-1", currency: "EGP", expectedDeliveryDate: "", lines: [{ id: "b1", itemId: "item-1", itemCode: "IT-1", descriptionEn: "", descriptionAr: "", quantity: 3, unitPrice: 100, receivedQty: 0 }] })],
    invoices: [invoice],
    suppliers: [],
    items: [],
    period: { from: "2026-03-01", to: "2026-03-31" },
    today: "2026-03-20",
  };

  it("projects totals, sources and the pending queue", () => {
    const hub = buildGoodsReceiptsHub({ ...base, receipts: [gr("1"), gr("2", { status: "reversed" })] });
    assert.equal(hub.totals.receipts, 1);
    assert.equal(hub.totals.reversed, 1);
    assert.equal(hub.totals.units, 4);
    assert.equal(hub.totals.damaged, 1);
    assert.equal(hub.totals.valueUsd, 20);
    assert.equal(hub.totals.acceptanceRate, 0.8);
    assert.equal(hub.pending.length, 2);
    // Overdue manual PO sorts first; direct-invoice PO surfaces as its invoice.
    assert.equal(hub.pending[0]!.source.kind, "order");
    assert.equal(hub.pending[0]!.overdue, true);
    assert.equal(hub.pending[1]!.source.kind, "invoice");
    assert.equal(hub.pending[1]!.source.number, "PI-0001");
    assert.equal(hub.pending[1]!.outstandingValue, 300);
  });

  it("excludes receipts outside the period and filters by status/query", () => {
    const hub = buildGoodsReceiptsHub({ ...base, receipts: [gr("1"), gr("3", { receiptDate: "2026-04-02" })] });
    assert.equal(hub.documents.length, 1);
    assert.equal(filterReceiptDocuments(hub.documents, { status: "damaged" }).length, 1);
    assert.equal(filterReceiptDocuments(hub.documents, { query: "dn-9" }).length, 1);
    assert.equal(filterReceiptDocuments(hub.documents, { query: "nothing" }).length, 0);
    assert.equal(filterReceiptDocuments(hub.documents, { status: "reversed" }).length, 0);
  });

  it("drops sources whose invoice is void", () => {
    const hub = buildGoodsReceiptsHub({ ...base, invoices: [{ ...invoice, status: "void" } as PurchaseInvoiceRecord], receipts: [] });
    assert.equal(hub.pending.length, 1);
  });
});
