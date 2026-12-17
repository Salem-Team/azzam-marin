// Sales invoice / receipts / AR / cancel / returns probes.
import { setup, check, summary, inv, line, rcpt, tryCode } from "./h";
import { createSalesInvoice, postSalesInvoice, cancelSalesInvoice, getSalesInvoiceById, salesInvoiceTotal, salesInvoiceGross, salesInvoiceDiscount, salesInvoiceDiscountPct, listSalesInvoices } from "@/lib/sales-invoices-store";
import { createReceiptPayment, postReceiptPayment, voidReceiptPayment, listReceiptsPayments, salesInvoiceReceiptOutstanding } from "@/lib/receipts-payments-store";
import { createSalesReturn, postSalesReturn } from "@/lib/sales-returns-store";
import { getStockQty } from "@/lib/inventory-stock-store";
import { getCashboxById, __resetCashboxesStoreForTests, listCashboxes } from "@/lib/cashboxes-store";
import { buildCustomerHistorySummary, listArAgingRows, buildCustomerDerivedStatement } from "@/lib/customer-ar";
import { buildCustomerBalanceRows } from "@/lib/finance-balances";
import { getCustomerById } from "@/lib/customers-store";

const cash = () => getCashboxById("cb-main")!.balance;

// ---------- C1 line totals & discounts ----------
{
  const c = setup();
  const si = createSalesInvoice(inv(c, { lines: [line(c.itemA, 3, 25, 5), line(c.itemB, 2, 40.5, 0)] }));
  check("CALC-1", "invoice total 3x25-5 + 2x40.5 = 151", 151, salesInvoiceTotal(si));
  check("CALC-1", "gross 156", 156, salesInvoiceGross(si));
  check("CALC-1", "discount 5", 5, salesInvoiceDiscount(si));
  check("CALC-1", "discount % 3.21", 3.21, salesInvoiceDiscountPct(si));
  // discount greater than line amount
  const r = tryCode(() => createSalesInvoice(inv(c, { lines: [line(c.itemC, 1, 10, 15)] })));
  check("CALC-1b", "discount 15 on a 10 line is rejected", "throw:invalid-discount", r);
}

// ---------- C2 receipts partial / full / over (linked) ----------
{
  const c = setup();
  const si = createSalesInvoice(inv(c, { lines: [line(c.itemA, 3, 25, 5), line(c.itemB, 2, 40.5, 0)] }));
  postSalesInvoice(si.id);
  const c0 = cash();
  const r1 = createReceiptPayment(rcpt(c, 50, { salesInvoiceId: si.id }));
  postReceiptPayment(r1.id);
  check("CALC-2", "outstanding after partial 50 = 101", 101, salesInvoiceReceiptOutstanding(si.id));
  check("CALC-2", "summary outstandingUsd 101", 101, buildCustomerHistorySummary(c.cust).outstandingUsd);
  const aging = listArAgingRows("2026-02-20").filter((r) => r.customerId === c.cust).reduce((s, r) => s + r.outstandingAmount, 0);
  check("CALC-2", "aging total 101", 101, aging);
  const over = tryCode(() => createReceiptPayment(rcpt(c, 101.5, { salesInvoiceId: si.id })));
  check("CALC-2", "linked overpayment 101.5 refused", "throw:overpayment", over);
  const r2 = createReceiptPayment(rcpt(c, 101, { salesInvoiceId: si.id }));
  postReceiptPayment(r2.id);
  check("CALC-2", "outstanding after full = 0", 0, salesInvoiceReceiptOutstanding(si.id));
  check("CALC-2", "cashbox +151", c0 + 151, cash());
  const again = tryCode(() => createReceiptPayment(rcpt(c, 1, { salesInvoiceId: si.id })));
  check("CALC-2", "receipt on settled invoice refused", "throw:invoice-already-settled", again);
  // void one receipt -> balance restored
  voidReceiptPayment(r1.id);
  check("CALC-2", "after void r1 outstanding 50", 50, buildCustomerHistorySummary(c.cust).outstandingUsd);
  check("CALC-2", "after void r1 cash = +101", c0 + 101, cash());
}

