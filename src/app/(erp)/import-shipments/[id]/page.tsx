import { ImportShipmentDetails } from "@/components/import-shipments/shipment-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ImportShipmentDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <ImportShipmentDetails shipmentId={decodeRecordParam(id)} />;
}
