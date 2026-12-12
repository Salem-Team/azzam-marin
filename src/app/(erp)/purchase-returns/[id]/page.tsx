import { PurchaseReturnDetails } from "@/components/purchase-returns/purchase-return-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PurchaseReturnDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <PurchaseReturnDetails id={decodeRecordParam(id)} />;
}
