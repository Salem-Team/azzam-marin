import { Suspense } from "react";

import { SalesCustomerReport } from "@/components/reports/sales/sales-customer-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Customer sales report drill-down (TA-11-02 by customer, TA2-PFI-02). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <SalesCustomerReport customerId={decodeRecordParam(id)} />
    </Suspense>
  );
}
