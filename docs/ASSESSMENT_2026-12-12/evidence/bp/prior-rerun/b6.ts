process.env.COMBINED = "1";
import "./setup";
import { results, check, info, report } from "./lib";
import "./b1"; import "./b2"; import "./b3"; import "./b4"; import "./b5";
import { setDay } from "./setup";
import { listItems, getItemById } from "@/lib/items-store";
import { listStockBalances } from "@/lib/inventory-stock-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCustomers } from "@/lib/customers-store";
import { listSuppliers } from "@/lib/suppliers-store";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";
import { buildSalesReport } from "@/lib/sales-reports-hub";
import { buildPurchaseReport, buildPayables } from "@/lib/purchasing-reports-hub";
import { buildInventoryHubReport } from "@/lib/inventory-reports-hub";
import { buildProfitReport as buildProfitHub } from "@/lib/profit-reports-hub";
import { buildProfitReport as legacyProfit, profitReportTotals } from "@/lib/profit-reports";
import { buildProfitabilityDashboard } from "@/lib/profitability-dashboard";
import { buildAgingReport, buildPartyStatement, listPartyBalances, buildCashFlowReport, buildFinancialHubOverview } from "@/lib/financial-reports-hub";
import { buildFinanceOverviewKpis } from "@/lib/finance-balances";
import { listArAgingRows } from "@/lib/customer-ar";
import { listApAgingRows } from "@/lib/accounts-payable";
import { buildCustomersHub } from "@/lib/customers-hub";
import { buildSuppliersHub } from "@/lib/suppliers-hub";
import { buildSalesReportsKpis } from "@/lib/sales-reports-analytics";
import { purchasingInvoiceSummary } from "@/lib/purchasing-import-reports";
import { buildArAgingSummary, buildApAgingSummary, buildTreasurySnapshot } from "@/lib/finance-hub";

results.length = 0;
setDay("2026-11-30");
const P = { preset: "custom", start: new Date("2026-11-01T00:00:00"), end: new Date("2026-11-30T23:59:59.999") } as any;
const F = { from: "2026-11-01", to: "2026-11-30" };
const RATE = 50;
const mine = (code: string) => /-B[1-5]/.test(code);

// --- independent expectations (hand-computed from journey inputs) ---
const EXP = {
  invoiceNetUsd: 75 + 290 + 470 + 500, invoiceNetEgp: 3000 + 3000,
  returnsUsd: 108 + 362, returnsEgp: 1500,
  cogsUsd: 30 + 140 + 80 + 12 + 100,
  purchasesUsd: 400, purchasesEgp: 4000,
  supplierPaidUsd: 150 + 250, supplierPaidEgp: 5000 + 5000,
  arUsd: 75 + 190, arEgp: 1500,
  apUsd: 0, apEgp: 0,
  cashUsd: 4850 + 100 + 100 + 1350 + 515, bankUsd: 2750 + 4000 + 1000,
  cashEgp: 15000, bankEgp: 195000 + 3000 + 100000,
};
const netSalesUsdView = EXP.invoiceNetUsd - EXP.returnsUsd + (EXP.invoiceNetEgp - EXP.returnsEgp) / RATE;
const netSalesEgpView = (EXP.invoiceNetUsd - EXP.returnsUsd) * RATE + EXP.invoiceNetEgp - EXP.returnsEgp;
info("expected net sales USD-view / EGP-view", `${netSalesUsdView} / ${netSalesEgpView}`);

