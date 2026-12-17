import { StockPermitDetails } from "@/components/stock-permits/stock-permit-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function StockPermitDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <StockPermitDetails id={decodeRecordParam(id)} />;
}
