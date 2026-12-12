import { Suspense } from "react";

import { InventoryWarehouseReport } from "@/components/reports/inventory/inventory-warehouse-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Warehouse inventory report — balances, value, health, movements, counts (TA-11-04 أرصدة المخازن). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <InventoryWarehouseReport warehouseId={decodeRecordParam(id)} />
    </Suspense>
  );
}
