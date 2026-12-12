import { PartyStatementView } from "@/components/reports/financial/party-statements-view";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Supplier statement of account with running balance (TA-10-04-03). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return <PartyStatementView kind="supplier" partyId={decodeRecordParam(id)} />;
}
