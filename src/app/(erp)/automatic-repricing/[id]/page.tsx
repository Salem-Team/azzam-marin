import { Suspense } from "react";

import { AutoRepricingDetails } from "@/components/pricing/auto-repricing/auto-repricing-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AutomaticRepricingRuleDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <AutoRepricingDetails ruleId={decodeRecordParam(id)} />
    </Suspense>
  );
}
