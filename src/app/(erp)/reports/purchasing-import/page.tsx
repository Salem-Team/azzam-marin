import { Suspense } from "react";

import { PurchasingReportsOverview } from "@/components/reports/purchasing/purchasing-reports-overview";

/** Purchasing & import reports hub — TA-11-06, Annex 01 §6 / §7, Annex 02 TA2-CSM-06. */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <PurchasingReportsOverview />
    </Suspense>
  );
}
