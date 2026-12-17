// q01 — quotations, sales invoices, returns, customer profile/AR extras (bl-b, 2026-12-12). Hand values in each block.
import { setup, inv, line, rcpt, tryCode } from "@/lib/test-support/finance-fixture";
import { check, info, summary } from "./hh";
import { createQuotation, deleteQuotation, markQuotationSent, markQuotationAccepted, convertAcceptedQuotationToInvoice, quotationTotal, listQuotations } from "@/lib/quotations-store";
import { createSalesInvoice, postSalesInvoice, cancelSalesInvoice, getSalesInvoiceById, salesInvoiceTotal, listSalesInvoices } from "@/lib/sales-invoices-store";
import { createSalesReturn, postSalesReturn, eligibleReturnQty, listSalesReturns } from "@/lib/sales-returns-store";
import { createReceiptPayment, postReceiptPayment, voidReceiptPayment, salesInvoiceReceiptOutstanding, listReceiptsPayments } from "@/lib/receipts-payments-store";
import { getStockQty } from "@/lib/inventory-stock-store";
import { getBankAccountById, updateBankAccount, listBankAccounts } from "@/lib/bank-accounts-store";
import { getCashboxById } from "@/lib/cashboxes-store";
import { buildCustomerProfile } from "@/lib/customers-hub";
import { buildCustomerHistorySummary, listArAgingRows } from "@/lib/customer-ar";
import { listClientActivity } from "@/lib/client-activity-store";

const q = (c: any, lines: any[], o: any = {}) => ({ customerId: c.cust, quoteDate: "2026-12-10", validUntil: "2027-01-31", currency: "USD", notes: "", lines, ...o });

// ---- Quotations (TA-09-01-01/02) ----
{
  const c = setup();
  // Hand: 2x100 - 10 + 1x55.5 = 245.5
  const q1 = createQuotation(q(c, [line(c.itemA, 2, 100, 10), line(c.itemB, 1, 55.5)]) as never);
  check("TA-09-01-02.b", "quotation total 2x100-10+55.5 = 245.5", 245.5, quotationTotal(q1));
  check("NEW-04(BL-A)", "quotation discount > line refused", "throw:invalid-discount", tryCode(() => createQuotation(q(c, [line(c.itemA, 1, 10, 11)]) as never)));
  check("TA-09-01-02.b", "quotation qty 0 refused", "throw:*", tryCode(() => createQuotation(q(c, [line(c.itemA, 0, 10)]) as never)));
  check("TA-09-01-02.b", "quotation negative price refused", "throw:*", tryCode(() => createQuotation(q(c, [line(c.itemA, 1, -5)]) as never)));
  const q2 = createQuotation(q(c, [line(c.itemA, 1, 10)]) as never);
  deleteQuotation(q1.id);
  const q3 = createQuotation(q(c, [line(c.itemA, 1, 10)]) as never);
  check("AM-38", "no duplicate quotation number after delete", true, q2.number !== q3.number);
  info("AM-38", "numbers", listQuotations().map((x) => x.number));
  check("AM-39", "duplicate item lines on a quotation refused", "throw:*", tryCode(() => createQuotation(q(c, [line(c.itemA, 1, 10), line(c.itemA, 2, 10)]) as never)));
  // conversion
  markQuotationSent(q3.id); markQuotationAccepted(q3.id);
  const conv = convertAcceptedQuotationToInvoice(q3.id, { warehouseId: c.wh });
  check("TA-09-01-01", "converted invoice total = quotation total 10", 10, salesInvoiceTotal(conv.invoice));
  postSalesInvoice(conv.invoice.id); cancelSalesInvoice(conv.invoice.id);
  const again = tryCode(() => convertAcceptedQuotationToInvoice(q3.id, { warehouseId: c.wh }));
  const re = again === "ok" ? convertAcceptedQuotationToInvoice(q3.id, { warehouseId: c.wh }).invoice : null;
  check("AM-39", "re-convert after its invoice was cancelled gives a live (non-cancelled) invoice or a clear refusal", true, again.startsWith("throw:") || (re != null && re.status !== "cancelled"));
  info("AM-39", "re-convert result", { again, status: re?.status, sameAsCancelled: re?.id === conv.invoice.id });
}

