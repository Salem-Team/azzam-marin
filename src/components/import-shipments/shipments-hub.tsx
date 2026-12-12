"use client";

import { ImportShipmentsOverview } from "@/components/import-shipments/shipments-overview";
import { PageFrame } from "@/components/layout/page-frame";
import { ToastProvider } from "@/components/ui/toast";

/** `/import-shipments` — dashboard-style hub (Annex 01 §6.2, TA2-CSM-01/02/03/06). */
export function ImportShipmentsHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <ImportShipmentsOverview />
      </PageFrame>
    </ToastProvider>
  );
}
