// q03b — dashboard trend/distribution vs KPI, slow-moving classification, missing-FX behaviour (bl-b, 2026-12-12).
// Scenario: same as q03 sales part (Feb: SI1 150 USD credit, SI2 1940 EGP cash, SI3 cancelled, SI4 50 USD bank, return 23.333 USD).
// Hand: Feb net sales EGP = 10508.33 ; gross invoices EGP (no returns) = 11640 ; PI 200 USD = 9700 EGP.
import { setup, inv, line, directPi } from "@/lib/test-support/finance-fixture";
import { check, info, summary } from "./hh";
import { createSalesInvoice, postSalesInvoice, cancelSalesInvoice } from "@/lib/sales-invoices-store";
import { createSalesReturn, postSalesReturn } from "@/lib/sales-returns-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { buildSalesTrendMonths } from "@/lib/dashboard-sales-trend";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";
import { buildSlowMovingReport } from "@/lib/inventory-reports";
import { listWarehouses } from "@/lib/warehouses-store";
import { listItems } from "@/lib/items-store";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import * as dist from "@/lib/dashboard-sales-distribution";

const c = setup({ cashUsd: 1000 });
const si1 = createSalesInvoice(inv(c, { invoiceDate: "2026-02-02", lines: [line(c.itemA, 3, 25, 5), line(c.itemB, 2, 40)] })); postSalesInvoice(si1.id);
const si2 = createSalesInvoice(inv(c, { customerId: c.cust2, invoiceDate: "2026-02-05", paymentMethod: "cash", currency: "EGP", lines: [line(c.itemC, 4, 485)] })); postSalesInvoice(si2.id);
const si3 = createSalesInvoice(inv(c, { invoiceDate: "2026-02-10", lines: [line(c.itemA, 2, 30)] })); postSalesInvoice(si3.id); cancelSalesInvoice(si3.id);
const si4 = createSalesInvoice(inv(c, { customerId: c.cust2, invoiceDate: "2026-02-12", paymentMethod: "bank_transfer", lines: [line(c.itemB, 1, 50)] })); postSalesInvoice(si4.id);
const r1 = createSalesReturn({ invoiceId: si1.id, warehouseId: c.wh, returnDate: "2026-02-15", reason: "r", notes: "", lines: [{ itemId: c.itemA, quantity: "1", condition: "sellable" }] } as never); postSalesReturn(r1.id);
const pi1 = createDirectPurchaseInvoice(directPi(c, { invoiceDate: "2026-02-03", lines: [{ itemId: c.itemC, quantity: "10", unitPrice: "20" }] })); postPurchaseInvoice(pi1.id);

const trend = buildSalesTrendMonths("2026-02-28");
const febT = trend.find((r: any) => r.key === "2026-02" || r.month === "2026-02") as any;
info("TA-12-13", "trend Feb row", febT);
const feb = { start: new Date(2026, 1, 1), end: new Date(2026, 1, 28), preset: "custom" } as never;
const kSales = buildDashboardKpis(feb).find((x) => x.id === "total-sales")!.value as number;
check("TA-12-13/AM-17", "dashboard trend Feb sales = KPI total sales (net of returns) 10508.33", 10508.33, febT?.sales);
check("AM-17", "trend 'profit' line equals gross profit (5658.33), not sales - purchases", 5658.33, febT?.profit);
info("TA-12-13", "KPI total sales", kSales);
try {
  const names = Object.keys(dist);
  info("TA-12-13", "distribution exports", names);
  const fn = (dist as any).buildDashboardSalesDistribution ?? (dist as any)[names.find((n) => /^build/.test(n))!];
  const d = fn ? fn(feb) : null;
  const total = d ? (Array.isArray(d) ? d : d.slices ?? d.rows ?? []).reduce((s: number, x: any) => s + (x.valueEgp ?? 0), 0) : null;
  check("TA-12-13", "category distribution total (Feb) = KPI net sales 10508.33", 10508.33, total);
} catch (e) { info("TA-12-13", "distribution threw", String(e)); }

// Slow-moving classification (pure function, crafted movements)
const wh = listWarehouses()[0]!;
const items = listItems();
const [X, Y, Z] = items;
const now = new Date("2026-12-12T12:00:00");
const mv = (itemId: string, at: string) => ({ id: at + itemId, type: "issue", warehouseId: wh.id, itemId, qty: 1, reason: "", createdAt: at, direction: "out" });
const bal = [X, Y, Z].map((i) => ({ warehouseId: wh.id, itemId: i.id, qty: 5, updatedAt: "" }));
const rows = buildSlowMovingReport(bal as never, [mv(X.id, "2026-10-01T10:00:00.000Z"), mv(Y.id, "2026-12-08T10:00:00.000Z")] as never, [wh], items, { period: { start: new Date(2026, 11, 1), end: new Date(2026, 11, 12), preset: "custom" } as never, inactivityDays: 30, now });
const cls = Object.fromEntries(rows.map((r) => [r.itemCode, r.classification]));
check("TA-11-04c", "X idle 72d -> slow; Y moved 4d ago -> active; Z none -> no_history", ["slow", "active", "no_history"], [cls[X.itemCode], cls[Y.itemCode], cls[Z.itemCode]]);

// Missing FX: wipe rates -> USD documents must not be counted as EGP
__resetExchangeRatesStoreForTests([]);
const kNoFx = Object.fromEntries(buildDashboardKpis(feb).map((x) => [x.id, x.value]));
info("TA-12-01/AM-19", "KPIs with no FX", kNoFx);
check("AM-19", "no FX: total sales KPI is not USD+EGP raw (must be null or EGP-only 1940)", true, kNoFx["total-sales"] === null || Math.abs((kNoFx["total-sales"] as number) - 1940) < 0.01);
check("AM-19", "no FX: inventory KPI null (USD costs cannot convert)", null, kNoFx["inventory-value"]);
const trendNoFx = buildSalesTrendMonths("2026-02-28").find((r: any) => r.key === "2026-02" || r.month === "2026-02") as any;
check("AM-19", "no FX: trend Feb sales does not add USD as EGP (expect EGP-only 1940 or null)", true, trendNoFx?.sales == null || Math.abs(trendNoFx.sales - 1940) < 0.01);
info("AM-19", "trend Feb no FX", trendNoFx);
summary();
