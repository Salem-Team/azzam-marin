// J2 Sales: quotation -> sales invoice -> stock issue -> receipt -> customer balance (adapted from prior B3)
// UI trace: quotation-form-dialog / quotation details -> quotations-store; sales-invoice-form-dialog -> createSalesInvoice/postSalesInvoice;
//           receipts-payments-directory.tsx:437/881 createReceiptPayment/postReceiptPayment.
import { setDay } from "./setup";
import { check, expectThrow, info, report, tryRun, blocked } from "./lib";
import { markQuotationRejected, expireQuotationIfPast } from "@/lib/quotations-store";
import { listSalesInvoices } from "@/lib/sales-invoices-store";
import { fx, warehouse, item, customer, cashbox, bank } from "./common";
import { receiveStock, getStockQty } from "@/lib/inventory-stock-store";
import { createQuotation, markQuotationSent, markQuotationAccepted, convertAcceptedQuotationToInvoice, getQuotationById } from "@/lib/quotations-store";
import { createSalesInvoice, postSalesInvoice, cancelSalesInvoice, getSalesInvoiceById } from "@/lib/sales-invoices-store";
import { createReceiptPayment, postReceiptPayment, salesInvoiceReceiptOutstanding, getReceiptPaymentById, listReceiptsPayments } from "@/lib/receipts-payments-store";
import { getCashboxById, updateCashbox } from "@/lib/cashboxes-store";
import { getBankAccountById } from "@/lib/bank-accounts-store";
import { buildCustomerHistorySummary, listArAgingRows } from "@/lib/customer-ar";
import { buildCustomerBalanceRows } from "@/lib/finance-balances";
import { buildPartyStatement, buildAgingReport } from "@/lib/financial-reports-hub";
import { buildCustomerStatement } from "@/lib/customers-hub";
import { buildSalesReport, customerReceivable } from "@/lib/sales-reports-hub";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";
import { listLowStockRows } from "@/lib/inventory-low-stock";
import { listItems } from "@/lib/items-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import { listBankAccounts } from "@/lib/bank-accounts-store";

function receipt(cusId: string, invId: string | undefined, amount: number, currency: "USD" | "EGP", via: { cashboxId?: string; bankAccountId?: string }, date: string) {
  const d = createReceiptPayment({ type: "receipt", partyType: "customer", partyId: cusId, funding: via.cashboxId ? "cashbox" : "bank", cashboxId: via.cashboxId ?? "", bankAccountId: via.bankAccountId ?? "", amount: String(amount), currency, documentDate: date, notes: "", salesInvoiceId: invId } as any);
  return postReceiptPayment(d.id);
}

setDay("2026-11-01");
fx(50, "2026-11-01");
const WS = warehouse("WH-B3");
const K1 = item("ITM-B3-K1", 10, 25, 5);
const K2 = item("ITM-B3-K2", 40, 100, 2);
const C = customer("CUS-B3");
const cbU = cashbox("CB-B3-USD", "USD", 0);
const bkE = bank("BK-B3-EGP", "EGP", 0);
receiveStock({ warehouseId: WS.id, itemId: K1.id, qty: 30, reason: "stock", type: "receipt", operationId: "b3-r1" });
receiveStock({ warehouseId: WS.id, itemId: K2.id, qty: 10, reason: "stock", type: "receipt", operationId: "b3-r2" });

setDay("2026-11-02");
const q = createQuotation({ customerId: C.id, quoteDate: "2026-11-02", validUntil: "2026-11-30", currency: "USD", notes: "", lines: [{ itemId: K1.id, quantity: "4", unitPrice: "25", discount: "10" }, { itemId: K2.id, quantity: "2", unitPrice: "100", discount: "0" }] });
expectThrow("convert non-accepted (draft) quotation refused", () => convertAcceptedQuotationToInvoice(q.id, { warehouseId: WS.id, paymentMethod: "credit" } as any), "not-accepted");
expectThrow("quotation line discount 200 > line 100 refused (NEW-04)", () => createQuotation({ customerId: C.id, quoteDate: "2026-11-02", validUntil: "2026-11-30", currency: "USD", notes: "", lines: [{ itemId: K1.id, quantity: "4", unitPrice: "25", discount: "200" }] }), "invalid-discount");
expectThrow("invoice line discount > line refused (NEW-04)", () => createSalesInvoice({ customerId: C.id, warehouseId: WS.id, invoiceDate: "2026-11-02", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: K1.id, quantity: "1", unitPrice: "25", discount: "30" }] } as any), "invalid-discount");
const qRej = createQuotation({ customerId: C.id, quoteDate: "2026-11-02", validUntil: "2026-11-30", currency: "USD", notes: "", lines: [{ itemId: K1.id, quantity: "1", unitPrice: "25", discount: "0" }] });
markQuotationSent(qRej.id); markQuotationRejected(qRej.id);
expectThrow("convert rejected quotation refused", () => convertAcceptedQuotationToInvoice(qRej.id, { warehouseId: WS.id, paymentMethod: "credit" } as any), "not-accepted");
const qExp = createQuotation({ customerId: C.id, quoteDate: "2026-11-01", validUntil: "2026-11-01", currency: "USD", notes: "", lines: [{ itemId: K1.id, quantity: "1", unitPrice: "25", discount: "0" }] });

