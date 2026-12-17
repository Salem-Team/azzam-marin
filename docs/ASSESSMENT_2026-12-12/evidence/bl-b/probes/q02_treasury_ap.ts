// q02 — cashboxes, banks, transfers, statements, back-dated vouchers, AP payments (bl-b, 2026-12-12). Hand values inline.
import { setup, rcpt, pay, directPi, tryCode } from "@/lib/test-support/finance-fixture";
import { check, info, summary } from "./hh";
import { createCashbox, updateCashbox, getCashboxById } from "@/lib/cashboxes-store";
import { createBankAccount, updateBankAccount, transferBetweenBankAccounts, getBankAccountById } from "@/lib/bank-accounts-store";
import { createReceiptPayment, postReceiptPayment, voidReceiptPayment } from "@/lib/receipts-payments-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice, getPurchaseInvoiceById } from "@/lib/purchase-invoices-store";
import { listTreasuryAccounts, buildAccountStatement, getTreasuryAccount } from "@/lib/finance-hub";
import { buildFinanceOverviewKpis, buildSupplierBalanceRows } from "@/lib/finance-balances";
import { listApAgingRows, buildSupplierDerivedStatement, purchaseInvoiceLinkedOutstanding } from "@/lib/accounts-payable";
import { buildCashFlowStatement } from "@/lib/cash-flow-statement";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";

// ---- Cashbox management (TA-10-01, TA-02-04-03) ----
{
  const c = setup();
  const cb = createCashbox({ code: "PETTY", nameEn: "Petty", nameAr: "نثرية", currency: "EGP", status: "active", openingBalance: "5000" });
  check("TA-10-01-03.a", "new cashbox opening 5000", 5000, cb.balance);
  check("TA-10-01", "duplicate cashbox code refused", "throw:duplicate-code", tryCode(() => createCashbox({ code: "petty", nameEn: "x", nameAr: "x", currency: "EGP", status: "active" })));
  const rc = createReceiptPayment(rcpt(c, 1200, { cashboxId: cb.id, currency: "EGP", documentDate: "2026-03-01" })); postReceiptPayment(rc.id);
  const py = createReceiptPayment(pay(c, 700, { cashboxId: cb.id, currency: "EGP", documentDate: "2026-03-02" }));
  postReceiptPayment(py.id);
  check("TA-10-01-03.a", "balance 5000+1200-700 = 5500", 5500, getCashboxById(cb.id)!.balance);
  check("TA-10-01-02.b", "payment beyond balance refused", "throw:insufficient-funds", tryCode(() => { const x = createReceiptPayment(pay(c, 9000, { cashboxId: cb.id, currency: "EGP" })); postReceiptPayment(x.id); }));
  check("TA-10-01-02.a", "USD receipt into EGP cashbox refused", "throw:*", tryCode(() => { const x = createReceiptPayment(rcpt(c, 10, { cashboxId: cb.id, currency: "USD" })); postReceiptPayment(x.id); }));
  const acct = getTreasuryAccount("cashbox", cb.id)!;
  const stmt = buildAccountStatement(acct);
  check("TA-10-01-03.b", "statement opening 0, in 6200, out 700, closing 5500", [0, 6200, 700, 5500], [stmt.opening, stmt.totalIn, stmt.totalOut, stmt.closing]);
  check("AM-41", "voucher movement dated at its document date 2026-03-01", "2026-03-01", stmt.lines.find((l) => l.referenceId === rc.id)?.at.slice(0, 10));
  info("AM-41", "statement line dates", (stmt.lines as any[]).map((l) => [l.at ?? l.date, l.amount ?? l.in ?? l.out]));
  check("TA-02-04-03", "cashbox edit (rename) works", "ok", tryCode(() => updateCashbox(cb.id, { nameEn: "Petty 2", nameAr: "نثرية 2", status: "active" })));
  const liq0 = buildFinanceOverviewKpis().cashEgp;
  const r = tryCode(() => updateCashbox(cb.id, { nameEn: "Petty 2", nameAr: "نثرية 2", status: "inactive" }));
  check("NEW-T01", "deactivating a cashbox holding 5500 EGP is refused (or balance kept visible)", true, r !== "ok" || buildFinanceOverviewKpis().cashEgp === liq0);
  info("NEW-T01", "deactivate result / cashEgp before / after", [r, liq0, buildFinanceOverviewKpis().cashEgp]);
}

