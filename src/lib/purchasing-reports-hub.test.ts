import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { __resetGoodsReceiptsStoreForTests } from "@/lib/goods-receipts-store";
import { __resetImportCostsStoreForTests } from "@/lib/import-costs-store";
import { __resetImportShipmentsStoreForTests } from "@/lib/import-shipments-store";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import { __resetPurchaseOrdersStoreForTests } from "@/lib/purchase-orders-store";
import {
  buildPayables,
  buildPoFulfilment,
  buildPurchaseReport,
  buildShipmentDetail,
  buildShipmentsReport,
  purchaseSeriesFor,
  purchasingReportPeriodHref,
  purchasingReportShipmentHref,
  purchasingReportSupplierHref,
} from "@/lib/purchasing-reports-hub";
import { __resetPurchaseReturnsStoreForTests } from "@/lib/purchase-returns-store";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import type { ExchangeRateRecord } from "@/types/exchange-rate";
import type { ReceiptPaymentRecord } from "@/types/finance";
import type { ImportShipmentRecord } from "@/types/import-shipment";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { PurchaseOrderRecord } from "@/types/purchase-order";
import type { PurchaseReturnRecord } from "@/types/purchase-return";

if (typeof globalThis.localStorage === "undefined") {
  const mem = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: (i: number) => [...mem.keys()][i] ?? null,
    get length() {
      return mem.size;
    },
  } as Storage;
}

const STAMP = "2026-01-01T00:00:00.000Z";

function rate(effectiveDate: string, egpPerUsd: number): ExchangeRateRecord {
  return {
    id: `fx-${effectiveDate}`,
    egpPerUsd,
    effectiveDate,
    source: "manual",
    notes: "",
    createdAt: STAMP,
    createdByUserId: "u",
    createdByNameEn: "u",
    createdByNameAr: "u",
  };
}

function line(itemId: string, quantity: number, unitPrice: number) {
  return { id: `${itemId}-${quantity}-${unitPrice}`, itemId, itemCode: itemId, descriptionEn: itemId, descriptionAr: itemId, quantity, unitPrice, goodsReceiptId: null };
}

function invoice(p: Partial<PurchaseInvoiceRecord> & Pick<PurchaseInvoiceRecord, "id" | "invoiceDate">): PurchaseInvoiceRecord {
  const lines = p.lines ?? [];
  const total = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  return {
    number: p.id,
    supplierId: "s-1",
    purchaseOrderId: "",
    goodsReceiptIds: [],
    supplierInvoiceNumber: "",
    dueDate: p.invoiceDate,
    currency: "USD",
    status: "posted",
    warehouseId: "wh-1",
    origin: "direct",
    notes: "",
    lines,
    paymentMethod: "credit",
    outstandingAmount: p.status === "posted" || p.status == null ? total : 0,
    postedAt: STAMP,
    voidedAt: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...p,
  };
}

function order(p: Partial<PurchaseOrderRecord> & Pick<PurchaseOrderRecord, "id" | "orderDate">): PurchaseOrderRecord {
  return {
    number: p.id,
    supplierId: "s-1",
    expectedDeliveryDate: "",
    currency: "USD",
    status: "approved",
    notes: "",
    warehouseId: "wh-1",
    cashboxId: "",
    brandIds: [],
    referenceNumber: "",
    origin: "manual",
    linkedPurchaseInvoiceId: null,
    exchangeRateEgpPerUsd: null,
    lines: [],
    createdByUserId: "u",
    createdByNameEn: "u",
    createdByNameAr: "u",
    createdAt: STAMP,
    updatedAt: STAMP,
    ...p,
  };
}

function payment(p: Partial<ReceiptPaymentRecord> & Pick<ReceiptPaymentRecord, "id" | "documentDate" | "amount">): ReceiptPaymentRecord {
  return {
    number: p.id,
    type: "payment",
    partyType: "supplier",
    partyId: "s-1",
    cashboxId: "cb-1",
    bankAccountId: null,
    currency: "USD",
    status: "posted",
    notes: "",
    purchaseInvoiceId: null,
    salesInvoiceId: null,
    postedAt: STAMP,
    voidedAt: null,
    partyBalanceApplied: true,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...p,
  };
}

