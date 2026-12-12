// J3 Sales return -> stock restoration -> financial credit -> customer statement (adapted from prior B4)
// UI trace: sales-returns components -> createSalesReturn/postSalesReturn/cancelSalesReturn/rejectSalesReturn (sales-returns-store).
import { setDay } from "./setup";
import { check, expectThrow, info, report, blocked } from "./lib";
import { getCashboxById } from "@/lib/cashboxes-store";
import { buildSalesReturnsHub } from "@/lib/sales-returns-hub";
import { fx, warehouse, item, customer, cashbox, bank } from "./common";
import { receiveStock, getStockQty, listStockMovements } from "@/lib/inventory-stock-store";
import { createSalesInvoice, postSalesInvoice, cancelSalesInvoice } from "@/lib/sales-invoices-store";
import { createSalesReturn, postSalesReturn, eligibleReturnQty, cancelSalesReturn, rejectSalesReturn, salesReturnFinancialCredit, getSalesReturnById } from "@/lib/sales-returns-store";
import { createReceiptPayment, postReceiptPayment, salesInvoiceReceiptOutstanding } from "@/lib/receipts-payments-store";
import { buildCustomerHistorySummary, listArAgingRows } from "@/lib/customer-ar";
import { buildCustomerBalanceRows } from "@/lib/finance-balances";
import { buildPartyStatement } from "@/lib/financial-reports-hub";
import { buildCustomerStatement } from "@/lib/customers-hub";
import { buildSalesReport, customerReceivable } from "@/lib/sales-reports-hub";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";
import { buildProfitReport } from "@/lib/profit-reports-hub";

setDay("2026-11-01");
fx(50, "2026-11-01");
const W = warehouse("WH-B4");
const K = item("ITM-B4-K", 12, 30);
const L = item("ITM-B4-L", 20, 50);
const C = customer("CUS-B4");
const cbU = cashbox("CB-B4-USD", "USD", 0);
receiveStock({ warehouseId: W.id, itemId: K.id, qty: 20, reason: "s", type: "receipt", operationId: "b4-1" });
receiveStock({ warehouseId: W.id, itemId: L.id, qty: 10, reason: "s", type: "receipt", operationId: "b4-2" });

setDay("2026-11-02");
const draftInv = createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-02", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: K.id, quantity: "10", unitPrice: "30", discount: "30" }, { itemId: L.id, quantity: "4", unitPrice: "50", discount: "0" }] } as any);
expectThrow("return against draft invoice refused", () => createSalesReturn({ invoiceId: draftInv.id, warehouseId: W.id, returnDate: "2026-11-02", reason: "x", notes: "", lines: [{ itemId: K.id, quantity: "1", condition: "sellable" }] } as any), "invoice-not-posted");
const inv = postSalesInvoice(draftInv.id);
check("invoice posted: K 10, L 6", "10/6", `${getStockQty(W.id, K.id)}/${getStockQty(W.id, L.id)}`);
setDay("2026-11-03");
postReceiptPayment(createReceiptPayment({ type: "receipt", partyType: "customer", partyId: C.id, funding: "cashbox", cashboxId: cbU.id, bankAccountId: "", amount: "100", currency: "USD", documentDate: "2026-11-03", notes: "", salesInvoiceId: inv.id } as any).id);
check("outstanding after 100 receipt: 470−100 = 370", 370, salesInvoiceReceiptOutstanding(inv.id));
check("eligibility K = 10", 10, eligibleReturnQty(inv.id, K.id));
expectThrow("return item not on invoice refused", () => createSalesReturn({ invoiceId: inv.id, warehouseId: W.id, returnDate: "2026-11-04", reason: "x", notes: "", lines: [{ itemId: "item-001", quantity: "1", condition: "sellable" }] } as any));

