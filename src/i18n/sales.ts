import type { Locale } from "@/types/i18n";

export type SalesKey =
  | "si.title"
  | "si.create"
  | "si.edit"
  | "si.import"
  | "si.export"
  | "si.importUnavailable"
  | "si.toast.exported"
  | "si.demoPersist"
  | "si.empty"
  | "si.emptyFiltered"
  | "si.search"
  | "si.searchPlaceholder"
  | "si.search.clear"
  | "si.filter.customer"
  | "si.filter.warehouse"
  | "si.filter.status"
  | "si.filter.payment"
  | "si.filter.currency"
  | "si.filter.all"
  | "si.filter.reset"
  | "si.filter.results"
  | "si.col.number"
  | "si.col.customer"
  | "si.col.warehouse"
  | "si.col.date"
  | "si.col.status"
  | "si.col.payment"
  | "si.col.total"
  | "si.col.actions"
  | "si.customer"
  | "si.warehouse"
  | "si.date"
  | "si.payment"
  | "si.currency"
  | "si.notes"
  | "si.lines"
  | "si.addLine"
  | "si.item"
  | "si.qty"
  | "si.unitPrice"
  | "si.discount"
  | "si.post"
  | "si.cancel"
  | "si.receive"
  | "si.toast.created"
  | "si.toast.updated"
  | "si.toast.posted"
  | "si.toast.cancelled"
  | "si.err.settlement-funding-missing"
  | "si.status.draft"
  | "si.status.posted"
  | "si.status.cancelled"
  | "si.payment.cash"
  | "si.payment.credit"
  | "si.payment.bank_transfer"
  | "si.close"
  | "si.err.customer-not-found"
  | "si.err.warehouse-not-found"
  | "si.err.warehouse-inactive"
  | "si.err.item-not-found"
  | "si.err.invalid-qty"
  | "si.err.invalid-price"
  | "si.err.invalid-discount"
  | "si.err.no-lines"
  | "si.err.not-found"
  | "si.err.not-draft"
  | "si.err.cancelled"
  | "si.err.insufficient-stock"
  | "si.err.generic"
  | "si.err.cancel-has-returns"
  | "si.err.cancel-has-receipts"
  | "si.err.cancel-has-discounts"
  | "sr.title"
  | "sr.create"
  | "sr.import"
  | "sr.export"
  | "sr.importUnavailable"
  | "sr.toast.exported"
  | "sr.demoPersist"
  | "sr.empty"
  | "sr.col.number"
  | "sr.col.invoice"
  | "sr.col.customer"
  | "sr.col.warehouse"
  | "sr.col.date"
  | "sr.col.status"
  | "sr.col.reason"
  | "sr.col.credit"
  | "sr.col.actions"
  | "sr.invoice"
  | "sr.warehouse"
  | "sr.date"
  | "sr.reason"
  | "sr.notes"
  | "sr.lines"
  | "sr.item"
  | "sr.qty"
  | "sr.condition"
  | "sr.eligible"
  | "sr.localHint"
  | "sr.post"
  | "sr.reject"
  | "sr.cancel"
  | "sr.toast.created"
  | "sr.toast.posted"
  | "sr.toast.rejected"
  | "sr.toast.cancelled"
  | "sr.status.draft"
  | "sr.status.posted"
  | "sr.status.rejected"
  | "sr.status.cancelled"
  | "sr.condition.sellable"
  | "sr.condition.damaged"
  | "sr.condition.quarantine"
  | "sr.close"
  | "sr.err.invoice-not-found"
  | "sr.err.invoice-not-posted"
  | "sr.err.invalid-qty"
  | "sr.err.exceeds-eligible"
  | "sr.err.item-not-on-invoice"
  | "sr.err.no-lines"
  | "sr.err.warehouse-not-found"
  | "sr.err.warehouse-inactive"
  | "sr.err.not-found"
  | "sr.err.not-draft"
  | "sr.err.posted-locked"
  | "sr.err.generic";