check("quotation past validity expires", "expired", expireQuotationIfPast(qExp.id, "2026-11-02").status);
check("quotation has no stock effect (K1 30)", 30, getStockQty(WS.id, K1.id));
markQuotationSent(q.id); markQuotationAccepted(q.id);
setDay("2026-11-03");
const { invoice: si1d } = convertAcceptedQuotationToInvoice(q.id, { warehouseId: WS.id, paymentMethod: "credit" } as any);
const again = convertAcceptedQuotationToInvoice(q.id, { warehouseId: WS.id, paymentMethod: "credit" } as any);
check("double convert returns same invoice", si1d.id, again.invoice.id);
check("converted invoice is draft", "draft", si1d.status);
check("converted invoice currency USD", "USD", si1d.currency);
check("converted invoice date = conversion day", "2026-11-03", si1d.invoiceDate);
check("draft invoice no stock effect", 30, getStockQty(WS.id, K1.id));
const si1 = postSalesInvoice(si1d.id);
check("post SI1: K1 30−4 = 26", 26, getStockQty(WS.id, K1.id));
check("post SI1: K2 10−2 = 8", 8, getStockQty(WS.id, K2.id));
postSalesInvoice(si1.id);
check("double post SI1 idempotent (K1 26)", 26, getStockQty(WS.id, K1.id));
check("SI1 receivable outstanding 290", 290, salesInvoiceReceiptOutstanding(si1.id));

// partial receipt + negatives
setDay("2026-11-05");
expectThrow("EGP receipt on USD invoice refused", () => receipt(C.id, si1.id, 50, "EGP", { bankAccountId: bkE.id }, "2026-11-05"), "invoice-currency-mismatch");
expectThrow("receipt over outstanding (300 > 290) refused", () => receipt(C.id, si1.id, 300, "USD", { cashboxId: cbU.id }, "2026-11-05"), "overpayment");
const r1 = receipt(C.id, si1.id, 100, "USD", { cashboxId: cbU.id }, "2026-11-05");
postReceiptPayment(r1.id);
check("partial receipt: outstanding 190", 190, salesInvoiceReceiptOutstanding(si1.id));
check("partial receipt: cashbox USD +100", 100, getCashboxById(cbU.id)!.balance);

// EGP credit invoice + full receipt
setDay("2026-11-06");
const si2 = postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: WS.id, invoiceDate: "2026-11-06", paymentMethod: "credit", currency: "EGP", notes: "", lines: [{ itemId: K1.id, quantity: "2", unitPrice: "1500", discount: "0" }] } as any).id);
check("post SI2 (EGP): K1 24", 24, getStockQty(WS.id, K1.id));
receipt(C.id, si2.id, 3000, "EGP", { bankAccountId: bkE.id }, "2026-11-07");
check("SI2 settled outstanding 0", 0, salesInvoiceReceiptOutstanding(si2.id));
check("bank EGP +3000", 3000, getBankAccountById(bkE.id)!.balance);
expectThrow("receipt on settled invoice refused", () => receipt(C.id, si2.id, 1, "EGP", { bankAccountId: bkE.id }, "2026-11-07"), "invoice-already-settled");

