/**
 * Dashboard sales/purchases trend from posted documents (frontend-local).
 * Profit here is sales − purchases only — not a full P&L.
 */

import { convertUsdToEgp } from "@/lib/exchange-rates-store";
import {
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import {
  listSalesInvoices,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { isoDateString } from "@/lib/date-range";

export interface SalesTrendMonthRow {
  key: string;
  labelEn: string;
  labelAr: string;
  sales: number;
  purchases: number;
  /** sales − purchases (EGP projection). Not net profit. */
  profit: number;
}

const MONTH_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTH_AR = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

function monthKey(isoDate: string): string | null {
  const m = /^(\d{4})-(\d{2})/.exec(isoDate);
  if (!m) return null;
  return `${m[1]}-${m[2]}`;
}

function toEgp(amount: number, currency: "USD" | "EGP", asOf: string): number {
  if (currency === "EGP") return amount;
  return convertUsdToEgp(amount, asOf) ?? amount;
}

/** Last 12 calendar months ending at `asOf` (YYYY-MM-DD), EGP projection. */
export function buildSalesTrendMonths(
  asOfIso = isoDateString(new Date()),
): SalesTrendMonthRow[] {
  const end = new Date(`${asOfIso}T12:00:00Z`);
  const keys: string[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(end);
    d.setUTCMonth(d.getUTCMonth() - i);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    keys.push(`${y}-${m}`);
  }

  const salesBy = new Map<string, number>();
  const purchasesBy = new Map<string, number>();
  for (const k of keys) {
    salesBy.set(k, 0);
    purchasesBy.set(k, 0);
  }

  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted") continue;
    const key = monthKey(inv.invoiceDate);
    if (!key || !salesBy.has(key)) continue;
    const egp = toEgp(salesInvoiceTotal(inv), inv.currency, inv.invoiceDate);
    salesBy.set(key, (salesBy.get(key) ?? 0) + egp);
  }

  for (const inv of listPurchaseInvoices()) {
    if (inv.status !== "posted") continue;
    const key = monthKey(inv.invoiceDate);
    if (!key || !purchasesBy.has(key)) continue;
    const egp = toEgp(
      purchaseInvoiceTotal(inv),
      inv.currency,
      inv.invoiceDate,
    );
    purchasesBy.set(key, (purchasesBy.get(key) ?? 0) + egp);
  }

  return keys.map((key) => {
    const [, mm] = key.split("-");
    const idx = Math.max(0, Number(mm) - 1);
    const sales = salesBy.get(key) ?? 0;
    const purchases = purchasesBy.get(key) ?? 0;
    return {
      key,
      labelEn: MONTH_EN[idx] ?? key,
      labelAr: MONTH_AR[idx] ?? key,
      sales,
      purchases,
      profit: sales - purchases,
    };
  });
}