// ---- Sales invoices: cash / credit / bank (TA-09-02-01..04) ----
{
  const c = setup({ cashUsd: 100 });
  // credit: 2x12.5 + 3x0.1 = 25.3
  const a = createSalesInvoice(inv(c, { lines: [line(c.itemA, 2, 12.5), line(c.itemB, 3, 0.1)] }));
  postSalesInvoice(a.id);
  check("TA-09-02-02", "credit sale AR = 25.3", 25.3, buildCustomerHistorySummary(c.cust).outstandingUsd);
  check("TA-09-02-04", "stored total exactly 25.3 (no float noise)", "25.3", String(salesInvoiceTotal(getSalesInvoiceById(a.id)!)));
  check("TA-09-02-02", "stock A 98, B 97", [98, 97], [getStockQty(c.wh, c.itemA), getStockQty(c.wh, c.itemB)]);
  // cash USD 40 -> cb-main +40, AR unchanged
  const b = createSalesInvoice(inv(c, { paymentMethod: "cash", lines: [line(c.itemC, 4, 10)] }));
  postSalesInvoice(b.id);
  check("TA-09-02-01", "cash sale -> cashbox 100+40", 140, getCashboxById("cb-main")!.balance);
  check("TA-09-02-01", "cash sale leaves AR at 25.3", 25.3, buildCustomerHistorySummary(c.cust).outstandingUsd);
  // bank USD 60 -> bank-usd +60
  const d = createSalesInvoice(inv(c, { paymentMethod: "bank_transfer", lines: [line(c.itemC, 2, 30)] }));
  postSalesInvoice(d.id);
  check("TA-09-02-03", "bank sale -> bank-usd +60", 60, getBankAccountById("bank-usd")!.balance);
  // bank sale in USD when only EGP bank is active -> must refuse before any write (BL-A NEW-02 bank leg)
  updateBankAccount("bank-usd", { nameEn: "x", nameAr: "x", bankName: "Demo", accountNumber: "1", status: "inactive" } as never);
  const nBefore = listReceiptsPayments().length;
  const e = createSalesInvoice(inv(c, { paymentMethod: "bank_transfer", lines: [line(c.itemC, 1, 30)] }));
  const r = tryCode(() => postSalesInvoice(e.id));
  check("BL-A NEW-02", "USD bank sale with only EGP bank: specific funding error", "throw:settlement-funding-missing", r);
  check("AM-34", "no orphan draft receipt after failed bank settlement", nBefore, listReceiptsPayments().length);
  check("AM-34", "stock C restored after failed post", 94, getStockQty(c.wh, c.itemC));
  info("AM-34", "bank-egp balance after failed USD post", getBankAccountById("bank-egp")!.balance);
}

// ---- Returns (TA-09-03) ----
{
  const c = setup({ cashUsd: 100 });
  const a = createSalesInvoice(inv(c, { lines: [line(c.itemA, 4, 25, 10)] })); // net 90, unit net 22.5
  postSalesInvoice(a.id);
  check("TA-09-03-01", "eligible return qty 4", 4, eligibleReturnQty(a.id, c.itemA));
  const r1 = createSalesReturn({ invoiceId: a.id, warehouseId: c.wh, returnDate: "2026-02-12", reason: "r", notes: "", lines: [{ itemId: c.itemA, quantity: "1", condition: "sellable" }] } as never); postSalesReturn(r1.id);
  const r2 = createSalesReturn({ invoiceId: a.id, warehouseId: c.wh, returnDate: "2026-02-13", reason: "r", notes: "", lines: [{ itemId: c.itemA, quantity: "1", condition: "damaged" }] } as never); postSalesReturn(r2.id);
  check("TA-09-03-03", "stock 100-4+1 (damaged not restocked) = 97", 97, getStockQty(c.wh, c.itemA));
  check("TA-09-03-04", "AR = 90 - 2x22.5 = 45", 45, buildCustomerHistorySummary(c.cust).outstandingUsd);
  check("TA-09-03-01", "over-return refused (3 more of 2 eligible)", "throw:*", tryCode(() => { const x = createSalesReturn({ invoiceId: a.id, warehouseId: c.wh, returnDate: "2026-02-14", reason: "r", notes: "", lines: [{ itemId: c.itemA, quantity: "3", condition: "sellable" }] } as never); postSalesReturn(x.id); }));
  check("TA-09-03-01", "double post of same return is a no-op", 97, (() => { tryCode(() => postSalesReturn(r1.id)); return getStockQty(c.wh, c.itemA); })());
  // return on cash invoice: no refund voucher (CD-05) -> credit surplus
  const b = createSalesInvoice(inv(c, { paymentMethod: "cash", lines: [line(c.itemB, 2, 50)] })); postSalesInvoice(b.id);
  const cash0 = getCashboxById("cb-main")!.balance;
  const r3 = createSalesReturn({ invoiceId: b.id, warehouseId: c.wh, returnDate: "2026-02-14", reason: "r", notes: "", lines: [{ itemId: c.itemB, quantity: "1", condition: "sellable" }] } as never); postSalesReturn(r3.id);
  check("TA-09-03-05", "cash-invoice return: cash unchanged (refund policy CD-05)", cash0, getCashboxById("cb-main")!.balance);
  const prof = buildCustomerProfile(c.cust, { asOf: "2026-02-20" });
  info("TA-09-03-05", "profile credit surplus after cash return", prof.creditSurplus);
}

