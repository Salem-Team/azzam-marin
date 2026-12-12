"use client";

import { ImportCostsOverview } from "@/components/import-costs/import-costs-overview";
import { PageFrame } from "@/components/layout/page-frame";
import { ToastProvider } from "@/components/ui/toast";

/** `/import-costs` — dashboard-style hub (Annex 01 §6.3 / §33, TA2-CSM-04/06). */
export function ImportCostsHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <ImportCostsOverview />
      </PageFrame>
    </ToastProvider>
  );
}