// ---------- C3 unlinked overpayment / multiple receipts on one balance ----------
{
  const c = setup();
  const a = createSalesInvoice(inv(c, { invoiceDate: "2026-02-01", lines: [line(c.itemA, 4, 25)] })); // 100
  postSalesInvoice(a.id);
  const b = createSalesInvoice(inv(c, { invoiceDate: "2026-02-03", lines: [line(c.itemB, 2, 30)] })); // 60
  postSalesInvoice(b.id);
  for (const amt of [30, 50, 40]) { const r = createReceiptPayment(rcpt(c, amt)); postReceiptPayment(r.id); }
  check("CALC-3", "160 invoiced - 120 receipts = 40", 40, buildCustomerHistorySummary(c.cust).outstandingUsd);
  const ag = listArAgingRows("2026-02-20").filter((r) => r.customerId === c.cust);
  check("CALC-3", "aging FIFO: inv A cleared, inv B remains 40", [[b.number, 40]], ag.map((r) => [r.invoiceNumber, r.outstandingAmount]));
  const r = createReceiptPayment(rcpt(c, 90)); postReceiptPayment(r.id); // overpay by 50
  const rows = buildCustomerBalanceRows().find((x) => x.customerId === c.cust)!;
  check("CALC-3", "unlinked overpayment accepted (no cap) -> outstanding 0", 0, rows.outstandingUsd);
  check("CALC-3", "credit surplus 50 shown on finance-balances", 50, rows.creditSurplusUsd);
  check("CALC-3", "customer-ar summary exposes the 50 credit (outstanding clamps to 0, no surplus field)", "has-surplus", "outstanding=" + buildCustomerHistorySummary(c.cust).outstandingUsd + ";no-surplus-field");
}

// ---------- AM-02 ----------
{
  const c = setup();
  const si = createSalesInvoice(inv(c, { paymentMethod: "cash", lines: [line(c.itemA, 5, 25)] }));
  postSalesInvoice(si.id);
  const ret = createSalesReturn({ invoiceId: si.id, warehouseId: c.wh, returnDate: "2026-02-12", reason: "r", notes: "", lines: [{ itemId: c.itemA, quantity: "2", condition: "sellable" }] });
  postSalesReturn(ret.id);
  check("AM-02", "stock after sell 5 return 2", 97, getStockQty(c.wh, c.itemA));
  const r = tryCode(() => cancelSalesInvoice(si.id));
  check("AM-02", "cancel refused with posted return", "throw:cancel-has-returns", r);
  check("AM-02", "stock unchanged (no double restock)", 97, getStockQty(c.wh, c.itemA));
  check("AM-02", "invoice still posted", "posted", getSalesInvoiceById(si.id)!.status);
  // damaged return variant
  const si2 = createSalesInvoice(inv(c, { lines: [line(c.itemB, 5, 25)] }));
  postSalesInvoice(si2.id);
  const ret2 = createSalesReturn({ invoiceId: si2.id, warehouseId: c.wh, returnDate: "2026-02-12", reason: "r", notes: "", lines: [{ itemId: c.itemB, quantity: "2", condition: "damaged" }] });
  postSalesReturn(ret2.id);
  check("AM-02", "damaged return variant also refused", "throw:cancel-has-returns", tryCode(() => cancelSalesInvoice(si2.id)));
  check("AM-02", "stock B = 95 (damaged not restocked)", 95, getStockQty(c.wh, c.itemB));
}