// Sales
const sr = buildSalesReport({ ...F, currency: "USD" });
check("sales hub: invoiceNet (USD view) = 1335 + 6000/50 = 1455", EXP.invoiceNetUsd + EXP.invoiceNetEgp / RATE, sr.totals.invoiceNet);
check("sales hub: returns (USD view) = 470 + 1500/50 = 500", EXP.returnsUsd + EXP.returnsEgp / RATE, sr.totals.returns);
check("sales hub: netSales = 955", netSalesUsdView, sr.totals.netSales);
check("sales hub: COGS 362", EXP.cogsUsd, sr.totals.cogs);
check("sales hub: grossProfit 593", netSalesUsdView - EXP.cogsUsd, sr.totals.grossProfit);
const srE = buildSalesReport({ ...F, currency: "EGP" });
check("sales hub EGP view: netSales 47750", netSalesEgpView, srE.totals.netSales);
const ph = buildProfitHub({ ...F, currency: "USD" } as any);
check("profit hub = sales hub netSales", sr.totals.netSales, (ph.totals as any).netSales);
check("profit hub = sales hub grossProfit", sr.totals.grossProfit, (ph.totals as any).grossProfit);
const lp = profitReportTotals(legacyProfit(P));
info("legacy profit-reports totals (used by partner dialogs)", JSON.stringify(lp).slice(0, 300));
check("legacy profit-reports revenue = hub netSales (in its own basis)", true, Math.abs((lp as any).revenue - sr.totals.netSales) < 0.02 || Math.abs((lp as any).revenue - srE.totals.netSales) < 0.02, `legacy revenue=${(lp as any).revenue}`);
const pd = buildProfitabilityDashboard(P, "monthly");
info("legacy profitability-dashboard totals", JSON.stringify((pd as any).totals).slice(0, 300));
const k = buildDashboardKpis(P);
const kv = (id: string) => k.find((x) => x.id === id)?.value;
check("dashboard total-sales (EGP) 47750", netSalesEgpView, kv("total-sales"));
check("dashboard gross-profit (EGP) 47750 − 362×50 = 29650", netSalesEgpView - EXP.cogsUsd * RATE, kv("gross-profit"));
check("dashboard liquidity (EGP)", (EXP.cashUsd + EXP.bankUsd) * RATE + EXP.cashEgp + EXP.bankEgp, kv("liquidity"));
const invValUsd = listStockBalances().reduce((s, b) => s + b.qty * (getItemById(b.itemId)?.costUsd ?? 0), 0);
const expInvUsd = 14 * 18 + 9 * 35 + 40 * 10 + 24 * 10 + 8 * 40 + 19 * 12 + 6 * 20 + 90 * 10;
check("inventory qty×catalog cost (hand-computed 2775 USD; B2 J total 40 after variance-at-count) = store-derived", expInvUsd, invValUsd);
check("dashboard inventory-value (EGP) 2775×50", expInvUsd * RATE, kv("inventory-value"));
check("dashboard upcoming shipments 0 (B1 shipment arrived)", 0, kv("shipments"));
check("dashboard shortages: only user items (0)", 0, kv("shortages"), "seed catalog items in real workspace");

// Purchasing
const pr = buildPurchaseReport({ ...F, currency: "USD" });
check("purchasing hub purchases (USD view) 480", EXP.purchasesUsd + EXP.purchasesEgp / RATE, pr.totals.purchases);
check("purchasing hub paidTotal (USD view) 400 + 10000/50 = 600", EXP.supplierPaidUsd + EXP.supplierPaidEgp / RATE, pr.paidTotal);
check("purchasing hub payables 0", 0, buildPayables({ currency: "USD" }, "2026-11-30").outstanding);
const pis = purchasingInvoiceSummary(P) as any;
info("legacy purchasing-import-reports invoice summary", JSON.stringify(pis).slice(0, 300));

