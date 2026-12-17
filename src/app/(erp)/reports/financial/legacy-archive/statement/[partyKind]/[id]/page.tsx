import { LegacyStatementView } from "@/components/reports/financial/legacy-archive-view";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ partyKind: string; id: string }>;
}

/** Archived Quick Systems account statement with running balance (CR-LEGACY-ARCHIVE-01). */
export default async function Page({ params }: PageProps) {
  const { partyKind, id } = await params;
  return <LegacyStatementView partyKind={decodeRecordParam(partyKind)} partyId={decodeRecordParam(id)} />;
}