// cash sale (auto settlement) then cancel
setDay("2026-11-08");
const si3 = postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: WS.id, invoiceDate: "2026-11-08", paymentMethod: "cash", currency: "USD", notes: "", lines: [{ itemId: K2.id, quantity: "1", unitPrice: "100", discount: "0" }] } as any).id);
check("cash sale: settlement receipt created", true, Boolean(si3.settlementReceiptId));
check("cash sale: cashbox USD 200", 200, getCashboxById(cbU.id)!.balance);
check("cash sale: K2 7", 7, getStockQty(WS.id, K2.id));
// oversell
const si4 = createSalesInvoice({ customerId: C.id, warehouseId: WS.id, invoiceDate: "2026-11-08", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: K2.id, quantity: "100", unitPrice: "100", discount: "0" }] } as any);
expectThrow("oversell 100 > 7 refused", () => postSalesInvoice(si4.id), "insufficient-stock");
check("oversell leaves K2 7 and SI4 draft", "7/draft", `${getStockQty(WS.id, K2.id)}/${getSalesInvoiceById(si4.id)!.status}`);
// EGP cash sale: settles into an active EGP cashbox (seed MAIN-EGP exists in real workspace)
const si5 = createSalesInvoice({ customerId: C.id, warehouseId: WS.id, invoiceDate: "2026-11-08", paymentMethod: "cash", currency: "EGP", notes: "", lines: [{ itemId: K1.id, quantity: "1", unitPrice: "1000", discount: "0" }] } as any);
const si5p = postSalesInvoice(si5.id);
const v5 = getReceiptPaymentById(si5p.settlementReceiptId!)!;
const box5 = getCashboxById(v5.cashboxId!)!;
check("EGP cash sale settles into an EGP cashbox", "EGP", box5.currency);
info("EGP cash sale auto-picked cashbox (no user choice)", box5.code);
cancelSalesInvoice(si5.id);
check("cancel EGP cash sale restores K1 24", 24, getStockQty(WS.id, K1.id));
// negative: no active EGP cashbox -> must refuse, never settle EGP into USD box
for (const b of listCashboxes()) if (b.currency === "EGP") updateCashbox(b.id, { nameEn: b.nameEn, nameAr: b.nameAr, status: "inactive" } as any);
const si6 = createSalesInvoice({ customerId: C.id, warehouseId: WS.id, invoiceDate: "2026-11-08", paymentMethod: "cash", currency: "EGP", notes: "", lines: [{ itemId: K1.id, quantity: "1", unitPrice: "1000", discount: "0" }] } as any);
const r6 = (() => { try { postSalesInvoice(si6.id); return "posted"; } catch (e: any) { return `refused ${e.code}`; } })();
check("EGP cash sale with only USD cashbox active: refused; stock & USD cash unchanged", "refused/24/200", `${r6.startsWith("refused") ? "refused" : r6}/${getStockQty(WS.id, K1.id)}/${getCashboxById(cbU.id)!.balance}`);
info("refusal code", r6);
const orphan = listReceiptsPayments().filter((v) => v.status === "draft" && (v.notes ?? "").includes(si6.number));
check("failed cash-sale post leaves no orphan draft settlement voucher", 0, orphan.length, "sales-invoices-store settlePostedInvoice: createReceiptPayment draft is left when postReceiptPayment throws");
for (const b of listCashboxes()) if (b.currency === "EGP") updateCashbox(b.id, { nameEn: b.nameEn, nameAr: b.nameAr, status: "active" } as any);
cancelSalesInvoice(si6.id);
expectThrow("cancel SI1 with partial receipt refused", () => cancelSalesInvoice(si1.id), "cancel-has-receipts");
setDay("2026-11-09");
cancelSalesInvoice(si3.id);
check("cancel cash sale: K2 restored to 8", 8, getStockQty(WS.id, K2.id));
check("cancel cash sale: settlement voided, cashbox back to 100", 100, getCashboxById(cbU.id)!.balance);
check("cancel cash sale: voucher void", "void", getReceiptPaymentById(si3.settlementReceiptId!)!.status);
expectThrow("post cancelled invoice refused", () => postSalesInvoice(si3.id), "cancelled");

// bank-transfer sale (Annex 01 9.2) — settles into an active bank of invoice currency
setDay("2026-11-09");
const bkU = bank("BK-J2-USD", "USD", 0);
const si7 = postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: WS.id, invoiceDate: "2026-11-09", paymentMethod: "bank_transfer", currency: "USD", notes: "", lines: [{ itemId: K1.id, quantity: "1", unitPrice: "25", discount: "0" }] } as any).id);
const v7 = getReceiptPaymentById(si7.settlementReceiptId!)!;
check("bank-transfer sale: settles into a USD bank, invoice outstanding 0", "USD/0", `${getBankAccountById(v7.bankAccountId!)?.currency}/${salesInvoiceReceiptOutstanding(si7.id)}`);
info("bank-transfer sale bank picked (no user choice in store; first active bank of currency)", getBankAccountById(v7.bankAccountId!)?.code);
const bankBal7 = getBankAccountById(v7.bankAccountId!)!.balance;
cancelSalesInvoice(si7.id);
check("cancel bank-transfer sale: stock K1 back 24, bank -25, voucher void", `24/${bankBal7 - 25}/void`, `${getStockQty(WS.id, K1.id)}/${getBankAccountById(v7.bankAccountId!)!.balance}/${getReceiptPaymentById(v7.id)!.status}`);
// document numbers: unique, max+1 (AM-38)
const nums = listSalesInvoices().map((i) => i.number);
check("sales invoice numbers unique", nums.length, new Set(nums).size);

