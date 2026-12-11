import type { Locale } from "@/types/i18n";

export type PricingKey =
  | "pricing.lists.title"
  | "pricing.lists.subtitle"
  | "pricing.lists.add"
  | "pricing.lists.edit"
  | "pricing.lists.export"
  | "pricing.lists.import"
  | "pricing.lists.importSoon"
  | "pricing.lists.code"
  | "pricing.lists.nameEn"
  | "pricing.lists.nameAr"
  | "pricing.lists.currency"
  | "pricing.lists.status"
  | "pricing.lists.items"
  | "pricing.lists.setPrice"
  | "pricing.lists.item"
  | "pricing.lists.price"
  | "pricing.lists.effectiveFrom"
  | "pricing.lists.effectiveTo"
  | "pricing.lists.toast.exported"
  | "pricing.lists.active"
  | "pricing.lists.inactive"
  | "pricing.history.title"
  | "pricing.history.subtitle"
  | "pricing.history.export"
  | "pricing.history.import"
  | "pricing.history.importSoon"
  | "pricing.history.source"
  | "pricing.history.list"
  | "pricing.history.item"
  | "pricing.history.previous"
  | "pricing.history.new"
  | "pricing.history.at"
  | "pricing.history.user"
  | "pricing.history.toast.exported"
  | "pricing.bulk.title"
  | "pricing.bulk.subtitle"
  | "pricing.bulk.export"
  | "pricing.bulk.import"
  | "pricing.bulk.importSoon"
  | "pricing.bulk.list"
  | "pricing.bulk.mode"
  | "pricing.bulk.modePercent"
  | "pricing.bulk.modeAbsolute"
  | "pricing.bulk.value"
  | "pricing.bulk.preview"
  | "pricing.bulk.apply"
  | "pricing.bulk.applied"
  | "pricing.bulk.status"
  | "pricing.bulk.lines"
  | "pricing.bulk.toast.preview"
  | "pricing.bulk.toast.applied"
  | "pricing.auto.title"
  | "pricing.auto.subtitle"
  | "pricing.auto.export"
  | "pricing.auto.import"
  | "pricing.auto.importSoon"
  | "pricing.auto.addRule"
  | "pricing.auto.ruleType"
  | "pricing.auto.marginOnCost"
  | "pricing.auto.fxLinked"
  | "pricing.auto.marginPct"
  | "pricing.auto.dryRun"
  | "pricing.auto.apply"
  | "pricing.auto.active"
  | "pricing.auto.proposed"
  | "pricing.auto.reason"
  | "pricing.auto.toast.applied"
  | "pricing.auto.fxUnavailable"
  | "pricing.source.manual"
  | "pricing.source.bulk"
  | "pricing.source.auto";

