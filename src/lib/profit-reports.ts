/**
 * Profit estimate — posted sales revenue minus catalog unit cost × qty.
 * Same honesty as inventory valuation (frontend demo costing).
 */

import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { getItemById } from "@/lib/items-store";
import {
  listSalesInvoices,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";

export interface ProfitReportRow {
  invoiceNumber: string;
  invoiceDate: string;
  revenue: number;
  estimatedCost: number;
  estimatedProfit: number;
}

export function buildProfitReport(period?: DateRangeValue): ProfitReportRow[] {
  return listSalesInvoices()
    .filter((inv) => inv.status === "posted")
    .filter((inv) => !period || isoDateInRange(inv.invoiceDate, period))
    .map((inv) => {
      const revenue = salesInvoiceTotal(inv);
      let estimatedCost = 0;
      for (const line of inv.lines) {
        const item = getItemById(line.itemId);
        const unitCost = item?.costUsd ?? 0;
        estimatedCost += unitCost * line.quantity;
      }
      return {
        invoiceNumber: inv.number,
        invoiceDate: inv.invoiceDate,
        revenue,
        estimatedCost,
        estimatedProfit: revenue - estimatedCost,
      };
    });
}

export function profitReportTotals(rows: readonly ProfitReportRow[]) {
  return rows.reduce(
    (acc, r) => ({
      revenue: acc.revenue + r.revenue,
      estimatedCost: acc.estimatedCost + r.estimatedCost,
      estimatedProfit: acc.estimatedProfit + r.estimatedProfit,
    }),
    { revenue: 0, estimatedCost: 0, estimatedProfit: 0 },
  );
}