// q03 — dashboard / report reconciliation on one seeded mixed USD/EGP scenario (bl-b, 2026-12-12).
// Hand-computed expectations (FX 48.5 from 2026-01-01; rate 50 added effective 2026-03-01 = "today's" rate):
//  SI1 USD credit cust1 02-02: A 3x25-5=70, B 2x40=80 -> 150 USD (gross 155, disc 5)
//  SI2 EGP cash   cust2 02-05: C 4x485 = 1940 EGP (= 40 USD @48.5)
//  SI3 USD credit cust1 02-10: A 2x30 = 60 -> CANCELLED (excluded everywhere)
//  SI4 USD bank   cust2 02-12: B 1x50 = 50 USD
//  RET1 on SI1 02-15: A 1 sellable -> credit 70/3 = 23.3333 USD
//  RC1 receipt cust1 linked SI1 02-16: 50 USD (cb-main)
//  PI1 direct credit USD sup-a 02-03: C 10x20 = 200, due 03-05; PAY1 unlinked 120 USD 02-20 (cb-main)
//  F: new item cost 2 USD, min 5, qty 3 -> 1 shortage line
//  Net sales USD = 150+40+50-23.3333 = 216.6667 ; EGP (doc-date 48.5) = 7275+1940+2425-1131.67 = 10508.33
//  COGS USD = A3x10+B2x20 + C4x5 + B1x20 - A1x10 = 100 -> EGP @48.5 = 4850 ; GP = 5658.33 EGP / 116.67 USD
//  Inventory (qty x catalog cost, USD @ today 50): A98x10+B97x20+C96x5+F3x2 = 3406 USD = 170,300 EGP
//  Liquidity: cb-main 1000+50-120=930 USD, bank-usd 50 USD, cb-egp 1940 EGP -> 1940+980x50 = 50,940 EGP
//  AR cust1 = 150-23.3333-50 = 76.67 USD ; cust2 0. AP sup-a = 80 USD (PI due 03-05; as of 03-31 -> 26 days -> d1_30)
import { setup, inv, line, rcpt, pay, directPi } from "@/lib/test-support/finance-fixture";
import { check, info, summary } from "./hh";
import { addExchangeRate } from "@/lib/exchange-rates-store";
import { createItem } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { receiveStock, getStockQty } from "@/lib/inventory-stock-store";
import { createSalesInvoice, postSalesInvoice, cancelSalesInvoice } from "@/lib/sales-invoices-store";
import { createSalesReturn, postSalesReturn } from "@/lib/sales-returns-store";
import { createReceiptPayment, postReceiptPayment } from "@/lib/receipts-payments-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";
import { buildSalesReport, salesSeriesFor, customerReceivable } from "@/lib/sales-reports-hub";
import { buildProfitReport } from "@/lib/profit-reports-hub";
import { buildInventoryHubReport } from "@/lib/inventory-reports-hub";
import { buildAgingReport, buildPartyStatement, listPartyBalances, listTreasuryLedger } from "@/lib/financial-reports-hub";
import { buildCustomerHistorySummary } from "@/lib/customer-ar";
import { buildCustomerBalanceRows, buildSupplierBalanceRows, buildFinanceOverviewKpis } from "@/lib/finance-balances";
import { listLowStockRows } from "@/lib/inventory-low-stock";
import { getCashboxById } from "@/lib/cashboxes-store";
import { getBankAccountById } from "@/lib/bank-accounts-store";
import { buildFinancePeriodTotals } from "@/lib/finance-dashboard";

const c = setup({ cashUsd: 1000 });
addExchangeRate({ egpPerUsd: "50", effectiveDate: "2026-03-01", notes: "probe" });
const F = createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-F", nameEn: "F", nameAr: "F", itemType: "spare_part", unitOfMeasure: "pcs", minStock: "5", costUsd: "2", status: "active" } as never).id;
receiveStock({ warehouseId: c.wh, itemId: F, qty: 3, reason: "seed" });

