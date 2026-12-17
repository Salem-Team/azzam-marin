// J7 Customer & supplier payments -> allocation (invoice link or FIFO) -> statements -> aging (+ treasury effects)
// UI trace: receipts-payments-directory.tsx:437/881/1368 create/post/void; supplier-payment-dialog.tsx:196/209;
//           voucher-details.tsx:143/158. Allocation model: one voucher links to one invoice, or none (FIFO in aging selectors,
//           voucher-allocation-display.ts). Steps prefixed [A02] are Annex 02 (cash-flow, TA2-CFM) and reported separately.
import { setDay } from "./setup";
import { check, expectThrow, info, report, blocked } from "./lib";
import { fx, customer, supplier, warehouse, item, cashbox, bank } from "./common";
import { receiveStock } from "@/lib/inventory-stock-store";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice, getPurchaseInvoiceById } from "@/lib/purchase-invoices-store";
import { createReceiptPayment, postReceiptPayment, voidReceiptPayment, salesInvoiceReceiptOutstanding } from "@/lib/receipts-payments-store";
import { getCashboxById, listCashboxes } from "@/lib/cashboxes-store";
import { getBankAccountById, listBankAccounts } from "@/lib/bank-accounts-store";
import { getTreasuryAccount, buildAccountStatement, buildArAgingSummary, buildApAgingSummary } from "@/lib/finance-hub";
import { buildCashFlowStatement } from "@/lib/cash-flow-statement";
import { buildPartyStatement, buildAgingReport } from "@/lib/financial-reports-hub";
import { listArAgingRows, buildCustomerHistorySummary } from "@/lib/customer-ar";
import { listApAgingRows } from "@/lib/accounts-payable";
import { buildCustomerBalanceRows, buildSupplierBalanceRows } from "@/lib/finance-balances";
import { buildCustomerStatement } from "@/lib/customers-hub";
import { buildSupplierStatement } from "@/lib/suppliers-hub";
import { customerReceivable } from "@/lib/sales-reports-hub";
import { buildPayables } from "@/lib/purchasing-reports-hub";

const per = (a: string, b: string) => ({ preset: "custom", start: new Date(`${a}T00:00:00`), end: new Date(`${b}T23:59:59.999`) } as any);
function v(type: "receipt" | "payment", partyType: "customer" | "supplier", partyId: string, amount: number, currency: "USD" | "EGP", via: { cashboxId?: string; bankAccountId?: string }, date: string, link?: { salesInvoiceId?: string; purchaseInvoiceId?: string }) {
  const d = createReceiptPayment({ type, partyType, partyId, funding: via.cashboxId ? "cashbox" : "bank", cashboxId: via.cashboxId ?? "", bankAccountId: via.bankAccountId ?? "", amount: String(amount), currency, documentDate: date, notes: "", ...(link ?? {}) } as any);
  return postReceiptPayment(d.id);
}

setDay("2026-11-01");
fx(50, "2026-11-01");
const cbU = cashbox("CB-J7-USD", "USD", 1000);
const cbE = cashbox("CB-J7-EGP", "EGP", 50000);
const bU = bank("BK-J7-USD", "USD", 5000);
const C = customer("CUS-J7"); const S = supplier("SUP-J7");
const W = warehouse("WH-J7"); const I = item("ITM-J7", 10, 50);
receiveStock({ warehouseId: W.id, itemId: I.id, qty: 100, reason: "s", type: "receipt", operationId: "j7-1" });

