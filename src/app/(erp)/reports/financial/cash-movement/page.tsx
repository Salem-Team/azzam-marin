import { Suspense } from "react";

import { TreasuryMovementReportView } from "@/components/reports/financial/treasury-movement-report-view";

/** Cash-box movement — Annex 01 §10.1 (TA-11-05). */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <TreasuryMovementReportView kind="cash" />
    </Suspense>
  );
}
