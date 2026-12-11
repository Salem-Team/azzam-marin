import { Suspense } from "react";

import { TreasuryMovementReportView } from "@/components/reports/financial/treasury-movement-report-view";

/** Bank movement — Annex 01 §10.2 (TA-11-05). */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <TreasuryMovementReportView kind="bank" />
    </Suspense>
  );
}
