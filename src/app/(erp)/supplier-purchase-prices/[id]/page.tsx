import { Suspense } from "react";

import { SupplierPriceDetails } from "@/components/supplier-prices/supplier-price-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function SupplierPurchasePriceDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <SupplierPriceDetails pairId={decodeRecordParam(id)} />
    </Suspense>
  );
}
