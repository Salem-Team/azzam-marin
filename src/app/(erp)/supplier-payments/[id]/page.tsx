import { redirect } from "next/navigation";

import {
  decodeRecordParam,
  receiptPaymentDetailsHref,
} from "@/lib/record-routes";

export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Legacy payment route → that voucher's record (FE-12: it landed on the list). */
export default async function SupplierPaymentRecordPage({ params }: PageProps) {
  const { id: raw } = await params;
  const id = decodeRecordParam(raw);
  redirect(receiptPaymentDetailsHref(id));
}
