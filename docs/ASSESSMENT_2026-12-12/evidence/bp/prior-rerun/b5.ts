import { setDay, setInstant } from "./setup";
import { check, expectThrow, info, report } from "./lib";
import { fx, customer, supplier, warehouse, item, cashbox, bank } from "./common";
import { receiveStock } from "@/lib/inventory-stock-store";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { createReceiptPayment, postReceiptPayment, voidReceiptPayment, salesInvoiceReceiptOutstanding } from "@/lib/receipts-payments-store";
import { getCashboxById } from "@/lib/cashboxes-store";
import { getBankAccountById, transferBetweenBankAccounts } from "@/lib/bank-accounts-store";
import { getTreasuryAccount, buildAccountStatement, buildTreasurySnapshot } from "@/lib/finance-hub";
import { buildCashFlowStatement } from "@/lib/cash-flow-statement";
import { buildCashFlowReport, listTreasuryLedger, buildPartyStatement } from "@/lib/financial-reports-hub";
import { listArAgingRows, buildCustomerHistorySummary } from "@/lib/customer-ar";
import { customerReceivable } from "@/lib/sales-reports-hub";

const per = (a: string, b: string) => ({ preset: "custom", start: new Date(`${a}T00:00:00`), end: new Date(`${b}T23:59:59.999`) } as any);
function voucher(type: "receipt" | "payment", partyId: string, amount: number, currency: "USD" | "EGP", via: { cashboxId?: string; bankAccountId?: string }, date: string, link?: { salesInvoiceId?: string; purchaseInvoiceId?: string }) {
  const d = createReceiptPayment({ type, partyType: type === "receipt" ? "customer" : "supplier", partyId, funding: via.cashboxId ? "cashbox" : "bank", cashboxId: via.cashboxId ?? "", bankAccountId: via.bankAccountId ?? "", amount: String(amount), currency, documentDate: date, notes: "", ...(link ?? {}) } as any);
  return postReceiptPayment(d.id);
}

setDay("2026-11-01");
fx(50, "2026-11-01");
const cbU = cashbox("CB-B5-USD", "USD", 1000);
const cbE = cashbox("CB-B5-EGP", "EGP", 20000);
const bU1 = bank("BK-B5-USD1", "USD", 5000);
const bU2 = bank("BK-B5-USD2", "USD", 0);
const bE = bank("BK-B5-EGP", "EGP", 100000);
check("opening: cashbox USD 1000 with 1 opening movement", "1000/1", `${cbU.balance}/${cbU.movements.length}`);
check("opening: bank EGP 100000", 100000, bE.balance);
const C = customer("CUS-B5"); const S = supplier("SUP-B5");
const W = warehouse("WH-B5"); const I = item("ITM-B5", 10, 50);
receiveStock({ warehouseId: W.id, itemId: I.id, qty: 100, reason: "s", type: "receipt", operationId: "b5-1" });

setDay("2026-11-02");
const si = postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-02", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: I.id, quantity: "10", unitPrice: "50", discount: "0" }] } as any).id);

setDay("2026-11-03");
const rUnl = voucher("receipt", C.id, 300, "USD", { cashboxId: cbU.id }, "2026-11-03");
check("unlinked receipt: cashbox USD 1300", 1300, getCashboxById(cbU.id)!.balance);
const rLnk = voucher("receipt", C.id, 200, "USD", { bankAccountId: bU1.id }, "2026-11-03", { salesInvoiceId: si.id });
check("linked receipt: bank USD1 5200", 5200, getBankAccountById(bU1.id)!.balance);
check("AR summary after 300 unlinked + 200 linked: 0 outstanding", 0, buildCustomerHistorySummary(C.id).outstandingUsd);
check("AR aging after FIFO: no open row", 0, listArAgingRows("2026-11-30").filter((r) => r.customerId === C.id).length);
check("invoice-level outstanding (linked only) — UI invoice view shows 300 unpaid while AR says 0", 0, salesInvoiceReceiptOutstanding(si.id), "receipts-payments-store salesInvoiceReceiptOutstanding ignores unallocated receipts (FIFO used only in aging/summary)");
check("sales-reports-hub customerReceivable consistent with AR (0)", 0, customerReceivable(C.id, { from: "2026-11-01", to: "2026-11-30", currency: "USD" }).outstanding, "sales-reports-hub customerReceivable counts only invoice-linked receipts");

