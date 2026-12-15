import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { setup, rcpt, pay } from "@/lib/test-support/finance-fixture";
import { buildCustomerDerivedStatement, buildCustomerHistorySummary, listArAgingRows } from "@/lib/customer-ar";
import { buildSupplierDerivedStatement, listApAgingRows, postedPurchaseInvoiceOutstandingByCurrency } from "@/lib/accounts-payable";
import { listPartyOpenings, setPartyOpening } from "@/lib/party-openings-store";
import { createReceiptPayment, postReceiptPayment } from "@/lib/receipts-payments-store";

describe("party opening balances", () => {
  it("customer opening is receivable, aged, on the statement, and paid first by receipts", () => {
    const c = setup({ cashEgp: 0 });
    setPartyOpening({ partyType: "customer", partyId: c.cust, currency: "EGP", direction: "owed_to_us", amount: 1000, asOfDate: "2026-01-01" });
    assert.equal(buildCustomerHistorySummary(c.cust).outstandingEgp, 1000);
    const row = listArAgingRows("2026-03-01").find((r) => r.customerId === c.cust);
    assert.equal(row?.outstandingAmount, 1000);
    assert.match(row!.invoiceNumber, /^OB-/);
    assert.equal(buildCustomerDerivedStatement(c.cust)[0]?.debit, 1000);

    postReceiptPayment(createReceiptPayment(rcpt(c, 400, { currency: "EGP", cashboxId: "cb-egp" })).id);
    assert.equal(buildCustomerHistorySummary(c.cust).outstandingEgp, 600);
    assert.equal(listArAgingRows("2026-03-01").find((r) => r.customerId === c.cust)?.outstandingAmount, 600);
  });

  it("one record per party + currency; amount 0 removes it", () => {
    const c = setup();
    setPartyOpening({ partyType: "customer", partyId: c.cust, currency: "EGP", direction: "owed_to_us", amount: 100, asOfDate: "2026-01-01" });
    setPartyOpening({ partyType: "customer", partyId: c.cust, currency: "EGP", direction: "owed_to_us", amount: 250, asOfDate: "2026-01-01" });
    assert.equal(listPartyOpenings({ partyId: c.cust }).length, 1);
    assert.equal(buildCustomerHistorySummary(c.cust).outstandingEgp, 250);
    setPartyOpening({ partyType: "customer", partyId: c.cust, currency: "EGP", direction: "owed_to_us", amount: 0, asOfDate: "2026-01-01" });
    assert.equal(listPartyOpenings().length, 0);
    assert.throws(() => setPartyOpening({ partyType: "customer", partyId: c.cust, currency: "EGP", direction: "owed_to_us", amount: -1, asOfDate: "2026-01-01" }));
  });

  it("supplier opening is payable; an advance is not", () => {
    const c = setup({ cashUsd: 5000 });
    setPartyOpening({ partyType: "supplier", partyId: c.sup, currency: "USD", direction: "owed_by_us", amount: 800, asOfDate: "2026-01-01" });
    setPartyOpening({ partyType: "supplier", partyId: c.sup2, currency: "USD", direction: "owed_to_us", amount: 50, asOfDate: "2026-01-01" });
    assert.equal(postedPurchaseInvoiceOutstandingByCurrency(c.sup).USD, 800);
    assert.equal(postedPurchaseInvoiceOutstandingByCurrency(c.sup2).USD, 0);
    assert.equal(buildSupplierDerivedStatement(c.sup)[0]?.debit, 800);
    assert.equal(buildSupplierDerivedStatement(c.sup2)[0]?.credit, 50);

    postReceiptPayment(createReceiptPayment(pay(c, 300)).id);
    assert.equal(listApAgingRows("2026-03-01").find((r) => r.supplierId === c.sup)?.outstandingAmount, 500);
  });
});