const si1 = createSalesInvoice(inv(c, { invoiceDate: "2026-02-02", lines: [line(c.itemA, 3, 25, 5), line(c.itemB, 2, 40)] })); postSalesInvoice(si1.id);
const si2 = createSalesInvoice(inv(c, { customerId: c.cust2, invoiceDate: "2026-02-05", paymentMethod: "cash", currency: "EGP", lines: [line(c.itemC, 4, 485)] })); postSalesInvoice(si2.id);
const si3 = createSalesInvoice(inv(c, { invoiceDate: "2026-02-10", lines: [line(c.itemA, 2, 30)] })); postSalesInvoice(si3.id); cancelSalesInvoice(si3.id);
const si4 = createSalesInvoice(inv(c, { customerId: c.cust2, invoiceDate: "2026-02-12", paymentMethod: "bank_transfer", lines: [line(c.itemB, 1, 50)] })); postSalesInvoice(si4.id);
const r1 = createSalesReturn({ invoiceId: si1.id, warehouseId: c.wh, returnDate: "2026-02-15", reason: "r", notes: "", lines: [{ itemId: c.itemA, quantity: "1", condition: "sellable" }] } as never); postSalesReturn(r1.id);
const rc1 = createReceiptPayment(rcpt(c, 50, { salesInvoiceId: si1.id, documentDate: "2026-02-16" })); postReceiptPayment(rc1.id);
const pi1 = createDirectPurchaseInvoice(directPi(c, { invoiceDate: "2026-02-03", dueDate: "2026-03-05", lines: [{ itemId: c.itemC, quantity: "10", unitPrice: "20" }] })); postPurchaseInvoice(pi1.id);
const p1 = createReceiptPayment(pay(c, 120, { documentDate: "2026-02-20" })); postReceiptPayment(p1.id);

check("STOCK", "A=98 B=97 C=96 F=3", [98, 97, 96, 3], [getStockQty(c.wh, c.itemA), getStockQty(c.wh, c.itemB), getStockQty(c.wh, c.itemC), getStockQty(c.wh, F)]);
check("TREAS", "cb-main 930 / cb-egp 1940 / bank-usd 50", [930, 1940, 50], [getCashboxById("cb-main")!.balance, getCashboxById("cb-egp")!.balance, getBankAccountById("bank-usd")!.balance]);

// ---------- Dashboard ----------
const feb = { start: new Date(2026, 1, 1), end: new Date(2026, 1, 28), preset: "custom" } as never;
const k = Object.fromEntries(buildDashboardKpis(feb).map((x) => [x.id, x]));
check("TA-12-01", "dashboard total sales Feb (EGP, doc-date FX)", 10508.33, k["total-sales"].value as number, 0.02);
check("TA-12-08", "dashboard gross profit Feb (EGP)", 5658.33, k["gross-profit"].value as number, 0.02);
check("TA-12-03", "dashboard inventory value (EGP @ today 50)", 170300, k["inventory-value"].value as number);
check("TA-12-06/07", "dashboard liquidity (EGP)", 50940, k["liquidity"].value as number);
check("TA-12-09", "dashboard shortages", 1, k["shortages"].value as number);
check("AM-62", "GP sparkline is not the sales sparkline", false, JSON.stringify(k["gross-profit"].sparkline) === JSON.stringify(k["total-sales"].sparkline));
info("TA-12", "dashboard KPI ids", Object.keys(k));

