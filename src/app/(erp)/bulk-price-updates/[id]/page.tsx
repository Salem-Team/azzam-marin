import { Suspense } from "react";

import { BulkUpdateDetails } from "@/components/pricing/bulk-updates/bulk-update-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function BulkPriceUpdateDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <BulkUpdateDetails jobId={decodeRecordParam(id)} />
    </Suspense>
  );
}
