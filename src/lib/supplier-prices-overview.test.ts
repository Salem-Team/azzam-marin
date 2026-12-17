import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { SupplierPriceHistoryRow } from "@/lib/supplier-price-history";
import {
  buildPairDetail,
  buildPriceSeries,
  buildSupplierPricesHub,
  parseSupplierPricePairId,
  supplierPricePairId,
} from "@/lib/supplier-prices-overview";

function row(p: Partial<SupplierPriceHistoryRow> & Pick<SupplierPriceHistoryRow, "id" | "unitPrice" | "effectiveDate">): SupplierPriceHistoryRow {
  return {
    itemId: "itm-1",
    itemCode: "ITM-1",
    supplierId: "sup-a",
    supplierCode: "A",
    supplierNameEn: "Alpha",
    supplierNameAr: "ألفا",
    currency: "USD",
    quantity: 10,
    source: "purchase_order",
    sourceDocumentId: p.id,
    sourceDocumentNumber: p.id.toUpperCase(),
    sourceDocumentStatus: "approved",
    purchaseOrderId: p.id,
    recordedAt: `${p.effectiveDate}T08:00:00.000Z`,
    recordedByNameEn: null,
    recordedByNameAr: null,
    ...p,
  };
}

describe("supplier-prices-overview", () => {
  it("round-trips pair ids", () => {
    const id = supplierPricePairId("itm-1", "sup-a");
    assert.deepEqual(parseSupplierPricePairId(id), { itemId: "itm-1", supplierId: "sup-a" });
    assert.equal(parseSupplierPricePairId("broken"), null);
  });

  it("collapses the same PO price repeated on shipment and invoice into one point", () => {
    const rows = [
      row({ id: "po1", unitPrice: 10, effectiveDate: "2026-01-10" }),
      row({ id: "sh1", unitPrice: 10, effectiveDate: "2026-01-20", source: "import_shipment", purchaseOrderId: "po1" }),
      row({ id: "pi1", unitPrice: 10.5, effectiveDate: "2026-02-01", source: "purchase_invoice", purchaseOrderId: "po1" }),
      row({ id: "po2", unitPrice: 12, effectiveDate: "2026-03-01" }),
    ];
    const [s] = buildPriceSeries(rows);
    assert.ok(s);
    assert.equal(s.rows.length, 4, "all observations retained (append-only)");
    assert.deepEqual(
      s.points.map((p) => p.unitPrice),
      [10, 10.5, 12],
      "invoice variance stays a distinct point",
    );
    assert.equal(s.last.unitPrice, 12);
    assert.equal(s.previous?.unitPrice, 10.5);
    assert.equal(s.movement, "up");
    assert.equal(s.min, 10);
    assert.equal(s.max, 12);
  });

  it("compares suppliers per item and currency", () => {
    const rows = [
      row({ id: "a1", unitPrice: 10, effectiveDate: "2026-01-10" }),
      row({ id: "b1", unitPrice: 12.5, effectiveDate: "2026-01-12", supplierId: "sup-b", supplierNameEn: "Beta" }),
      row({ id: "c1", unitPrice: 500, effectiveDate: "2026-01-12", supplierId: "sup-c", currency: "EGP" }),
    ];
    const hub = buildSupplierPricesHub(rows, { from: "2026-01-01", to: "2026-12-31" });
    assert.equal(hub.series.length, 3);
    assert.equal(hub.comparisons.length, 1, "EGP line is not compared with USD lines");
    assert.equal(hub.comparisons[0]!.best.supplierId, "sup-a");
    assert.equal(Math.round(hub.comparisons[0]!.spreadPct!), 25);
    const alpha = hub.suppliers.find((s) => s.supplierId === "sup-a")!;
    assert.equal(alpha.bestPrice, 1);
    assert.equal(alpha.contested, 1);

    const detail = buildPairDetail(rows, "itm-1", "sup-b");
    assert.equal(detail.series.length, 1);
    assert.deepEqual(
      detail.peers.USD.map((p) => p.supplierId),
      ["sup-a", "sup-b"],
    );
  });
});