function shipment(p: Partial<ImportShipmentRecord> & Pick<ImportShipmentRecord, "id">): ImportShipmentRecord {
  return {
    number: p.id,
    supplierId: "s-1",
    purchaseOrderId: null,
    status: "in_transit",
    statusHistory: [],
    shipDate: "2026-02-01",
    expectedArrivalDate: "2026-03-01",
    actualArrivalDate: "",
    container: { containerNumber: "MSCU1234567", sealNumber: "", vesselName: "", billOfLading: "", shippingCompany: "MSC", loadingPort: "Ningbo", arrivalPort: "Alexandria" },
    documentNotes: "",
    lines: [],
    grDraftRef: null,
    stockPostedAt: null,
    stockPostedWarehouseId: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...p,
  };
}

const RANGE = { from: "2026-01-01", to: "2026-12-31" } as const;

beforeEach(() => {
  __resetExchangeRatesStoreForTests([rate("2026-01-01", 50)]);
  __resetPurchaseInvoicesStoreForTests([]);
  __resetPurchaseOrdersStoreForTests([]);
  __resetReceiptsPaymentsStoreForTests([]);
  __resetImportShipmentsStoreForTests([]);
  __resetImportCostsStoreForTests();
  __resetGoodsReceiptsStoreForTests();
  __resetPurchaseReturnsStoreForTests([]);
});

describe("purchasing-reports-hub · purchases (posted only)", () => {
  it("counts posted invoices only and reconciles every breakdown", () => {
    __resetPurchaseInvoicesStoreForTests([
      invoice({ id: "PI-1", invoiceDate: "2026-02-10", lines: [line("i-1", 10, 5), line("i-2", 2, 100)] }),
      invoice({ id: "PI-2", invoiceDate: "2026-03-05", supplierId: "s-2", paymentMethod: "cash", lines: [line("i-1", 4, 6)] }),
      invoice({ id: "PI-D", invoiceDate: "2026-03-06", status: "draft", lines: [line("i-1", 99, 1)] }),
      invoice({ id: "PI-V", invoiceDate: "2026-03-07", status: "void", lines: [line("i-1", 99, 1)] }),
      invoice({ id: "PI-OUT", invoiceDate: "2025-12-20", lines: [line("i-1", 1, 1)] }),
    ]);
    const r = buildPurchaseReport({ ...RANGE, currency: "USD" }, "month");
    assert.equal(r.totals.purchases, 274); // 50 + 200 + 24
    assert.equal(r.totals.invoiceCount, 2);
    assert.equal(r.totals.units, 16);
    assert.equal(r.totals.creditPurchases, 250);
    assert.equal(r.totals.settledOnPost, 24);
    assert.equal(r.drafts.length, 1);
    assert.equal(r.voidCount, 1);

    const sum = (xs: readonly { purchases?: number; amount?: number }[]) =>
      Math.round(xs.reduce((s, x) => s + (x.purchases ?? x.amount ?? 0), 0) * 100) / 100;
    assert.equal(sum(r.series), 274);
    assert.equal(sum(r.suppliers), 274);
    assert.equal(sum(r.items), 274);
    assert.equal(sum(r.invoices), 274);
    assert.equal(sum(r.paymentMix), 274);
    assert.equal(sum(purchaseSeriesFor(r, "week")), 274);

    const i1 = r.items.find((x) => x.itemId === "i-1")!;
    assert.equal(i1.units, 14);
    assert.equal(i1.minUnitCost, 5);
    assert.equal(i1.maxUnitCost, 6);
    assert.equal(i1.lastUnitCost, 6);
    assert.equal(i1.suppliers, 2);
  });

  it("filters by supplier, warehouse and item", () => {
    __resetPurchaseInvoicesStoreForTests([
      invoice({ id: "PI-1", invoiceDate: "2026-02-10", lines: [line("i-1", 10, 5), line("i-2", 2, 100)] }),
      invoice({ id: "PI-2", invoiceDate: "2026-03-05", supplierId: "s-2", warehouseId: "wh-2", lines: [line("i-1", 4, 6)] }),
    ]);
    assert.equal(buildPurchaseReport({ ...RANGE, currency: "USD", supplierId: "s-2" }).totals.purchases, 24);
    assert.equal(buildPurchaseReport({ ...RANGE, currency: "USD", warehouseId: "wh-1" }).totals.purchases, 250);
    const item = buildPurchaseReport({ ...RANGE, currency: "USD", itemId: "i-1" });
    assert.equal(item.totals.purchases, 74);
    assert.equal(item.invoices.length, 2);
  });

  it("converts at the document-date rate and excludes documents without a rate", () => {
    __resetPurchaseInvoicesStoreForTests([
      invoice({ id: "PI-EGP", invoiceDate: "2026-02-10", currency: "EGP", lines: [line("i-1", 1, 5000)] }),
      invoice({ id: "PI-USD", invoiceDate: "2026-02-11", lines: [line("i-1", 1, 10)] }),
    ]);
    const usd = buildPurchaseReport({ ...RANGE, currency: "USD" });
    assert.equal(usd.totals.purchases, 110);
    const egp = buildPurchaseReport({ ...RANGE, currency: "EGP" });
    assert.equal(egp.totals.purchases, 5500);

    __resetExchangeRatesStoreForTests([rate("2026-03-01", 50)]);
    const missing = buildPurchaseReport({ ...RANGE, currency: "USD" });
    assert.equal(missing.fxMissing, 1);
    assert.equal(missing.totals.purchases, 10);
  });
});

