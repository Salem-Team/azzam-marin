import { redirect } from "next/navigation";

import {
  decodeRecordParam,
  receiptsPaymentsHref,
} from "@/lib/record-routes";

export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Legacy demo payment route → live receipts/payments directory. */
export default async function SupplierPaymentRecordPage({ params }: PageProps) {
  const { id: raw } = await params;
  const id = decodeRecordParam(raw);
  redirect(receiptsPaymentsHref({ highlight: id }));
}