// partial return
setDay("2026-11-04");
const r1 = createSalesReturn({ invoiceId: inv.id, warehouseId: W.id, returnDate: "2026-11-04", reason: "partial", notes: "", lines: [{ itemId: K.id, quantity: "4", condition: "sellable" }] } as any);
check("draft return no stock effect", 10, getStockQty(W.id, K.id));
check("credit preview 4 × (300−30)/10 = 108", 108, salesReturnFinancialCredit(r1)!.amount);
postSalesReturn(r1.id);
postSalesReturn(r1.id);
check("post partial return: K restocked once → 14", 14, getStockQty(W.id, K.id));
check("eligibility K now 6", 6, eligibleReturnQty(inv.id, K.id));
check("outstanding 370−108 = 262", 262, salesInvoiceReceiptOutstanding(inv.id));
expectThrow("over-return K 7 > 6 refused", () => createSalesReturn({ invoiceId: inv.id, warehouseId: W.id, returnDate: "2026-11-05", reason: "x", notes: "", lines: [{ itemId: K.id, quantity: "7", condition: "sellable" }] } as any), "exceeds-eligible");
// two concurrent drafts for the remainder
const dA = createSalesReturn({ invoiceId: inv.id, warehouseId: W.id, returnDate: "2026-11-05", reason: "rest", notes: "", lines: [{ itemId: K.id, quantity: "6", condition: "sellable" }, { itemId: L.id, quantity: "4", condition: "damaged" }] } as any);
const dB = createSalesReturn({ invoiceId: inv.id, warehouseId: W.id, returnDate: "2026-11-05", reason: "dup", notes: "", lines: [{ itemId: K.id, quantity: "6", condition: "sellable" }] } as any);
setDay("2026-11-05");
postSalesReturn(dA.id);
expectThrow("second concurrent draft for same remainder refused at post", () => postSalesReturn(dB.id), "exceeds-eligible");
check("full remainder: K back to 20 (sellable), L stays 6 (damaged not restocked)", "20/6", `${getStockQty(W.id, K.id)}/${getStockQty(W.id, L.id)}`);
check("restock movements for return dA: exactly 1 (K only)", 1, listStockMovements().filter((m) => m.referenceType === "sales-return" && m.referenceId === dA.id).length);
check("eligibility K 0 / L 0", "0/0", `${eligibleReturnQty(inv.id, K.id)}/${eligibleReturnQty(inv.id, L.id)}`);
check("return dA credit 6×27 + 4×50 = 362", 362, getSalesReturnById(dA.id)!.financialCreditAmount);
check("invoice receipt outstanding 0", 0, salesInvoiceReceiptOutstanding(inv.id));
expectThrow("reject posted return refused", () => rejectSalesReturn(dA.id), "not-draft");
expectThrow("cancel posted return refused", () => cancelSalesReturn(dA.id), "posted-locked");
cancelSalesReturn(dB.id);
check("cancel draft return ok", "cancelled", getSalesReturnById(dB.id)!.status);

// customer credit / refund
const sum = buildCustomerHistorySummary(C.id);
check("AR outstanding USD 0", 0, sum.outstandingUsd);
const row = buildCustomerBalanceRows().find((r) => r.customerId === C.id)!;
check("customer credit surplus USD 100 (paid 100, everything returned)", 100, row.creditSurplusUsd);
const st = buildPartyStatement("customer", C.id, "USD", { from: "2026-11-01", to: "2026-11-30" });
check("statement debits 470", 470, st.debits);
check("statement credits 100 + 108 + 362 = 570", 570, st.credits);
check("statement closing −100 (credit owed to customer)", -100, st.closing);
const hub = buildCustomerStatement(C.id, { from: "2026-11-01", to: "2026-11-30" });
check("customers-hub statement closing −100", -100, hub.find((c: any) => c.currency === "USD")?.closing);
check("AR aging rows for customer: none", 0, listArAgingRows("2026-11-30").filter((r) => r.customerId === C.id).length);
const recv = customerReceivable(C.id, { from: "2026-11-01", to: "2026-11-30", currency: "USD" });
check("sales-hub customerReceivable outstanding 0", 0, recv.outstanding);
info("refund of customer credit", "no customer-refund voucher type in receipts-payments-store (UI maps receipt→customer, payment→supplier); finance-balances note: cash refund of surplus out of Annex §10.3 scope");

// cancel-after-return
expectThrow("cancel invoice with posted returns refused", () => cancelSalesInvoice(inv.id), "cancel-has-returns");
check("cancel refusal leaves stock K 20", 20, getStockQty(W.id, K.id));

