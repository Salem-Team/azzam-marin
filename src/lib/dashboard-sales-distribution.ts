/**
 * Dashboard sales distribution by catalog category from posted sales invoices.
 * Value metric: line net converted to EGP. Quantity metric: sold units.
 * Honest empty when no posted sales (or no convertible FX for USD lines).
 */

import type { DateRangeValue } from "@/lib/date-range";
import { isoDateString } from "@/lib/date-range";
import { convertUsdToEgp } from "@/lib/exchange-rates-store";
import { getItemById } from "@/lib/items-store";
import {
  listSalesInvoices,
  salesInvoiceLineNet,
} from "@/lib/sales-invoices-store";
import type { ItemCategoryId } from "@/types/catalog";

export interface SalesCategoryBucket {
  id: ItemCategoryId;
  valueEgp: number;
  quantity: number;
}

function toEgp(
  amount: number,
  currency: "USD" | "EGP",
  asOf: string,
): number | null {
  if (currency === "EGP") return amount;
  return convertUsdToEgp(amount, asOf);
}

function dayInRange(iso: string, period?: DateRangeValue): boolean {
  if (!period?.start || !period?.end) return true;
  const day = iso.slice(0, 10);
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  return day >= from && day <= to;
}

/** Aggregate posted sales by item mainCategory within an optional period. */
export function buildSalesDistributionByCategory(
  period?: DateRangeValue,
): SalesCategoryBucket[] {
  const buckets = new Map<ItemCategoryId, SalesCategoryBucket>();

  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted") continue;
    const asOf = inv.invoiceDate || inv.updatedAt;
    if (!dayInRange(asOf, period)) continue;

    for (const line of inv.lines) {
      const item = getItemById(line.itemId);
      const category: ItemCategoryId = item?.mainCategory ?? "uncategorized";
      const egp = toEgp(salesInvoiceLineNet(line), inv.currency, asOf);
      if (egp == null) continue;
      const cur = buckets.get(category) ?? {
        id: category,
        valueEgp: 0,
        quantity: 0,
      };
      cur.valueEgp += egp;
      cur.quantity += Math.max(0, line.quantity);
      buckets.set(category, cur);
    }
  }

  return [...buckets.values()]
    .filter((b) => b.valueEgp > 0 || b.quantity > 0)
    .sort((a, b) => b.valueEgp - a.valueEgp);
}