// ---- Customer profile (TA-08) ----
{
  const c = setup({ cashUsd: 100 });
  const a = createSalesInvoice(inv(c, { invoiceDate: "2026-02-01", lines: [line(c.itemA, 2, 50)] })); postSalesInvoice(a.id); // 100
  const e = createSalesInvoice(inv(c, { invoiceDate: "2026-02-03", currency: "EGP", lines: [line(c.itemB, 1, 970)] })); postSalesInvoice(e.id); // 970 EGP
  const r = createReceiptPayment(rcpt(c, 30, { salesInvoiceId: a.id, documentDate: "2026-02-05" })); postReceiptPayment(r.id);
  const ret = createSalesReturn({ invoiceId: a.id, warehouseId: c.wh, returnDate: "2026-02-07", reason: "r", notes: "", lines: [{ itemId: c.itemA, quantity: "1", condition: "sellable" }] } as never); postSalesReturn(ret.id);
  // cancelled invoice whose receipt was voided first
  const x = createSalesInvoice(inv(c, { invoiceDate: "2026-02-08", lines: [line(c.itemC, 1, 20)] })); postSalesInvoice(x.id);
  const rx = createReceiptPayment(rcpt(c, 20, { salesInvoiceId: x.id, documentDate: "2026-02-08" })); postReceiptPayment(rx.id);
  voidReceiptPayment(rx.id); cancelSalesInvoice(x.id);
  const p = buildCustomerProfile(c.cust, { asOf: "2026-02-20" });
  // Hand: USD outstanding 100-30-50 = 20 ; EGP 970 ; lastTransaction 2026-02-08 (latest doc) or 02-07 if cancelled ignored
  check("TA-08-04.a", "profile outstanding split USD 20 / EGP 970", { USD: 20, EGP: 970 }, { USD: Math.round(p.outstanding.USD * 100) / 100, EGP: p.outstanding.EGP });
  check("TA-08-03.b", "profile invoices: posted only (2), cancelled excluded", 2, p.invoices.length);
  check("TA-08-03.c", "payments tab excludes the voided receipt (1 receipt)", 1, p.receipts.length);
  check("TA-08-03.d", "returns tab 1 with credit 50", [1, 50], [p.returns.length, (p.returns[0] as any)?.credit ?? (p.returns[0] as any)?.amount]);
  check("TA-08-03.a", "purchased items: A qty 2 returned 1, B qty 1", [[c.itemA, 2, 1], [c.itemB, 1, 0]], p.items.map((i) => [i.itemId, i.quantity, i.returnedQty]).sort((m, n) => String(m[0]).localeCompare(String(n[0]))));
  check("TA-08-04.b", "last transaction date = 2026-02-07 (last posted doc; cancelled/void excluded)", "2026-02-07", p.lastTransaction);
  info("TA-08-04.b", "lastTransaction actual", p.lastTransaction);
  const acts = listClientActivity().filter((ev: any) => ev.entityType !== "customer");
  info("TA-08-05.b", "activity entity types logged for this customer's documents", [...new Set(acts.map((ev: any) => ev.entityType))]);
  // B5: unlinked receipt vs invoice open amount
  const u = createReceiptPayment(rcpt(c, 20, { documentDate: "2026-02-10" })); postReceiptPayment(u.id);
  check("B5/BP-02", "invoice open amount = customer AR after unlinked 20 (0)", buildCustomerHistorySummary(c.cust).outstandingUsd, salesInvoiceReceiptOutstanding(a.id));
  info("B5/BP-02", "invoice open vs AR", { invoiceOpen: salesInvoiceReceiptOutstanding(a.id), ar: buildCustomerHistorySummary(c.cust).outstandingUsd });
  // AM-16 aging = balance; credit invoice not overdue 1 day after issue
  const ag = listArAgingRows("2026-02-20").filter((r) => r.customerId === c.cust && r.currency === "USD").reduce((s, r) => s + r.outstandingAmount, 0);
  check("AM-16", "AR aging USD total = AR balance (0 after unlinked)", buildCustomerHistorySummary(c.cust).outstandingUsd, ag);
}
summary();
