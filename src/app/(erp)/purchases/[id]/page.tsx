import { redirect } from "next/navigation";

import {
  decodeRecordParam,
  purchaseInvoiceDetailsHref,
  purchaseOrderDetailsHref,
} from "@/lib/record-routes";

export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/**
 * Legacy supplier purchase mock route — redirect to live purchase invoice detail.
 * Keeps old bookmarks from landing on demo ledger theater.
 */
export default async function PurchaseRecordPage({ params }: PageProps) {
  const { id: raw } = await params;
  const id = decodeRecordParam(raw);
  // FE-12: a PO id / number went to "Purchase invoice not found". The PO
  // resolver forwards to the invoice that represents the order.
  if (/^po-/i.test(id)) redirect(purchaseOrderDetailsHref(id));
  redirect(purchaseInvoiceDetailsHref(id));
}