const en: Record<PricingKey, string> = {
  "pricing.lists.title": "Price lists",
  "pricing.lists.subtitle":
    "List-level item prices with effective dates. Browser-local demo.",
  "pricing.lists.add": "New list",
  "pricing.lists.edit": "Edit list",
  "pricing.lists.export": "Export",
  "pricing.lists.import": "Import",
  "pricing.lists.importSoon":
    "CSV import is not available in this demo. Export uses the filtered list.",
  "pricing.lists.code": "List code",
  "pricing.lists.nameEn": "Name (English)",
  "pricing.lists.nameAr": "Name (Arabic)",
  "pricing.lists.currency": "Currency",
  "pricing.lists.status": "Status",
  "pricing.lists.items": "Items on list",
  "pricing.lists.setPrice": "Set item price",
  "pricing.lists.item": "Catalog item",
  "pricing.lists.price": "Price",
  "pricing.lists.effectiveFrom": "Effective from",
  "pricing.lists.effectiveTo": "Effective to",
  "pricing.lists.toast.exported": "Price lists exported.",
  "pricing.lists.active": "Active",
  "pricing.lists.inactive": "Inactive",
  "pricing.history.title": "Price history",
  "pricing.history.subtitle": "Append-only trail from list, bulk, and auto repricing.",
  "pricing.history.export": "Export",
  "pricing.history.import": "Import",
  "pricing.history.importSoon": "Import is unavailable — history is append-only.",
  "pricing.history.source": "Source",
  "pricing.history.list": "List",
  "pricing.history.item": "Item",
  "pricing.history.previous": "Previous",
  "pricing.history.new": "New",
  "pricing.history.at": "When",
  "pricing.history.user": "User",
  "pricing.history.toast.exported": "Price history exported.",
  "pricing.bulk.title": "Bulk price updates",
  "pricing.bulk.subtitle": "Preview percent or absolute changes, then apply with history.",
  "pricing.bulk.export": "Export jobs",
  "pricing.bulk.import": "Import",
  "pricing.bulk.importSoon": "Bulk import is not available in this demo.",
  "pricing.bulk.list": "Price list",
  "pricing.bulk.mode": "Mode",
  "pricing.bulk.modePercent": "Percent change",
  "pricing.bulk.modeAbsolute": "Absolute change",
  "pricing.bulk.value": "Value",
  "pricing.bulk.preview": "Preview",
  "pricing.bulk.apply": "Apply",
  "pricing.bulk.applied": "Applied",
  "pricing.bulk.status": "Status",
  "pricing.bulk.lines": "Lines",
  "pricing.bulk.toast.preview": "Preview job created.",
  "pricing.bulk.toast.applied": "Bulk update applied.",
  "pricing.auto.title": "Automatic repricing",
  "pricing.auto.subtitle":
    "Rules use catalog cost or latest FX from exchange rates — never without history.",
  "pricing.auto.export": "Export rules",
  "pricing.auto.import": "Import",
  "pricing.auto.importSoon": "Rule import is not available in this demo.",
  "pricing.auto.addRule": "New rule",
  "pricing.auto.ruleType": "Rule type",
  "pricing.auto.marginOnCost": "Margin % on cost",
  "pricing.auto.fxLinked": "FX-linked (EGP from USD sell)",
  "pricing.auto.marginPct": "Target margin %",
  "pricing.auto.dryRun": "Dry run",
  "pricing.auto.apply": "Apply",
  "pricing.auto.active": "Active",
  "pricing.auto.proposed": "Proposed",
  "pricing.auto.reason": "Reason",
  "pricing.auto.toast.applied": "Automatic repricing applied.",
  "pricing.auto.fxUnavailable":
    "Cannot price in EGP: at least one selected item has no EGP cost and no effective USD to EGP rate.",
  "pricing.source.manual": "Manual list",
  "pricing.source.bulk": "Bulk update",
  "pricing.source.auto": "Auto reprice",
};

