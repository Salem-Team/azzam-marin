import { Suspense } from "react";

import { SalesReportsOverview } from "@/components/reports/sales/sales-reports-overview";

/** Sales reports hub — Annex 01 تقارير المبيعات (TA-11-01 / TA-11-02). */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <SalesReportsOverview />
    </Suspense>
  );
}
