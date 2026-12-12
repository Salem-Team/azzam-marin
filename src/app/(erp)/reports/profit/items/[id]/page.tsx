import { Suspense } from "react";

import { ProfitItemReport } from "@/components/reports/profit/profit-item-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Item profit drill-down (TA2-PFI-01). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <ProfitItemReport itemId={decodeRecordParam(id)} />
    </Suspense>
  );
}
