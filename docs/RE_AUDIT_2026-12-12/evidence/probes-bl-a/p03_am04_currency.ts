// AM-04: mixed USD/EGP aggregates. Rate seed 48.5 EGP/USD (eff. 2026-01-01).
// Fixture: customer C1: USD credit invoice 100 (itemA, cost 10) + EGP credit invoice 4850 (itemB, cost 20).
// Expected USD-eq revenue 200, COGS 30, profit 170, margin 85%. Raw-sum bug signature: 4950 / 99.39%.
import { setup, check, summary, inv, line, directPi } from "./h";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { createSalesReturn, postSalesReturn } from "@/lib/sales-returns-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { buildProfitByItem, buildProfitByCustomer, buildProfitBySupplier, buildProfitReport as buildProfitReportOld, profitReportTotals } from "@/lib/profit-reports";
import { buildProfitReport } from "@/lib/profit-reports-hub";
import { buildSalesReport } from "@/lib/sales-reports-hub";
import { buildSalesInvoicesHub } from "@/lib/sales-invoices-hub";
import { buildCustomersHub } from "@/lib/customers-hub";
import { buildSuppliersHub } from "@/lib/suppliers-hub";
import { listSuppliers } from "@/lib/suppliers-store";
import { buildCustomerBalanceRows } from "@/lib/finance-balances";
import { buildSalesReportsKpis, customerPostedEgp } from "@/lib/sales-reports-analytics";
import { exportSuppliersCsv } from "@/lib/supplier-query";
import { createPartner, appendContribution, resolveOwnershipAsOf, computeTotalPostedPartnerCapital, recordProfitDistribution, partnerUnpaidEntitlement } from "@/lib/partners-capital-store";
import { listSupplierPriceHistory, summarizeSupplierPriceHistory } from "@/lib/supplier-price-history";
import { buildSupplierPricesHub } from "@/lib/supplier-prices-overview";
import { buildSalesReturnsHub } from "@/lib/sales-returns-hub";
import { buildProfitabilityDashboard } from "@/lib/profitability-dashboard";
import { createPurchaseOrder, setPurchaseOrderStatus } from "@/lib/purchase-orders-store";

const P = { from: "2026-02-01", to: "2026-02-28" };
const DR: any = { start: new Date(2026, 1, 1), end: new Date(2026, 1, 28), preset: "custom" };
const not4950 = (v: number) => (Math.abs(v - 4950) < 0.01 ? "RAW-SUM 4950" : `ok(${Math.round(v * 100) / 100})`);

const c = setup();
const u = createSalesInvoice(inv(c, { lines: [line(c.itemA, 1, 100)] })); postSalesInvoice(u.id);
const e = createSalesInvoice(inv(c, { currency: "EGP", lines: [line(c.itemB, 1, 4850)] })); postSalesInvoice(e.id);

// --- legacy lib aggregates (profit-reports.ts) ---
const pbi = buildProfitByItem(DR);
check("AM-04/profit-by-item(lib)", "itemB revenue in USD-eq 100 (not 4850)", 100, pbi.find((r) => r.itemId === c.itemB)!.revenue);
const pbc = buildProfitByCustomer(DR);
check("AM-04/profit-by-customer(lib)", "customer revenue 200 USD-eq", 200, pbc.find((r) => r.customerId === c.cust)!.revenue);
check("AM-04/profit-by-customer(lib)", "margin 85%", 85, pbc.find((r) => r.customerId === c.cust)!.grossMarginPct ?? -1, 0.05);
try { const pbs = buildProfitBySupplier(DR); console.log("INFO profit-by-supplier(lib) rows:", JSON.stringify(pbs.map((r: any) => ({ s: r.supplierId, rev: r.revenue })))); } catch (err: any) { console.log("INFO profit-by-supplier(lib) threw", err?.message); }
const old = profitReportTotals(buildProfitReportOld(DR));
check("AM-04/profit-report(lib, used by partners+fiscal-year)", "revenue 200", 200, old.revenue);

