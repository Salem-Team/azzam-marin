import { Suspense } from "react";

import { ProfitabilityDashboard } from "@/components/reports/profit/profitability-dashboard";

/** Profitability dashboard — Annex 02 Module 13 (TA2-PFD) · TA-12-08. */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ProfitabilityDashboard />
    </Suspense>
  );
}
