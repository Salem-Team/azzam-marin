import { Suspense } from "react";

import { InventoryReportsOverview } from "@/components/reports/inventory/inventory-reports-overview";

/** Inventory reports hub — Annex 01 تقارير المخزون (TA-05-12…19, TA-11-04). */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <InventoryReportsOverview />
    </Suspense>
  );
}
