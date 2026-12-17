"use client";

import { PageFrame } from "@/components/layout/page-frame";
import { SuppliersOverview } from "@/components/suppliers/suppliers-overview";
import { ToastProvider } from "@/components/ui/toast";

/** `/suppliers` — dashboard-style suppliers hub (TA-07 / TA-10-04 / TA2-SPH). */
export function SuppliersWorkspace() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <SuppliersOverview />
      </PageFrame>
    </ToastProvider>
  );
}
