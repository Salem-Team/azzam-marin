/**
 * Related sales for a marine engine — derived only from posted sales invoices
 * that contain compatible spare-part catalog items. Never fabricates history.
 */

import { sparePartsCompatibleWithEngine } from "@/lib/spare-parts-store";
import type { SparePartRecord } from "@/types/catalog";
import type { SalesInvoiceRecord } from "@/types/sales";

export type EngineRelatedSaleRow = {
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  itemId: string;
  itemCode: string;
  sparePartId: string;
  quantity: number;
  lineTotal: number;
  currency: string;
};

/**
 * Posted invoice lines for parts compatible with `engineId`.
 * Empty when no invoices (or none posted) reference those items.
 */
export function relatedSalesForEngine(
  engineId: string,
  invoices: readonly SalesInvoiceRecord[],
  spareParts: readonly SparePartRecord[],
): EngineRelatedSaleRow[] {
  const compatible = sparePartsCompatibleWithEngine(engineId, spareParts);
  if (!compatible.length) return [];

  const spareByItemId = new Map(
    compatible.map((p) => [p.itemId, p] as const),
  );
  const rows: EngineRelatedSaleRow[] = [];

  for (const inv of invoices) {
    if (inv.status !== "posted") continue;
    for (const line of inv.lines) {
      const spare = spareByItemId.get(line.itemId);
      if (!spare) continue;
      const qty = Number(line.quantity) || 0;
      if (qty <= 0) continue;
      const unit = Number(line.unitPrice) || 0;
      const discount = Number(line.discount) || 0;
      rows.push({
        invoiceId: inv.id,
        invoiceNumber: inv.number,
        invoiceDate: inv.invoiceDate,
        itemId: line.itemId,
        itemCode: line.itemCode || spare.partNumber,
        sparePartId: spare.id,
        quantity: qty,
        lineTotal: Math.max(0, qty * unit - discount),
        currency: inv.currency || "USD",
      });
    }
  }

  rows.sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate));
  return rows;
}

export function countRelatedSalesForEngine(
  engineId: string,
  invoices: readonly SalesInvoiceRecord[],
  spareParts: readonly SparePartRecord[],
): number {
  return relatedSalesForEngine(engineId, invoices, spareParts).length;
}
