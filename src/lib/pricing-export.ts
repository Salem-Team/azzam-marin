import type { Locale } from "@/types/i18n";
import type { PriceHistoryEntry, PriceList } from "@/types/pricing";

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function exportPriceListsCsv(
  lists: readonly PriceList[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? ["الكود", "الاسم", "العملة", "الحالة", "عدد الأصناف", "آخر تحديث"]
      : ["Code", "Name", "Currency", "Status", "Item count", "Updated"];
  const lines = [headers.map(csvCell).join(",")];
  for (const l of lists) {
    const name = locale === "ar" ? l.nameAr : l.nameEn;
    lines.push(
      [
        l.code,
        name,
        l.currency,
        l.status,
        String(l.items.length),
        l.updatedAt.slice(0, 10),
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}

export function exportPriceHistoryCsv(
  rows: readonly PriceHistoryEntry[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "الوقت",
          "القائمة",
          "كود الصنف",
          "السعر السابق",
          "السعر الجديد",
          "التغيّر %",
          "العملة",
          "سعر صرف سابق",
          "سعر صرف جديد",
          "المصدر",
          "المستخدم",
          "ملخص",
        ]
      : [
          "Time",
          "List",
          "Item code",
          "Previous",
          "New",
          "Change %",
          "Currency",
          "Prev FX",
          "New FX",
          "Source",
          "User",
          "Summary",
        ];
  const lines = [headers.map(csvCell).join(",")];
  for (const r of rows) {
    const summary = locale === "ar" ? r.summaryAr : r.summaryEn;
    const user = locale === "ar" ? r.userNameAr : r.userNameEn;
    const pct =
      r.previousPrice != null && r.previousPrice !== 0
        ? String(
            Math.round(
              ((r.newPrice - r.previousPrice) / r.previousPrice) * 10000,
            ) / 100,
          )
        : "";
    lines.push(
      [
        r.at,
        r.priceListCode,
        r.itemCode,
        r.previousPrice == null ? "" : String(r.previousPrice),
        String(r.newPrice),
        pct,
        r.currency,
        r.previousFxEgpPerUsd == null ? "" : String(r.previousFxEgpPerUsd),
        r.newFxEgpPerUsd == null ? "" : String(r.newFxEgpPerUsd),
        r.source,
        user,
        summary,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}