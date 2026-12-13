/**
 * REM-A / NEW-B03 — decided REM-CD-05 (user, 2026-12-12): a sales return is
 * converted at the ORIGINAL INVOICE's rate; it still falls in the period of its
 * return date. A full return therefore nets to zero in every report currency.
 * Rates: 48.5 from 2026-01-01 (seed), 50 from 2026-03-01.
 *  Old: USD sale Feb (×48.5) − return Mar (×50) left −300 EGP;
 *       EGP sale Feb (÷48.5) − return Mar (÷50) left +6 USD.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { setup, inv, line, type Ctx } from "@/lib/test-support/finance-fixture";
import { grossProfitEgpForRange, salesNetEgpForRange } from "@/lib/dashboard-metrics";
import { addExchangeRate } from "@/lib/exchange-rates-store";
import { buildSalesReport } from "@/lib/sales-reports-hub";
import { buildSalesReturnsHub } from "@/lib/sales-returns-hub";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { createSalesReturn, postSalesReturn } from "@/lib/sales-returns-store";

const YEAR = { from: "2026-01-01", to: "2026-12-31" };

function saleAndFullReturn(c: Ctx, currency: "USD" | "EGP", price: number): void {
  const si = createSalesInvoice(inv(c, { invoiceDate: "2026-02-10", currency, lines: [line(c.itemA, 2, price)] }));
  postSalesInvoice(si.id);
  const ret = createSalesReturn({
    invoiceId: si.id, warehouseId: c.wh, returnDate: "2026-03-10", reason: "probe", notes: "",
    lines: [{ itemId: c.itemA, quantity: "2", condition: "sellable" }],
  } as never);
  postSalesReturn(ret.id);
}

function freshWithMarchRate(): Ctx {
  const c = setup();
  addExchangeRate({ egpPerUsd: "50", effectiveDate: "2026-03-01", notes: "" } as never);
  return c;
}

describe("NEW-B03 return converted at the original invoice rate", () => {
  it("USD invoice, EGP reporting: a full return nets to zero", () => {
    const c = freshWithMarchRate();
    saleAndFullReturn(c, "USD", 100);
    assert.equal(salesNetEgpForRange(YEAR), 0);
    assert.equal(grossProfitEgpForRange(YEAR), 0);
    const r = buildSalesReport({ ...YEAR, currency: "EGP" });
    assert.ok(Math.abs(r.totals.netSales) < 0.005, `EGP net ${r.totals.netSales}`);
  });

  it("EGP invoice, USD reporting: a full return nets to zero", () => {
    const c = freshWithMarchRate();
    saleAndFullReturn(c, "EGP", 4850);
    const r = buildSalesReport({ ...YEAR, currency: "USD" });
    assert.ok(Math.abs(r.totals.netSales) < 0.005, `USD net ${r.totals.netSales}`);
    const hub = buildSalesReturnsHub(YEAR);
    assert.ok(Math.abs(hub.totals.creditUsd - 200) < 0.005, `credit USD ${hub.totals.creditUsd}`);
  });

  it("the return stays in the period of its return date", () => {
    const c = freshWithMarchRate();
    saleAndFullReturn(c, "USD", 100);
    assert.equal(salesNetEgpForRange({ from: "2026-02-01", to: "2026-02-28" }), 9700);
    assert.equal(salesNetEgpForRange({ from: "2026-03-01", to: "2026-03-31" }), -9700);
  });
});
