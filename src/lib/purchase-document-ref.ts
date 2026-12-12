/**
 * CR-PI-03 — purchase orders are presented as purchase invoices across the UI.
 *
 * The PO record stays as the internal commitment that anchors goods receipts,
 * shipments and stock (Annex 01 §6.1 data kept); users see and open the
 * purchase invoice that carries it. An order with no invoice yet resolves to
 * itself so the caller can offer "create invoice from it".
 */

import { getPurchaseInvoiceById, listPurchaseInvoices } from "@/lib/purchase-invoices-store";
import { getPurchaseOrderById } from "@/lib/purchase-orders-store";
import { purchaseInvoiceDetailsHref, purchaseOrderDetailsHref } from "@/lib/record-routes";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";

const STATUS_RANK: Record<PurchaseInvoiceRecord["status"], number> = { posted: 0, draft: 1, void: 2 };
// Void invoices never represent an order; posted wins over draft.

/** The purchase invoice that represents a purchase order, if any. */
export function purchaseInvoiceForOrder(poIdOrNumber: string | null | undefined): PurchaseInvoiceRecord | null {
  if (!poIdOrNumber) return null;
  const order = getPurchaseOrderById(poIdOrNumber);
  const poId = order?.id ?? poIdOrNumber;
  if (order?.linkedPurchaseInvoiceId) {
    const linked = getPurchaseInvoiceById(order.linkedPurchaseInvoiceId);
    if (linked && linked.status !== "void") return linked;
  }
  const candidates = listPurchaseInvoices()
    .filter((inv) => inv.status !== "void")
    .filter((inv) => inv.purchaseOrderId === poId || (order != null && inv.purchaseOrderId === order.number))
    .slice()
    .sort(
      (a, b) =>
        STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
        b.invoiceDate.localeCompare(a.invoiceDate) ||
        b.number.localeCompare(a.number),
    );
  return candidates[0] ?? null;
}

export interface PurchaseDocumentRef {
  kind: "invoice" | "order";
  id: string;
  number: string;
  href: string;
}

/**
 * What the UI shows for a purchase order reference: the purchase invoice when
 * one exists, else the order's own number (its link opens the resolver page).
 */
export function purchaseDocumentRef(
  poIdOrNumber: string | null | undefined,
  fallbackNumber?: string,
): PurchaseDocumentRef | null {
  if (!poIdOrNumber) return null;
  const inv = purchaseInvoiceForOrder(poIdOrNumber);
  if (inv) return { kind: "invoice", id: inv.id, number: inv.number, href: purchaseInvoiceDetailsHref(inv.id) };
  const order = getPurchaseOrderById(poIdOrNumber);
  return {
    kind: "order",
    id: order?.id ?? poIdOrNumber,
    number: order?.number ?? fallbackNumber ?? poIdOrNumber,
    href: purchaseOrderDetailsHref(order?.id ?? poIdOrNumber),
  };
}
