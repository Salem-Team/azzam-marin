import { Suspense } from "react";

import { ProfitReportsOverview } from "@/components/reports/profit/profit-reports-overview";

/** Profit reports hub — Annex 01 تقارير الأرباح (TA-11-03) · TA2-PFI. */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ProfitReportsOverview />
    </Suspense>
  );
}
