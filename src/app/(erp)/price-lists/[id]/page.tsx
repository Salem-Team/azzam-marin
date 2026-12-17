import { Suspense } from "react";

import { PriceListDetails } from "@/components/pricing/price-lists/price-list-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PriceListDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <PriceListDetails listId={decodeRecordParam(id)} />
    </Suspense>
  );
}