const en: Record<SalesKey, string> = {
  "si.title": "Sales invoices",
  "si.create": "Create invoice",
  "si.edit": "Edit draft",
  "si.import": "Import",
  "si.export": "Export",
  "si.importUnavailable":
    "Bulk import for sales invoices is not available in this frontend-only build.",
  "si.toast.exported": "Invoices exported.",
  "si.demoPersist":
    "Invoice data is stored locally in the browser. Not multi-user or production-grade.",
  "si.empty": "No sales invoices yet.",
  "si.emptyFiltered": "No invoices match the current search and filters.",
  "si.search": "Search",
  "si.searchPlaceholder":
    "Invoice #, customer, warehouse, item, notes…",
  "si.search.clear": "Clear search",
  "si.filter.customer": "Customer",
  "si.filter.warehouse": "Warehouse",
  "si.filter.status": "Status",
  "si.filter.payment": "Payment",
  "si.filter.currency": "Currency",
  "si.filter.all": "All",
  "si.filter.reset": "Reset filters",
  "si.filter.results": "{shown} of {total}",
  "si.col.number": "Number",
  "si.col.customer": "Customer",
  "si.col.warehouse": "Warehouse",
  "si.col.date": "Date",
  "si.col.status": "Status",
  "si.col.payment": "Payment",
  "si.col.total": "Total",
  "si.col.actions": "Actions",
  "si.customer": "Customer",
  "si.warehouse": "Warehouse",
  "si.date": "Invoice date",
  "si.payment": "Payment method",
  "si.currency": "Currency",
  "si.notes": "Notes",
  "si.lines": "Lines",
  "si.addLine": "Add line",
  "si.item": "Item",
  "si.qty": "Qty",
  "si.unitPrice": "Unit price",
  "si.discount": "Discount",
  "si.post": "Post",
  "si.cancel": "Cancel",
  "si.receive": "Record receipt",
  "si.toast.created": "Draft invoice created.",
  "si.toast.updated": "Draft invoice updated.",
  "si.toast.posted": "Invoice posted — stock issued.",
  "si.toast.cancelled": "Invoice cancelled.",
  "si.status.draft": "Draft",
  "si.status.posted": "Posted",
  "si.status.cancelled": "Cancelled",
  "si.payment.cash": "Cash",
  "si.payment.credit": "Credit",
  "si.payment.bank_transfer": "Bank transfer",
  "si.close": "Close",
  "si.err.customer-not-found": "Customer not found.",
  "si.err.warehouse-not-found": "Warehouse not found.",
  "si.err.warehouse-inactive": "Warehouse is inactive.",
  "si.err.item-not-found": "Item not found.",
  "si.err.invalid-qty": "Invalid quantity on a line.",
  "si.err.invalid-price": "Invalid unit price.",
  "si.err.invalid-discount": "Discount must be between 0 and the line amount.",
  "si.err.no-lines": "Add at least one line.",
  "si.err.not-found": "Invoice not found.",
  "si.err.not-draft": "Only draft invoices can be edited.",
  "si.err.cancelled": "Invoice is already cancelled.",
  "si.err.insufficient-stock": "Insufficient stock to post.",
  "si.err.settlement-funding-missing":
    "No active cash box or bank account in the invoice currency to settle this payment method.",
  "si.err.generic": "Could not complete the action.",
  "si.err.cancel-has-returns":
    "Cannot cancel: this invoice has posted returns. Cancelling would restock and credit the returned goods twice.",
  "si.err.cancel-has-receipts":
    "Cannot cancel: customer receipts are applied to this invoice. Void those receipts first.",
  "si.err.cancel-has-discounts":
    "Cannot cancel: a settlement discount is applied to this invoice. Void it first.",
  "sr.title": "Sales returns",
  "sr.create": "Create return",
  "sr.import": "Import",
  "sr.export": "Export",
  "sr.importUnavailable":
    "Bulk import for sales returns is not available in this frontend-only build.",
  "sr.toast.exported": "Returns exported.",
  "sr.demoPersist":
    "Return data is stored locally in the browser. Not multi-user or production-grade.",
  "sr.empty": "No sales returns in this period.",
  "sr.col.number": "Number",
  "sr.col.invoice": "Invoice",
  "sr.col.customer": "Customer",
  "sr.col.warehouse": "Warehouse",
  "sr.col.date": "Date",
  "sr.col.status": "Status",
  "sr.col.reason": "Reason",
  "sr.col.credit": "AR credit",
  "sr.col.actions": "Actions",
  "sr.invoice": "Posted invoice",
  "sr.warehouse": "Warehouse",
  "sr.date": "Return date",
  "sr.reason": "Reason",
  "sr.notes": "Notes",
  "sr.lines": "Lines",
  "sr.item": "Item",
  "sr.qty": "Return qty",
  "sr.condition": "Condition",
  "sr.eligible": "Eligible",
  "sr.localHint":
    "Browser-local only. Posting restocks sellable lines once and records a derived customer credit — not a server ledger.",
  "sr.post": "Post",
  "sr.reject": "Reject",
  "sr.cancel": "Cancel",
  "sr.toast.created": "Draft return created.",
  "sr.toast.posted": "Return posted — sellable stock restocked.",
  "sr.toast.rejected": "Return rejected.",
  "sr.toast.cancelled": "Return cancelled.",
  "sr.status.draft": "Draft",
  "sr.status.posted": "Posted",
  "sr.status.rejected": "Rejected",
  "sr.status.cancelled": "Cancelled",
  "sr.condition.sellable": "Sellable",
  "sr.condition.damaged": "Damaged",
  "sr.condition.quarantine": "Quarantine",
  "sr.close": "Close",
  "sr.err.invoice-not-found": "Invoice not found.",
  "sr.err.invoice-not-posted": "Invoice must be posted.",
  "sr.err.invalid-qty": "Invalid return quantity.",
  "sr.err.exceeds-eligible": "Quantity exceeds eligible return qty.",
  "sr.err.item-not-on-invoice": "Item is not on the invoice.",
  "sr.err.no-lines": "Add at least one return line.",
  "sr.err.warehouse-not-found": "Warehouse not found.",
  "sr.err.warehouse-inactive": "Warehouse is inactive.",
  "sr.err.not-found": "Return not found.",
  "sr.err.not-draft": "Only draft returns can be changed.",
  "sr.err.posted-locked": "Posted returns cannot be cancelled here.",
  "sr.err.generic": "Could not complete the action.",
};