describe("purchasing-reports-hub · payments & payables (TA2-CFM-02, §10.4)", () => {
  it("keeps supplier payments apart and ignores payments on void invoices", () => {
    __resetPurchaseInvoicesStoreForTests([
      invoice({ id: "PI-1", invoiceDate: "2026-02-10", dueDate: "2026-02-20", lines: [line("i-1", 10, 10)] }),
      invoice({ id: "PI-V", invoiceDate: "2026-02-10", status: "void", lines: [line("i-1", 1, 10)] }),
    ]);
    __resetReceiptsPaymentsStoreForTests([
      payment({ id: "PAY-1", documentDate: "2026-02-15", amount: 40, purchaseInvoiceId: "PI-1" }),
      payment({ id: "PAY-V", documentDate: "2026-02-15", amount: 10, purchaseInvoiceId: "PI-V" }),
      payment({ id: "PAY-D", documentDate: "2026-02-15", amount: 5, status: "draft" }),
    ]);
    const r = buildPurchaseReport({ ...RANGE, currency: "USD" });
    assert.equal(r.totals.purchases, 100);
    assert.equal(r.paidTotal, 40);
    assert.equal(r.payments.length, 1);

    const ap = buildPayables({ currency: "USD" }, "2026-03-01");
    assert.equal(ap.outstanding, 60);
    assert.equal(ap.overdue, 60);
    assert.equal(ap.bySupplier.get("s-1")?.openInvoices, 1);
  });
});

