"use client";

import { ArrowRight } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { warehouseName } from "@/components/warehouses/warehouses-shared";
import { tst } from "@/i18n/stock-transfers-hub";
import { cn } from "@/lib/cn";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatDateTime } from "@/lib/format";
import type { TransferDocument } from "@/lib/inventory/stock-transfers-hub";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { WarehouseRecord } from "@/types/warehouse";

export type WhMap = ReadonlyMap<string, WarehouseRecord>;

export function whLabel(whById: WhMap, id: string, locale: Locale): string {
  if (!id) return "—";
  const w = whById.get(id);
  return w ? warehouseName(w, locale) : tst(locale, "stx.d.unknownWh");
}

export function TransferStatusBadge({ doc }: { doc: Pick<TransferDocument, "unpairedLines" | "lines"> }) {
  const { locale } = useLocale();
  if (doc.unpairedLines === 0) return <StatusBadge label={tst(locale, "stx.status.paired")} tone="approved" />;
  if (doc.unpairedLines < doc.lines.length) return <StatusBadge label={tst(locale, "stx.status.partial")} tone="pending" />;
  return <StatusBadge label={tst(locale, "stx.status.unpaired")} tone="out" />;
}

export function RouteInline({
  fromId,
  toId,
  whById,
  className,
}: {
  fromId: string;
  toId: string;
  whById: WhMap;
  className?: string;
}) {
  const { locale } = useLocale();
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", className)}>
      <span className="truncate">{whLabel(whById, fromId, locale)}</span>
      <ArrowRight className="size-3 shrink-0 text-[var(--am-text-muted)] rtl:rotate-180" aria-hidden />
      <span className="truncate">{whLabel(whById, toId, locale)}</span>
    </span>
  );
}

/** One CSV row per transfer line (filtered set). */
export function exportTransfersCsv(docs: readonly TransferDocument[], whById: WhMap, locale: Locale, filename: string): void {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = [
    tst(locale, "stx.d.docId"),
    tst(locale, "stx.table.date"),
    tst(locale, "stx.table.from"),
    tst(locale, "stx.table.to"),
    "Item code",
    tst(locale, "stx.d.item"),
    tst(locale, "stx.d.qty"),
    tst(locale, "stx.table.status"),
    tst(locale, "stx.table.reason"),
  ];
  const lines = [header.map(cell).join(",")];
  for (const d of docs) {
    for (const l of d.lines) {
      lines.push(
        [
          d.id,
          formatDateTime(d.createdAt, locale),
          whById.get(d.fromWarehouseId)?.code ?? d.fromWarehouseId,
          whById.get(d.toWarehouseId)?.code ?? d.toWarehouseId,
          l.itemCode,
          locale === "ar" ? l.nameAr : l.nameEn,
          l.qty,
          tst(locale, l.paired ? "stx.status.paired" : "stx.status.unpaired"),
          d.reason,
        ]
          .map(cell)
          .join(","),
      );
    }
  }
  downloadCsvFile(lines.join("\n"), filename);
}
