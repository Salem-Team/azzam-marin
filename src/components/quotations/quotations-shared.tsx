"use client";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { tqh } from "@/i18n/quotations-hub";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatIsoDate } from "@/lib/format";
import type { QuotationRow } from "@/lib/quotations-hub";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { QuotationStatus } from "@/types/quotation";

export const QUOTATION_STATUS_TONE: Record<QuotationStatus, StatusTone> = {
  draft: "pending",
  sent: "inTransit",
  accepted: "approved",
  rejected: "out",
  expired: "low",
};

export const QUOTATION_STATUS_COLOR: Record<QuotationStatus, string> = {
  draft: "var(--am-warning-600)",
  sent: "var(--am-blue-700)",
  accepted: "var(--am-success-600)",
  rejected: "var(--am-danger-600)",
  expired: "var(--am-text-muted)",
};

export function QuotationStatusBadge({ status }: { status: QuotationStatus }) {
  const { locale } = useLocale();
  return <StatusBadge label={tqh(locale, `qth.status.${status}`)} tone={QUOTATION_STATUS_TONE[status]} />;
}

/** One CSV row per quotation line (filtered set). */
export function exportQuotationsCsv(rows: readonly QuotationRow[], locale: Locale, filename: string): void {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = [
    tqh(locale, "qth.table.number"),
    tqh(locale, "qth.table.date"),
    tqh(locale, "qth.table.validity"),
    tqh(locale, "qth.table.status"),
    tqh(locale, "qth.table.customer"),
    "Item code",
    tqh(locale, "qth.f.item"),
    tqh(locale, "qth.f.qty"),
    tqh(locale, "qth.f.price"),
    tqh(locale, "qth.f.discount"),
    tqh(locale, "qth.f.lineTotal"),
    "Currency",
    tqh(locale, "qth.table.total"),
  ];
  const out = [header.map(cell).join(",")];
  for (const r of rows) {
    for (const l of r.lines) {
      out.push(
        [
          r.record.number,
          formatIsoDate(r.record.quoteDate, locale),
          formatIsoDate(r.record.validUntil, locale),
          tqh(locale, `qth.status.${r.record.status}`),
          locale === "ar" ? r.customerNameAr : r.customerNameEn,
          l.itemCode,
          locale === "ar" ? l.nameAr : l.nameEn,
          l.quantity,
          l.unitPrice,
          l.discount,
          l.net,
          r.currency,
          r.total,
        ]
          .map(cell)
          .join(","),
      );
    }
  }
  downloadCsvFile(out.join("\n"), filename);
}