// --- UI-reachable hubs ---
const sr = buildSalesReport({ ...P, currency: "USD" });
check("AM-04/sales-report-hub", "totals net sales USD 200", "ok(200)", not4950((sr.totals as any).netSales));
const srCust = sr.customers.find((r: any) => r.customerId === c.cust) as any;
check("AM-04/sales-by-customer(hub)", "customer net 200", 200, srCust?.netSales ?? srCust?.net ?? -1);
const srE = buildSalesReport({ ...P, currency: "EGP" });
check("AM-04/sales-report-hub EGP", "totals in EGP 9700", 9700, (srE.totals as any).netSales);

const pr = buildProfitReport({ ...P, currency: "USD" });
check("AM-04/profit-hub totals", "net sales 200", 200, (pr.totals as any).netSales);
check("AM-04/profit-hub totals", "gross profit 170", 170, (pr.totals as any).grossProfit ?? -1);
check("AM-04/profit-hub by item", "itemB net 100", 100, (pr.items.find((r: any) => r.itemId === c.itemB) as any)?.netSales ?? -1);
check("AM-04/profit-hub by customer", "customer net 200", 200, (pr.customers.find((r: any) => r.customerId === c.cust) as any)?.netSales ?? -1);

const sih = buildSalesInvoicesHub(P, "2026-02-20");
check("AM-04/sales-invoice summary(hub)", "netSalesUsd 200", 200, sih.netSalesUsd);
check("AM-04/sales-invoice summary(hub)", "outstandingUsd 200", 200, sih.outstandingUsd);

const ch = buildCustomersHub(P, { asOf: "2026-02-20" });
const chRow = ch.rows.find((r) => r.customerId === c.cust)!;
check("AM-04/customer list balance(hub)", "outstanding split USD 100 / EGP 4850", { USD: 100, EGP: 4850 }, { USD: (chRow.outstanding as any).USD, EGP: (chRow.outstanding as any).EGP });
check("AM-04/customer list(hub)", "periodNetSales USD-eq 200", 200, chRow.periodNetSales);

const bal = buildCustomerBalanceRows().find((r) => r.customerId === c.cust)!;
check("AM-04/finance-balances customer", "invoicedTotal (mixed legacy field)", "ok(200)", not4950(bal.invoicedTotal));

try { const k: any = buildSalesReportsKpis(listSalesInvoicesSafe(), P as any); console.log("INFO sales-reports-analytics kpis", JSON.stringify(k).slice(0, 300)); } catch (err: any) { console.log("INFO sales-reports-analytics kpis threw", err?.message); }
function listSalesInvoicesSafe() { return require("@/lib/sales-invoices-store").listSalesInvoices(); }

// --- suppliers ---
const a = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemA, quantity: "1", unitPrice: "100" }] })); postPurchaseInvoice(a.id);
const b = createDirectPurchaseInvoice(directPi(c, { currency: "EGP", lines: [{ itemId: c.itemA, quantity: "1", unitPrice: "4850" }] })); postPurchaseInvoice(b.id);
const sh = buildSuppliersHub(P, { suppliers: listSuppliers(), asOf: "2026-02-20" });
const shRow: any = sh.rows.find((r: any) => r.supplierId === c.sup);
check("AM-04/supplier totals(hub)", "periodPurchases USD-eq 200", 200, sh.periodPurchases);
check("AM-04/supplier totals(hub)", "outstanding split", { USD: 100, EGP: 4850 }, { USD: (sh.outstanding as any).USD, EGP: (sh.outstanding as any).EGP });
console.log("INFO supplier hub row keys:", Object.keys(shRow ?? {}).join(","));
const csv = exportSuppliersCsv(listSuppliers().filter((s) => s.id === c.sup));
console.log("INFO exportSuppliersCsv (lib):\n" + csv);
check("AM-04/supplier CSV(lib exportSuppliersCsv)", "totalPurchasesUSD column not 4950", true, !csv.includes(",4950"));

