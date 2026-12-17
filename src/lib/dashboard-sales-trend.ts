/**
 * Dashboard monthly trend from posted documents (frontend-local).
 * Sales = posted sales net of returns and Profit = gross profit, using the
 * exact functions behind the dashboard KPIs (AM-17 — the line used to be
 * sales − purchases). A month with an unconvertible USD amount is null, never
 * USD counted as EGP (AM-19).
 */
import { grossProfitEgpForRange, salesNetEgpForRange } from "@/lib/dashboard-metrics";

import { convertUsdToEgp } from "@/lib/exchange-rates-store";
import {
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { isoDateString } from "@/lib/date-range";

export interface SalesTrendMonthRow {
  key: string;
  labelEn: string;
  labelAr: string;
  /** Posted sales net of returns, EGP; null when a rate is missing. */
  sales: number | null;
  /** Posted purchases, EGP; null when a rate is missing. */
  purchases: number | null;
  /** Gross profit (same as the dashboard KPI), EGP; null when a rate is missing. */
  profit: number | null;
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

function toEgp(amount: number, currency: "USD" | "EGP", asOf: string): number | null {
  if (currency === "EGP") return amount;
  return convertUsdToEgp(amount, asOf);
}

function monthRange(key: string): { from: string; to: string } {
  const [y, m] = key.split("-").map(Number);
  const last = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
  return { from: `${key}-01`, to: `${key}-${String(last).padStart(2, "0")}` };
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

  const purchasesBy = new Map<string, number | null>();
  for (const k of keys) purchasesBy.set(k, 0);

  for (const inv of listPurchaseInvoices()) {
    if (inv.status !== "posted") continue;
    const key = monthKey(inv.invoiceDate);
    if (!key || !purchasesBy.has(key)) continue;
    const prev = purchasesBy.get(key);
    if (prev == null) continue;
    const egp = toEgp(purchaseInvoiceTotal(inv), inv.currency, inv.invoiceDate);
    purchasesBy.set(key, egp == null ? null : prev + egp);
  }

  return keys.map((key) => {
    const [, mm] = key.split("-");
    const idx = Math.max(0, Number(mm) - 1);
    const range = monthRange(key);
    return {
      key,
      labelEn: MONTH_EN[idx] ?? key,
      labelAr: MONTH_AR[idx] ?? key,
      sales: salesNetEgpForRange(range),
      purchases: purchasesBy.get(key) ?? null,
      profit: grossProfitEgpForRange(range),
    };
  });
}