// ---- customer side ----
setDay("2026-11-02");
const si1 = postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-02", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: I.id, quantity: "10", unitPrice: "50", discount: "0" }] } as any).id);
setDay("2026-11-05");
const si2 = postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-05", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: I.id, quantity: "6", unitPrice: "50", discount: "0" }] } as any).id);
setDay("2026-11-06");
expectThrow("payment voucher to a customer refused (AM-61)", () => v("payment", "customer", C.id, 10, "USD", { cashboxId: cbU.id }, "2026-11-06"), "unsupported-party");
expectThrow("receipt voucher from a supplier refused (AM-61)", () => v("receipt", "supplier", S.id, 10, "USD", { cashboxId: cbU.id }, "2026-11-06"), "unsupported-party");
v("receipt", "customer", C.id, 200, "USD", { bankAccountId: bU.id }, "2026-11-06", { salesInvoiceId: si1.id });
const rUn = v("receipt", "customer", C.id, 400, "USD", { cashboxId: cbU.id }, "2026-11-07");
check("cash / bank effects: cashbox 1400, bank 5200", "1400/5200", `${getCashboxById(cbU.id)!.balance}/${getBankAccountById(bU.id)!.balance}`);
check("AR summary: 800 − 600 = 200", 200, buildCustomerHistorySummary(C.id).outstandingUsd);
const ar = listArAgingRows("2026-11-30").filter((r) => r.customerId === C.id);
check("AR aging after FIFO: SI1 cleared, SI2 200 open", `${si2.number}:200`, ar.map((r) => `${r.invoiceNumber}:${r.outstandingAmount}`).join(","));
check("invoice-level outstanding agrees with AR (SI1 0 + SI2 200)", "0/200", `${salesInvoiceReceiptOutstanding(si1.id)}/${salesInvoiceReceiptOutstanding(si2.id)}`, "receipts-payments-store salesInvoiceReceiptOutstanding counts linked receipts only (shows SI1 300 + SI2 300 = 600 open while AR = 200)");
check("sales-reports-hub customerReceivable = 200", 200, customerReceivable(C.id, { from: "2026-11-01", to: "2026-11-30", currency: "USD" }).outstanding, "counts invoice-linked receipts only");
check("customer balance rows USD 200", 200, buildCustomerBalanceRows().find((r) => r.customerId === C.id)!.outstandingUsd);
const cst = buildPartyStatement("customer", C.id, "USD", { from: "2026-11-01", to: "2026-11-30" });
check("customer statement debits 800 / credits 600 / closing 200", "800/600/200", `${cst.debits}/${cst.credits}/${cst.closing}`);
check("customers-hub statement closing 200", 200, buildCustomerStatement(C.id, { from: "2026-11-01", to: "2026-11-30" }).find((c: any) => c.currency === "USD")?.closing);
const arRep = buildAgingReport("ar", "2026-11-30", "USD");
check("AR aging report: customer total 200", 200, arRep.parties.find((p: any) => p.partyId === C.id)?.total ?? arRep.parties.find((p: any) => p.partyId === C.id)?.outstanding);
const arSum = buildArAgingSummary("2026-11-30");
info("AR aging summary (finance hub)", JSON.stringify(arSum).slice(0, 300));
blocked("AR aging buckets by due date / credit terms", "CD-04", "age from agreed due date", "aged from invoice date (sales invoices have no due date)");
// void the unlinked receipt
setDay("2026-11-08");
voidReceiptPayment(rUn.id);
check("void unlinked receipt: cashbox 1000, AR 600", "1000/600", `${getCashboxById(cbU.id)!.balance}/${buildCustomerHistorySummary(C.id).outstandingUsd}`);
check("statement after void: closing 600", 600, buildPartyStatement("customer", C.id, "USD", { from: "2026-11-01", to: "2026-11-30" }).closing);
expectThrow("re-post voided receipt refused", () => postReceiptPayment(rUn.id), "voided");

