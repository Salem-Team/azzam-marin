import type { LegacyDocKind } from "@/lib/legacy-archive";
import type { Locale } from "@/types/i18n";

/** Quick Systems history archive (CR-LEGACY-ARCHIVE-01) — EN / AR strings. */
const EN = {
  "la.title": "Quick Systems archive",
  "la.subtitle": "Read-only history from the previous system",
  "la.readOnly": "Read only — does not affect stock or balances",
  "la.unavailable": "The archive is not installed on this device.",
  "la.loadError": "The archive could not be loaded.",
  "la.loading": "Loading…",
  "la.loadMore": "Load more",
  "la.notFound": "This record is not in the archive.",
  "la.back": "Quick Systems archive",
  "la.search.docs": "Number, customer, supplier or item…",
  "la.search.parties": "Name or code…",
  "la.search.cash": "Type, party or number…",
  "la.search.expenses": "Category or description…",

  "la.tab.docs": "Documents",
  "la.tab.customers": "Customers",
  "la.tab.suppliers": "Suppliers",
  "la.tab.cash": "Cash box",
  "la.tab.expenses": "Expenses",

  "la.kind.all": "All documents",

  "la.kpi.sales": "Sales invoices",
  "la.kpi.purchases": "Purchase invoices",
  "la.kpi.period": "Period",
  "la.kpi.ledger": "Account entries",

  "la.col.number": "No.",
  "la.col.date": "Date",
  "la.col.type": "Type",
  "la.col.party": "Party",
  "la.col.warehouse": "Warehouse",
  "la.col.payment": "Payment",
  "la.col.lines": "Lines",
  "la.col.total": "Total",
  "la.col.name": "Name",
  "la.col.code": "Code",
  "la.col.entries": "Entries",
  "la.col.charges": "Charges",
  "la.col.payments": "Payments",
  "la.col.balance": "Balance",
  "la.col.lastDate": "Last entry",
  "la.col.ref": "Ref.",
  "la.col.method": "Method",
  "la.col.cashbox": "Cash box",
  "la.col.in": "In",
  "la.col.out": "Out",
  "la.col.user": "User",
  "la.col.category": "Category",
  "la.col.description": "Description",
  "la.col.amount": "Amount",
  "la.col.item": "Item",
  "la.col.brand": "Group",
  "la.col.unit": "Unit",
  "la.col.qty": "Qty",
  "la.col.price": "Price",
  "la.col.discount": "Discount",
  "la.col.note": "Note",

  "la.sum.matching": "Total of matching rows",
  "la.sum.open": "Open balances",
  "la.doc.seller": "Salesperson",
  "la.doc.cashbox": "Cash box",
  "la.doc.user": "Entered by",
  "la.doc.time": "Time",
  "la.doc.subtype": "Adjustment",
  "la.doc.lines": "Lines",
  "la.stmt.title": "Account statement",
  "la.stmt.customerBalance": "Balance owed by the customer",
  "la.stmt.supplierBalance": "Balance owed to the supplier",
  "la.stmt.final": "Closing balance",
};

type LegacyArchiveKey = keyof typeof EN;

const AR: Record<LegacyArchiveKey, string> = {
  "la.title": "أرشيف Quick Systems",
  "la.subtitle": "سجل النظام السابق للاطلاع فقط",
  "la.readOnly": "للاطلاع فقط — لا يؤثر على المخزون أو الأرصدة",
  "la.unavailable": "الأرشيف غير مثبت على هذا الجهاز.",
  "la.loadError": "تعذر تحميل الأرشيف.",
  "la.loading": "جارٍ التحميل…",
  "la.loadMore": "تحميل المزيد",
  "la.notFound": "هذا السجل غير موجود في الأرشيف.",
  "la.back": "أرشيف Quick Systems",
  "la.search.docs": "رقم، عميل، مورد أو صنف…",
  "la.search.parties": "الاسم أو الكود…",
  "la.search.cash": "النوع، الطرف أو الرقم…",
  "la.search.expenses": "البند أو البيان…",

  "la.tab.docs": "المستندات",
  "la.tab.customers": "العملاء",
  "la.tab.suppliers": "الموردين",
  "la.tab.cash": "الخزينة",
  "la.tab.expenses": "المصروفات",

  "la.kind.all": "كل المستندات",

  "la.kpi.sales": "فواتير المبيعات",
  "la.kpi.purchases": "فواتير المشتريات",
  "la.kpi.period": "الفترة",
  "la.kpi.ledger": "قيود الحسابات",

  "la.col.number": "الرقم",
  "la.col.date": "التاريخ",
  "la.col.type": "النوع",
  "la.col.party": "الطرف",
  "la.col.warehouse": "المخزن",
  "la.col.payment": "الدفع",
  "la.col.lines": "الأصناف",
  "la.col.total": "الإجمالي",
  "la.col.name": "الاسم",
  "la.col.code": "الكود",
  "la.col.entries": "القيود",
  "la.col.charges": "مستحق",
  "la.col.payments": "مسدد",
  "la.col.balance": "الرصيد",
  "la.col.lastDate": "آخر حركة",
  "la.col.ref": "المرجع",
  "la.col.method": "الطريقة",
  "la.col.cashbox": "الخزينة",
  "la.col.in": "وارد",
  "la.col.out": "منصرف",
  "la.col.user": "المستخدم",
  "la.col.category": "البند",
  "la.col.description": "البيان",
  "la.col.amount": "المبلغ",
  "la.col.item": "الصنف",
  "la.col.brand": "المجموعة",
  "la.col.unit": "الوحدة",
  "la.col.qty": "الكمية",
  "la.col.price": "السعر",
  "la.col.discount": "الخصم",
  "la.col.note": "ملاحظة",

  "la.sum.matching": "إجمالي النتائج",
  "la.sum.open": "الأرصدة المفتوحة",
  "la.doc.seller": "البائع",
  "la.doc.cashbox": "الخزينة",
  "la.doc.user": "أدخلها",
  "la.doc.time": "الوقت",
  "la.doc.subtype": "نوع التسوية",
  "la.doc.lines": "الأصناف",
  "la.stmt.title": "كشف حساب",
  "la.stmt.customerBalance": "الرصيد المستحق على العميل",
  "la.stmt.supplierBalance": "الرصيد المستحق للمورد",
  "la.stmt.final": "الرصيد الختامي",
};

export type { LegacyArchiveKey };

export function tla(locale: Locale, key: LegacyArchiveKey): string {
  return (locale === "ar" ? AR : EN)[key] ?? EN[key];
}

const KIND_LABEL: Record<LegacyDocKind, { en: string; ar: string }> = {
  sale: { en: "Sales invoice", ar: "فاتورة مبيعات" },
  sale_return: { en: "Sales return", ar: "مرتجع مبيعات" },
  purchase: { en: "Purchase invoice", ar: "فاتورة مشتريات" },
  purchase_return: { en: "Purchase return", ar: "مرتجع مشتريات" },
  stock_adjustment: { en: "Stock adjustment", ar: "تسوية مخزون" },
  quote: { en: "Price quote", ar: "عرض سعر" },
};

export function legacyKindLabel(kind: LegacyDocKind, locale: Locale): string {
  return KIND_LABEL[kind][locale === "ar" ? "ar" : "en"];
}
