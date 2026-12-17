import type { Locale } from "@/types/i18n";

/**
 * CR-PI-03 — strings for the legacy purchase-order resolver
 * (`/purchase-orders/[id]` → linked purchase invoice). EN / AR.
 */
const EN = {
  "poh.table.supplier": "Supplier",
  "poh.table.date": "Order date",
  "poh.table.total": "Total",
  "poh.r.opening": "Opening purchase invoice…",
  "poh.r.none": "No purchase invoice yet",
  "poh.r.noneBody":
    "This purchase was recorded before invoices replaced purchase orders. Create its purchase invoice to continue receiving and payment.",
  "poh.r.create": "Create purchase invoice",
  "poh.r.back": "Purchase invoices",
  "poh.r.notFound": "Purchase not found",
  "poh.ref.invoice": "Purchase invoice",
} as const;

export type PurchaseOrdersHubKey = keyof typeof EN;

const AR: Record<PurchaseOrdersHubKey, string> = {
  "poh.table.supplier": "المورد",
  "poh.table.date": "تاريخ الأمر",
  "poh.table.total": "الإجمالي",
  "poh.r.opening": "جارٍ فتح فاتورة الشراء…",
  "poh.r.none": "لا توجد فاتورة شراء بعد",
  "poh.r.noneBody":
    "سُجلت هذه المشتريات قبل أن تحل الفواتير محل أوامر الشراء. أنشئ فاتورة الشراء الخاصة بها لمتابعة الاستلام والسداد.",
  "poh.r.create": "إنشاء فاتورة شراء",
  "poh.r.back": "فواتير الشراء",
  "poh.r.notFound": "المشتريات غير موجودة",
  "poh.ref.invoice": "فاتورة الشراء",
};

export function tpo(locale: Locale, key: PurchaseOrdersHubKey, vars?: Record<string, string | number>): string {
  let text = (locale === "ar" ? AR : EN)[key] ?? EN[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}
