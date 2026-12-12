import { QuotationRecordView } from "@/components/quotations/quotation-record-view";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function QuotationDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <QuotationRecordView quotationId={decodeRecordParam(id)} />;
}