// --- supplier price history ---
const po = createPurchaseOrder({ supplierId: c.sup2, orderDate: "2026-02-02", expectedDeliveryDate: "", currency: "EGP", notes: "", lines: [{ itemId: c.itemC, quantity: "1", unitPrice: "485" }] } as any);
setPurchaseOrderStatus(po.id, "submitted"); setPurchaseOrderStatus(po.id, "approved");
const po2 = createPurchaseOrder({ supplierId: c.sup2, orderDate: "2026-02-03", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: c.itemC, quantity: "1", unitPrice: "12" }] } as any);
setPurchaseOrderStatus(po2.id, "submitted"); setPurchaseOrderStatus(po2.id, "approved");
const hist = listSupplierPriceHistory({ itemId: c.itemC, supplierId: c.sup2 });
const st = summarizeSupplierPriceHistory(hist);
check("AM-04/price-history summarize", "mixed currency flagged (UI suppresses min/max/avg)", "mixed", st.currency);
console.log("INFO price-history raw stats (lib):", JSON.stringify({ min: st.min, max: st.max, avg: st.avg }));
const sph: any = buildSupplierPricesHub(listSupplierPriceHistory(), P);
console.log("INFO supplier-prices hub currencies:", JSON.stringify(sph.currencies), "series:", (sph.series ?? []).map((s: any) => `${s.itemId}|${s.currency}|${s.points?.length}`).join(";"));
check("AM-04/supplier-prices-overview", "series split per currency (2 series for itemC/sup2)", 2, (sph.series ?? []).filter((s: any) => s.itemId === c.itemC && s.supplierId === c.sup2).length);

// --- sales returns hub ---
const ru = createSalesReturn({ invoiceId: u.id, warehouseId: c.wh, returnDate: "2026-02-12", reason: "r", notes: "", lines: [{ itemId: c.itemA, quantity: "1", condition: "sellable" }] }); postSalesReturn(ru.id);
const re = createSalesReturn({ invoiceId: e.id, warehouseId: c.wh, returnDate: "2026-02-12", reason: "r", notes: "", lines: [{ itemId: c.itemB, quantity: "1", condition: "sellable" }] }); postSalesReturn(re.id);
const rh = buildSalesReturnsHub(P);
check("AM-04/sales-returns-hub", "creditUsd 200", 200, rh.totals.creditUsd);
check("AM-04/sales-returns-hub", "creditByCurrency", { USD: 100, EGP: 4850 }, rh.totals.creditByCurrency);
check("AM-04/sales-returns-hub", "returnRatePct 100", 100, rh.totals.returnRatePct ?? -1);
const tc: any = rh.topCustomers?.[0];
console.log("INFO returns hub topCustomers[0]:", JSON.stringify(tc));
const ti: any = rh.topItems;
console.log("INFO returns hub topItems:", JSON.stringify(ti));

// --- partners ---
{
  setup();
  const p1 = createPartner({ nameEn: "P1", nameAr: "ش1", status: "active" } as any);
  const p2 = createPartner({ nameEn: "P2", nameAr: "ش2", status: "active" } as any);
  appendContribution({ partnerId: p1.id, amount: 100, currency: "USD", contributionDate: "2026-02-01" });
  appendContribution({ partnerId: p2.id, amount: 4850, currency: "EGP", contributionDate: "2026-02-01" });
  check("AM-04/partner capital", "total capital EGP base 9700", 9700, computeTotalPostedPartnerCapital("2026-02-28"));
  const own = resolveOwnershipAsOf("2026-02-28");
  check("AM-04/partner ownership", "50/50", [50, 50], [own[p1.id], own[p2.id]]);
  // distribution recorded in USD -> entitlement must be in EGP base (or per currency)
  try {
    recordProfitDistribution({ fiscalYearId: "fy-1", fiscalYearCode: "FY26", distributableProfit: 1000, currency: "USD", distributionDate: "2026-02-28" });
    check("NEW-PARTNER-DIST-CCY", "USD 1000 distribution -> P1 unpaid entitlement in EGP base 24250 (=500 USD x 48.5)", 24250, partnerUnpaidEntitlement(p1.id));
  } catch (err: any) { console.log("INFO distribution threw", err?.message); }
}

// --- legacy profitability-dashboard (unused by UI) ---
try { const d: any = buildProfitabilityDashboard(DR); console.log("INFO profitability-dashboard(lib) keys", Object.keys(d).join(",")); } catch (err: any) { console.log("INFO profitability-dashboard threw", err?.message); }

summary();
