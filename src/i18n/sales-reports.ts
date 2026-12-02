import type { Locale } from "@/types/i18n";

export type SalesReportsKey =
  | "srp.title"
  | "srp.export"
  | "srp.empty"
  | "srp.allWarehouses"
  | "srp.tab.invoiceSummary"
  | "srp.tab.salesByCustomer"
  | "srp.tab.netSoldByItem"
  | "srp.col.status"
  | "srp.col.count"
  | "srp.col.total"
  | "srp.col.customer"
  | "srp.col.invoices"
  | "srp.col.item"
  | "srp.col.netQty"
  | "srp.toast.exported"
  | "srp.mixedCurrencyNote";

const en: Record<SalesReportsKey, string> = {
  "srp.title": "Sales reports",
  "srp.export": "Export",
  "srp.empty": "No rows for the current filters.",
  "srp.allWarehouses": "All warehouses",
  "srp.tab.invoiceSummary": "Invoice summary",
  "srp.tab.salesByCustomer": "Posted sales by customer",
  "srp.tab.netSoldByItem": "Net sold qty by item",
  "srp.col.status": "Status",
  "srp.col.count": "Count",
  "srp.col.total": "Total",
  "srp.col.customer": "Customer",
  "srp.col.invoices": "Invoices",
  "srp.col.item": "Item",
  "srp.col.netQty": "Net qty",
  "srp.toast.exported": "Report exported to CSV.",
  "srp.mixedCurrencyNote":
    "Totals mix invoice currencies (USD/EGP) — demo summary only, not a posted ledger.",
};

const ar: Record<SalesReportsKey, string> = {
  "srp.title": "تقارير المبيعات",
  "srp.export": "تصدير",
  "srp.empty": "لا توجد صفوف للفلاتر الحالية.",
  "srp.allWarehouses": "كل المخازن",
  "srp.tab.invoiceSummary": "ملخص الفواتير",
  "srp.tab.salesByCustomer": "مبيعات مرحّلة حسب العميل",
  "srp.tab.netSoldByItem": "صافي الكمية المباعة حسب الصنف",
  "srp.col.status": "الحالة",
  "srp.col.count": "العدد",
  "srp.col.total": "الإجمالي",
  "srp.col.customer": "العميل",
  "srp.col.invoices": "فواتير",
  "srp.col.item": "الصنف",
  "srp.col.netQty": "صافي الكمية",
  "srp.toast.exported": "تم تصدير التقرير إلى CSV.",
  "srp.mixedCurrencyNote":
    "الإجماليات تخلط عملات الفواتير (USD/EGP) — ملخص تجريبي وليس دفتراً مرحّلاً.",
};

export function tsr(locale: Locale, key: SalesReportsKey): string {
  return (locale === "ar" ? ar : en)[key];
}