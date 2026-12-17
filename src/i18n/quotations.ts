import type { Locale } from "@/types/i18n";

export type QuotationKey =
  | "qt.title"
  | "qt.create"
  | "qt.edit"
  | "qt.print"
  | "qt.pdf"
  | "qt.whatsapp"
  | "qt.email"
  | "qt.channelUnavailable"
  | "qt.import"
  | "qt.export"
  | "qt.importUnavailable"
  | "qt.toast.exported"
  | "qt.demoPersist"
  | "qt.empty"
  | "qt.col.number"
  | "qt.col.customer"
  | "qt.col.quoteDate"
  | "qt.col.validUntil"
  | "qt.col.status"
  | "qt.col.total"
  | "qt.col.actions"
  | "qt.customer"
  | "qt.quoteDate"
  | "qt.validUntil"
  | "qt.currency"
  | "qt.notes"
  | "qt.lines"
  | "qt.addLine"
  | "qt.qty"
  | "qt.unitPrice"
  | "qt.discount"
  | "qt.send"
  | "qt.accept"
  | "qt.reject"
  | "qt.convert"
  | "qt.openInvoice"
  | "qt.delete"
  | "qt.toast.pdfDownloaded"
  | "qt.warehouse"
  | "qt.payment"
  | "qt.convertTitle"
  | "qt.toast.created"
  | "qt.toast.updated"
  | "qt.toast.deleted"
  | "qt.toast.sent"
  | "qt.toast.accepted"
  | "qt.toast.rejected"
  | "qt.toast.expired"
  | "qt.toast.converted"
  | "qt.status.draft"
  | "qt.status.sent"
  | "qt.status.accepted"
  | "qt.status.rejected"
  | "qt.status.expired"
  | "qt.close"
  | "qt.err.customer-not-found"
  | "qt.err.item-not-found"
  | "qt.err.invalid-qty"
  | "qt.err.invalid-price"
  | "qt.err.invalid-discount"
  | "qt.err.no-lines"
  | "qt.err.not-found"
  | "qt.err.not-draft"
  | "qt.err.invalid-transition"
  | "qt.err.not-accepted"
  | "qt.err.already-converted"
  | "qt.err.warehouse-not-found"
  | "qt.err.warehouse-inactive"
  | "qt.err.generic";

const en: Record<QuotationKey, string> = {
  "qt.title": "Quotations",
  "qt.create": "Create quotation",
  "qt.edit": "Edit draft",
  "qt.print": "Print",
  "qt.pdf": "PDF",
  "qt.whatsapp": "WhatsApp",
  "qt.email": "Email",
  "qt.channelUnavailable":
    "Sending via WhatsApp or email needs a server gateway — not available in this frontend-only build.",
  "qt.import": "Import",
  "qt.export": "Export",
  "qt.importUnavailable":
    "Bulk import for quotations is not available in this frontend-only build.",
  "qt.toast.exported": "Quotations exported.",
  "qt.demoPersist":
    "Quotation data is stored locally in the browser. Not multi-user or production-grade.",
  "qt.empty": "No quotations in this period.",
  "qt.col.number": "Number",
  "qt.col.customer": "Customer",
  "qt.col.quoteDate": "Quote date",
  "qt.col.validUntil": "Valid until",
  "qt.col.status": "Status",
  "qt.col.total": "Total",
  "qt.col.actions": "Actions",
  "qt.customer": "Customer",
  "qt.quoteDate": "Quote date",
  "qt.validUntil": "Valid until",
  "qt.currency": "Currency",
  "qt.notes": "Notes",
  "qt.lines": "Lines",
  "qt.addLine": "Add line",
  "qt.qty": "Qty",
  "qt.unitPrice": "Unit price",
  "qt.discount": "Discount",
  "qt.send": "Mark sent",
  "qt.accept": "Accept",
  "qt.reject": "Reject",
  "qt.convert": "To invoice",
  "qt.openInvoice": "Open invoice",
  "qt.delete": "Delete",
  "qt.toast.pdfDownloaded": "PDF downloaded.",
  "qt.warehouse": "Warehouse (for invoice)",
  "qt.payment": "Payment method",
  "qt.convertTitle": "Convert to sales invoice",
  "qt.toast.created": "Draft quotation created.",
  "qt.toast.updated": "Quotation updated.",
  "qt.toast.deleted": "Draft quotation deleted.",
  "qt.toast.sent": "Quotation marked sent.",
  "qt.toast.accepted": "Quotation accepted.",
  "qt.toast.rejected": "Quotation rejected.",
  "qt.toast.expired": "Quotation expired (validity ended).",
  "qt.toast.converted": "Sales invoice draft created from quotation.",
  "qt.status.draft": "Draft",
  "qt.status.sent": "Sent",
  "qt.status.accepted": "Accepted",
  "qt.status.rejected": "Rejected",
  "qt.status.expired": "Expired",
  "qt.close": "Close",
  "qt.err.customer-not-found": "Customer not found.",
  "qt.err.item-not-found": "Item not found.",
  "qt.err.invalid-qty": "Invalid quantity.",
  "qt.err.invalid-price": "Invalid unit price.",
  "qt.err.invalid-discount": "Discount must be between 0 and the line amount.",
  "qt.err.no-lines": "Add at least one line.",
  "qt.err.not-found": "Quotation not found.",
  "qt.err.not-draft": "Only draft quotations can be edited or deleted.",
  "qt.err.invalid-transition": "This status change is not allowed.",
  "qt.err.not-accepted": "Only accepted quotations can convert to an invoice.",
  "qt.err.already-converted": "This quotation was already converted.",
  "qt.err.warehouse-not-found": "Warehouse not found.",
  "qt.err.warehouse-inactive": "Warehouse is not active.",
  "qt.err.generic": "Could not complete the action.",
};

