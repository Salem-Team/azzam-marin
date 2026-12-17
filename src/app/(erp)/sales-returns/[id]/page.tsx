import { ReturnRecordView } from "@/components/sales-returns/return-record-view";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function SalesReturnDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <ReturnRecordView returnId={decodeRecordParam(id)} />;
}
