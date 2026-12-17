import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  getPurchaseInvoiceLinesCsvTemplate,
  importPurchaseInvoiceLinesCsv,
} from "@/lib/purchase-invoice-lines-csv";

const item = (id: string, partNumber: string, extra: Record<string, string | null> = {}) => ({
  id,
  itemCode: `ITM-${id}`,
  partNumber,
  oemNumber: null,
  barcode: null,
  ...extra,
});
const ITEMS = [
  item("a", "6E7-45560-01"),
  item("b", "90101-12M37"),
  item("c", "63V-85540-01", { oemNumber: "OEM-C" }),
  item("d", "DUP-1"),
  item("e", "DUP-1"),
];

describe("purchase invoice lines CSV import", () => {
  it("template parses back to one line", () => {
    const r = importPurchaseInvoiceLinesCsv(getPurchaseInvoiceLinesCsvTemplate(), ITEMS);
    assert.deepEqual(r.lines, [{ itemId: "a", quantity: "600", unitPrice: "4.5" }]);
  });

  it("reads the supplier sheet headers, merges repeats at a weighted price and keeps the total", () => {
    const csv = [
      "S/N,Part No.,Qty,EXW price (USD),Amount (USD)",
      "1,6e7-45560-01,600,$4.50,\"$2,700.00\"",
      "2,90101-12M37,50,$1.60,$80.00",
      "3,90101-12M37,50,$0.75,$37.50",
      "4,OEM-C,100,4,400",
    ].join("\n");
    const r = importPurchaseInvoiceLinesCsv(csv, ITEMS);
    assert.deepEqual(r.missingColumns, []);
    assert.equal(r.importedRows, 4);
    assert.deepEqual(r.lines, [
      { itemId: "a", quantity: "600", unitPrice: "4.5" },
      { itemId: "b", quantity: "100", unitPrice: "1.175" },
      { itemId: "c", quantity: "100", unitPrice: "4" },
    ]);
    assert.deepEqual(r.merged, [{ partNumber: "90101-12M37", lines: [3, 4] }]);
    const total = r.lines.reduce((s, l) => s + Number(l.quantity) * Number(l.unitPrice), 0);
    assert.equal(total, 2700 + 80 + 37.5 + 400);
  });

  it("lists rows it cannot use instead of dropping them", () => {
    const csv = "partNumber,quantity,unitPrice\nNOPE,1,1\nDUP-1,1,1\n6E7-45560-01,0,1\n6E7-45560-01,5,0\n";
    const r = importPurchaseInvoiceLinesCsv(csv, ITEMS);
    assert.deepEqual(
      r.skipped.map((s) => [s.line, s.reason]),
      [[2, "unknown-part"], [3, "ambiguous-part"], [4, "invalid-qty"], [5, "invalid-price"]],
    );
    assert.equal(r.lines.length, 0);
  });

  it("adds to lines already on the invoice and reports missing columns", () => {
    const r = importPurchaseInvoiceLinesCsv("partNumber,quantity,unitPrice\nITM-a,10,6\n", ITEMS, [
      { itemId: "a", quantity: "10", unitPrice: "4" },
      { itemId: "", quantity: "1", unitPrice: "" },
    ]);
    assert.deepEqual(r.lines, [{ itemId: "a", quantity: "20", unitPrice: "5" }]);
    assert.equal(r.merged.length, 1);
    assert.deepEqual(importPurchaseInvoiceLinesCsv("partNumber,qty\nx,1", ITEMS).missingColumns, ["unitPrice"]);
  });
});