describe("purchasing-reports-hub · PO fulfilment (§6.1)", () => {
  it("tracks ordered → received → invoiced and excludes draft / cancelled orders", () => {
    __resetPurchaseOrdersStoreForTests([
      order({
        id: "PO-1",
        orderDate: "2026-02-01",
        expectedDeliveryDate: "2026-02-10",
        status: "partially_received",
        lines: [
          { id: "l1", itemId: "i-1", itemCode: "i-1", descriptionEn: "", descriptionAr: "", quantity: 10, unitPrice: 5, receivedQty: 4 },
          { id: "l2", itemId: "i-2", itemCode: "i-2", descriptionEn: "", descriptionAr: "", quantity: 10, unitPrice: 1, receivedQty: 10 },
        ],
      }),
      order({ id: "PO-D", orderDate: "2026-02-01", status: "draft", lines: [{ id: "x", itemId: "i-1", itemCode: "i-1", descriptionEn: "", descriptionAr: "", quantity: 1, unitPrice: 1, receivedQty: 0 }] }),
      order({ id: "PO-C", orderDate: "2026-02-01", status: "cancelled", lines: [{ id: "y", itemId: "i-1", itemCode: "i-1", descriptionEn: "", descriptionAr: "", quantity: 1, unitPrice: 1, receivedQty: 0 }] }),
    ]);
    __resetPurchaseInvoicesStoreForTests([
      invoice({ id: "PI-1", invoiceDate: "2026-02-12", purchaseOrderId: "PO-1", origin: "matched", lines: [line("i-1", 4, 5), line("i-2", 10, 1)] }),
      invoice({ id: "PI-D", invoiceDate: "2026-02-12", purchaseOrderId: "PO-1", status: "draft", lines: [line("i-1", 6, 5)] }),
    ]);
    const r = buildPoFulfilment({ ...RANGE, currency: "USD" }, "2026-03-01");
    assert.equal(r.rows.length, 1);
    assert.equal(r.byStatus.draft, 1);
    assert.equal(r.byStatus.cancelled, 1);
    const row = r.rows[0]!;
    assert.equal(row.orderedQty, 20);
    assert.equal(row.receivedQty, 14);
    assert.equal(row.invoicedQty, 14);
    assert.equal(row.orderedValue, 60);
    assert.equal(row.openValue, 30);
    assert.equal(row.receivedPct, 70);
    assert.equal(row.late, true);
    assert.equal(r.lateOrders, 1);

    const item = buildPoFulfilment({ ...RANGE, currency: "USD", itemId: "i-1" }, "2026-03-01");
    assert.equal(item.rows[0]!.orderedQty, 10);
    assert.equal(item.rows[0]!.invoicedQty, 4);
  });
});

describe("purchasing-reports-hub · containers (TA2-CSM-06)", () => {
  it("reports goods value, received vs expected and delays per shipment", () => {
    __resetImportShipmentsStoreForTests([
      shipment({
        id: "SHP-1",
        lines: [
          { itemId: "i-1", quantity: 100, unitCost: 2, currency: "USD" as const, allocatedUnitCost: null, weightKg: 1 },
          { itemId: "i-2", quantity: 10, unitCost: 30, currency: "USD" as const, allocatedUnitCost: null, weightKg: 5 },
        ],
      }),
      shipment({ id: "SHP-2", status: "arrived", actualArrivalDate: "2026-02-20", stockPostedAt: STAMP, lines: [{ itemId: "i-1", quantity: 5, unitCost: 2, currency: "USD" as const, allocatedUnitCost: null, weightKg: 1 }] }),
      shipment({ id: "SHP-X", status: "cancelled", lines: [{ itemId: "i-1", quantity: 5, unitCost: 2, currency: "USD" as const, allocatedUnitCost: null, weightKg: 1 }] }),
    ]);
    const r = buildShipmentsReport({ ...RANGE, currency: "USD" }, "2026-03-11");
    assert.equal(r.count, 2);
    assert.equal(r.goodsValue, 510);
    assert.equal(r.expectedQty, 115);
    assert.equal(r.receivedQty, 5);
    assert.equal(r.delayed, 1);
    assert.equal(r.rows.find((x) => x.shipmentId === "SHP-1")!.delayedDays, 10);
    assert.equal(r.awaitingCosts, 2);
    assert.equal(r.byStatus.cancelled, 0);

    const egp = buildShipmentsReport({ ...RANGE, currency: "EGP" }, "2026-03-11");
    assert.equal(egp.goodsValue, 25_500);

    const item = buildShipmentsReport({ ...RANGE, currency: "USD", itemId: "i-2" }, "2026-03-11");
    assert.equal(item.count, 1);
    assert.equal(item.goodsValue, 300);

    const d = buildShipmentDetail("SHP-1", "USD", "2026-03-11")!;
    assert.equal(d.lines.length, 2);
    assert.equal(d.lines[0]!.landedUnitCost, null);
    assert.equal(buildShipmentDetail("nope", "USD"), null);
  });
});