// ---------- Sales report (TA-11-01/02) ----------
const sUsd = buildSalesReport({ from: "2026-02-01", to: "2026-02-28", currency: "USD" }, "day");
check("TA-11-01", "sales USD gross/disc/invoiceNet/returns/net", [245, 5, 240, 23.33, 216.67], [sUsd.totals.gross, sUsd.totals.discounts, sUsd.totals.invoiceNet, sUsd.totals.returns, sUsd.totals.netSales].map((n) => Math.round(n * 100) / 100));
check("TA-11-01", "invoiceCount 3, cancelled 1", [3, 1], [sUsd.totals.invoiceCount, sUsd.cancelledCount]);
const daily = Object.fromEntries(sUsd.series.filter((p) => Math.abs(p.netSales) > 0.001).map((p) => [p.key, Math.round(p.netSales * 100) / 100]));
check("TA-11-01a", "daily net series", { "2026-02-02": 150, "2026-02-05": 40, "2026-02-12": 50, "2026-02-15": -23.33 }, daily);
const weekly = salesSeriesFor(sUsd, "week");
check("TA-11-01b", "weekly series sums to 216.67", 216.67, weekly.reduce((s, p) => s + p.netSales, 0));
info("TA-11-01b", "weekly buckets", weekly.filter((p) => p.netSales).map((p) => [p.key, p.from, p.to, Math.round(p.netSales * 100) / 100]));
const monthly = salesSeriesFor(sUsd, "month");
check("TA-11-01c", "monthly Feb = 216.67", 216.67, monthly.find((p) => p.key.includes("02"))?.netSales ?? NaN);
const yr = buildSalesReport({ from: "2026-01-01", to: "2026-12-31", currency: "USD" }, "year");
check("TA-11-01d", "yearly 2026 = 216.67", 216.67, yr.series.reduce((s, p) => s + p.netSales, 0));
const sEgp = buildSalesReport({ from: "2026-02-01", to: "2026-02-28", currency: "EGP" });
check("TA-11-01", "sales EGP net = dashboard figure 10508.33", 10508.33, sEgp.totals.netSales, 0.02);
const byCust = Object.fromEntries(sUsd.customers.map((r) => [r.customerId, Math.round(r.netSales * 100) / 100]));
check("TA-11-02a", "by customer USD", { [c.cust]: 126.67, [c.cust2]: 90 }, byCust);
const byItem = Object.fromEntries(sUsd.items.map((r) => [r.itemId, Math.round(r.netSales * 100) / 100]));
check("TA-11-02b", "by item USD (A,B,C)", [46.67, 130, 40], [byItem[c.itemA], byItem[c.itemB], byItem[c.itemC]]);
check("TA-11-02b", "item A units sold/returned/net 3/1/2", [3, 1, 2], (() => { const r = sUsd.items.find((x) => x.itemId === c.itemA)!; return [r.unitsSold, r.unitsReturned, r.netUnits]; })());

// ---------- Profit (TA-11-03) ----------
const pUsd = buildProfitReport({ from: "2026-02-01", to: "2026-02-28", currency: "USD" });
check("TA-11-03a", "profit report net sales USD", 216.67, pUsd.totals.netSales);
check("TA-11-03b", "COGS USD 100 (catalog estimate)", 100, pUsd.totals.cogs as number);
check("TA-11-03c", "gross profit USD 116.67", 116.67, pUsd.totals.grossProfit as number);
check("TA-11-03c", "gross margin % 53.85", 53.85, pUsd.totals.grossMarginPct as number, 0.02);
const pEgp = buildProfitReport({ from: "2026-02-01", to: "2026-02-28", currency: "EGP" });
check("TA-11-03c", "profit report GP EGP = dashboard GP 5658.33", 5658.33, pEgp.totals.grossProfit as number, 0.02);
info("TA-11-03d", "net profit status", pUsd.net);
const pItems = Object.fromEntries(pUsd.items.map((r: any) => [r.itemId, Math.round((r.grossProfit ?? r.costedProfit) * 100) / 100]));
check("TA-11-03c", "GP by item USD A=46.67-20=26.67, B=130-60=70, C=40-20=20", [26.67, 70, 20], [pItems[c.itemA], pItems[c.itemB], pItems[c.itemC]]);

