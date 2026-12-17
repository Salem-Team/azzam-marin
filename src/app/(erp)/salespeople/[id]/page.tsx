import { SalespersonDetails } from "@/components/salespeople/salesperson-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function SalespersonDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <SalespersonDetails id={decodeRecordParam(id)} />;
}
