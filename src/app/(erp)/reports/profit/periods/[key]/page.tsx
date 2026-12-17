import { Suspense } from "react";

import { ProfitPeriodReport } from "@/components/reports/profit/profit-period-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ key: string }>;
}

/** Period profit — day / ISO week / month / year (TA2-PFD-01). */
export default async function Page({ params }: PageProps) {
  const { key } = await params;
  return (
    <Suspense fallback={null}>
      <ProfitPeriodReport periodKey={decodeRecordParam(key)} />
    </Suspense>
  );
}
