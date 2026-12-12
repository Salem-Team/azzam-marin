import { SettlementDiscountDetails } from "@/components/settlement-discounts/settlement-discount-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function SettlementDiscountDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <SettlementDiscountDetails id={decodeRecordParam(id)} />;
}
