import type { Locale } from "@/types/i18n";

export type SalesReportsKey =
  | "srp.title"
  | "srp.export"
  | "srp.empty"
  | "srp.chartEmpty"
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
  | "srp.mixedCurrencyNote"
  | "srp.kpi.posted"
  | "srp.kpi.invoices"
  | "srp.kpi.customers"
  | "srp.kpi.avgTicket"
  | "srp.kpi.netQty"
  | "srp.chart.trend"
  | "srp.chart.status"
  | "srp.chart.topCustomers"
  | "srp.chart.topItems"
  | "srp.chart.postedSeries"
  | "srp.chart.invoicesSeries"
  | "srp.granularity.daily"
  | "srp.granularity.weekly"
  | "srp.granularity.monthly"
  | "srp.detail";

const en: Record<SalesReportsKey, string> = {
  "srp.title": "Sales reports",
  "srp.export": "Export",
  "srp.empty": "No rows for the current filters.",
  "srp.chartEmpty": "No posted sales in this period.",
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
    "Charts use EGP projection via demo FX — not a posted ledger.",
  "srp.kpi.posted": "Posted sales",
  "srp.kpi.invoices": "Invoices",
  "srp.kpi.customers": "Customers",
  "srp.kpi.avgTicket": "Avg posted invoice",
  "srp.kpi.netQty": "Net qty sold",
  "srp.chart.trend": "Sales trend",
  "srp.chart.status": "Invoice status",
  "srp.chart.topCustomers": "Top customers",
  "srp.chart.topItems": "Top items by net qty",
  "srp.chart.postedSeries": "Posted (EGP)",
  "srp.chart.invoicesSeries": "Invoices",
  "srp.granularity.daily": "Daily",
  "srp.granularity.weekly": "Weekly",
  "srp.granularity.monthly": "Monthly",
  "srp.detail": "Detail",
};

const ar: Record<SalesReportsKey, string> = {
  "srp.title": "تقارير المبيعات",
  "srp.export": "تصدير",
  "srp.empty": "لا توجد صفوف للفلاتر الحالية.",
  "srp.chartEmpty": "لا توجد مبيعات مرحّلة في هذه الفترة.",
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
    "الرسوم تستخدم إسقاط جنيه عبر سعر صرف تجريبي — وليست دفتراً مرحّلاً.",
  "srp.kpi.posted": "مبيعات مرحّلة",
  "srp.kpi.invoices": "فواتير",
  "srp.kpi.customers": "عملاء",
  "srp.kpi.avgTicket": "متوسط فاتورة مرحّلة",
  "srp.kpi.netQty": "صافي الكمية المباعة",
  "srp.chart.trend": "اتجاه المبيعات",
  "srp.chart.status": "حالة الفواتير",
  "srp.chart.topCustomers": "أعلى العملاء",
  "srp.chart.topItems": "أعلى الأصناف بالصافي",
  "srp.chart.postedSeries": "مرحّل (ج.م)",
  "srp.chart.invoicesSeries": "فواتير",
  "srp.granularity.daily": "يومي",
  "srp.granularity.weekly": "أسبوعي",
  "srp.granularity.monthly": "شهري",
  "srp.detail": "التفاصيل",
};

export function tsr(locale: Locale, key: SalesReportsKey): string {
  return (locale === "ar" ? ar : en)[key];
}
