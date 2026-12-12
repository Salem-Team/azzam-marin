import { Suspense } from "react";

import { InventoryPeriodReport } from "@/components/reports/inventory/inventory-period-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ key: string }>;
}

/** Stock movement report for one period (TA-05-18 / TA-11-04 حركة المخزون). */
export default async function Page({ params }: PageProps) {
  const { key } = await params;
  return (
    <Suspense fallback={null}>
      <InventoryPeriodReport periodKey={decodeRecordParam(key)} />
    </Suspense>
  );
}
