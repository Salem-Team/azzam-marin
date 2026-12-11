import { TreasuryAccountDetails } from "@/components/finance/treasury-account-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function Page({ params }: PageProps) {
  const { id: raw } = await params;
  return <TreasuryAccountDetails kind="cashbox" id={decodeRecordParam(raw)} />;
}