// ---------- AM-03 ----------
{
  const c = setup();
  const si = createSalesInvoice(inv(c, { lines: [line(c.itemA, 4, 25)] }));
  postSalesInvoice(si.id);
  const r = createReceiptPayment(rcpt(c, 40, { salesInvoiceId: si.id }));
  postReceiptPayment(r.id);
  const c1 = cash();
  check("AM-03", "cancel refused with linked receipt", "throw:cancel-has-receipts", tryCode(() => cancelSalesInvoice(si.id)));
  check("AM-03", "AR summary still counts receipt (outstanding 60)", 60, buildCustomerHistorySummary(c.cust).outstandingUsd);
  voidReceiptPayment(r.id);
  check("AM-03", "after void cash -40", c1 - 40, cash());
  check("AM-03", "cancel allowed after void", "ok", tryCode(() => cancelSalesInvoice(si.id)));
  check("AM-03", "stock restored to 100", 100, getStockQty(c.wh, c.itemA));
  check("AM-03", "AR outstanding 0 after cancel", 0, buildCustomerHistorySummary(c.cust).outstandingUsd);
  // Unlinked receipt that FIFO-covers the invoice: cancel is allowed; money must stay visible on the customer
  const si2 = createSalesInvoice(inv(c, { lines: [line(c.itemA, 4, 25)] }));
  postSalesInvoice(si2.id);
  const u = createReceiptPayment(rcpt(c, 100)); postReceiptPayment(u.id);
  check("AM-03", "cancel with unlinked receipt allowed", "ok", tryCode(() => cancelSalesInvoice(si2.id)));
  const row = buildCustomerBalanceRows().find((x) => x.customerId === c.cust)!;
  check("AM-03", "unlinked 100 becomes customer credit surplus 100", 100, row.creditSurplusUsd);
  const stmt = buildCustomerDerivedStatement(c.cust).filter((l) => l.kind === "receipt").reduce((s, l) => s + l.credit, 0);
  check("AM-03", "statement still lists the 100 receipt", 100, stmt);
}

// ---------- CALC-6 cash invoice cancel reversal ----------
{
  const c = setup();
  const c0 = cash();
  const si = createSalesInvoice(inv(c, { paymentMethod: "cash", lines: [line(c.itemA, 2, 50, 10)] })); // 90
  postSalesInvoice(si.id);
  check("CALC-6", "cash +90 after cash invoice", c0 + 90, cash());
  check("CALC-6", "AR 0 for cash invoice", 0, buildCustomerHistorySummary(c.cust).outstandingUsd);
  cancelSalesInvoice(si.id);
  check("CALC-6", "cash back to start after cancel", c0, cash());
  check("CALC-6", "stock back to 100", 100, getStockQty(c.wh, c.itemA));
  check("CALC-6", "AR 0 after cancel", 0, buildCustomerHistorySummary(c.cust).outstandingUsd);
  check("CALC-6", "second cancel is no-op (cash unchanged)", c0, (cancelSalesInvoice(si.id), cash()));
}

// ---------- CALC-8 return financial effect (credit invoice) ----------
{
  const c = setup();
  const si = createSalesInvoice(inv(c, { lines: [line(c.itemA, 3, 25, 5), line(c.itemB, 2, 40.5)] })); // 151
  postSalesInvoice(si.id);
  const ret = createSalesReturn({ invoiceId: si.id, warehouseId: c.wh, returnDate: "2026-02-12", reason: "r", notes: "", lines: [{ itemId: c.itemA, quantity: "1", condition: "sellable" }] });
  const posted = postSalesReturn(ret.id);
  check("CALC-8", "return credit = 70/3 = 23.33", 23.33, posted.financialCreditAmount ?? -1);
  check("CALC-8", "AR outstanding 151-23.333=127.67", 127.67, buildCustomerHistorySummary(c.cust).outstandingUsd, 0.01);
  check("CALC-8", "receipt outstanding on invoice 127.67", 127.67, salesInvoiceReceiptOutstanding(si.id), 0.01);
  check("CALC-8", "stock A 98", 98, getStockQty(c.wh, c.itemA));
}

