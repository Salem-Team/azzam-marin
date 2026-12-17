import { Suspense } from "react";

import { PriceHistoryEntryDetails } from "@/components/pricing/price-history/price-history-entry-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PriceHistoryEntryPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <PriceHistoryEntryDetails entryId={decodeRecordParam(id)} />
    </Suspense>
  );
}
