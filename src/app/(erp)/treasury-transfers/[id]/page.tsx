import { TreasuryTransferDetails } from "@/components/treasury-transfers/treasury-transfer-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function TreasuryTransferDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <TreasuryTransferDetails id={decodeRecordParam(id)} />;
}