const ar: Record<SalesKey, string> = {
  "si.title": "فواتير البيع",
  "si.create": "إنشاء فاتورة",
  "si.edit": "تعديل المسودة",
  "si.import": "استيراد",
  "si.export": "تصدير",
  "si.importUnavailable":
    "استيراد فواتير البيع بالجملة غير متاح في هذا البناء الواجهي.",
  "si.toast.exported": "تم تصدير الفواتير.",
  "si.demoPersist":
    "بيانات الفواتير محلية في المتصفح. ليست متعددة المستخدمين وليست إنتاجية.",
  "si.empty": "لا توجد فواتير بيع بعد.",
  "si.emptyFiltered": "لا فواتير تطابق البحث والفلاتر الحالية.",
  "si.search": "بحث",
  "si.searchPlaceholder":
    "رقم الفاتورة، العميل، المخزن، الصنف، ملاحظات…",
  "si.search.clear": "مسح البحث",
  "si.filter.customer": "العميل",
  "si.filter.warehouse": "المخزن",
  "si.filter.status": "الحالة",
  "si.filter.payment": "الدفع",
  "si.filter.currency": "العملة",
  "si.filter.all": "الكل",
  "si.filter.reset": "إعادة ضبط الفلاتر",
  "si.filter.results": "{shown} من {total}",
  "si.col.number": "الرقم",
  "si.col.customer": "العميل",
  "si.col.warehouse": "المخزن",
  "si.col.date": "التاريخ",
  "si.col.status": "الحالة",
  "si.col.payment": "الدفع",
  "si.col.total": "الإجمالي",
  "si.col.actions": "إجراءات",
  "si.customer": "العميل",
  "si.warehouse": "المخزن",
  "si.date": "تاريخ الفاتورة",
  "si.payment": "طريقة الدفع",
  "si.currency": "العملة",
  "si.notes": "ملاحظات",
  "si.lines": "البنود",
  "si.addLine": "إضافة بند",
  "si.item": "الصنف",
  "si.qty": "الكمية",
  "si.unitPrice": "سعر الوحدة",
  "si.discount": "الخصم",
  "si.post": "ترحيل",
  "si.cancel": "إلغاء",
  "si.receive": "تسجيل مقبوض",
  "si.toast.created": "تم إنشاء مسودة الفاتورة.",
  "si.toast.updated": "تم تحديث مسودة الفاتورة.",
  "si.toast.posted": "تم ترحيل الفاتورة — صرف مخزون.",
  "si.toast.cancelled": "تم إلغاء الفاتورة.",
  "si.status.draft": "مسودة",
  "si.status.posted": "مرحّلة",
  "si.status.cancelled": "ملغاة",
  "si.payment.cash": "نقدي",
  "si.payment.credit": "آجل",
  "si.payment.bank_transfer": "تحويل بنكي",
  "si.close": "إغلاق",
  "si.err.customer-not-found": "العميل غير موجود.",
  "si.err.warehouse-not-found": "المخزن غير موجود.",
  "si.err.warehouse-inactive": "المخزن غير نشط.",
  "si.err.item-not-found": "الصنف غير موجود.",
  "si.err.invalid-qty": "كمية غير صالحة في أحد البنود.",
  "si.err.invalid-price": "سعر وحدة غير صالح.",
  "si.err.invalid-discount": "يجب أن يكون الخصم بين صفر وقيمة السطر.",
  "si.err.no-lines": "أضف بندًا واحدًا على الأقل.",
  "si.err.not-found": "الفاتورة غير موجودة.",
  "si.err.not-draft": "يمكن تعديل المسودات فقط.",
  "si.err.cancelled": "الفاتورة ملغاة بالفعل.",
  "si.err.insufficient-stock": "مخزون غير كافٍ للترحيل.",
  "si.err.settlement-funding-missing":
    "لا يوجد صندوق أو حساب بنكي نشط بعملة الفاتورة لتسوية طريقة الدفع هذه.",
  "si.err.generic": "تعذّر إتمام الإجراء.",
  "si.err.cancel-has-returns":
    "لا يمكن الإلغاء: على هذه الفاتورة مرتجعات مُرحّلة، والإلغاء سيعيد المخزون ويضيف رصيد المرتجع مرتين.",
  "si.err.cancel-has-receipts":
    "لا يمكن الإلغاء: توجد مقبوضات من العميل مرتبطة بهذه الفاتورة. ألغِ هذه المقبوضات أولًا.",
  "si.err.cancel-has-discounts":
    "لا يمكن الإلغاء: على هذه الفاتورة خصم سداد مرحّل. ألغِه أولًا.",
  "sr.title": "مرتجعات البيع",
  "sr.create": "إنشاء مرتجع",
  "sr.import": "استيراد",
  "sr.export": "تصدير",
  "sr.importUnavailable":
    "استيراد مرتجعات البيع بالجملة غير متاح في هذا البناء الواجهي.",
  "sr.toast.exported": "تم تصدير المرتجعات.",
  "sr.demoPersist":
    "بيانات المرتجعات محلية في المتصفح. ليست متعددة المستخدمين وليست إنتاجية.",
  "sr.empty": "لا مرتجعات في هذه الفترة.",
  "sr.col.number": "الرقم",
  "sr.col.invoice": "الفاتورة",
  "sr.col.customer": "العميل",
  "sr.col.warehouse": "المخزن",
  "sr.col.date": "التاريخ",
  "sr.col.status": "الحالة",
  "sr.col.reason": "السبب",
  "sr.col.credit": "رصيد مدين",
  "sr.col.actions": "إجراءات",
  "sr.invoice": "فاتورة مرحّلة",
  "sr.warehouse": "المخزن",
  "sr.date": "تاريخ المرتجع",
  "sr.reason": "السبب",
  "sr.notes": "ملاحظات",
  "sr.lines": "البنود",
  "sr.item": "الصنف",
  "sr.qty": "كمية المرتجع",
  "sr.condition": "الحالة",
  "sr.eligible": "المسموح",
  "sr.localHint":
    "محلي في المتصفح فقط. الترحيل يعيد تخزين القابل للبيع مرة واحدة ويسجّل اعتماد عميل مشتق — ليس دفترًا على الخادم.",
  "sr.post": "ترحيل",
  "sr.reject": "رفض",
  "sr.cancel": "إلغاء",
  "sr.toast.created": "تم إنشاء مسودة المرتجع.",
  "sr.toast.posted": "تم ترحيل المرتجع — إعادة تخزين القابل للبيع.",
  "sr.toast.rejected": "تم رفض المرتجع.",
  "sr.toast.cancelled": "تم إلغاء المرتجع.",
  "sr.status.draft": "مسودة",
  "sr.status.posted": "مرحّل",
  "sr.status.rejected": "مرفوض",
  "sr.status.cancelled": "ملغى",
  "sr.condition.sellable": "قابل للبيع",
  "sr.condition.damaged": "تالف",
  "sr.condition.quarantine": "حجر",
  "sr.close": "إغلاق",
  "sr.err.invoice-not-found": "الفاتورة غير موجودة.",
  "sr.err.invoice-not-posted": "يجب أن تكون الفاتورة مرحّلة.",
  "sr.err.invalid-qty": "كمية مرتجع غير صالحة.",
  "sr.err.exceeds-eligible": "الكمية تتجاوز المسموح إرجاعه.",
  "sr.err.item-not-on-invoice": "الصنف ليس على الفاتورة.",
  "sr.err.no-lines": "أضف بند مرتجع واحدًا على الأقل.",
  "sr.err.warehouse-not-found": "المخزن غير موجود.",
  "sr.err.warehouse-inactive": "المخزن غير نشط.",
  "sr.err.not-found": "المرتجع غير موجود.",
  "sr.err.not-draft": "يمكن تغيير المسودات فقط.",
  "sr.err.posted-locked": "لا يمكن إلغاء مرتجع مرحّل من هنا.",
  "sr.err.generic": "تعذّر إتمام الإجراء.",
};

export function tsl(locale: Locale, key: SalesKey): string {
  return (locale === "ar" ? ar : en)[key];
}

function invoiceErrorKey(code: string): SalesKey {
  const k = `si.err.${code}` as SalesKey;
  if (k in en) return k;
  if (code === "insufficient-qty" || code === "insufficient") {
    return "si.err.insufficient-stock";
  }
  return "si.err.generic";
}

function returnErrorKey(code: string): SalesKey {
  const k = `sr.err.${code}` as SalesKey;
  if (k in en) return k;
  return "sr.err.generic";
}

export function salesInvoiceErrorMessage(
  locale: Locale,
  code: string,
): string {
  return tsl(locale, invoiceErrorKey(code));
}

export function salesReturnErrorMessage(
  locale: Locale,
  code: string,
): string {
  return tsl(locale, returnErrorKey(code));
}