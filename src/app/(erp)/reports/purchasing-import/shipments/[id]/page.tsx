import { Suspense } from "react";

import { PurchasingShipmentReport } from "@/components/reports/purchasing/purchasing-shipment-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Container / shipment report (Annex 01 §6.2–6.3, TA2-CSM-01/03/04/06). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <PurchasingShipmentReport shipmentId={decodeRecordParam(id)} />
    </Suspense>
  );
}