setDay("2026-11-04");
voucher("payment", S.id, 5000, "EGP", { cashboxId: cbE.id }, "2026-11-04");
check("supplier payment: cashbox EGP 15000", 15000, getCashboxById(cbE.id)!.balance);
expectThrow("payment exceeding cashbox balance refused", () => voucher("payment", S.id, 15001, "EGP", { cashboxId: cbE.id }, "2026-11-04"), "insufficient-funds");
expectThrow("USD voucher on EGP cashbox refused", () => voucher("payment", S.id, 10, "USD", { cashboxId: cbE.id }, "2026-11-04"), "currency-mismatch");

setDay("2026-11-05");
transferBetweenBankAccounts({ fromBankAccountId: bU1.id, toBankAccountId: bU2.id, amount: 1000, notes: "move" });
check("bank transfer: USD1 4200 / USD2 1000", "4200/1000", `${getBankAccountById(bU1.id)!.balance}/${getBankAccountById(bU2.id)!.balance}`);
expectThrow("cross-currency bank transfer refused", () => transferBetweenBankAccounts({ fromBankAccountId: bU1.id, toBankAccountId: bE.id, amount: 10 }), "currency-mismatch");
expectThrow("transfer > balance refused", () => transferBetweenBankAccounts({ fromBankAccountId: bU2.id, toBankAccountId: bU1.id, amount: 1000.5 }), "insufficient-funds");
expectThrow("transfer to same account refused", () => transferBetweenBankAccounts({ fromBankAccountId: bU2.id, toBankAccountId: bU2.id, amount: 1 }), "same-account");

setDay("2026-11-06");
voidReceiptPayment(rLnk.id);
voidReceiptPayment(rLnk.id);
check("void linked receipt (twice): bank USD1 4000", 4000, getBankAccountById(bU1.id)!.balance);
expectThrow("re-post voided voucher refused", () => postReceiptPayment(rLnk.id), "voided");
check("after void: invoice outstanding 500 linked view / AR 200", "AR 200", `AR ${buildCustomerHistorySummary(C.id).outstandingUsd}`);

// backdated voucher: document date 11-02, posted on 11-07
setDay("2026-11-07");
const rBack = voucher("receipt", C.id, 50, "USD", { cashboxId: cbU.id }, "2026-11-02");
const acctU = getTreasuryAccount("cashbox", cbU.id)!;
const stEarly = buildAccountStatement(acctU, per("2026-11-01", "2026-11-03"));
check("cashbox statement 11-01..11-03 closing by document date = 1000+300+50 = 1350", 1350, stEarly.closing, "cash movement `at` = posting wall-clock (cashboxes-store __applyCashboxMovement nowIso), not voucher documentDate");
const pstEarly = buildPartyStatement("customer", C.id, "USD", { from: "2026-11-01", to: "2026-11-03" });
info("customer statement 11-01..11-03 credits (document-date basis)", pstEarly.credits);