// reports
const sr = buildSalesReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD", customerId: C.id });
check("sales report invoiceNet 470", 470, sr.totals.invoiceNet);
check("sales report returns 470", 470, sr.totals.returns);
check("sales report netSales 0", 0, sr.totals.netSales);
check("sales report unitsReturned 14", 14, sr.totals.unitsReturned);
check("sales report returnDocCount 2", 2, sr.totals.returnDocCount);
check("sales report cogs: sold (10×12+4×20) − sellable returned 10×12 = 80", 80, sr.totals.cogs, "damaged returns keep cost (goods not restocked)");
const kp = buildDashboardKpis({ preset: "custom", start: new Date("2026-11-01T00:00:00"), end: new Date("2026-11-30T23:59:59") } as any);
check("dashboard total-sales 0 EGP after full return", 0, kp.find((x) => x.id === "total-sales")!.value);
check("dashboard gross-profit = 0 − 80×50 = −4000", -4000, kp.find((x) => x.id === "gross-profit")!.value);
const pr = buildProfitReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD", customerId: C.id } as any);
info("profit-reports-hub totals", JSON.stringify(pr.totals).slice(0, 500));
check("profit hub revenue (net) 0", 0, (pr.totals as any).netSales ?? (pr.totals as any).revenue);
check("profit hub grossProfit −80", -80, (pr.totals as any).grossProfit);

// EGP invoice + return (second currency)
setDay("2026-11-06");
const invE = postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-06", paymentMethod: "credit", currency: "EGP", notes: "", lines: [{ itemId: K.id, quantity: "2", unitPrice: "1500", discount: "0" }] } as any).id);
const rE = createSalesReturn({ invoiceId: invE.id, warehouseId: W.id, returnDate: "2026-11-07", reason: "x", notes: "", lines: [{ itemId: K.id, quantity: "1", condition: "sellable" }] } as any);
postSalesReturn(rE.id);
check("EGP return credit in EGP 1500", "1500 EGP", `${getSalesReturnById(rE.id)!.financialCreditAmount} ${getSalesReturnById(rE.id)!.financialCurrency}`);
const stE = buildPartyStatement("customer", C.id, "EGP", { from: "2026-11-01", to: "2026-11-30" });
check("EGP statement closing 1500 (USD credit −100 not netted)", 1500, stE.closing);
check("USD statement still −100", -100, buildPartyStatement("customer", C.id, "USD").closing);
const sum2 = buildCustomerHistorySummary(C.id);
check("AR summary outstanding EGP 1500 / USD 0", "1500/0", `${sum2.outstandingEgp}/${sum2.outstandingUsd}`);
info("AR summary blended outstanding field (UI uses split fields)", sum2.outstanding);
// cash invoice return: financial effect for a fully-paid cash sale
setDay("2026-11-08");
const cbE = cashbox("CB-J3-EGP", "EGP", 0);
const invC = postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-08", paymentMethod: "cash", currency: "USD", notes: "", lines: [{ itemId: L.id, quantity: "2", unitPrice: "50", discount: "0" }] } as any).id);
check("cash sale settled: cashbox USD +100", 200, getCashboxById(cbU.id)!.balance);
const rC = createSalesReturn({ invoiceId: invC.id, warehouseId: W.id, returnDate: "2026-11-08", reason: "x", notes: "", lines: [{ itemId: L.id, quantity: "1", condition: "sellable" }] } as any);
postSalesReturn(rC.id);
check("cash-sale return: L restocked (6-2+1 = 5)", 5, getStockQty(W.id, L.id));
check("cash-sale return credit 50 USD recorded", 50, getSalesReturnById(rC.id)!.financialCreditAmount);
blocked("cash-sale return: cash refunded from cashbox (or credit note per policy)", "CD-05", "refund or explicit credit policy", `cashbox USD unchanged ${getCashboxById(cbU.id)!.balance}; customer USD credit ${buildCustomerBalanceRows().find((r) => r.customerId === C.id)!.creditSurplusUsd}`, "no customer-refund voucher; cash-refund policy pending CD-05");
check("statement USD closing -150 (prior -100 credit + 50 return credit on a paid cash sale)", -150, buildPartyStatement("customer", C.id, "USD").closing);
blocked("damaged return goes to quarantine / damaged stock", "CD-06", "damaged stock handling per policy", `L damaged units not restocked; no quarantine location`, "damaged/quarantine returns pending CD-06");
const rh = buildSalesReturnsHub({ from: "2026-11-01", to: "2026-11-30" });
check("returns hub: posted units 16 / restocked 12 / not restocked 4", "16/12/4", `${rh.totals.postedUnits}/${rh.totals.restockedUnits}/${rh.totals.notRestockedUnits}`);
check("returns hub: credit USD 520 / EGP 1500", "520/1500", `${rh.totals.creditByCurrency.USD}/${rh.totals.creditByCurrency.EGP}`);
check("returns hub: creditUsd equivalent 520 + 1500/50 = 550", 550, rh.totals.creditUsd);
check("returns hub: cancelled drafts 1", 1, rh.totals.byStatus.cancelled);
report("J3");
