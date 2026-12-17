import { Suspense } from "react";

import { ProfitCustomerReport } from "@/components/reports/profit/profit-customer-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Customer profit drill-down (TA2-PFI-02). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <ProfitCustomerReport customerId={decodeRecordParam(id)} />
    </Suspense>
  );
}
