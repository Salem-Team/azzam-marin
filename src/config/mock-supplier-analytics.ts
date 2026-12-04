/**
 * Supplier analytics for overview charts/KPIs.
 * PO status + recent rows use live stores; monthly/category fallbacks stay
 * empty (or zero) when no posted invoices/payments exist — no fabricated trends.
 */

import {
  listPurchaseOrders,
  purchaseOrderTotal,
} from "@/lib/purchase-orders-store";
import {
  listLiveSupplierPayments,
  listLiveSupplierPurchases,
} from "@/lib/suppliers/supplier-live-ledger";
import type { PurchaseOrderStatus } from "@/types/purchase-order";
import type { SupplierRecord } from "@/types/supplier";

function mapLivePoStatus(status: PurchaseOrderStatus): SupplierPoStatus {
  switch (status) {
    case "draft":
    case "submitted":
      return "open";
    case "approved":
      return "inProgress";
    case "partially_received":
      return "partial";
    case "received":
      return "completed";
    case "cancelled":
      return "completed";
  }
}

export type SupplierPoStatus =
  | "open"
  | "inProgress"
  | "partial"
  | "completed";

export type SupplierPaymentMethod = "bankTransfer" | "swift" | "cash";

export interface SupplierMonthPoint {
  key: string;
  labelEn: string;
  labelAr: string;
  purchases: number;
  payments: number;
}

export interface SupplierCategoryShare {
  id: string;
  labelEn: string;
  labelAr: string;
  value: number;
  pct: number;
}

export interface SupplierRecentOrder {
  id: string;
  date: string;
  amount: number;
  status: SupplierPoStatus;
}

export interface SupplierRecentPurchase {
  id: string;
  date: string;
  amount: number;
  status: "received" | "pending";
}

export interface SupplierRecentPayment {
  id: string;
  date: string;
  amount: number;
  method: SupplierPaymentMethod;
}

export interface SupplierAnalytics {
  monthly: SupplierMonthPoint[];
  categoryShare: SupplierCategoryShare[];
  poStatus: { id: SupplierPoStatus; count: number }[];
  poTotal: number;
  openPoCount: number;
  openPoValue: number;
  reliabilityPct: number;
  trendPurchasesPct: number;
  trendPaymentsPct: number;
  trendBalancePct: number;
  recentOrders: SupplierRecentOrder[];
  recentPurchases: SupplierRecentPurchase[];
  recentPayments: SupplierRecentPayment[];
  statementLines: {
    id: string;
    date: string;
    labelEn: string;
    labelAr: string;
    debit: number;
    credit: number;
    balance: number;
  }[];
}

const MONTHS: { key: string; labelEn: string; labelAr: string }[] = [
  { key: "01", labelEn: "Jan", labelAr: "يناير" },
  { key: "02", labelEn: "Feb", labelAr: "فبراير" },
  { key: "03", labelEn: "Mar", labelAr: "مارس" },
  { key: "04", labelEn: "Apr", labelAr: "أبريل" },
  { key: "05", labelEn: "May", labelAr: "مايو" },
  { key: "06", labelEn: "Jun", labelAr: "يونيو" },
  { key: "07", labelEn: "Jul", labelAr: "يوليو" },
  { key: "08", labelEn: "Aug", labelAr: "أغسطس" },
  { key: "09", labelEn: "Sep", labelAr: "سبتمبر" },
  { key: "10", labelEn: "Oct", labelAr: "أكتوبر" },
  { key: "11", labelEn: "Nov", labelAr: "نوفمبر" },
  { key: "12", labelEn: "Dec", labelAr: "ديسمبر" },
];

function splitTotal(total: number, weights: number[]): number[] {
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((w) => Math.round((total * w) / sumW));
  const drift = total - raw.reduce((a, b) => a + b, 0);
  raw[raw.length - 1] += drift;
  return raw;
}

function categoryWeights(category: SupplierRecord["category"]): number[] {
  switch (category) {
    case "engines":
      return [45, 25, 15, 10, 5];
    case "spareParts":
      return [15, 45, 20, 12, 8];
    case "electrical":
      return [10, 20, 45, 15, 10];
    case "oilsFilters":
      return [5, 15, 10, 55, 15];
    default:
      return [20, 20, 20, 20, 20];
  }
}

