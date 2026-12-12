import { Suspense } from "react";

import { SalesItemReport } from "@/components/reports/sales/sales-item-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Item sales report drill-down (TA-11-02 by item, TA2-PFI-01). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <SalesItemReport itemId={decodeRecordParam(id)} />
    </Suspense>
  );
}
