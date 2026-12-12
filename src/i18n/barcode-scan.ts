import type { Locale } from "@/types/i18n";

export type BarcodeScanKey =
  | "bs.title"
  | "bs.open"
  | "bs.hint"
  | "bs.starting"
  | "bs.denied"
  | "bs.notFound"
  | "bs.busy"
  | "bs.unknown"
  | "bs.insecure"
  | "bs.unsupported"
  | "bs.retry"
  | "bs.photo"
  | "bs.photoReading"
  | "bs.photoFail"
  | "bs.switch"
  | "bs.cancel"
  | "bs.noMatch";

const EN: Record<BarcodeScanKey, string> = {
  "bs.title": "Scan barcode",
  "bs.open": "Scan with camera",
  "bs.hint": "Point the camera at the barcode",
  "bs.starting": "Starting camera…",
  "bs.denied": "Camera access is blocked. Allow it from the browser address bar, then retry.",
  "bs.notFound": "No camera found on this device.",
  "bs.busy": "The camera is being used by another app.",
  "bs.unknown": "Couldn't start the camera.",
  "bs.insecure": "The camera needs HTTPS or localhost. Use a photo instead.",
  "bs.unsupported": "This browser can't open the camera. Use a photo instead.",
  "bs.retry": "Retry",
  "bs.photo": "From photo",
  "bs.photoReading": "Reading photo…",
  "bs.photoFail": "No barcode found in the photo.",
  "bs.switch": "Switch camera",
  "bs.cancel": "Cancel",
  "bs.noMatch": "No record matches this barcode",
};

const AR: Record<BarcodeScanKey, string> = {
  "bs.title": "مسح الباركود",
  "bs.open": "مسح بالكاميرا",
  "bs.hint": "وجّه الكاميرا نحو الباركود",
  "bs.starting": "جارٍ تشغيل الكاميرا…",
  "bs.denied": "الوصول للكاميرا محظور. اسمح به من شريط العنوان ثم أعد المحاولة.",
  "bs.notFound": "لا توجد كاميرا على هذا الجهاز.",
  "bs.busy": "الكاميرا مستخدمة من تطبيق آخر.",
  "bs.unknown": "تعذّر تشغيل الكاميرا.",
  "bs.insecure": "الكاميرا تتطلب HTTPS أو localhost. استخدم صورة بدلاً منها.",
  "bs.unsupported": "هذا المتصفح لا يدعم الكاميرا. استخدم صورة بدلاً منها.",
  "bs.retry": "إعادة المحاولة",
  "bs.photo": "من صورة",
  "bs.photoReading": "جارٍ قراءة الصورة…",
  "bs.photoFail": "لم يُعثر على باركود في الصورة.",
  "bs.switch": "تبديل الكاميرا",
  "bs.cancel": "إلغاء",
  "bs.noMatch": "لا يوجد سجل بهذا الباركود",
};

export function tbs(locale: Locale, key: BarcodeScanKey): string {
  return (locale === "ar" ? AR : EN)[key];
}
