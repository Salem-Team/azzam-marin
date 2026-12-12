/**
 * REM-E / AM-17, AM-19, NEW-BLB-04 — the dashboard trend uses the KPI definitions,
 * and a missing FX rate gives "unknown" (null), never a partial or USD-as-EGP figure.
 *
 * Hand-calculated, FX 48.5 (seed, effective 2026-01-01), item A cost USD 10:
 *  Feb: sale 5 × 100 USD → revenue 24,250, COGS 2,425; return 1 sellable (02-20)
 *       → sales net 24,250 − 4,850 = 19,400; GP 21,825 − 4,850 + 485 = 17,460.
 *  Feb PI 10 × 20 USD = 9,700 EGP — must NOT enter profit (old line: 24,250 − 9,700).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { grossProfitEgpForRange, salesNetEgpForRange } from "@/lib/dashboard-metrics";
import { buildSalesTrendMonths } from "@/lib/dashboard-sales-trend";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { createSalesReturn, postSalesReturn } from "@/lib/sales-returns-store";
import { directPi, inv, line, setup } from "@/lib/test-support/finance-fixture";

const FEB = { from: "2026-02-01", to: "2026-02-28" };

function scenario() {
  const c = setup({ cashUsd: 5000 });
  const si = postSalesInvoice(createSalesInvoice(inv(c, { invoiceDate: "2026-02-10", lines: [line(c.itemA, 5, 100)] })).id);
  const ret = createSalesReturn({
    invoiceId: si.id, warehouseId: c.wh, returnDate: "2026-02-20", reason: "defect", notes: "",
    lines: [{ itemId: c.itemA, quantity: "1", condition: "sellable" }],
  } as never);
  postSalesReturn(ret.id);
  postPurchaseInvoice(createDirectPurchaseInvoice(directPi(c, { invoiceDate: "2026-02-05", lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "20" }] })).id);
  return c;
}

describe("dashboard trend = KPI definitions (AM-17)", () => {
  it("February sales are net of returns and profit is gross profit", () => {
    scenario();
    assert.equal(salesNetEgpForRange(FEB), 19400);
    assert.equal(grossProfitEgpForRange(FEB), 17460);
    const feb = buildSalesTrendMonths("2026-03-15").find((m) => m.key === "2026-02")!;
    assert.equal(feb.sales, 19400);
    assert.equal(feb.profit, 17460);
    assert.equal(feb.purchases, 9700);
  });
});

describe("missing FX rate (AM-19 / NEW-BLB-04)", () => {
  it("returns null instead of a partial or USD-as-EGP figure", () => {
    const c = scenario();
    postSalesInvoice(createSalesInvoice(inv(c, { currency: "EGP", invoiceDate: "2026-02-12", lines: [line(c.itemC, 1, 1940)] })).id);
    __resetExchangeRatesStoreForTests([]);
    assert.equal(salesNetEgpForRange(FEB), null);
    assert.equal(grossProfitEgpForRange(FEB), null);
    const feb = buildSalesTrendMonths("2026-03-15").find((m) => m.key === "2026-02")!;
    assert.equal(feb.sales, null);
    assert.equal(feb.profit, null);
    assert.equal(feb.purchases, null);
  });
});