// account statements
const all = buildAccountStatement(getTreasuryAccount("cashbox", cbU.id)!, per("2026-11-01", "2026-11-30"));
check("cashbox USD statement month: opening 0 (created in period) → closing 1350", "0→1350", `${all.opening}→${all.closing}`);
check("cashbox USD statement month: in 1350 (1000 opening adj + 300 + 50)", 1350, all.totalIn);
const sb = buildAccountStatement(getTreasuryAccount("bank", bU1.id)!, per("2026-11-04", "2026-11-30"));
check("bank USD1 statement from 11-04: opening 5200", 5200, sb.opening);
check("bank USD1 statement: transfersOut 1000", 1000, sb.transfersOut);
check("bank USD1 statement: closing 4000", 4000, sb.closing);
check("bank USD1 statement: opening + in − out − xferOut + xferIn = closing", sb.closing, sb.opening + sb.totalIn - sb.totalOut - sb.transfersOut + sb.transfersIn);
info("bank USD1 statement in/out (void of receipt nets on inflow side)", `${sb.totalIn}/${sb.totalOut}`);

// cash flow
const cf = buildCashFlowStatement(per("2026-11-01", "2026-11-30"));
const usd = cf.byCurrency.find((c) => c.currency === "USD")!;
const egp = cf.byCurrency.find((c) => c.currency === "EGP")!;
const liveUsd = [cbU, bU1, bU2].reduce((s, a) => s + ((a.id.startsWith("cb") ? getCashboxById(a.id) : getBankAccountById(a.id))!.balance), 0);
check("cash-flow USD closing = live USD balances of my accounts (seed USD accounts are 0)", liveUsd, usd.closing);
check("cash-flow formula ok", true, usd.formulaOk && egp.formulaOk);
check("cash-flow USD opening (accounts created in period) 0", 0, usd.opening);
check("cash-flow USD 'inflows' exclude opening balances (receipts only 300+200+50 = 550)", 550, usd.inflows, "cash-flow-statement classify(): opening-balance 'adjustment' movements (amount>0) counted as external_in");
const rep = buildCashFlowReport(per("2026-11-01", "2026-11-30"), "USD");
const inCls = Object.fromEntries((rep.inflowByClass as any[]).map((c) => [c.flowClass, c.amount]));
const outCls = Object.fromEntries((rep.outflowByClass as any[]).map((c) => [c.flowClass, c.amount]));
info("financial-reports-hub inflowByClass", JSON.stringify(inCls));
info("financial-reports-hub outflowByClass", JSON.stringify(outCls));
check("void of customer receipt classified as reversal of collection, not 'other_payment' outflow", 0, outCls["other_payment"] ?? 0, "financial-reports-hub classifyMovement: negative receipt-payment movement → other_payment (finance-hub nets it on inflow side)");
const led = listTreasuryLedger("bank", per("2026-11-01", "2026-11-30"), bU1.id);
check("treasury ledger bank USD1: newest balanceAfter = live 4000", 4000, led[0]?.balanceAfter);
check("treasury ledger bank USD1 rows: opening, receipt, transfer, void = 4", 4, led.length);
const snap = buildTreasurySnapshot();
info("treasury snapshot", JSON.stringify(snap).slice(0, 300));
info("reconciliation", "No bank-reconciliation feature exists (no statement import / matching); Annex §10.2 lists accounts, movements, balances, transfers, statements only");

// 500-movement history cap
setDay("2026-11-08");
const cbX = cashbox("CB-B5-CAP", "USD", 10);
setDay("2026-11-09");
for (let i = 0; i < 505; i++) voucher("receipt", C.id, 1, "USD", { cashboxId: cbX.id }, "2026-11-09");
const x = getCashboxById(cbX.id)!;
check("cap: balance 515", 515, x.balance);
check("cap: all 506 movements retained", 506, x.movements.length, "cashboxes-store __applyCashboxMovement slices movements to 500");
const capSt = buildAccountStatement(getTreasuryAccount("cashbox", cbX.id)!, per("2026-11-08", "2026-11-08"));
check("cap: statement for 11-08 shows opening movement +10 (closing 10)", 10, capSt.closing);
const cf8 = buildCashFlowStatement(per("2026-11-09", "2026-11-09"));
info("cash flow 11-09 USD inflows (505 expected incl. truncated)", cf8.byCurrency.find((c) => c.currency === "USD")!.inflows);
report("B5");
