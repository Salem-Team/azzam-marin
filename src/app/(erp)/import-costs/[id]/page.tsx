import { ImportCostDetails } from "@/components/import-costs/import-cost-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ImportCostDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <ImportCostDetails costId={decodeRecordParam(id)} />;
}
