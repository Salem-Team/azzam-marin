import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildSalesReportsKpis,
  buildSalesTrendSeries,
  pickSalesTrendGranularity,
} from "@/lib/sales-reports-analytics";
import type { DateRangeValue } from "@/lib/date-range";
import type { SalesInvoiceRecord } from "@/types/sales";

function period(
  start: string,
  end: string,
  preset: DateRangeValue["preset"] = "custom",
): DateRangeValue {
  return {
    start: new Date(`${start}T00:00:00`),
    end: new Date(`${end}T23:59:59.999`),
    preset,
  };
}

function inv(
  partial: Partial<SalesInvoiceRecord> &
    Pick<SalesInvoiceRecord, "id" | "invoiceDate" | "status">,
): SalesInvoiceRecord {
  return {
    number: partial.id,
    customerId: "c-1",
    warehouseId: "wh-main",
    currency: "USD",
    paymentMethod: "cash",
    notes: "",
    lines: [
      {
        itemId: "item-1",
        itemCode: "IT-1",
        descriptionEn: "Item",
        descriptionAr: "صنف",
        quantity: 1,
        unitPrice: 100,
        discount: 0,
      },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("sales-reports-analytics", () => {
  it("picks granularity from period span", () => {
    assert.equal(
      pickSalesTrendGranularity(period("2026-12-01", "2026-12-10")),
      "daily",
    );
    assert.equal(
      pickSalesTrendGranularity(period("2026-10-01", "2026-12-01")),
      "weekly",
    );
    assert.equal(
      pickSalesTrendGranularity(period("2026-01-01", "2026-12-31")),
      "monthly",
    );
  });

  it("builds monthly posted trend and kpis", () => {
    const invoices = [
      inv({ id: "si-1", invoiceDate: "2026-01-05", status: "posted" }),
      inv({ id: "si-2", invoiceDate: "2026-01-20", status: "posted" }),
      inv({ id: "si-3", invoiceDate: "2026-02-02", status: "draft" }),
      inv({ id: "si-4", invoiceDate: "2026-02-10", status: "cancelled" }),
    ];
    const p = period("2026-01-01", "2026-02-28");
    const series = buildSalesTrendSeries(invoices, p, "en", "monthly");
    assert.equal(series.points.length, 2);
    assert.ok((series.points[0]?.postedEgp ?? 0) > 0);
    assert.equal(series.points[0]?.invoiceCount, 2);
    assert.equal(series.points[1]?.invoiceCount, 0);

    const kpis = buildSalesReportsKpis(invoices, 12);
    assert.equal(kpis.postedCount, 2);
    assert.equal(kpis.draftCount, 1);
    assert.equal(kpis.cancelledCount, 1);
    assert.equal(kpis.customerCount, 1);
    assert.equal(kpis.netQtySold, 12);
  });
});
