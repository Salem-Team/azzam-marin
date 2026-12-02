import type { Locale } from "@/types/i18n";

export type ImportFinanceKey =
  | "ish.title"
  | "ish.add"
  | "ish.number"
  | "ish.supplier"
  | "ish.po"
  | "ish.status"
  | "ish.expected"
  | "ish.actual"
  | "ish.container"
  | "ish.notes"
  | "ish.empty"
  | "ish.import"
  | "ish.export"
  | "ish.importUnavailable"
  | "ish.toast.exported"
  | "ish.status.draft"
  | "ish.status.in_transit"
  | "ish.status.arrived"
  | "ish.status.cleared"
  | "ish.status.closed"
  | "ish.status.cancelled"
  | "ic.title"
  | "ic.shipment"
  | "ic.charges"
  | "ic.allocate"
  | "ic.method"
  | "ic.method.value"
  | "ic.method.quantity"
  | "ic.method.weight"
  | "ic.method.manual"
  | "ic.preview"
  | "ic.previewRun"
  | "ic.approveCatalog"
  | "ic.charge.freight"
  | "ic.charge.customs"
  | "ic.charge.insurance"
  | "ic.charge.other"
  | "ic.manualShare"
  | "ic.catalogApplied"
  | "ic.allocated"
  | "ic.empty"
  | "ic.import"
  | "ic.export"
  | "ic.importUnavailable"
  | "ic.toast.exported"
  | "ic.toast.allocated"
  | "ic.grDraft"
  | "ic.postStock"
  | "ic.toast.stockPosted"
  | "ic.toast.stockAlready"
  | "ic.toast.useGoodsReceipt"
  | "fin.title"
  | "fin.cashUsd"
  | "fin.cashEgp"
  | "fin.bankUsd"
  | "fin.bankEgp"
  | "fin.ar"
  | "fin.ap"
  | "fin.demoNote"
  | "cb.title"
  | "cb.add"
  | "cb.code"
  | "cb.balance"
  | "cb.empty"
  | "cb.import"
  | "cb.export"
  | "cb.importUnavailable"
  | "cb.toast.exported"
  | "bank.title"
  | "bank.add"
  | "bank.code"
  | "bank.name"
  | "bank.balance"
  | "bank.empty"
  | "bank.import"
  | "bank.export"
  | "bank.importUnavailable"
  | "bank.toast.exported"
  | "rp.title"
  | "rp.add"
  | "rp.number"
  | "rp.type"
  | "rp.date"
  | "rp.receipt"
  | "rp.payment"
  | "rp.party"
  | "rp.amount"
  | "rp.post"
  | "rp.void"
  | "rp.empty"
  | "rp.import"
  | "rp.export"
  | "rp.importUnavailable"
  | "rp.toast.exported"
  | "rp.status"
  | "rp.status.draft"
  | "rp.status.posted"
  | "rp.status.void"
  | "bal.code"
  | "bal.name"
  | "bal.cust.title"
  | "bal.supp.title"
  | "bal.methodNote"
  | "bal.invoiced"
  | "bal.receipts"
  | "bal.balance"
  | "bal.purchases"
  | "bal.poCommit"
  | "bal.payments"
  | "pi.title"
  | "pi.add"
  | "pi.empty"
  | "pi.post"
  | "pi.supplierInv"
  | "pi.due"
  | "pi.match"
  | "pi.agingTitle"
  | "rpt.pi.title"
  | "rpt.profit.title"
  | "rpt.profit.estimate"
  | "rpt.fin.title"
  | "rpt.export";

