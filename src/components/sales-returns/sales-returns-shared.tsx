"use client";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { tsr } from "@/i18n/sales-returns-hub";
import { cn } from "@/lib/cn";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatIsoDate } from "@/lib/format";
import type { ReturnRow } from "@/lib/sales-returns-hub";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { SalesReturnCondition, SalesReturnStatus } from "@/types/sales";

export const CONDITION_TONE: Record<SalesReturnCondition, { dot: string; chip: string; selected: string; color: string }> = {
  sellable: {
    dot: "bg-[var(--am-success-600)]",
    chip: "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]",
    selected: "border-[var(--am-success-600)] bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))] text-[var(--am-success-600)]",
    color: "var(--am-chart-positive)",
  },
  damaged: {
    dot: "bg-[var(--am-danger-600)]",
    chip: "bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
    selected: "border-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_8%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
    color: "var(--am-chart-negative)",
  },
  quarantine: {
    dot: "bg-[var(--am-warning-600)]",
    chip: "bg-[color-mix(in_srgb,var(--am-warning-600)_12%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
    selected: "border-[var(--am-warning-600)] bg-[color-mix(in_srgb,var(--am-warning-600)_10%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
    color: "var(--am-chart-warning)",
  },
};

export function ConditionChip({ condition, className }: { condition: SalesReturnCondition; className?: string }) {
  const { locale } = useLocale();
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold", CONDITION_TONE[condition].chip, className)}>
      <span className={cn("size-1.5 rounded-full", CONDITION_TONE[condition].dot)} aria-hidden />
      {tsr(locale, `srh.condition.${condition}`)}
    </span>
  );
}

export function returnStatusTone(status: SalesReturnStatus): "approved" | "pending" | "out" {
  if (status === "posted") return "approved";
  if (status === "draft") return "pending";
  return "out";
}

export function ReturnStatusBadge({ status }: { status: SalesReturnStatus }) {
  const { locale } = useLocale();
  return <StatusBadge label={tsr(locale, `srh.status.${status}`)} tone={returnStatusTone(status)} />;
}

/** One CSV row per return line (filtered set). */
export function exportReturnsCsv(rows: readonly ReturnRow[], locale: Locale, warehouseCode: (id: string) => string, filename: string): void {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = [
    tsr(locale, "srh.table.number"),
    tsr(locale, "srh.table.date"),
    tsr(locale, "srh.table.status"),
    tsr(locale, "srh.table.invoice"),
    tsr(locale, "srh.table.customer"),
    tsr(locale, "srh.table.warehouse"),
    "Item code",
    tsr(locale, "srh.f.col.item"),
    tsr(locale, "srh.f.col.qty"),
    tsr(locale, "srh.f.col.condition"),
    tsr(locale, "srh.d.col.unitNet"),
    tsr(locale, "srh.f.col.credit"),
    "Currency",
    tsr(locale, "srh.table.reason"),
  ];
  const lines = [header.map(cell).join(",")];
  for (const r of rows) {
    for (const l of r.lines) {
      lines.push(
        [
          r.record.number,
          formatIsoDate(r.record.returnDate, locale),
          tsr(locale, `srh.status.${r.record.status}`),
          r.invoice?.number ?? r.record.invoiceId,
          locale === "ar" ? r.customerNameAr : r.customerNameEn,
          warehouseCode(r.record.warehouseId),
          l.itemCode,
          locale === "ar" ? l.nameAr : l.nameEn,
          l.quantity,
          tsr(locale, `srh.condition.${l.condition}`),
          l.unitNet,
          l.credit,
          r.currency,
          r.record.reason,
        ]
          .map(cell)
          .join(","),
      );
    }
  }
  downloadCsvFile(lines.join("\n"), filename);
}
