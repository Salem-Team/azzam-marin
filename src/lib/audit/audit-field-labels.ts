import type { Locale } from "@/types/i18n";

/**
 * Readable EN / AR labels for the field keys that stores write into audit
 * old / new snapshots. Unknown keys fall back to the key split into words
 * (EN) or the key itself (AR), so nothing is hidden.
 */
const LABELS: Record<string, { en: string; ar: string }> = {
  // items / spare parts
  itemCode: { en: "Item code", ar: "كود الصنف" },
  nameEn: { en: "Name (English)", ar: "الاسم بالإنجليزية" },
  nameAr: { en: "Name (Arabic)", ar: "الاسم بالعربية" },
  descriptionEn: { en: "Description (English)", ar: "الوصف بالإنجليزية" },
  descriptionAr: { en: "Description (Arabic)", ar: "الوصف بالعربية" },
  itemType: { en: "Item type", ar: "نوع الصنف" },
  mainCategory: { en: "Category", ar: "التصنيف" },
  subCategoryEn: { en: "Subcategory (English)", ar: "التصنيف الفرعي بالإنجليزية" },
  subCategoryAr: { en: "Subcategory (Arabic)", ar: "التصنيف الفرعي بالعربية" },
  manufacturer: { en: "Manufacturer", ar: "الشركة المصنعة" },
  countryCode: { en: "Country of origin", ar: "بلد المنشأ" },
  oemNumber: { en: "OEM number", ar: "رقم OEM" },
  partNumber: { en: "Part number", ar: "رقم القطعة" },
  relatedEngineType: { en: "Related engine type", ar: "نوع المحرك المرتبط" },
  unitOfMeasure: { en: "Unit", ar: "الوحدة" },
  barcode: { en: "Barcode", ar: "الباركود" },
  serialTracked: { en: "Serial tracked", ar: "تتبع بالرقم التسلسلي" },
  sellUsd: { en: "Selling price (USD)", ar: "سعر البيع بالدولار" },
  sellEgp: { en: "Selling price (EGP)", ar: "سعر البيع بالجنيه" },
  exchangeRate: { en: "Exchange rate", ar: "سعر الصرف" },
  excludeFromFxReprice: { en: "Excluded from FX repricing", ar: "مستثنى من إعادة التسعير بسعر الصرف" },
  minStock: { en: "Minimum stock", ar: "الحد الأدنى للمخزون" },
  // common
  status: { en: "Status", ar: "الحالة" },
  stage: { en: "Stage", ar: "المرحلة" },
  notes: { en: "Notes", ar: "ملاحظات" },
  note: { en: "Note", ar: "ملاحظة" },
  receiptDate: { en: "Receipt date", ar: "تاريخ الاستلام" },
  deliveryNoteRef: { en: "Delivery note", ar: "إذن التسليم" },
  value: { en: "Value", ar: "القيمة" },
  mode: { en: "Mode", ar: "الطريقة" },
  lines: { en: "Lines", ar: "البنود" },
  changedFields: { en: "Changed fields", ar: "الحقول المتغيرة" },
  rate: { en: "Rate", ar: "السعر" },
  effectiveDate: { en: "Effective date", ar: "تاريخ السريان" },
  // users / settings
  email: { en: "Email", ar: "البريد الإلكتروني" },
  role: { en: "Role", ar: "الدور" },
  phone: { en: "Phone", ar: "الهاتف" },
};

function words(key: string): string {
  const s = key.replace(/[_-]+/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Label for a flattened diff key such as `nameEn` or `manager.purchase`. */
export function auditFieldLabel(field: string, locale: Locale): string {
  const parts = field.split(".");
  const labelled = parts.map((p) => {
    const l = LABELS[p];
    if (l) return locale === "ar" ? l.ar : l.en;
    return locale === "ar" ? p : words(p);
  });
  return labelled.join(" · ");
}