// ---- supplier side ----
setDay("2026-11-01");
const pi1 = postPurchaseInvoice(createDirectPurchaseInvoice({ supplierId: S.id, warehouseId: W.id, supplierInvoiceNumber: "S1", invoiceDate: "2026-11-01", dueDate: "2026-11-10", currency: "USD", notes: "", paymentMethod: "credit", cashboxId: "", bankAccountId: "", lines: [{ itemId: I.id, quantity: "100", unitPrice: "10" }] } as any).id);
const pi2 = postPurchaseInvoice(createDirectPurchaseInvoice({ supplierId: S.id, warehouseId: W.id, supplierInvoiceNumber: "S2", invoiceDate: "2026-11-01", dueDate: "2026-12-31", currency: "EGP", notes: "", paymentMethod: "credit", cashboxId: "", bankAccountId: "", lines: [{ itemId: I.id, quantity: "40", unitPrice: "500" }] } as any).id);
setDay("2026-11-09");
v("payment", "supplier", S.id, 400, "USD", { bankAccountId: bU.id }, "2026-11-09", { purchaseInvoiceId: pi1.id });
v("payment", "supplier", S.id, 100, "USD", { cashboxId: cbU.id }, "2026-11-09");
check("treasury: bank 4800, cashbox 900", "4800/900", `${getBankAccountById(bU.id)!.balance}/${getCashboxById(cbU.id)!.balance}`);
expectThrow("payment above cashbox balance refused", () => v("payment", "supplier", S.id, 50001, "EGP", { cashboxId: cbE.id }, "2026-11-09"), "insufficient-funds");
const ap = listApAgingRows("2026-11-30").filter((r) => r.supplierId === S.id).sort((a, b) => a.currency.localeCompare(b.currency));
check("AP aging: EGP 20000 not_due; USD 500 d1_30 (due 11-10)", "EGP:20000:not_due,USD:500:d1_30", ap.map((r) => `${r.currency}:${r.outstandingAmount}:${r.bucket}`).join(","));
check("PI1 linked outstanding 600 vs AP aging 500 (FIFO unlinked 100)", "consistent", getPurchaseInvoiceById(pi1.id)!.outstandingAmount === 500 ? "consistent" : `invoice shows ${getPurchaseInvoiceById(pi1.id)!.outstandingAmount}, aging 500`, "same linked-only vs FIFO split as customers (purchase-invoices-store outstandingAmount)");
const srow = buildSupplierBalanceRows().find((r) => r.supplierId === S.id)!;
check("supplier balance rows USD 500 / EGP 20000", "500/20000", `${srow.outstandingUsd}/${srow.outstandingEgp}`);
const sst = buildPartyStatement("supplier", S.id, "USD", { from: "2026-11-01", to: "2026-11-30" });
check("supplier statement USD debits 1000 / credits 500 / closing 500", "1000/500/500", `${sst.debits}/${sst.credits}/${sst.closing}`);
check("suppliers-hub statement USD 500 / EGP 20000", "500/20000", `${buildSupplierStatement(S.id, { from: "2026-11-01", to: "2026-11-30" }).find((c) => c.currency === "USD")?.closing}/${buildSupplierStatement(S.id, { from: "2026-11-01", to: "2026-11-30" }).find((c) => c.currency === "EGP")?.closing}`);
check("payables report (USD view) 500 + 20000/50 = 900", 900, buildPayables({ currency: "USD", supplierId: S.id }, "2026-11-30").outstanding);
const apRep = buildAgingReport("ap", "2026-11-30", "USD");
check("AP aging report USD supplier total 500", 500, apRep.parties.find((p: any) => p.partyId === S.id)?.total ?? apRep.parties.find((p: any) => p.partyId === S.id)?.outstanding);
info("AP aging summary (finance hub)", JSON.stringify(buildApAgingSummary("2026-11-30")).slice(0, 300));
const over = (() => { try { v("payment", "supplier", S.id, 900, "USD", { bankAccountId: bU.id }, "2026-11-10"); return "accepted"; } catch (e: any) { return `refused ${e.code}`; } })();
blocked("unlinked supplier payment above outstanding (900 > 500)", "CD-03", "forbid or record as advance", over);

// ---- treasury statements (document date) ----
setDay("2026-11-12");
v("receipt", "customer", C.id, 50, "USD", { cashboxId: cbU.id }, "2026-11-03");
const stEarly = buildAccountStatement(getTreasuryAccount("cashbox", cbU.id)!, per("2026-11-01", "2026-11-03"));
check("cashbox statement to 11-03 includes back-dated 11-03 receipt (1000 + 50)", 1050, stEarly.closing, "cash movement `at` = posting wall-clock, not voucher documentDate (AM-41)");
const stAll = buildAccountStatement(getTreasuryAccount("cashbox", cbU.id)!, per("2026-11-01", "2026-11-30"));
check("cashbox statement month closing = live", getCashboxById(cbU.id)!.balance, stAll.closing);
const cf = buildCashFlowStatement(per("2026-11-01", "2026-11-30"));
const usd = cf.byCurrency.find((c) => c.currency === "USD")!;
const liveUsd = listCashboxes().filter((c) => c.currency === "USD").reduce((s, c) => s + c.balance, 0) + listBankAccounts().filter((b) => b.currency === "USD").reduce((s, b) => s + b.balance, 0);
check("[A02] cash-flow USD closing = live USD balances (all accounts)", liveUsd, usd.closing);
check("[A02] cash-flow USD inflows exclude the 6000 opening balances (receipts 650, or 250 net of the void)", "excludes opening", [250, 650].includes(usd.inflows) ? "excludes opening" : `inflows ${usd.inflows}`, "cash-flow-statement classify(): opening-balance movements counted as inflow (AM-26)");
// movement history cap (statement integrity)
setDay("2026-11-20");
const cbX = cashbox("CB-J7-CAP", "USD", 10);
setDay("2026-11-21");
for (let i = 0; i < 505; i++) v("receipt", "customer", C.id, 1, "USD", { cashboxId: cbX.id }, "2026-11-21");
check("cap: balance 515", 515, getCashboxById(cbX.id)!.balance);
check("cap: statement for 11-20 shows opening 10", 10, buildAccountStatement(getTreasuryAccount("cashbox", cbX.id)!, per("2026-11-20", "2026-11-20")).closing, "cashboxes-store keeps the newest 500 movements only");
report("J7");
