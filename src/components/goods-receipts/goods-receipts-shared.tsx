"use client";

import Link from "next/link";
import { ClipboardList, ReceiptText } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { warehouseName } from "@/components/warehouses/warehouses-shared";
import { tgr } from "@/i18n/goods-receipts-hub";
import { cn } from "@/lib/cn";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatIsoDate, formatMoneyExact } from "@/lib/format";
import type { ReceiptDocument, ReceiptSource } from "@/lib/purchasing/goods-receipts-hub";
import { purchaseInvoiceDetailsHref, purchaseOrderDetailsHref } from "@/lib/record-routes";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { WarehouseRecord } from "@/types/warehouse";

export type WhMap = ReadonlyMap<string, WarehouseRecord>;

export function whLabel(whById: WhMap, id: string, locale: Locale): string {
  if (!id) return "—";
  const w = whById.get(id);
  return w ? warehouseName(w, locale) : tgr(locale, "grh.d.unknownWh");
}

/**
 * Receipt money keeps cents (EQ-09): a 12.50 unit cost showed as "USD 13", so
 * "USD 13 → USD 75" on a 6-unit line did not add up. Whole amounts stay whole.
 */
export function money(value: number, currency: "USD" | "EGP", locale: Locale): string {
  return formatMoneyExact(value, currency, locale);
}

export function sourceHref(source: ReceiptSource): string {
  return source.kind === "invoice" ? purchaseInvoiceDetailsHref(source.id) : purchaseOrderDetailsHref(source.id);
}

export function ReceiptStatusBadge({ status }: { status: ReceiptDocument["status"] }) {
  const { locale } = useLocale();
  return status === "reversed" ? (
    <StatusBadge label={tgr(locale, "grh.status.reversed")} tone="out" />
  ) : (
    <StatusBadge label={tgr(locale, "grh.status.posted")} tone="approved" />
  );
}

/** PI / PO chip + number; links to the source record when `link` is set. */
export function SourceChip({ source, link = false, className }: { source: ReceiptSource; link?: boolean; className?: string }) {
  const { locale } = useLocale();
  const isInvoice = source.kind === "invoice";
  const Icon = isInvoice ? ReceiptText : ClipboardList;
  const body = (
    <>
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[10px] font-extrabold",
          isInvoice
            ? "bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-raised))] text-[var(--am-blue-700)]"
            : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)] ring-1 ring-[var(--am-border-default)]",
        )}
        title={tgr(locale, isInvoice ? "grh.source.invoice" : "grh.source.order")}
      >
        <Icon className="size-3" aria-hidden />
        {tgr(locale, isInvoice ? "grh.source.invoiceShort" : "grh.source.orderShort")}
      </span>
      <span className="truncate font-mono text-[12px] font-bold" dir="ltr">
        {source.number}
      </span>
    </>
  );
  if (!link) return <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>{body}</span>;
  return (
    <Link
      href={sourceHref(source)}
      className={cn("am-focus-ring relative z-[2] inline-flex min-w-0 items-center gap-1.5 rounded text-[var(--am-blue-700)] hover:underline", className)}
    >
      {body}
    </Link>
  );
}

/** Two-segment progress: already received (solid) + this receipt (striped accent). */
export function ReceiveProgress({
  ordered,
  received,
  adding = 0,
  className,
  tone = "blue",
}: {
  ordered: number;
  received: number;
  adding?: number;
  className?: string;
  tone?: "blue" | "green";
}) {
  const base = ordered > 0 ? Math.min(100, (received / ordered) * 100) : 0;
  const add = ordered > 0 ? Math.min(100 - base, (adding / ordered) * 100) : 0;
  const solid = tone === "green" ? "var(--am-success-600)" : "var(--am-blue-700)";
  return (
    <span className={cn("flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--am-surface-page)] ring-1 ring-inset ring-[var(--am-border-default)]", className)} aria-hidden>
      <span className="h-full" style={{ width: `${base}%`, background: solid }} />
      {add > 0 ? (
        <span
          className="h-full"
          style={{
            width: `${add}%`,
            background: `repeating-linear-gradient(45deg, var(--am-success-600) 0 4px, color-mix(in srgb, var(--am-success-600) 70%, white) 4px 8px)`,
          }}
        />
      ) : null}
    </span>
  );
}

/** One CSV row per receipt line (current filtered set). */
export function exportReceiptsCsv(docs: readonly ReceiptDocument[], whById: WhMap, locale: Locale, filename: string): void {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = [
    tgr(locale, "grh.table.receipt"),
    tgr(locale, "grh.table.date"),
    tgr(locale, "grh.table.status"),
    tgr(locale, "grh.table.source"),
    tgr(locale, "grh.d.purchaseOrder"),
    tgr(locale, "grh.table.supplier"),
    tgr(locale, "grh.table.warehouse"),
    tgr(locale, "grh.d.deliveryNote"),
    "Item code",
    tgr(locale, "grh.d.item"),
    tgr(locale, "grh.d.accepted"),
    tgr(locale, "grh.d.damaged"),
    tgr(locale, "grh.d.currency"),
    tgr(locale, "grh.d.unitCost"),
    tgr(locale, "grh.d.lineValue"),
  ];
  const rows = [header.map(cell).join(",")];
  for (const d of docs) {
    for (const l of d.lines) {
      rows.push(
        [
          d.number,
          formatIsoDate(d.receiptDate, locale),
          tgr(locale, d.status === "reversed" ? "grh.status.reversed" : "grh.status.posted"),
          d.source.number,
          d.source.purchaseOrderNumber,
          locale === "ar" ? d.supplierNameAr : d.supplierNameEn,
          whById.get(d.warehouseId)?.code ?? d.warehouseId,
          d.deliveryNoteRef,
          l.itemCode,
          locale === "ar" ? l.nameAr : l.nameEn,
          l.quantity,
          l.damagedQty,
          d.currency,
          l.unitCost,
          l.value,
        ]
          .map(cell)
          .join(","),
      );
    }
  }
  downloadCsvFile(rows.join("\n"), filename);
}
