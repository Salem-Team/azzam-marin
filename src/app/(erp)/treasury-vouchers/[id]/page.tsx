import { TreasuryVoucherDetails } from "@/components/treasury-vouchers/treasury-voucher-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function TreasuryVoucherDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <TreasuryVoucherDetails id={decodeRecordParam(id)} />;
}
