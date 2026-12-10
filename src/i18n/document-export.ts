import type { Locale } from "@/types/i18n";

export type DocumentExportKey =
  | "dx.menu"
  | "dx.pdf"
  | "dx.excel"
  | "dx.print"
  | "dx.printBarcode"
  | "dx.pdfHint"
  | "dx.excelHint"
  | "dx.printHint"
  | "dx.printBarcodeHint"
  | "dx.toast.pdf"
  | "dx.toast.excel"
  | "dx.toast.print"
  | "dx.toast.printBarcode"
  | "dx.toast.error"
  | "dx.company"
  | "dx.tagline"
  | "dx.generated"
  | "dx.page"
  | "dx.total"
  | "dx.notes"
  | "dx.lines"
  | "dx.meta"
  | "dx.barcode";

const EN: Record<DocumentExportKey, string> = {
  "dx.menu": "Export",
  "dx.pdf": "PDF",
  "dx.excel": "Excel",
  "dx.print": "Print",
  "dx.printBarcode": "Print with barcode",
  "dx.pdfHint": "Download print layout — save as PDF from the browser",
  "dx.excelHint": "Download spreadsheet (.xls)",
  "dx.printHint": "Print-ready document",
  "dx.printBarcodeHint": "Print layout including Code 128 barcode",
  "dx.toast.pdf": "Printable document downloaded.",
  "dx.toast.excel": "Excel file downloaded.",
  "dx.toast.print": "Print dialog opened.",
  "dx.toast.printBarcode": "Print with barcode opened.",
  "dx.toast.error": "Export failed.",
  "dx.company": "AZZAM MARINE",
  "dx.tagline": "Marine Spare Parts • Global Trade",
  "dx.generated": "Generated",
  "dx.page": "Page",
  "dx.total": "Total",
  "dx.notes": "Notes",
  "dx.lines": "Lines",
  "dx.meta": "Details",
  "dx.barcode": "Document barcode",
};

const AR: Record<DocumentExportKey, string> = {
  "dx.menu": "تصدير",
  "dx.pdf": "PDF",
  "dx.excel": "Excel",
  "dx.print": "طباعة",
  "dx.printBarcode": "طباعة بالباركود",
  "dx.pdfHint": "تنزيل تخطيط الطباعة — احفظه PDF من المتصفح",
  "dx.excelHint": "تنزيل جدول بيانات (.xls)",
  "dx.printHint": "مستند جاهز للطباعة",
  "dx.printBarcodeHint": "تخطيط طباعة مع باركود Code 128",
  "dx.toast.pdf": "تم تنزيل المستند القابل للطباعة.",
  "dx.toast.excel": "تم تنزيل ملف Excel.",
  "dx.toast.print": "تم فتح نافذة الطباعة.",
  "dx.toast.printBarcode": "تم فتح الطباعة بالباركود.",
  "dx.toast.error": "فشل التصدير.",
  "dx.company": "AZZAM MARINE",
  "dx.tagline": "قطع غيار بحرية • تجارة عالمية",
  "dx.generated": "تاريخ الإنشاء",
  "dx.page": "صفحة",
  "dx.total": "الإجمالي",
  "dx.notes": "ملاحظات",
  "dx.lines": "البنود",
  "dx.meta": "التفاصيل",
  "dx.barcode": "باركود المستند",
}

export function tdx(locale: Locale, key: DocumentExportKey): string {
  return (locale === "ar" ? AR : EN)[key];
}