// ---- Banks & transfers (TA-10-02) ----
{
  const c = setup();
  const b1 = createBankAccount({ code: "NBE-USD", nameEn: "NBE", nameAr: "الأهلي", bankName: "NBE", accountNumber: "1", currency: "USD", status: "active", openingBalance: "1000" });
  const b2 = createBankAccount({ code: "CIB-USD", nameEn: "CIB", nameAr: "CIB", bankName: "CIB", accountNumber: "2", currency: "USD", status: "active", openingBalance: "0" });
  const t = transferBetweenBankAccounts({ fromBankAccountId: b1.id, toBankAccountId: b2.id, amount: 250.75 });
  check("TA-10-02-03.a", "transfer 250.75: 749.25 / 250.75", [749.25, 250.75], [getBankAccountById(b1.id)!.balance, getBankAccountById(b2.id)!.balance]);
  check("TA-10-02-03.a", "cross-currency transfer refused", "throw:currency-mismatch", tryCode(() => transferBetweenBankAccounts({ fromBankAccountId: b1.id, toBankAccountId: "bank-egp", amount: 1 })));
  check("TA-10-02-02.b", "overdraw transfer refused", "throw:insufficient-funds", tryCode(() => transferBetweenBankAccounts({ fromBankAccountId: b2.id, toBankAccountId: b1.id, amount: 300 })));
  check("TA-10-02-01", "bank edit works", "ok", tryCode(() => updateBankAccount(b2.id, { nameEn: "CIB 2", nameAr: "CIB 2", bankName: "CIB", accountNumber: "22", status: "active" })));
  const st = buildAccountStatement(getTreasuryAccount("bank", b1.id)!);
  check("TA-10-02-03.b", "bank statement opening 0, in 1000, transfers out 250.75, closing 749.25", [0, 1000, 250.75, 749.25], [st.opening, st.totalIn, st.transfersOut, st.closing]);
  info("TA-10-02-02.a", "manual bank movement API (charges/interest) present?", typeof (require("@/lib/bank-accounts-store") as any).recordBankCharge);
}

// ---- History cap (AM-41) ----
{
  const c = setup({ cashUsd: 10000 });
  for (let i = 0; i < 505; i++) { const x = createReceiptPayment(rcpt(c, 1, { documentDate: "2026-04-01" })); postReceiptPayment(x.id); }
  const acct = getTreasuryAccount("cashbox", "cb-main")!;
  check("AM-41", "cashbox keeps all 506 movements (opening + 505)", 506, acct.movements.length);
  const st = buildAccountStatement(acct);
  check("AM-41", "statement opening 0 / in 10505 / closing 10505 (no derived opening)", [0, 10505, 10505, false], [st.opening, st.totalIn, st.closing, st.derivedOpening]);
}

// ---- Cash flow opening (AM-26) ----
{
  const c = setup();
  createCashbox({ code: "CF", nameEn: "CF", nameAr: "CF", currency: "EGP", status: "active", openingBalance: "50000" });
  const cf: any = buildCashFlowStatement(undefined);
  info("AM-26", "cash flow statement keys", Object.keys(cf));
  const egp = (cf.byCurrency.find((x: any) => x.currency === "EGP")) as any;
  info("AM-26", "EGP section", { opening: egp.opening ?? egp.openingBalance, inflows: egp.inflows ?? egp.totalInflows, closing: egp.closing ?? egp.closingBalance });
  check("AM-26", "opening balance 50000 is not counted as inflow", 0, egp.inflows ?? egp.totalInflows);
}

// ---- AP payments (TA-02-04-02, AM-15, TA-10-04) ----
{
  const c = setup({ cashUsd: 5000 });
  const pi = createDirectPurchaseInvoice(directPi(c, { invoiceDate: "2026-02-05", dueDate: "2026-03-05", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "10" }] })); postPurchaseInvoice(pi.id); // 100
  const p1 = createReceiptPayment(pay(c, 40, { purchaseInvoiceId: pi.id })); postReceiptPayment(p1.id);
  check("TA-10-04-01", "linked outstanding 60 / AP rows 60", [60, 60], [purchaseInvoiceLinkedOutstanding(getPurchaseInvoiceById(pi.id)! as never), buildSupplierBalanceRows().find((r) => r.supplierId === c.sup)!.outstandingUsd]);
  check("TA-02-04-02", "linked overpayment 61 refused", "throw:*", tryCode(() => createReceiptPayment(pay(c, 61, { purchaseInvoiceId: pi.id }))));
  const u = tryCode(() => { const x = createReceiptPayment(pay(c, 1000)); postReceiptPayment(x.id); });
  check("AM-15", "unlinked 1000 vs 60 payable refused (or single AP truth)", "throw:*", u);
  const p2 = tryCode(() => { const x = createReceiptPayment(pay(c, 60, { purchaseInvoiceId: pi.id })); postReceiptPayment(x.id); });
  check("AM-15", "after unlinked over-payment, a second linked payment of 60 is refused (no double pay)", "throw:*", p2);
  info("AM-15", "cash now / AP aging rows", [ (getCashboxById("cb-main")!.balance), listApAgingRows("2026-03-31").filter((r) => r.supplierId === c.sup).map((r) => r.outstandingAmount)]);
  const st = buildSupplierDerivedStatement(c.sup);
  info("TA-10-04-03", "supplier statement lines", st.map((l: any) => [l.kind, l.debit, l.credit]));
  // customer receipt from a supplier party refused (AM-61)
  check("AM-61", "receipt from supplier party refused", "throw:unsupported-party", tryCode(() => createReceiptPayment(rcpt(c, 10, { partyType: "supplier", partyId: c.sup }))));
  check("AM-61", "payment to customer party refused", "throw:unsupported-party", tryCode(() => createReceiptPayment(pay(c, 10, { partyType: "customer", partyId: c.cust }))));
}
summary();