// customer statements / AR
const sum = buildCustomerHistorySummary(C.id);
check("AR summary outstandingUsd 190", 190, sum.outstandingUsd);
check("AR summary outstandingEgp 0", 0, sum.outstandingEgp);
const row = buildCustomerBalanceRows().find((r) => r.customerId === C.id)!;
check("customer balance rows USD/EGP outstanding 190/0", "190/0", `${row.outstandingUsd}/${row.outstandingEgp}`);
const stU = buildPartyStatement("customer", C.id, "USD", { from: "2026-11-01", to: "2026-11-30" });
check("statement USD debits 290", 290, stU.debits);
check("statement USD credits 100", 100, stU.credits);
check("statement USD closing 190", 190, stU.closing);
const stE = buildPartyStatement("customer", C.id, "EGP", { from: "2026-11-01", to: "2026-11-30" });
check("statement EGP closing 0 (3000−3000)", 0, stE.closing);
const hubSt = buildCustomerStatement(C.id, { from: "2026-11-01", to: "2026-11-30" });
check("customers-hub statement USD closing 190", 190, hubSt.find((c: any) => c.currency === "USD")?.closing);
const stP = buildPartyStatement("customer", C.id, "USD", { from: "2026-11-04", to: "2026-11-30" });
check("statement period opening 290 (before 11-04)", 290, stP.opening);
const aging = listArAgingRows("2026-11-30").filter((r) => r.customerId === C.id);
check("AR aging: one USD row 190", "USD:190", aging.map((r) => `${r.currency}:${r.outstandingAmount}`).join(","));
const agR = buildAgingReport("ar", "2026-11-30", "USD");
check("AR aging report USD total includes 190", true, JSON.stringify(agR).includes("190"));

// sales reports
const sr = buildSalesReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD", customerId: C.id });
check("sales report invoiceNet (USD view) 290 + 3000/50 = 350", 350, sr.totals.invoiceNet);
check("sales report gross 300 + 60 = 360", 360, sr.totals.gross);
check("sales report discounts 10", 10, sr.totals.discounts);
check("sales report netSales 350", 350, sr.totals.netSales);
check("sales report unitsSold 8", 8, sr.totals.unitsSold);
check("sales report invoiceCount 2", 2, sr.totals.invoiceCount);
check("sales report cogs (catalog cost) 4×10+2×40+2×10 = 140", 140, sr.totals.cogs);
check("sales report grossProfit 210", 210, sr.totals.grossProfit);
check("sales report cancelledCount 4 (SI3, SI5, SI6, SI7)", 4, sr.cancelledCount);
check("sales report draftCount 1 (SI4)", 1, sr.draftCount);
const srE = buildSalesReport({ from: "2026-11-01", to: "2026-11-30", currency: "EGP", customerId: C.id });
check("sales report (EGP view) netSales 290×50 + 3000 = 17500", 17500, srE.totals.netSales);
const recv = customerReceivable(C.id, { from: "2026-11-01", to: "2026-11-30", currency: "USD" });
check("sales-reports-hub customerReceivable USD outstanding 190", 190, recv.outstanding);
check("sales-reports-hub collectedInPeriod USD view 100 + 3000/50 = 160", 160, recv.collectedInPeriod);

// dashboard KPIs
const kpis = buildDashboardKpis({ preset: "custom", start: new Date("2026-11-01T00:00:00"), end: new Date("2026-11-30T23:59:59") } as any);
const k = (id: string) => kpis.find((x) => x.id === id)?.value;
check("dashboard total-sales (EGP) 17500", 17500, k("total-sales"));
check("dashboard gross-profit (EGP) 17500 − 140×50 = 10500", 10500, k("gross-profit"));
const liq = listCashboxes().filter((c) => c.status === "active").reduce((s, c) => s + (c.currency === "EGP" ? c.balance : c.balance * 50), 0) + listBankAccounts().filter((b) => b.status === "active").reduce((s, b) => s + (b.currency === "EGP" ? b.balance : b.balance * 50), 0);
check("dashboard liquidity (EGP) = 100×50 + 3000 = 8000", liq, k("liquidity"));
const mine = [K1, K2].filter((i) => getStockQty(WS.id, i.id) < i.minStock).length;
const seedShort = listLowStockRows().filter((r) => !r.itemCode.startsWith("ITM-B3")).length;
check("dashboard shortages counts only items the user created (0 short)", mine, k("shortages"), `seed catalog items counted: ${seedShort}`);
check("dashboard inventory-value (EGP) = (K1×10 + K2×40)×50", (getStockQty(WS.id, K1.id) * 10 + getStockQty(WS.id, K2.id) * 40) * 50, k("inventory-value"));
report("J2");
