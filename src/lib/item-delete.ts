import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { listImportShipments } from "@/lib/import-shipments-store";
import { itemHasInventoryHistory } from "@/lib/inventory-stock-store";
import { deleteItem } from "@/lib/items-store";
import { listMarineEngines } from "@/lib/marine-engines-store";
import { listPurchaseInvoices } from "@/lib/purchase-invoices-store";
import { listPurchaseOrders } from "@/lib/purchase-orders-store";
import { listQuotations } from "@/lib/quotations-store";
import { listSalesInvoices } from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import { listSpareParts } from "@/lib/spare-parts-store";

export type ItemDeleteBlocker =
  | "has-stock"
  | "has-movements"
  | "linked-spare-part"
  | "linked-engine"
  | "on-documents";

/**
 * Why an item cannot be hard-deleted, or null (F7 / AM-12). Deleting an item a
 * quotation, document, spare-part or engine record still references left those
 * records pointing at nothing (or, after ID reuse, at an unrelated item).
 * Deactivate the item instead.
 */
export function itemDeleteBlocker(id: string): ItemDeleteBlocker | null {
  const history = itemHasInventoryHistory(id);
  if (history.hasBalances) return "has-stock";
  if (history.hasMovements) return "has-movements";
  if (listSpareParts().some((p) => p.itemId === id)) return "linked-spare-part";
  if (listMarineEngines().some((e) => e.itemId === id)) return "linked-engine";
  const onLines = (docs: readonly { lines: readonly { itemId: string }[] }[]) =>
    docs.some((d) => d.lines.some((l) => l.itemId === id));
  if (
    onLines(listQuotations()) ||
    onLines(listSalesInvoices()) ||
    onLines(listSalesReturns()) ||
    onLines(listPurchaseOrders()) ||
    onLines(listPurchaseInvoices()) ||
    onLines(listGoodsReceipts()) ||
    onLines(listImportShipments())
  ) {
    return "on-documents";
  }
  return null;
}

/** Throws the blocker code; call before any cleanup that a refused delete must not do. */
export function assertItemDeletable(id: string): void {
  const blocker = itemDeleteBlocker(id);
  if (blocker) throw new Error(blocker);
}

/** Delete an item only when nothing references it (F7). UI entry point. */
export function deleteItemChecked(id: string): boolean {
  assertItemDeletable(id);
  return deleteItem(id);
}