// ---------- CALC-9 return on cash invoice (CD-05) ----------
{
  const c = setup();
  const c0 = cash();
  const si = createSalesInvoice(inv(c, { paymentMethod: "cash", lines: [line(c.itemA, 4, 25)] })); // 100
  postSalesInvoice(si.id);
  const ret = createSalesReturn({ invoiceId: si.id, warehouseId: c.wh, returnDate: "2026-02-12", reason: "r", notes: "", lines: [{ itemId: c.itemA, quantity: "1", condition: "sellable" }] });
  postSalesReturn(ret.id);
  check("CALC-9", "cash unchanged (no refund; CD-05 open) = +100", c0 + 100, cash());
  const row = buildCustomerBalanceRows().find((x) => x.customerId === c.cust)!;
  check("CALC-9", "customer credit surplus 25", 25, row.creditSurplusUsd);
}

// ---------- AM-34 settlement account currency ----------
{
  const c = setup();
  // only a USD cashbox exists
  __resetCashboxesStoreForTests(listCashboxes().filter((b) => b.currency === "USD"));
  const before = listReceiptsPayments().length;
  const si = createSalesInvoice(inv(c, { paymentMethod: "cash", currency: "EGP", lines: [line(c.itemA, 1, 500)] }));
  const r = tryCode(() => postSalesInvoice(si.id));
  check("AM-34", "post EGP cash invoice w/o EGP cashbox: specific error", "throw:settlement-funding-missing", r);
  const after = listReceiptsPayments();
  check("AM-34", "no orphan draft receipt left behind", 0, after.length - before);
  check("AM-34", "orphan statuses", [], after.map((v) => `${v.number}:${v.status}:${v.currency}:${v.cashboxId}`));
  check("AM-34", "invoice back to draft, stock 100", ["draft", 100], [getSalesInvoiceById(si.id)!.status, getStockQty(c.wh, c.itemA)]);
}

// ---------- AM-59 floating point ----------
{
  const c = setup();
  const si = createSalesInvoice(inv(c, { paymentMethod: "cash", lines: [line(c.itemC, 3, 0.1)] }));
  postSalesInvoice(si.id);
  check("AM-59", "stored total rounded to 0.3 (exact)", "0.3", String(salesInvoiceTotal(getSalesInvoiceById(si.id)!)));
  const v = listReceiptsPayments().find((x) => x.salesInvoiceId === si.id)!;
  check("AM-59", "settlement receipt amount exact 0.3", "0.3", String(v.amount));
}

// ---------- AM-16 aging vs balance / due date ----------
{
  const c = setup();
  const si = createSalesInvoice(inv(c, { invoiceDate: "2026-02-10", lines: [line(c.itemA, 4, 25)] }));
  postSalesInvoice(si.id);
  const ag = listArAgingRows("2026-02-11");
  check("AM-16", "credit invoice 1 day old is NOT overdue (needs due date / terms)", "not_due", ag[0]?.bucket);
  // cash invoice whose settlement receipt is voided manually
  const cs = createSalesInvoice(inv(c, { paymentMethod: "cash", invoiceDate: "2026-02-10", lines: [line(c.itemB, 2, 25)] })); // 50
  postSalesInvoice(cs.id);
  const sett = getSalesInvoiceById(cs.id)!.settlementReceiptId!;
  voidReceiptPayment(sett);
  const bal = buildCustomerHistorySummary(c.cust).outstandingUsd;
  const agingTotal = listArAgingRows("2026-02-20").filter((r) => r.customerId === c.cust).reduce((s, r) => s + r.outstandingAmount, 0);
  check("AM-16", "aging total equals balance (150)", bal, agingTotal);
  check("AM-16", "balance value", 150, bal);
}

// ---------- AM-61 payment-to-customer voucher ----------
{
  const c = setup({ cashUsd: 1000 });
  const v = tryCode(() => { const p = createReceiptPayment({ ...rcpt(c, 200), type: "payment" }); postReceiptPayment(p.id); });
  check("AM-61", "payment voucher to a customer refused by store", "throw:*", v);
  check("AM-61", "cash after (1000 if refused)", 1000, cash());
  check("AM-61", "customer AR effect of the 200 (statement credit/debit lines)", 0, buildCustomerDerivedStatement(c.cust).length);
}

summary();