const ar: Record<QuotationKey, string> = {
  "qt.title": "عروض الأسعار",
  "qt.create": "إنشاء عرض سعر",
  "qt.edit": "تعديل المسودة",
  "qt.print": "طباعة",
  "qt.pdf": "PDF",
  "qt.whatsapp": "واتساب",
  "qt.email": "بريد",
  "qt.channelUnavailable":
    "الإرسال عبر واتساب أو البريد يحتاج بوابة خادم — غير متاح في هذا البناء الواجهي فقط.",
  "qt.import": "استيراد",
  "qt.export": "تصدير",
  "qt.importUnavailable":
    "الاستيراد الجماعي لعروض الأسعار غير متاح في هذا الإصدار المحلي فقط.",
  "qt.toast.exported": "تم تصدير عروض الأسعار.",
  "qt.demoPersist":
    "تُخزَّن عروض الأسعار محليًا في المتصفح. ليست نظامًا متعدد المستخدمين أو إنتاجيًا.",
  "qt.empty": "لا توجد عروض أسعار في هذه الفترة.",
  "qt.col.number": "الرقم",
  "qt.col.customer": "العميل",
  "qt.col.quoteDate": "تاريخ العرض",
  "qt.col.validUntil": "صلاحية حتى",
  "qt.col.status": "الحالة",
  "qt.col.total": "الإجمالي",
  "qt.col.actions": "إجراءات",
  "qt.customer": "العميل",
  "qt.quoteDate": "تاريخ العرض",
  "qt.validUntil": "صلاحية حتى",
  "qt.currency": "العملة",
  "qt.notes": "ملاحظات",
  "qt.lines": "البنود",
  "qt.addLine": "إضافة بند",
  "qt.qty": "الكمية",
  "qt.unitPrice": "سعر الوحدة",
  "qt.discount": "خصم",
  "qt.send": "تعليم كمُرسَل",
  "qt.accept": "قبول",
  "qt.reject": "رفض",
  "qt.convert": "إلى فاتورة",
  "qt.openInvoice": "فتح الفاتورة",
  "qt.delete": "حذف",
  "qt.toast.pdfDownloaded": "تم تنزيل ملف PDF.",
  "qt.warehouse": "المخزن (للفاتورة)",
  "qt.payment": "طريقة الدفع",
  "qt.convertTitle": "تحويل إلى فاتورة بيع",
  "qt.toast.created": "تم إنشاء مسودة عرض السعر.",
  "qt.toast.updated": "تم تحديث عرض السعر.",
  "qt.toast.deleted": "تم حذف مسودة عرض السعر.",
  "qt.toast.sent": "تم تعليم عرض السعر كمُرسَل.",
  "qt.toast.accepted": "تم قبول عرض السعر.",
  "qt.toast.rejected": "تم رفض عرض السعر.",
  "qt.toast.expired": "انتهت صلاحية عرض السعر.",
  "qt.toast.converted": "تم إنشاء مسودة فاتورة بيع من عرض السعر.",
  "qt.status.draft": "مسودة",
  "qt.status.sent": "مُرسَل",
  "qt.status.accepted": "مقبول",
  "qt.status.rejected": "مرفوض",
  "qt.status.expired": "منتهي",
  "qt.close": "إغلاق",
  "qt.err.customer-not-found": "العميل غير موجود.",
  "qt.err.item-not-found": "الصنف غير موجود.",
  "qt.err.invalid-qty": "كمية غير صالحة.",
  "qt.err.invalid-price": "سعر وحدة غير صالح.",
  "qt.err.invalid-discount": "يجب أن يكون الخصم بين صفر وقيمة السطر.",
  "qt.err.no-lines": "أضف بندًا واحدًا على الأقل.",
  "qt.err.not-found": "عرض السعر غير موجود.",
  "qt.err.not-draft": "يمكن تعديل أو حذف المسودات فقط.",
  "qt.err.invalid-transition": "لا يُسمح بهذا تغيير الحالة.",
  "qt.err.not-accepted": "يمكن تحويل العروض المقبولة فقط إلى فاتورة.",
  "qt.err.already-converted": "تم تحويل هذا العرض مسبقًا.",
  "qt.err.warehouse-not-found": "المخزن غير موجود.",
  "qt.err.warehouse-inactive": "المخزن غير نشط.",
  "qt.err.generic": "تعذّر إتمام الإجراء.",
};

export function tq(locale: Locale, key: QuotationKey): string {
  return (locale === "ar" ? ar : en)[key];
}

function quotationErrorKey(code: string): QuotationKey {
  const k = `qt.err.${code}` as QuotationKey;
  if (k in en) return k;
  return "qt.err.generic";
}

export function quotationErrorMessage(locale: Locale, code: string): string {
  return tq(locale, quotationErrorKey(code));
}