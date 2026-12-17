import { Suspense } from "react";

import { SalesPeriodReport } from "@/components/reports/sales/sales-period-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ key: string }>;
}

/** Period sales report — day / ISO week / month / year (TA-11-01). */
export default async function Page({ params }: PageProps) {
  const { key } = await params;
  return (
    <Suspense fallback={null}>
      <SalesPeriodReport periodKey={decodeRecordParam(key)} />
    </Suspense>
  );
}
