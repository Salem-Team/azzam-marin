import { GoodsReceiptRecordView } from "@/components/goods-receipts/goods-receipt-record-view";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function GoodsReceiptDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <GoodsReceiptRecordView receiptId={decodeRecordParam(id)} />;
}