// AR / AP
const arU = listArAgingRows("2026-11-30").filter((r) => r.currency === "USD").reduce((s, r) => s + r.outstandingAmount, 0);
const arE = listArAgingRows("2026-11-30").filter((r) => r.currency === "EGP").reduce((s, r) => s + r.outstandingAmount, 0);
check("AR aging USD 265", EXP.arUsd, arU);
check("AR aging EGP 1500", EXP.arEgp, arE);
const agr = buildAgingReport("ar", "2026-11-30", "USD") as any;
check("financial hub AR aging report total USD 265", EXP.arUsd, agr.total ?? agr.totals?.amount ?? Object.values(agr.buckets).reduce((s: number, b: any) => s + b.amount, 0));
const fk = buildFinanceOverviewKpis();
check("finance KPIs AR USD (incl. seed customer?) = 265", EXP.arUsd, fk.accountsReceivableUsd);
check("finance KPIs AR EGP 1500", EXP.arEgp, fk.accountsReceivableEgp);
check("finance KPIs AP USD 0 / EGP 0", "0/0", `${fk.accountsPayableUsd}/${fk.accountsPayableEgp}`);
check("finance KPIs cash USD", EXP.cashUsd, fk.cashUsd);
check("finance KPIs bank EGP", EXP.bankEgp, fk.bankEgp);
const pbC = listPartyBalances("customer", "USD").filter((r) => mine(r.code));
check("customer statement index USD: Σ balances = AR 265 − credits (B4 −100, B5 −355)", EXP.arUsd - 100 - 355, pbC.reduce((s, r) => s + r.balance, 0));
const pbS = listPartyBalances("supplier", "EGP").filter((r) => mine(r.code));
check("supplier statement index EGP: Σ = 4000 − 10000 = −6000 (advances)", -6000, pbS.reduce((s, r) => s + r.balance, 0));
const ch = buildCustomersHub(F, { asOf: "2026-11-30", customers: listCustomers().filter((c) => mine(c.code)) });
check("customers-hub outstanding USD/EGP 265/1500", "265/1500", `${ch.outstanding.USD}/${ch.outstanding.EGP}`);
check("customers-hub credit surplus USD 455 (B4 100 + B5 355)", 455, ch.creditSurplus.USD);
check("customers-hub periodNetSales (USD eq) 955", netSalesUsdView, ch.periodNetSales);
const chAll = buildCustomersHub(F, { asOf: "2026-11-30" });
check("customers-hub (all customers, as UI) outstanding USD 265 (seed CUS-ALEX balance 4500 must not leak)", 265, chAll.outstanding.USD);
const sh = buildSuppliersHub(F, { suppliers: listSuppliers().filter((s) => mine(s.code)), asOf: "2026-11-30" });
check("suppliers-hub outstanding USD/EGP 0/0", "0/0", `${sh.outstanding.USD}/${sh.outstanding.EGP}`);
check("suppliers-hub periodPurchases (USD eq) 480", 480, sh.periodPurchases);
check("suppliers-hub periodPayments (USD eq) 600", 600, sh.periodPayments);
const ars = buildArAgingSummary("2026-11-30") as any;
info("finance-hub AR aging summary", JSON.stringify(ars).slice(0, 300));

// Seed-data leakage into real-workspace reports
const seedCust = listCustomers().filter((c) => !mine(c.code));
info("seed customers present in real workspace", seedCust.map((c) => `${c.code}(balance ${c.balance})`).join(", "));
info("seed suppliers present in real workspace", listSuppliers().filter((s) => !mine(s.code)).length);
info("seed catalog items present in real workspace", listItems().filter((i) => !mine(i.itemCode)).length);

// Inventory hub vs balances
const ih = buildInventoryHubReport({ ...F, currency: "USD" });
const liveTotal = listStockBalances().reduce((s, b) => s + b.qty, 0);
check("inventory hub currentQty = Σ balances", liveTotal, ih.currentQty);
const bad = ih.items.filter((r) => Math.abs(r.opening + r.inQty - r.outQty - r.qty) > 1e-6).map((r) => r.itemCode);
check("inventory hub: every item opening+in−out = closing (month)", "[]", JSON.stringify(bad));
check("inventory hub value USD (catalog cost) 2775", expInvUsd, (ih.totals as any).value?.value ?? (ih.totals as any).value);

// Cash
const cf = buildCashFlowReport(P, "USD");
check("cash-flow USD closing = Σ USD treasury balances", EXP.cashUsd + EXP.bankUsd, cf.closing);
const fo = buildFinancialHubOverview(P, "EGP", "2026-11-30");
check("financial hub overview EGP cash", EXP.cashEgp, fo.cashBalance);
check("financial hub overview EGP bank", EXP.bankEgp, fo.bankBalance);
report("B6");
