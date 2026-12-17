import { LegacyDocView } from "@/components/reports/financial/legacy-archive-view";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ kind: string; number: string }>;
}

/** One archived Quick Systems document with its lines (CR-LEGACY-ARCHIVE-01). */
export default async function Page({ params }: PageProps) {
  const { kind, number } = await params;
  return <LegacyDocView kind={decodeRecordParam(kind)} number={decodeRecordParam(number)} />;
}
