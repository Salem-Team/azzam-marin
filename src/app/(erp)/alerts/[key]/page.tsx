import { AlertDetails } from "@/components/alerts/alert-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ key: string }>;
}

export default async function AlertDetailsPage({ params }: PageProps) {
  const { key } = await params;
  return <AlertDetails alertKey={decodeRecordParam(key)} />;
}
