// AM-59 remaining parts: operationId reuse, fast-moving incl. cancelled invoices.
import { setup, check, summary, inv, line } from "./h";
import { receiveStock, issueStock, listStockMovements, getStockQty, listStockBalances } from "@/lib/inventory-stock-store";
import { createSalesInvoice, postSalesInvoice, cancelSalesInvoice } from "@/lib/sales-invoices-store";
import { buildFastMovingReport } from "@/lib/inventory-reports";
import { listWarehouses } from "@/lib/warehouses-store";
import { listItems } from "@/lib/items-store";

{
  const c = setup();
  const m1 = receiveStock({ warehouseId: c.wh, itemId: c.itemA, qty: 5, reason: "x", operationId: "op-1" });
  let code = "ok";
  let m2: any;
  try { m2 = receiveStock({ warehouseId: c.wh, itemId: c.itemB, qty: 7, reason: "y", operationId: "op-1" }); } catch (e: any) { code = `throw:${e.code ?? e.message}`; }
  check("AM-59", "operationId reused for a different item/qty -> mismatch error", "throw:*", code.startsWith("throw") ? "throw:*" : `ok(returned movement item=${m2?.itemId === c.itemA ? "A(unrelated)" : m2?.itemId} qty=${m2?.qty})`);
  check("AM-59", "item B stock not received (silently skipped)", 100, getStockQty(c.wh, c.itemB));
}
{
  const c = setup();
  const si = createSalesInvoice(inv(c, { invoiceDate: "2026-02-10", lines: [line(c.itemA, 40, 10)] }));
  postSalesInvoice(si.id);
  cancelSalesInvoice(si.id);
  const now = new Date();
  const rows = buildFastMovingReport(listStockMovements(), listStockBalances(), listWarehouses(), listItems(), { period: { start: new Date(now.getFullYear(), 0, 1), end: new Date(now.getFullYear(), 11, 31), preset: "custom" } as any });
  const a = rows.find((r) => r.itemId === c.itemA) as any;
  check("AM-59", "fast-moving excludes the cancelled invoice issue (net 0)", 0, a?.issueQty ?? a?.rankQty ?? 0);
}
summary();