// ---------- Inventory hub (TA-11-04) ----------
const ih = buildInventoryHubReport({ from: "2026-01-01", to: "2026-12-31", currency: "EGP" });
check("TA-11-04a", "inventory hub value EGP = dashboard 170300", 170300, ih.totals.value as number);
check("TA-11-04a", "hub value = dashboard KPI", true, Math.abs((ih.totals.value ?? 0) - ((k["inventory-value"].value as number) ?? -1)) < 0.01);
check("TA-11-04b", "hub low count 1 (F 3<5)", 1, ih.totals.lowCount);
check("TA-11-04b", "/low-stock rows 1", 1, listLowStockRows().length);
const ihUsd = buildInventoryHubReport({ from: "2026-01-01", to: "2026-12-31", currency: "USD" });
check("TA-11-04a", "inventory hub value USD 3406", 3406, ihUsd.totals.value as number);
const whRow = ih.warehouses.find((w: any) => w.warehouseId === c.wh) as any;
check("TA-11-04f", "warehouse balance qty 98+97+96+3=294", 294, whRow?.qty ?? whRow?.totalQty ?? NaN);
const ledA = ih.ledger.filter((r: any) => r.itemId === c.itemA);
check("TA-11-04e", "item A ledger signed sum = 98", 98, ledA.reduce((s: number, r: any) => s + r.signed, 0));
check("TA-11-04e", "item A ledger opening before first movement = 0", 0, ledA[ledA.length - 1].balanceBefore);
info("TA-11-04e", "item A ledger rows (date, type, signed)", ledA.map((r: any) => [r.date, r.type, r.referenceType, r.signed, r.balanceBefore, r.balanceAfter]));
const febInv = buildInventoryHubReport({ from: "2026-02-01", to: "2026-02-28", currency: "EGP" });
check("TA-11-04e/back-dated", "Feb inventory movements show the Feb sales/return/cancel (doc-dated): 7 lines", 7, febInv.movements.length);
check("TA-11-04d/AM-59", "fast-moving A issueQty excludes cancelled invoice (3)", 3, (ih.fast.find((r: any) => r.itemId === c.itemA) as any)?.issueQty);
info("TA-11-04d", "fast-moving rows", ih.fast.map((r: any) => [r.itemCode, r.issueQty, r.outboundQty]));
info("TA-11-04c", "slow-moving rows", ih.slow.length);

// ---------- AR / AP / statements (TA-08, TA-10, TA-11-05) ----------
check("TA-08-04.a", "customer-ar outstanding cust1 76.67", 76.67, buildCustomerHistorySummary(c.cust).outstandingUsd);
check("TA-10-03-01.a", "finance-balances cust1 76.67", 76.67, buildCustomerBalanceRows().find((r) => r.customerId === c.cust)!.outstandingUsd);
check("B5", "sales hub customerReceivable cust1 76.67", 76.67, customerReceivable(c.cust, { from: "2026-02-01", to: "2026-02-28", currency: "USD" }).outstanding);
const st = buildPartyStatement("customer", c.cust, "USD");
check("TA-11-05a", "customer statement debit 150 credit 73.33 closing 76.67", [150, 73.33, 76.67], [st.debits, st.credits, st.closing].map((n) => Math.round(n * 100) / 100));
check("TA-11-05a", "statement index balance cust1 76.67", 76.67, listPartyBalances("customer", "USD").find((r) => r.partyId === c.cust)!.balance);
const ar = buildAgingReport("ar", "2026-02-28", "USD");
check("TA-11-05e", "AR aging USD total 76.67 = AR balance", 76.67, ar.total);
const ap = buildAgingReport("ap", "2026-03-31", "USD");
check("TA-11-05e", "AP aging USD total 80, bucket d1_30", [80, 80], [ap.total, ap.buckets.d1_30.amount]);
const sst = buildPartyStatement("supplier", c.sup, "USD");
check("TA-11-05b", "supplier statement 200/120/80", [200, 120, 80], [sst.debits, sst.credits, sst.closing]);
check("TA-10-04-01", "supplier balance rows sup-a 80", 80, buildSupplierBalanceRows().find((r) => r.supplierId === c.sup)!.outstandingUsd);
const fk = buildFinanceOverviewKpis();
check("TA-12-04", "finance overview AR USD 76.67 / AP USD 80", [76.67, 80], [Math.round(fk.accountsReceivableUsd * 100) / 100, fk.accountsPayableUsd]);
const led = listTreasuryLedger("cash", undefined, "cb-main");
check("TA-11-05c", "cash ledger cb-main sums to balance 930", 930, led.reduce((s, r) => s + r.amount, 0));
const bled = listTreasuryLedger("bank", undefined, "bank-usd");
check("TA-11-05d", "bank ledger bank-usd sums to 50", 50, bled.reduce((s, r) => s + r.amount, 0));
check("AM-41", "receipt RC1 movement dated at document date 2026-02-16", "2026-02-16", led.find((r) => r.referenceId === rc1.id)?.at.slice(0, 10));
try { info("TA-12-06", "finance period totals Feb", buildFinancePeriodTotals(feb)); } catch (e) { info("TA-12-06", "finance period totals threw", String(e)); }
summary();
