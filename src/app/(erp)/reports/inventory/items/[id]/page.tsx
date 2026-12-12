import { Suspense } from "react";

import { InventoryItemReport } from "@/components/reports/inventory/inventory-item-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Item inventory report — balances per warehouse, ledger, value, turnover (TA-05-12/13/18, TA-11-04). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <InventoryItemReport itemId={decodeRecordParam(id)} />
    </Suspense>
  );
}
