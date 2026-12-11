import { PurchaseInvoiceDetailsView } from "@/components/purchasing/purchase-invoice-details-view";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PurchaseInvoiceDetailPage({ params }: PageProps) {
  const { id: raw } = await params;
  return <PurchaseInvoiceDetailsView id={decodeRecordParam(raw)} />;
}