const en: Record<ImportFinanceKey, string> = {
  "ish.title": "Import shipments",
  "ish.add": "New shipment",
  "ish.number": "Shipment #",
  "ish.supplier": "Supplier",
  "ish.po": "Purchase order",
  "ish.status": "Status",
  "ish.expected": "Expected arrival",
  "ish.actual": "Actual arrival",
  "ish.container": "Container",
  "ish.notes": "Documents / notes",
  "ish.empty": "No import shipments yet.",
  "ish.import": "Import",
  "ish.export": "Export",
  "ish.importUnavailable": "Import is not available in this demo build.",
  "ish.toast.exported": "Shipments exported.",
  "ish.status.draft": "Draft",
  "ish.status.in_transit": "In transit",
  "ish.status.arrived": "Arrived",
  "ish.status.cleared": "Cleared",
  "ish.status.closed": "Closed",
  "ish.status.cancelled": "Cancelled",
  "ic.title": "Import costs",
  "ic.shipment": "Shipment",
  "ic.charges": "Charges",
  "ic.allocate": "Allocate to lines",
  "ic.method": "Allocation method",
  "ic.method.value": "By value",
  "ic.method.quantity": "By quantity",
  "ic.method.weight": "By weight",
  "ic.method.manual": "Manual shares",
  "ic.preview": "Allocation preview",
  "ic.previewRun": "Preview allocation",
  "ic.approveCatalog": "Approve to catalog landed cost",
  "ic.charge.freight": "Freight",
  "ic.charge.customs": "Customs",
  "ic.charge.insurance": "Insurance",
  "ic.charge.other": "Other",
  "ic.manualShare": "Manual share (USD)",
  "ic.catalogApplied": "Catalog landed applied",
  "ic.allocated": "Allocated",
  "ic.empty": "No import cost worksheets yet.",
  "ic.import": "Import",
  "ic.export": "Export",
  "ic.importUnavailable": "Import is not available in this demo build.",
  "ic.toast.exported": "Import costs exported.",
  "ic.toast.allocated": "Costs allocated to shipment lines.",
  "ic.grDraft": "Prepare GR draft reference",
  "ic.postStock": "Post to warehouse stock",
  "ic.toast.stockPosted": "Import lines posted to warehouse stock.",
  "ic.toast.stockAlready": "Stock already posted for this shipment.",
  "ic.toast.useGoodsReceipt":
    "This shipment is linked to a purchase order — receive via Goods Receipts so PO quantities stay consistent.",
  "fin.title": "Financial overview",
  "fin.cashUsd": "Cash (USD)",
  "fin.cashEgp": "Cash (EGP)",
  "fin.bankUsd": "Bank (USD)",
  "fin.bankEgp": "Bank (EGP)",
  "fin.ar": "Accounts receivable",
  "fin.ap": "Accounts payable",
  "fin.demoNote": "Browser-local aggregates — not server ACID.",
  "cb.title": "Cashboxes",
  "cb.add": "Add cashbox",
  "cb.code": "Code",
  "cb.balance": "Balance",
  "cb.empty": "No cashboxes.",
  "cb.import": "Import",
  "cb.export": "Export",
  "cb.importUnavailable": "Import is not available in this demo build.",
  "cb.toast.exported": "Cashboxes exported.",
  "bank.title": "Bank accounts",
  "bank.add": "Add account",
  "bank.code": "Code",
  "bank.name": "Name",
  "bank.balance": "Balance",
  "bank.empty": "No bank accounts.",
  "bank.import": "Import",
  "bank.export": "Export",
  "bank.importUnavailable": "Import is not available in this demo build.",
  "bank.toast.exported": "Bank accounts exported.",
  "rp.title": "Receipts & payments",
  "rp.add": "New voucher",
  "rp.number": "Number",
  "rp.type": "Type",
  "rp.date": "Date",
  "rp.receipt": "Receipt",
  "rp.payment": "Payment",
  "rp.party": "Party",
  "rp.amount": "Amount",
  "rp.post": "Post",
  "rp.void": "Void",
  "rp.empty": "No vouchers yet.",
  "rp.import": "Import",
  "rp.export": "Export",
  "rp.importUnavailable": "Import is not available in this demo build.",
  "rp.toast.exported": "Vouchers exported.",
  "rp.status": "Status",
  "rp.status.draft": "Draft",
  "rp.status.posted": "Posted",
  "rp.status.void": "Void",
  "bal.code": "Code",
  "bal.name": "Name",
  "bal.cust.title": "Customer balances",
  "bal.supp.title": "Supplier balances",
  "bal.methodNote": "Calculation method",
  "bal.invoiced": "Invoiced (posted)",
  "bal.receipts": "Receipts (posted)",
  "bal.balance": "Balance",
  "bal.purchases": "Purchases on record",
  "bal.poCommit": "PO commitments",
  "bal.payments": "Payments (posted)",
  "pi.title": "Purchase invoices",
  "pi.add": "New purchase invoice",
  "pi.empty": "No purchase invoices yet.",
  "pi.post": "Post invoice",
  "pi.supplierInv": "Supplier invoice #",
  "pi.due": "Due date",
  "pi.match": "Three-way match",
  "pi.agingTitle": "AP aging (posted outstanding)",
  "rpt.pi.title": "Purchasing & import",
  "rpt.profit.title": "Profit estimate",
  "rpt.profit.estimate": "Catalog unit cost × qty — estimate only.",
  "rpt.fin.title": "Financial snapshot",
  "rpt.export": "Export",
};

