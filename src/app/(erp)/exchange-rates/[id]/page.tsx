import { Suspense } from "react";

import { ExchangeRateDetails } from "@/components/pricing/exchange-rates/exchange-rate-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ExchangeRateDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <ExchangeRateDetails rateId={decodeRecordParam(id)} />
    </Suspense>
  );
}