export function getSupplierAnalytics(supplier: SupplierRecord): SupplierAnalytics {
  const linkedPurchases = listLiveSupplierPurchases(supplier.id);
  const linkedPayments = listLiveSupplierPayments(supplier.id).filter(
    (p) => p.status === "posted",
  );

  const year = new Date().getFullYear();
  const monthlyBuckets = MONTHS.map((m) => ({
    ...m,
    purchases: 0,
    payments: 0,
  }));
  for (const p of linkedPurchases) {
    if (!p.date.startsWith(String(year))) continue;
    const idx = Number(p.date.slice(5, 7)) - 1;
    if (idx >= 0 && idx < 12) monthlyBuckets[idx]!.purchases += p.amount;
  }
  for (const p of linkedPayments) {
    if (!p.date.startsWith(String(year))) continue;
    const idx = Number(p.date.slice(5, 7)) - 1;
    if (idx >= 0 && idx < 12) monthlyBuckets[idx]!.payments += p.amount;
  }
  const monthly: SupplierMonthPoint[] = monthlyBuckets.map((m) => ({
    key: m.key,
    labelEn: m.labelEn,
    labelAr: m.labelAr,
    purchases: m.purchases,
    payments: m.payments,
  }));

  const purchaseTotal = linkedPurchases.reduce((s, p) => s + p.amount, 0);
  const catLabels = [
    { id: "engines", labelEn: "Main Engines", labelAr: "محركات رئيسية" },
    { id: "parts", labelEn: "Spare Parts", labelAr: "قطع غيار" },
    { id: "electrical", labelEn: "Electrical", labelAr: "أنظمة كهربائية" },
    { id: "oils", labelEn: "Oils & Filters", labelAr: "زيوت وفلاتر" },
    { id: "other", labelEn: "Others", labelAr: "أخرى" },
  ];
  /** Category mix is approximate from supplier master category until line-level tags exist. */
  const catValues =
    purchaseTotal > 0
      ? splitTotal(Math.round(purchaseTotal), categoryWeights(supplier.category))
      : [0, 0, 0, 0, 0];
  const categoryShare: SupplierCategoryShare[] = catLabels.map((c, i) => {
    const value = catValues[i] ?? 0;
    return {
      ...c,
      value,
      pct: purchaseTotal ? Math.round((value / purchaseTotal) * 100) : 0,
    };
  });

  /** Live purchase-order store only — do not blend demo ledger PO rows into KPIs. */
  const linkedOrders = listPurchaseOrders()
    .filter((o) => o.supplierId === supplier.id && o.status !== "cancelled")
    .map((o) => ({
      id: o.id,
      date: o.orderDate,
      amount: purchaseOrderTotal(o),
      status: mapLivePoStatus(o.status),
    }));
  const recentOrders: SupplierRecentOrder[] = linkedOrders
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5)
    .map((o) => ({
      id: o.id,
      date: o.date,
      amount: o.amount,
      status: o.status,
    }));

  const poStatus: { id: SupplierPoStatus; count: number }[] = (
    ["open", "inProgress", "partial", "completed"] as const
  ).map((id) => ({
    id,
    count: linkedOrders.filter((o) => o.status === id).length,
  }));
  const poTotal = linkedOrders.length;
  const openOrders = linkedOrders.filter(
    (o) =>
      o.status === "open" ||
      o.status === "inProgress" ||
      o.status === "partial",
  );
  const openPoCount = openOrders.length;
  const openPoValue = openOrders.reduce((sum, o) => sum + o.amount, 0);

  const recentPurchases: SupplierRecentPurchase[] = linkedPurchases
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      date: p.date,
      amount: p.amount,
      status: p.status,
    }));

  const recentPayments: SupplierRecentPayment[] = linkedPayments
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      date: p.date,
      amount: p.amount,
      method: p.method,
    }));

  const movements = [
    ...linkedPurchases.map((p) => ({
      id: p.id,
      date: p.date,
      labelEn: `Purchase invoice ${p.id}`,
      labelAr: `فاتورة مشتريات ${p.id}`,
      debit: p.amount,
      credit: 0,
    })),
    ...linkedPayments.map((p) => ({
      id: p.id,
      date: p.date,
      labelEn: `Payment ${p.id}`,
      labelAr: `دفعة ${p.id}`,
      debit: 0,
      credit: p.amount,
    })),
  ].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    return a.id.localeCompare(b.id);
  });

  let running = 0;
  const statementLines = movements.map((row) => {
    running += row.debit - row.credit;
    return { ...row, balance: running };
  });

  const last3 = monthly.slice(-3);
  const prev3 = monthly.slice(-6, -3);
  const sumP = (rows: SupplierMonthPoint[]) =>
    rows.reduce((s, r) => s + r.purchases, 0);
  const sumPay = (rows: SupplierMonthPoint[]) =>
    rows.reduce((s, r) => s + r.payments, 0);
  const prevPurch = sumP(prev3);
  const lastPurch = sumP(last3);
  const prevPay = sumPay(prev3);
  const lastPay = sumPay(last3);
  const pct = (cur: number, prev: number) =>
    prev > 0 ? Math.round(((cur - prev) / prev) * 100) : cur > 0 ? 100 : 0;

  return {
    monthly,
    categoryShare,
    poStatus,
    poTotal,
    openPoCount,
    openPoValue,
    reliabilityPct:
      poTotal === 0
        ? 0
        : Math.round(
            (100 *
              linkedOrders.filter((o) => o.status === "completed").length) /
              poTotal,
          ),
    trendPurchasesPct: pct(lastPurch, prevPurch),
    trendPaymentsPct: pct(lastPay, prevPay),
    trendBalancePct: pct(
      lastPurch - lastPay,
      prevPurch - prevPay,
    ),
    recentOrders,
    recentPurchases,
    recentPayments,
    statementLines,
  };
}