const ar: Record<ImportFinanceKey, string> = {
  "ish.title": "شحنات الاستيراد",
  "ish.add": "شحنة جديدة",
  "ish.number": "رقم الشحنة",
  "ish.supplier": "المورد",
  "ish.po": "أمر شراء",
  "ish.status": "الحالة",
  "ish.expected": "الوصول المتوقع",
  "ish.actual": "الوصول الفعلي",
  "ish.container": "الحاوية",
  "ish.notes": "المستندات / ملاحظات",
  "ish.empty": "لا توجد شحنات استيراد بعد.",
  "ish.import": "استيراد",
  "ish.export": "تصدير",
  "ish.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "ish.toast.exported": "تم تصدير الشحنات.",
  "ish.status.draft": "مسودة",
  "ish.status.in_transit": "في الطريق",
  "ish.status.arrived": "وصلت",
  "ish.status.cleared": "تم التخليص",
  "ish.status.closed": "مغلقة",
  "ish.status.cancelled": "ملغاة",
  "ic.title": "تكاليف الاستيراد",
  "ic.shipment": "الشحنة",
  "ic.charges": "المصاريف",
  "ic.allocate": "توزيع على البنود",
  "ic.method": "أسلوب التوزيع",
  "ic.method.value": "حسب القيمة",
  "ic.method.quantity": "حسب الكمية",
  "ic.method.weight": "حسب الوزن",
  "ic.method.manual": "حصص يدوية",
  "ic.preview": "معاينة التوزيع",
  "ic.previewRun": "معاينة التوزيع",
  "ic.approveCatalog": "اعتماد تكلفة الوصول في الكتالوج",
  "ic.charge.freight": "شحن",
  "ic.charge.customs": "جمارك",
  "ic.charge.insurance": "تأمين",
  "ic.charge.other": "أخرى",
  "ic.manualShare": "الحصة اليدوية (دولار)",
  "ic.catalogApplied": "تطبيق تكلفة الوصول على الكتالوج",
  "ic.allocated": "تم التوزيع",
  "ic.empty": "لا توجد أوراق تكاليف بعد.",
  "ic.import": "استيراد",
  "ic.export": "تصدير",
  "ic.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "ic.toast.exported": "تم تصدير التكاليف.",
  "ic.toast.allocated": "تم توزيع التكاليف على بنود الشحنة.",
  "ic.grDraft": "إعداد مرجع مسودة استلام",
  "ic.postStock": "ترحيل إلى مخزون المخزن",
  "ic.toast.stockPosted": "تم ترحيل بنود الشحنة إلى مخزون المخزن.",
  "ic.toast.stockAlready": "المخزون مُرحّل مسبقاً لهذه الشحنة.",
  "ic.toast.useGoodsReceipt":
    "هذه الشحنة مرتبطة بأمر شراء — استلم عبر استلام البضائع للحفاظ على كميات الأمر.",
  "fin.title": "نظرة مالية",
  "fin.cashUsd": "نقد (دولار)",
  "fin.cashEgp": "نقد (جنيه)",
  "fin.bankUsd": "بنك (دولار)",
  "fin.bankEgp": "بنك (جنيه)",
  "fin.ar": "ذمم مدينة",
  "fin.ap": "ذمم دائنة",
  "fin.demoNote": "مجاميع محلية في المتصفح — ليست ACID على الخادم.",
  "cb.title": "الصناديق",
  "cb.add": "إضافة صندوق",
  "cb.code": "الرمز",
  "cb.balance": "الرصيد",
  "cb.empty": "لا توجد صناديق.",
  "cb.import": "استيراد",
  "cb.export": "تصدير",
  "cb.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "cb.toast.exported": "تم تصدير الصناديق.",
  "bank.title": "الحسابات البنكية",
  "bank.add": "إضافة حساب",
  "bank.code": "الرمز",
  "bank.name": "الاسم",
  "bank.balance": "الرصيد",
  "bank.empty": "لا توجد حسابات بنكية.",
  "bank.import": "استيراد",
  "bank.export": "تصدير",
  "bank.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "bank.toast.exported": "تم تصدير الحسابات.",
  "rp.title": "المقبوضات والمدفوعات",
  "rp.add": "سند جديد",
  "rp.number": "الرقم",
  "rp.type": "النوع",
  "rp.date": "التاريخ",
  "rp.receipt": "مقبوض",
  "rp.payment": "مدفوع",
  "rp.party": "الطرف",
  "rp.amount": "المبلغ",
  "rp.post": "ترحيل",
  "rp.void": "إبطال",
  "rp.empty": "لا توجد سندات بعد.",
  "rp.import": "استيراد",
  "rp.export": "تصدير",
  "rp.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "rp.toast.exported": "تم تصدير السندات.",
  "rp.status": "الحالة",
  "rp.status.draft": "مسودة",
  "rp.status.posted": "مرحّل",
  "rp.status.void": "ملغى",
  "bal.code": "الرمز",
  "bal.name": "الاسم",
  "bal.cust.title": "أرصدة العملاء",
  "bal.supp.title": "أرصدة الموردين",
  "bal.methodNote": "طريقة الحساب",
  "bal.invoiced": "المفوتر (مرحّل)",
  "bal.receipts": "المقبوض (مرحّل)",
  "bal.balance": "الرصيد",
  "bal.purchases": "المشتريات على السجل",
  "bal.poCommit": "التزامات أوامر الشراء",
  "bal.payments": "المدفوعات (مرحّلة)",
  "pi.title": "فواتير المشتريات",
  "pi.add": "فاتورة مشتريات جديدة",
  "pi.empty": "لا توجد فواتير مشتريات بعد.",
  "pi.post": "ترحيل الفاتورة",
  "pi.supplierInv": "رقم فاتورة المورد",
  "pi.due": "تاريخ الاستحقاق",
  "pi.match": "مطابقة ثلاثية",
  "pi.agingTitle": "أعمار الذمم (مستحقات مرحّلة)",
  "rpt.pi.title": "المشتريات والاستيراد",
  "rpt.profit.title": "تقدير الربح",
  "rpt.profit.estimate": "تكلفة الوحدة في الكتالوج × الكمية — تقدير فقط.",
  "rpt.fin.title": "لقطة مالية",
  "rpt.export": "تصدير",
};

const packs: Record<Locale, Record<ImportFinanceKey, string>> = { en, ar };

export function tif(locale: Locale, key: ImportFinanceKey): string {
  return packs[locale][key] ?? packs.en[key] ?? key;
}