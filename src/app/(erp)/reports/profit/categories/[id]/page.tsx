import { Suspense } from "react";

import { ProfitGroupReport } from "@/components/reports/profit/profit-group-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Category profit (TA2-PFI-01-04). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <ProfitGroupReport groupKey={decodeRecordParam(id)} kind="category" />
    </Suspense>
  );
}
