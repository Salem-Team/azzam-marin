import { TransferRecordView } from "@/components/stock-transfers/transfer-record-view";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function StockTransferDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <TransferRecordView documentId={decodeRecordParam(id)} />;
}
