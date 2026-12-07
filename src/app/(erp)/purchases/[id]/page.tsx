import { redirect } from "next/navigation";

import {
  decodeRecordParam,
  purchaseInvoiceDetailsHref,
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
  redirect(purchaseInvoiceDetailsHref(id));
}
