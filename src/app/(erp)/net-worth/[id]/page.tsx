import { NetWorthSnapshotDetails } from "@/components/net-worth/net-worth-snapshot-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function NetWorthSnapshotPage({ params }: PageProps) {
  const { id } = await params;
  return <NetWorthSnapshotDetails id={decodeRecordParam(id)} />;
}
