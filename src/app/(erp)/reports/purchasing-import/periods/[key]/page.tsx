import { Suspense } from "react";

import { PurchasingPeriodReport } from "@/components/reports/purchasing/purchasing-period-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ key: string }>;
}

/** Period purchasing report — day / ISO week / month / year. */
export default async function Page({ params }: PageProps) {
  const { key } = await params;
  return (
    <Suspense fallback={null}>
      <PurchasingPeriodReport periodKey={decodeRecordParam(key)} />
    </Suspense>
  );
}