describe("purchasing-reports-hub · routes", () => {
  it("encodes ids and carries scope", () => {
    assert.equal(
      purchasingReportSupplierHref("s 1", { from: "2026-01-01", to: "2026-12-31", currency: "EGP", warehouseId: "wh-1" }),
      "/reports/purchasing-import/suppliers/s%201?from=2026-01-01&to=2026-12-31&wh=wh-1&cur=EGP",
    );
    assert.equal(purchasingReportPeriodHref("2026-W11", { from: "2026-01-01", to: "2026-12-31" }), "/reports/purchasing-import/periods/2026-W11");
    assert.equal(purchasingReportShipmentHref("SHP-1"), "/reports/purchasing-import/shipments/SHP-1");
  });
});

function purchaseReturn(p: Partial<PurchaseReturnRecord> & Pick<PurchaseReturnRecord, "id" | "invoiceId" | "returnDate">): PurchaseReturnRecord {
  return {
    number: p.id,
    supplierId: "s-1",
    currency: "USD",
    warehouseId: "wh-1",
    reason: "",
    notes: "",
    status: "posted",
    lines: [],
    creditAmount: 0,
    appliedToInvoice: 0,
    postedAt: STAMP,
    voidedAt: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...p,
  };
}

function returnLine(itemId: string, quantity: number, unitCost: number) {
  return { id: `r-${itemId}`, invoiceLineId: `${itemId}-l`, itemId, itemCode: itemId, descriptionEn: itemId, descriptionAr: itemId, quantity, unitCost, landedCostFlag: false };
}

describe("purchasing-reports-hub · purchase returns (TA3-PRT-06)", () => {
  it("nets posted returns by return date; invoice rows stay gross", () => {
    __resetPurchaseInvoicesStoreForTests([
      invoice({ id: "PI-1", invoiceDate: "2026-02-10", lines: [line("i-1", 10, 20)] }),
    ]);
    __resetPurchaseReturnsStoreForTests([
      purchaseReturn({ id: "PRT-1", invoiceId: "PI-1", returnDate: "2026-03-01", lines: [returnLine("i-1", 3, 20)], creditAmount: 60 }),
      purchaseReturn({ id: "PRT-V", invoiceId: "PI-1", returnDate: "2026-03-02", status: "void", lines: [returnLine("i-1", 1, 20)] }),
      purchaseReturn({ id: "PRT-D", invoiceId: "PI-1", returnDate: "2026-03-03", status: "draft", lines: [returnLine("i-1", 1, 20)] }),
    ]);
    const r = buildPurchaseReport({ ...RANGE, currency: "USD" }, "month");
    assert.equal(r.totals.grossPurchases, 200);
    assert.equal(r.totals.returns, 60);
    assert.equal(r.totals.returnCount, 1);
    assert.equal(r.totals.purchases, 140);
    assert.equal(r.totals.units, 7);
    assert.equal(r.totals.invoiceCount, 1);
    assert.equal(r.totals.avgInvoice, 200);
    assert.equal(r.invoices.length, 1);
    assert.equal(r.invoices[0]!.amount, 200);

    const sum = (xs: readonly { purchases: number }[]) => Math.round(xs.reduce((s, x) => s + x.purchases, 0) * 100) / 100;
    assert.equal(sum(r.series), 140);
    assert.equal(sum(r.suppliers), 140);
    assert.equal(sum(r.items), 140);
    assert.equal(sum(r.paymentMix), 140);
    const feb = r.series.find((x) => x.key === "2026-02")!;
    const mar = r.series.find((x) => x.key === "2026-03")!;
    assert.equal(feb.purchases, 200);
    assert.equal(mar.purchases, -60);
    assert.equal(mar.invoiceCount, 0);
    const i1 = r.items.find((x) => x.itemId === "i-1")!;
    assert.equal(i1.units, 7);
    assert.equal(i1.avgUnitCost, 20);
    assert.equal(i1.lastPurchase, "2026-02-10");

    // Out-of-range return, other warehouse or other supplier: not netted.
    const febOnly = buildPurchaseReport({ from: "2026-02-01", to: "2026-02-28", currency: "USD" }, "month");
    assert.equal(febOnly.totals.purchases, 200);
    assert.equal(buildPurchaseReport({ ...RANGE, currency: "USD", warehouseId: "wh-2" }).totals.returns, 0);
    assert.equal(buildPurchaseReport({ ...RANGE, currency: "USD", supplierId: "s-2" }).totals.returns, 0);
  });
});
