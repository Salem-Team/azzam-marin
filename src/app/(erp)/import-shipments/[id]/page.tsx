import { ImportShipmentDetailsView } from "@/components/import/import-shipment-details-view";
import { decodeRecordParam } from "@/lib/record-routes";

export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ImportShipmentDetailsPage({ params }: PageProps) {
  const { id: raw } = await params;
  const id = decodeRecordParam(raw);
  return <ImportShipmentDetailsView shipmentId={id} />;
}