const ar: Record<PricingKey, string> = {
  "pricing.lists.title": "قوائم الأسعار",
  "pricing.lists.subtitle":
    "أسعار الأصناف لكل قائمة مع تواريخ السريان. حفظ محلي في المتصفح.",
  "pricing.lists.add": "قائمة جديدة",
  "pricing.lists.edit": "تعديل القائمة",
  "pricing.lists.export": "تصدير",
  "pricing.lists.import": "استيراد",
  "pricing.lists.importSoon":
    "استيراد CSV غير متاح في العرض التجريبي. التصدير يعتمد على القائمة المفلترة.",
  "pricing.lists.code": "كود القائمة",
  "pricing.lists.nameEn": "الاسم (إنجليزي)",
  "pricing.lists.nameAr": "الاسم (عربي)",
  "pricing.lists.currency": "العملة",
  "pricing.lists.status": "الحالة",
  "pricing.lists.items": "أصناف القائمة",
  "pricing.lists.setPrice": "تعيين سعر صنف",
  "pricing.lists.item": "صنف من الكتالوج",
  "pricing.lists.price": "السعر",
  "pricing.lists.effectiveFrom": "ساري من",
  "pricing.lists.effectiveTo": "ساري حتى",
  "pricing.lists.toast.exported": "تم تصدير قوائم الأسعار.",
  "pricing.lists.active": "نشط",
  "pricing.lists.inactive": "غير نشط",
  "pricing.history.title": "سجل الأسعار",
  "pricing.history.subtitle":
    "سجل إلحاقي من التعديل اليدوي والتحديث الجماعي وإعادة التسعير التلقائي.",
  "pricing.history.export": "تصدير",
  "pricing.history.import": "استيراد",
  "pricing.history.importSoon": "الاستيراد غير متاح — السجل للإلحاق فقط.",
  "pricing.history.source": "المصدر",
  "pricing.history.list": "القائمة",
  "pricing.history.item": "الصنف",
  "pricing.history.previous": "السابق",
  "pricing.history.new": "الجديد",
  "pricing.history.at": "الوقت",
  "pricing.history.user": "المستخدم",
  "pricing.history.toast.exported": "تم تصدير سجل الأسعار.",
  "pricing.bulk.title": "التحديث الجماعي للأسعار",
  "pricing.bulk.subtitle":
    "معاينة تغيير نسبي أو مطلق ثم التطبيق مع إنشاء سجل.",
  "pricing.bulk.export": "تصدير المهام",
  "pricing.bulk.import": "استيراد",
  "pricing.bulk.importSoon": "الاستيراد الجماعي غير متاح في العرض التجريبي.",
  "pricing.bulk.list": "قائمة الأسعار",
  "pricing.bulk.mode": "الأسلوب",
  "pricing.bulk.modePercent": "تغيير نسبي %",
  "pricing.bulk.modeAbsolute": "تغيير مطلق",
  "pricing.bulk.value": "القيمة",
  "pricing.bulk.preview": "معاينة",
  "pricing.bulk.apply": "تطبيق",
  "pricing.bulk.applied": "مطبّق",
  "pricing.bulk.status": "الحالة",
  "pricing.bulk.lines": "الأسطر",
  "pricing.bulk.toast.preview": "تم إنشاء مهمة المعاينة.",
  "pricing.bulk.toast.applied": "تم تطبيق التحديث الجماعي.",
  "pricing.auto.title": "إعادة التسعير التلقائي",
  "pricing.auto.subtitle":
    "القواعد تستخدم تكلفة الكتالوج أو أحدث سعر صرف — دائمًا مع سجل.",
  "pricing.auto.export": "تصدير القواعد",
  "pricing.auto.import": "استيراد",
  "pricing.auto.importSoon": "استيراد القواعد غير متاح في العرض التجريبي.",
  "pricing.auto.addRule": "قاعدة جديدة",
  "pricing.auto.ruleType": "نوع القاعدة",
  "pricing.auto.marginOnCost": "هامش % على التكلفة",
  "pricing.auto.fxLinked": "مرتبط بسعر الصرف (جنيه من بيع دولار)",
  "pricing.auto.marginPct": "الهامش المستهدف %",
  "pricing.auto.dryRun": "تشغيل تجريبي",
  "pricing.auto.apply": "تطبيق",
  "pricing.auto.active": "نشط",
  "pricing.auto.proposed": "المقترح",
  "pricing.auto.reason": "السبب",
  "pricing.auto.toast.applied": "تم تطبيق إعادة التسعير التلقائي.",
  "pricing.auto.fxUnavailable":
    "تعذر التسعير بالجنيه: يوجد صنف محدد بلا تكلفة بالجنيه ولا سعر صرف ساري للدولار إلى الجنيه.",
  "pricing.source.manual": "قائمة يدوية",
  "pricing.source.bulk": "تحديث جماعي",
  "pricing.source.auto": "تسعير تلقائي",
};

const dictionaries: Record<Locale, Record<PricingKey, string>> = { en, ar };

export function tp(locale: Locale, key: PricingKey): string {
  return dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
}

export function priceHistorySourceLabel(
  locale: Locale,
  source: import("@/types/pricing").PriceHistorySource,
): string {
  if (source === "bulk_update") return tp(locale, "pricing.source.bulk");
  if (source === "auto_reprice") return tp(locale, "pricing.source.auto");
  return tp(locale, "pricing.source.manual");
}